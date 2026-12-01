/**
 * Centralized command metadata.
 * Each entry defines the name, description, arguments, and examples
 * used to build Commander help text in index.js.
 */
export const COMMANDS = {
  link: {
    usage: "link",
    description: "Fetch a Rally item and print a Markdown link with its name.",
    arguments: [
      { name: "<id>", description: "Rally formatted ID — US##### for stories, DE##### for defects" },
    ],
    examples: [
      "$ rally-pr link US12345",
      "$ rally-pr link DE6789",
    ],
    output: [
      "[US12345](https://rally1.rallydev.com/#/?detail=/userstory/123456789&fdp=true): My Story Name",
      "[DE6789](https://rally1.rallydev.com/#/?detail=/defect/987654321&fdp=true): Some Defect",
    ],
  },

  search: {
    usage: "search",
    description:
      "Search Rally artifacts (stories, features, epics, defects) by name.",
    arguments: [
      { name: "<term...>", description: "One or more keywords to search for" },
    ],
    options: [
      {
        flags: "-t, --type <type>",
        description:
          "Artifact type to search: us|story, de|defect, fe|feature, ep|epic, all (default: all)",
        defaultValue: "all",
      },
      {
        flags: "-l, --limit <n>",
        description: "Maximum results to return (default: 20)",
        defaultValue: "20",
      },
      {
        flags: "-d, --description",
        description: "Also search in Description (slower)",
        defaultValue: false,
      },
    ],
    examples: [
      "$ rally-pr search login bug",
      "$ rally-pr search --type us \"checkout flow\"",
      "$ rally-pr search -t defect -l 50 timeout",
    ],
    output: [
      "[US12345](https://...): Improve login flow",
      "[DE6789](https://...): Login button unresponsive",
    ],
  },

  copy: {
    usage: "copy",
    description: "Print the open PR URL for the current branch and the Rally Markdown link.",
    arguments: [],
    examples: [
      "$ rally-pr copy",
      "$ rally-pr copy --card US12345",
    ],
    output: [
      "PR: https://github.com/org/repo/pull/42",
      "[US12345](https://...): My Story",
    ],
  },
};

/**
 * Build the afterHelp block string from examples and output arrays.
 */
export function buildHelpText({ examples = [], output = [] }) {
  const lines = [];
  if (examples.length) {
    lines.push("", "Examples:");
    examples.forEach((e) => lines.push(`  ${e}`));
  }
  if (output.length) {
    lines.push("", "Output:");
    output.forEach((o) => lines.push(`  ${o}`));
  }
  return lines.join("\n");
}
