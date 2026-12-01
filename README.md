# rally-pr

A Node.js CLI that creates a GitHub pull request whose title and body come from a Rally user story or defect. It also prints Rally links and searches Rally from the terminal.

It talks to the GitHub REST API directly (GitHub.com or GitHub Enterprise), so the GitHub CLI (`gh`) is **not** required.

```sh
rally-pr [options]            # create a PR from the current branch (default)
rally-pr link <id>            # print a Markdown link for a Rally item
rally-pr search <term...>     # search Rally artifacts by name
rally-pr copy                 # print this branch's open PR URL + Rally link
```

## Requirements

- Node.js 18 or newer (uses the built-in `fetch`)
- A Rally API key
- A GitHub personal access token that can create pull requests (fine-grained: *Pull requests: Read and write* on the repo; classic: `repo`)

## Install

```sh
make up    # npm install + npm link: puts `rally-pr` on your PATH
```

## Configuration

Set these in your shell profile, or in a `.env` file in the directory you run `rally-pr` from. `.env` is git-ignored; never commit it.

| Variable | Required | Purpose |
| --- | --- | --- |
| `RALLY_API_KEY` | yes | Rally REST API key |
| `GITHUB_TOKEN` | for `create` and `copy` | GitHub token used to open the PR |
| `REVIEWERS` | no | Comma-separated GitHub usernames to request as reviewers, e.g. `alice,bob` |
| `RALLY_SERVER` | no | Rally server (default `https://rally1.rallydev.com`) |
| `GITHUB_API_URL` | no | Override the GitHub API URL. Normally detected from the `origin` remote: `github.com` uses `api.github.com`, any other host is treated as GitHub Enterprise (`https://<host>/api/v3`) |

```sh
export RALLY_API_KEY=your_rally_api_key
export GITHUB_TOKEN=your_github_token
export REVIEWERS=alice,bob
```

## Create a PR

Name your branch after the Rally item, push it, then run `rally-pr` inside the repository.

| Item | Example branch names |
| --- | --- |
| User story | `feature/US123456`, `US123456-short-name` |
| Defect | `bugfix/DE123456`, `bugfix/DE123456-fix-login` |

```sh
rally-pr                 # asks for an optional title suffix
rally-pr -n              # no prompt; use the Rally item name only
rally-pr -c US123456     # use this card when the branch name has none
rally-pr -f text         # human-readable output instead of JSON
```

What happens:

1. The card id comes from `--card`, or from the branch name.
2. The item is looked up in Rally.
3. A PR is opened from the current branch to the repository's default branch.
4. Reviewers from `REVIEWERS` are requested. If that fails, the PR is still created and a warning is printed.

**Title:** `US123456 - <Rally name>[ - <your suffix>]`  
**Body:** `[US123456](<Rally link>): <Rally name>`

The branch must already be pushed to `origin`, otherwise GitHub rejects the request and the message is shown.

### Output

Progress goes to **stderr**; only the result goes to **stdout**, so it is easy to pipe:

```sh
rally-pr -n | jq -r .pr_url
rally-pr -n | jq -r .body
```

Default (`--format json`), one line:

```json
{"card":"US123456","title":"US123456 - Story name","body":"[US123456](https://rally1.rallydev.com/#/?detail=/userstory/1&fdp=true): Story name","pr_url":"https://github.com/org/repo/pull/42"}
```

On any failure the command prints `Failure! <reason>` to stderr and exits with code 1.

### Options

| Flag | Description |
| --- | --- |
| `-n, --no-title` | Skip the title prompt |
| `-c, --card <id>` | Card id (`US#####` or `DE#####`); skips branch parsing |
| `-f, --format <fmt>` | `json` (default) or `text` |
| `-v, --verbose` | Show Node.js warnings (hidden by default by `bin/rally-pr`) |

## `link`

```sh
rally-pr link US123456
# [US123456](https://rally1.rallydev.com/#/?detail=/userstory/1&fdp=true): Story name
```

## `search`

```sh
rally-pr search login bug
rally-pr search --type us "checkout flow"
rally-pr search -t defect -l 50 timeout
```

| Option | Default | Values |
| --- | --- | --- |
| `-t, --type <type>` | `all` | `us`/`story`, `de`/`defect`, `fe`/`feature`, `ep`/`epic`, `all` |
| `-l, --limit <n>` | `20` | any positive integer |
| `-d, --description` | off | also match the Description field (slower) |

Prints one `[ID](url): Name` line per result, most recently updated first.

## `copy`

Finds the open PR for the current branch and prints its URL, then the Rally link. Handy for pasting into chat. Use `-c` before the subcommand if the branch has no card id: `rally-pr -c US123456 copy`.

## Project layout

| Path | Role |
| --- | --- |
| `index.js` | CLI wiring (Commander) and the PR / link / search / copy flows |
| `lib/card.js` | Pure helpers: card ids, branch parsing, links, titles |
| `lib/github.js` | GitHub REST client and remote-URL parsing |
| `lib/rally.js` | Rally client (promise wrapper around the `rally` package) |
| `commands.js` | Help-text metadata for subcommands |
| `bin/rally-pr` | Launcher; silences Node deprecation warnings unless `--verbose` |
| `test/` | Unit tests |

```sh
npm test    # node --test, no network needed
```

## Security notes

- No shell is used: the GitHub calls are plain HTTPS requests, and `git` is run with an argument array, so titles containing quotes or `$(...)` are safe.
- Tokens are read from the environment only and are never printed.
- Prefer a fine-grained GitHub token limited to the repositories you need.

## License

ISC. See [LICENSE](LICENSE).
