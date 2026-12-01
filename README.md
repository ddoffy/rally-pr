# rally-pr

A small Node.js CLI that opens a GitHub pull request with the title and body filled in from a Rally work item (user story or defect). It talks to the GitHub REST API directly, so the GitHub CLI is not required.

It reads the work-item number from your current branch name, looks it up through the Rally API, and creates the PR against the repository's default branch with:

- **Title:** `US123456 - <Rally item name> - <your optional suffix>`
- **Body:** a link to the Rally item and its name

## Requirements

- Node.js 18+ (uses the built-in `fetch`)
- A Rally API key
- A GitHub personal access token that can create pull requests (fine-grained: *Pull requests: Read and write* on the repository; classic: `repo`)

## Install

```sh
make up    # npm install + npm link, which puts the `rally-pr` command on your PATH
```

Set both tokens in your shell profile (`~/.zshrc` or `~/.bashrc`), or in a `.env` file in the directory you run it from (never commit it):

```sh
export RALLY_API_KEY=your_rally_api_key
export GITHUB_TOKEN=your_github_token
```

Optional: `GITHUB_API_URL` points the tool at a GitHub Enterprise server (default `https://api.github.com`).

## Usage

Name your branch after the Rally item:

| Item | Branch name |
| --- | --- |
| User story `US123456` | `feature/US123456` |
| Defect `DE123456` | `bugfix/DE123456` |

From inside the repository, run:

```sh
rally-pr
```

Enter an optional title suffix when prompted. The current branch must already be pushed to `origin`; the PR targets the repository's default branch and its URL is printed when done.

## License

ISC. See [LICENSE](LICENSE).
