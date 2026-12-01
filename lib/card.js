// Pure helpers: no network, no I/O. Everything here is unit-tested.

export const ITEM_TYPES = {
  us: { type: "hierarchicalrequirement", urlType: "userstory", aliases: ["us", "story", "userstory"] },
  de: { type: "defect", urlType: "defect", aliases: ["de", "defect"] },
  fe: { type: "portfolioitem/feature", urlType: "portfolioitem/feature", aliases: ["fe", "feature"] },
  ep: { type: "portfolioitem/epic", urlType: "portfolioitem/epic", aliases: ["ep", "epic"] },
};

/** Resolve a user-supplied type name ("us", "story", "defect"...) to a Rally type entry. */
export function resolveType(name) {
  const key = String(name).toLowerCase();
  return Object.values(ITEM_TYPES).find((t) => t.aliases.includes(key));
}

const CARD_ID = /^(US|DE)\d+$/;

/** "us123" -> "US123". Throws when the id is not a user story or defect. */
export function normalizeCardId(id) {
  const card = String(id).trim().toUpperCase();
  if (!CARD_ID.test(card)) {
    throw new Error(`"${id}" is not a valid card id. Expected US123456 or DE123456.`);
  }
  return card;
}

/** Rally entry (type + urlType) for a normalized US/DE id. */
export function entryForCard(card) {
  return card.startsWith("DE") ? ITEM_TYPES.de : ITEM_TYPES.us;
}

/**
 * Find a card id in a branch name.
 * feature/US123 -> US123, bugfix/DE9-fix-login -> DE9, US55-quick -> US55, main -> null
 */
export function cardFromBranch(branch) {
  const m = String(branch).match(/(?:^|\/)((?:US|DE)\d+)(?=$|[-_/])/i);
  return m ? m[1].toUpperCase() : null;
}

/** Markdown link to a Rally item: [US123](https://rally1.../userstory/42&fdp=true): Name */
export function rallyLink({ server, formattedId, objectId, name }, entry) {
  const href = `${server}/#/?detail=/${entry.urlType}/${objectId}&fdp=true`;
  return `[${formattedId}](${href}): ${name}`;
}

export function buildTitle(card, name, suffix) {
  const base = `${card} - ${name}`;
  return suffix ? `${base} - ${suffix}` : base;
}

/** "alice, bob,,carol " -> ["alice","bob","carol"] */
export function parseReviewers(value) {
  return String(value ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}
