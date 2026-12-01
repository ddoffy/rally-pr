import test from "node:test";
import assert from "node:assert/strict";
import { parseRemote, apiBase, createGithubClient } from "../lib/github.js";

test("parseRemote handles ssh, https and ssh:// urls", () => {
  assert.deepEqual(parseRemote("git@github.com:a/b.git"), { host: "github.com", owner: "a", repo: "b" });
  assert.deepEqual(parseRemote("https://github.com/a/b\n"), { host: "github.com", owner: "a", repo: "b" });
  assert.deepEqual(parseRemote("ssh://git@git.example.com:22/team/app.git"), {
    host: "git.example.com", owner: "team", repo: "app",
  });
  assert.throws(() => parseRemote("not a url"), /Cannot parse/);
});

test("apiBase: github.com, enterprise host, override", () => {
  assert.equal(apiBase("github.com"), "https://api.github.com");
  assert.equal(apiBase("git.example.com"), "https://git.example.com/api/v3");
  assert.equal(apiBase("anything", "https://x.test/api/v3/"), "https://x.test/api/v3");
});

function fakeFetch(routes) {
  const calls = [];
  const impl = async (url, options = {}) => {
    calls.push({ url, options });
    const hit = routes[`${options.method || "GET"} ${new URL(url).pathname}`];
    if (!hit) return { ok: false, status: 404, statusText: "Not Found", json: async () => ({ message: "Not Found" }) };
    return { ok: hit.status < 400, status: hit.status, statusText: "", json: async () => hit.body };
  };
  return { impl, calls };
}

test("createPullRequest sends token and exact payload (no shell involved)", async () => {
  const { impl, calls } = fakeFetch({ "POST /repos/o/r/pulls": { status: 201, body: { number: 5, html_url: "u" } } });
  const gh = createGithubClient({ token: "tkn", baseUrl: "https://api.test", fetchImpl: impl });
  const pr = await gh.createPullRequest({
    owner: "o", repo: "r", title: `it's $(touch x) "q"`, body: "b", head: "feature/US1", base: "main",
  });
  assert.equal(pr.number, 5);
  assert.equal(calls[0].options.headers.Authorization, "Bearer tkn");
  assert.deepEqual(JSON.parse(calls[0].options.body), {
    title: `it's $(touch x) "q"`, body: "b", head: "feature/US1", base: "main",
  });
});

test("API errors include GitHub's message and validation details", async () => {
  const { impl } = fakeFetch({
    "POST /repos/o/r/pulls": { status: 422, body: { message: "Validation Failed", errors: [{ message: "No commits between main and x" }] } },
  });
  const gh = createGithubClient({ token: "t", baseUrl: "https://api.test", fetchImpl: impl });
  await assert.rejects(
    gh.createPullRequest({ owner: "o", repo: "r", title: "t", body: "b", head: "x", base: "main" }),
    /422: Validation Failed \(No commits between main and x\)/
  );
});

test("findOpenPullRequest returns null when none match", async () => {
  const { impl } = fakeFetch({ "GET /repos/o/r/pulls": { status: 200, body: [] } });
  const gh = createGithubClient({ token: "t", baseUrl: "https://api.test", fetchImpl: impl });
  assert.equal(await gh.findOpenPullRequest({ owner: "o", repo: "r", head: "x" }), null);
});
