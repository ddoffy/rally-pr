#!/usr/bin/env node

import { program } from "commander";
import chalk from "chalk";
import inquirer from "inquirer";
import dotenv from "dotenv";
import { execFile } from "child_process";
import { promisify } from "util";
import { COMMANDS, buildHelpText } from "./commands.js";
import {
  ITEM_TYPES,
  resolveType,
  normalizeCardId,
  entryForCard,
  cardFromBranch,
  rallyLink,
  buildTitle,
  parseReviewers,
} from "./lib/card.js";
import { parseRemote, apiBase, createGithubClient } from "./lib/github.js";
import { createRallyClient } from "./lib/rally.js";

dotenv.config();

const run = promisify(execFile);
const RALLY_SERVER = process.env.RALLY_SERVER || "https://rally1.rallydev.com";

// ---------- helpers ----------

function requireEnv(...names) {
  const missing = names.filter((n) => !process.env[n]);
  if (missing.length) throw new Error(`Missing environment variable(s): ${missing.join(", ")}`);
}

const git = async (...args) => (await run("git", args)).stdout.trim();

const rallyClient = () => {
  requireEnv("RALLY_API_KEY");
  return createRallyClient({ apiKey: process.env.RALLY_API_KEY, server: RALLY_SERVER });
};

async function githubContext() {
  requireEnv("GITHUB_TOKEN");
  const { host, owner, repo } = parseRemote(await git("remote", "get-url", "origin"));
  const client = createGithubClient({
    token: process.env.GITHUB_TOKEN,
    baseUrl: apiBase(host, process.env.GITHUB_API_URL),
  });
  return { client, owner, repo };
}

/** Card from --card, otherwise from the current branch name. */
async function resolveCard(cardOption) {
  if (cardOption) return normalizeCardId(cardOption);
  const branch = await git("branch", "--show-current");
  const card = cardFromBranch(branch);
  if (!card) {
    throw new Error(
      `Branch "${branch}" has no card id (expected e.g. feature/US123456 or bugfix/DE123456). Use --card <id>.`
    );
  }
  return card;
}

async function fetchItem(rally, card) {
  const entry = entryForCard(card);
  const item = await rally.findItem(card, entry.type);
  if (!item) throw new Error(`${card} was not found in Rally.`);
  return { item, entry };
}

const linkFor = (item, entry) =>
  rallyLink({ server: RALLY_SERVER, formattedId: item.FormattedID, objectId: item.ObjectID, name: item.Name }, entry);

/** Wrap an action: print a clean error and set the exit code instead of throwing a stack trace. */
const action = (fn) => async (...args) => {
  try {
    await fn(...args);
  } catch (error) {
    console.error(chalk.red("Failure!"), error.message || error);
    process.exitCode = 1;
  }
};

// ---------- default command: create PR ----------

async function createPr(options) {
  const rally = rallyClient();
  const gh = await githubContext();

  const card = await resolveCard(options.card);
  console.error(chalk.green("Card:"), card);
  const { item, entry } = await fetchItem(rally, card);

  let suffix;
  if (options.title) {
    ({ title: suffix } = await inquirer.prompt([
      { type: "input", name: "title", message: "Enter the title of the PR: " },
    ]));
  }
  const title = buildTitle(card, item.Name, suffix);
  const body = linkFor(item, entry);
  console.error(chalk.green("Title:"), title);

  const head = await git("branch", "--show-current");
  const base = await gh.client.getDefaultBranch(gh);
  const pr = await gh.client.createPullRequest({ ...gh, title, body, head, base });

  const reviewers = parseReviewers(process.env.REVIEWERS);
  if (reviewers.length) {
    try {
      await gh.client.requestReviewers({ ...gh, number: pr.number, reviewers });
    } catch (error) {
      // The PR already exists; a reviewer problem should not hide its URL.
      console.error(chalk.yellow("Could not request reviewers:"), error.message);
    }
  }

  if (options.format === "text") {
    console.log(`PR created: ${pr.html_url}`);
    console.log(body);
  } else {
    console.log(JSON.stringify({ card, title, body, pr_url: pr.html_url }));
  }
}

program
  .option("-n, --no-title", "Do not ask for PR title")
  .option("-v, --verbose", "Show Node.js warnings")
  .option("-c, --card <id>", "Rally card ID (US##### or DE#####); use when the branch name has no card id")
  .option("-f, --format <fmt>", "Output format: json | text", "json")
  .description("Create a GitHub PR titled and linked from a Rally user story or defect.")
  .action(action(createPr));

// ---------- link ----------

program
  .command(COMMANDS.link.usage)
  .description(COMMANDS.link.description)
  .argument(...Object.values(COMMANDS.link.arguments[0]))
  .addHelpText("after", buildHelpText(COMMANDS.link))
  .action(
    action(async (id) => {
      const { item, entry } = await fetchItem(rallyClient(), normalizeCardId(id));
      console.log(linkFor(item, entry));
    })
  );

// ---------- search ----------

program
  .command(COMMANDS.search.usage)
  .description(COMMANDS.search.description)
  .argument(...Object.values(COMMANDS.search.arguments[0]))
  .option(COMMANDS.search.options[0].flags, COMMANDS.search.options[0].description, COMMANDS.search.options[0].defaultValue)
  .option(COMMANDS.search.options[1].flags, COMMANDS.search.options[1].description, COMMANDS.search.options[1].defaultValue)
  .option(COMMANDS.search.options[2].flags, COMMANDS.search.options[2].description, COMMANDS.search.options[2].defaultValue)
  .addHelpText("after", buildHelpText(COMMANDS.search))
  .action(
    action(async (terms, opts) => {
      const term = terms.join(" ").trim();
      if (!term) throw new Error("Please provide a search term");

      const requested = String(opts.type || "all").toLowerCase();
      const entries = requested === "all" ? Object.values(ITEM_TYPES) : [resolveType(requested)];
      if (!entries[0]) throw new Error(`Unknown --type "${opts.type}". Use: us, de, fe, ep, or all`);

      const limit = Math.max(1, parseInt(opts.limit, 10) || 20);
      const rally = rallyClient();
      const found = (
        await Promise.all(
          entries.map(async (entry) =>
            (await rally.search(entry.type, term, { limit, includeDescription: opts.description })).map(
              (r) => ({ ...r, entry })
            )
          )
        )
      ).flat();

      if (found.length === 0) {
        console.error(`No results found for "${term}"`);
        return;
      }
      for (const { entry, ...item } of found.slice(0, limit)) console.log(linkFor(item, entry));
    })
  );

// ---------- copy ----------

program
  .command(COMMANDS.copy.usage)
  .description(COMMANDS.copy.description)
  .addHelpText("after", buildHelpText(COMMANDS.copy))
  .action(
    action(async () => {
      const gh = await githubContext();
      const head = await git("branch", "--show-current");
      const pr = await gh.client.findOpenPullRequest({ ...gh, head });
      if (!pr) throw new Error(`No open pull request found for branch "${head}".`);
      console.log(`PR: ${pr.html_url}`);

      const { item, entry } = await fetchItem(rallyClient(), await resolveCard(program.opts().card));
      console.log(linkFor(item, entry));
    })
  );

program.parse(process.argv);
