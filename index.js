#!/usr/bin/env node

import { program } from "commander";
import chalk from "chalk";
import inquirer from "inquirer";
import { execFile } from "child_process";
import { promisify } from "util";
import rally from "rally";
import dotenv from "dotenv";

dotenv.config();

const run = promisify(execFile);
const GITHUB_API = process.env.GITHUB_API_URL || "https://api.github.com";

var restApi = rally({
  //user: "userName", //required if no api key, defaults to process.env.RALLY_USERNAME
  //pass: "password", //required if no api key, defaults to process.env.RALLY_PASSWORD
  apiKey: process.env.RALLY_API_KEY, //preferred, required if no user/pass, defaults to process.env.RALLY_API_KEY
  apiVersion: "v2.0", //this is the default and may be omitted
  server: "https://rally1.rallydev.com", //this is the default and may be omitted
  requestOptions: {
    headers: {
      "X-RallyIntegrationName": "Rally-PR", //while optional, it is good practice to
      "X-RallyIntegrationVendor": "rally-pr", //provide this header information
      "X-RallyIntegrationVersion": "1.0",
    },
    //any additional request options (proxy options, timeouts, etc.)
  },
});

var queryUtils = rally.util.query;


// Parse owner/repo from an SSH or HTTPS GitHub remote URL.
function parseRemote(url) {
  const m = url.trim().match(/github\.com[:/]([^/]+)\/([^/]+?)(?:\.git)?\/?$/);
  if (!m) throw new Error(`Cannot parse a GitHub owner/repo from remote "${url.trim()}".`);
  return { owner: m[1], repo: m[2] };
}

async function github(path, options = {}) {
  const res = await fetch(`${GITHUB_API}${path}`, {
    ...options,
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${process.env.GITHUB_TOKEN}`,
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "rally-pr",
      ...(options.body ? { "Content-Type": "application/json" } : {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const detail = (data.errors || []).map((e) => e.message || e.code).join("; ");
    throw new Error(`GitHub API ${res.status}: ${data.message || res.statusText}${detail ? ` (${detail})` : ""}`);
  }
  return data;
}

async function createPullRequest({ title, body, branchName }) {
  const { stdout } = await run("git", ["remote", "get-url", "origin"]);
  const { owner, repo } = parseRemote(stdout);
  const { default_branch: base } = await github(`/repos/${owner}/${repo}`);
  return github(`/repos/${owner}/${repo}/pulls`, {
    method: "POST",
    body: JSON.stringify({ title, body, head: branchName, base }),
  });
}

program
  .version("1.0.0")
  .description(
    "A simple CLI for generating PR with US number or defect number in the title."
  )
  .action(async () => {
    try {
      if (!process.env.GITHUB_TOKEN) {
        throw new Error("GITHUB_TOKEN is not set. Create a token with pull-request write access and export it.");
      }
      if (!process.env.RALLY_API_KEY) {
        throw new Error("RALLY_API_KEY is not set.");
      }

      const answers = await inquirer.prompt([
        {
          type: "input",
          name: "title",
          message: "Enter the title of the PR: ",
        },
      ]);

      const { stdout } = await run("git", ["branch", "--show-current"]);
      const branchName = stdout.trim();
      const cardNumber = branchName.split("/")[1];
      if (!cardNumber || !/^(US|DE)\d+$/.test(cardNumber)) {
        throw new Error(
          `Branch "${branchName}" does not match feature/US123456 or bugfix/DE123456.`
        );
      }
      const type = cardNumber.startsWith("DE") ? "defect" : "hierarchicalrequirement";

      const result = await new Promise((resolve, reject) =>
        restApi.query(
          {
            type,
            start: 1,
            limit: Infinity,
            order: "Rank",
            fetch: ["FormattedID", "Name", "ScheduleState"],
            query: queryUtils.where("FormattedID", "=", cardNumber),
          },
          (error, res) => (error ? reject(error) : resolve(res))
        )
      );

      if (result.Results.length === 0) {
        throw new Error(`${cardNumber} was not found in Rally.`);
      }
      const item = result.Results[0];
      let title = `${cardNumber} - ${item.Name}`;
      if (answers.title) title = `${title} - ${answers.title}`;
      const body = `[${cardNumber}](${item._ref}): ${item.Name}`;

      console.log(chalk.green("Title: "), title);
      const pr = await createPullRequest({ title, body, branchName });
      console.log(chalk.green("Created: "), pr.html_url);
    } catch (error) {
      console.error(chalk.red("Failure!"), error.message);
      process.exitCode = 1;
    }
  });

program.parse(process.argv);
