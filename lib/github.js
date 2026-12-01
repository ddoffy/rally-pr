// Minimal GitHub / GitHub Enterprise REST client. Uses the built-in fetch (Node 18+),
// so the GitHub CLI is not needed.

/**
 * Parse owner/repo/host from any common git remote URL:
 *   git@host:owner/repo.git, https://host/owner/repo, ssh://git@host:22/owner/repo.git
 */
export function parseRemote(url) {
  const m = String(url)
    .trim()
    .match(/^(?:[a-z+]+:\/\/)?(?:[^@/]+@)?([^/:]+)(?::\d+)?[:/]([^/]+)\/([^/]+?)(?:\.git)?\/?$/i);
  if (!m) throw new Error(`Cannot parse a GitHub owner/repo from remote "${String(url).trim()}".`);
  return { host: m[1], owner: m[2], repo: m[3] };
}

/** github.com -> api.github.com; any other host is treated as GitHub Enterprise (/api/v3). */
export function apiBase(host, override) {
  if (override) return override.replace(/\/+$/, "");
  return host.toLowerCase() === "github.com" ? "https://api.github.com" : `https://${host}/api/v3`;
}

export function createGithubClient({ token, baseUrl, fetchImpl = globalThis.fetch }) {
  async function request(path, options = {}) {
    const res = await fetchImpl(`${baseUrl}${path}`, {
      ...options,
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${token}`,
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "rally-pr",
        ...(options.body ? { "Content-Type": "application/json" } : {}),
      },
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const detail = (data.errors || []).map((e) => e.message || e.code).join("; ");
      throw new Error(
        `GitHub API ${res.status}: ${data.message || res.statusText}${detail ? ` (${detail})` : ""}`
      );
    }
    return data;
  }

  return {
    request,
    async getDefaultBranch({ owner, repo }) {
      return (await request(`/repos/${owner}/${repo}`)).default_branch;
    },
    async createPullRequest({ owner, repo, title, body, head, base }) {
      return request(`/repos/${owner}/${repo}/pulls`, {
        method: "POST",
        body: JSON.stringify({ title, body, head, base }),
      });
    },
    async requestReviewers({ owner, repo, number, reviewers }) {
      return request(`/repos/${owner}/${repo}/pulls/${number}/requested_reviewers`, {
        method: "POST",
        body: JSON.stringify({ reviewers }),
      });
    },
    async findOpenPullRequest({ owner, repo, head }) {
      const q = new URLSearchParams({ head: `${owner}:${head}`, state: "open" });
      const [pr] = await request(`/repos/${owner}/${repo}/pulls?${q}`);
      return pr ?? null;
    },
  };
}
