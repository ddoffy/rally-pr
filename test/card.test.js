import test from "node:test";
import assert from "node:assert/strict";
import {
  normalizeCardId, cardFromBranch, entryForCard, resolveType, rallyLink, buildTitle, parseReviewers,
} from "../lib/card.js";

test("normalizeCardId trims, uppercases and validates", () => {
  assert.equal(normalizeCardId(" us123 "), "US123");
  assert.equal(normalizeCardId("de9"), "DE9");
  assert.throws(() => normalizeCardId("TA1"), /not a valid card id/);
  assert.throws(() => normalizeCardId("US"), /not a valid card id/);
});

test("cardFromBranch finds the card in common branch shapes", () => {
  assert.equal(cardFromBranch("feature/US123456"), "US123456");
  assert.equal(cardFromBranch("bugfix/de9-fix-login"), "DE9");
  assert.equal(cardFromBranch("US55-quick"), "US55");
  assert.equal(cardFromBranch("team/feature/US7/part"), "US7");
  assert.equal(cardFromBranch("main"), null);
  assert.equal(cardFromBranch("feature/USER123"), null);
});

test("entryForCard and resolveType map to Rally types", () => {
  assert.equal(entryForCard("DE1").type, "defect");
  assert.equal(entryForCard("US1").type, "hierarchicalrequirement");
  assert.equal(resolveType("Story").urlType, "userstory");
  assert.equal(resolveType("epic").type, "portfolioitem/epic");
  assert.equal(resolveType("nope"), undefined);
});

test("rallyLink and buildTitle", () => {
  const link = rallyLink(
    { server: "https://rally.example", formattedId: "US1", objectId: 42, name: "Do it" },
    entryForCard("US1")
  );
  assert.equal(link, "[US1](https://rally.example/#/?detail=/userstory/42&fdp=true): Do it");
  assert.equal(buildTitle("US1", "Do it"), "US1 - Do it");
  assert.equal(buildTitle("US1", "Do it", "part 2"), "US1 - Do it - part 2");
});

test("parseReviewers", () => {
  assert.deepEqual(parseReviewers(" alice, bob,,carol "), ["alice", "bob", "carol"]);
  assert.deepEqual(parseReviewers(undefined), []);
});
