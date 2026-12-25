import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { archiveCards, cardReport, splitCards } from "../scripts/cards.mjs";
import { CARDS_KEEP, CARD_MAX_CHARS } from "../scripts/config.mjs";
import { makeVault, run } from "./helpers.mjs";

const last = (n, body = "- Yapılan: x") =>
  "# Son Oturum\n\n<!-- KARTLAR -->\n" + Array.from({ length: n }, (_, i) => `## 2026-01-${String(20 - i).padStart(2, "0")} 10:00 · p · k${i}\n${body}\n`).join("\n");

test("card report: one setting for the limit, cards after the 5th go to the archive", () => {
  assert.equal(cardReport(last(CARDS_KEEP)).toArchive.length, 0);
  const r = cardReport(last(CARDS_KEEP + 3));
  assert.equal(r.count, CARDS_KEEP + 3);
  assert.deepEqual(r.toArchive, ["2026-01-15 10:00 · p · k5", "2026-01-14 10:00 · p · k6", "2026-01-13 10:00 · p · k7"]);
  const long = cardReport(last(1, "- Yapılan: " + "a".repeat(CARD_MAX_CHARS)));
  assert.equal(long.long.length, 1);
  assert.equal(long.long[0].max, CARD_MAX_CHARS);
});

test("archiving: the surplus goes on top of the archive, order is kept", () => {
  const arch = "# Arşivlenen oturum kartları\n\n## 2025-12-01 10:00 · eski · e\n- Yapılan: e\n";
  const r = archiveCards(last(7), arch);
  assert.equal(r.moved.length, 2);
  assert.equal(splitCards(r.last).cards.length, CARDS_KEEP);
  const titles = splitCards(r.archive).cards.map((c) => c.split("\n")[0]);
  assert.deepEqual(titles, ["## 2026-01-15 10:00 · p · k5", "## 2026-01-14 10:00 · p · k6", "## 2025-12-01 10:00 · eski · e"]);
  assert.ok(r.last.includes("<!-- KARTLAR -->"));
  // The archive is created if missing; with few cards nothing changes.
  assert.match(archiveCards(last(6), "").archive, /^# Archived session cards\n\n<!-- CARDS -->/);
  assert.equal(archiveCards(last(3), arch).moved.length, 0);
});

test("cards.mjs arsivle (older command name, Turkish vault) writes the files, --dry does not", () => {
  const root = makeVault({ "Session/Last-Session.md": last(8) });
  const dry = run("scripts/cards.mjs", { root, args: ["arsivle", "--dry"] });
  assert.match(dry.stdout, /\(deneme\)/);
  assert.equal(splitCards(readFileSync(join(root, "Session/Last-Session.md"), "utf8")).cards.length, 8);
  const r = run("scripts/cards.mjs", { root, args: ["arsivle"] });
  assert.equal(r.code, 0, r.stderr);
  assert.equal(splitCards(readFileSync(join(root, "Session/Last-Session.md"), "utf8")).cards.length, CARDS_KEEP);
  assert.equal(splitCards(readFileSync(join(root, "90-Archive/Sessions.md"), "utf8")).cards.length, 3);
});
