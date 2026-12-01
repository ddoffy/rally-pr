# rally-pr

A small Node.js CLI that opens a GitHub pull request with the title and body filled in from a Rally work item (user story or defect).

It reads the work-item number from your current branch name, looks it up through the Rally API, and runs `gh pr create` with:

- **Title:** `US123456 - <Rally item name> - <your optional suffix>`
- **Body:** a link to the Rally item and its name

## Requirements

- Node.js 18+
- [GitHub CLI](https://cli.github.com/) (`gh`), authenticated
- A Rally API key

## Install

```sh
make mac      # macOS with Homebrew: npm install + npm link, installs and authenticates gh
make debian   # Debian/Ubuntu: same, using apt
```

If you already have `gh`, `make up` alone installs dependencies and links the `rally-pr` command.

Set your Rally API key in your shell profile (`~/.zshrc` or `~/.bashrc`):

```sh
export RALLY_API_KEY=your_api_key
```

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

Enter an optional title suffix when prompted. The PR is created on the current branch.

## License

ISC, as declared in `package.json`.
