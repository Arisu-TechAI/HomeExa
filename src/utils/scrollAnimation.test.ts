import assert from "node:assert/strict";
import test from "node:test";
import { splitHeadlineWords } from "./scrollAnimation";

test("splitHeadlineWords splits standard headlines cleanly", () => {
  assert.deepEqual(splitHeadlineWords("Smart Solutions for Every Home"), [
    "Smart",
    "Solutions",
    "for",
    "Every",
    "Home",
  ]);
});

test("splitHeadlineWords trims extra whitespace and collapses gaps", () => {
  assert.deepEqual(splitHeadlineWords("  Katalog   Layanan  Rumah   Tangga  "), [
    "Katalog",
    "Layanan",
    "Rumah",
    "Tangga",
  ]);
});

test("splitHeadlineWords returns empty array for blank strings", () => {
  assert.deepEqual(splitHeadlineWords("   "), []);
});
