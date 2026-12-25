// Session cards (Session/Last-Session.md): parsing and archiving.
//   node scripts/cards.mjs status             card count, long cards (read-only)
//   node scripts/cards.mjs archive [--dry]    moves all but the latest CARDS_KEEP cards to the top of 90-Archive/Sessions.md
// The brain skill calls `archive` when a session is closed; audit.mjs only reports.
// The old Turkish command names (durum, arsivle) still work.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { CARDS_KEEP, CARD_MAX_CHARS } from "./config.mjs";
import { RE, ROOT, msg } from "./i18n.mjs";

export const LAST_SESSION_REL = "Session/Last-Session.md";
export const ARCHIVE_REL = "90-Archive/Sessions.md";

// Splits the text into the part before the cards (title, note, marker) and the cards. A card starts with "## ".
export function splitCards(text) {
  const t = (text ?? "").replace(/\r\n/g, "\n");
  const i = t.search(/^## /m);
  if (i < 0) return { head: t, cards: [] };
  const cards = t
    .slice(i)
    .split(/^(?=## )/m)
    .map((c) => c.trimEnd())
    .filter(Boolean);
  return { head: t.slice(0, i), cards };
}

export function cardTitle(card) {
  return card.split("\n")[0].replace(/^## /, "").trim();
}

export function cardReport(text, { keep = CARDS_KEEP, max = CARD_MAX_CHARS } = {}) {
  const { cards } = splitCards(text);
  return {
    count: cards.length,
    keep,
    toArchive: cards.slice(keep).map(cardTitle),
    long: cards.filter((c) => c.length > max).map((c) => ({ title: cardTitle(c), chars: c.length, max })),
  };
}

// Pure function: returns the new Last-Session and archive texts.
export function archiveCards(lastText, archiveText, keep = CARDS_KEEP) {
  const { head, cards } = splitCards(lastText);
  if (cards.length <= keep) return { moved: [], last: lastText, archive: archiveText };
  const stay = cards.slice(0, keep);
  const move = cards.slice(keep);
  const last = head.trimEnd() + "\n" + stay.join("\n\n") + "\n";
  const block = move.join("\n\n");
  let archive;
  if (!archiveText || !archiveText.trim()) {
    const m = msg();
    archive = `# ${m.cli.cardsArchiveTitle}\n\n<!-- ${m.terms.cardsMark} -->\n${block}\n`;
  } else {
    const a = archiveText.replace(/\r\n/g, "\n");
    const mark = a.match(RE.cardsMark)?.[0];
    if (mark) archive = a.replace(mark, () => `${mark}\n${block}\n`);
    else {
      // No marker: put them before the first card (or at the end of the file), newest on top.
      const j = a.search(/^## /m);
      archive = j < 0 ? a.trimEnd() + "\n\n" + block + "\n" : a.slice(0, j) + block + "\n\n" + a.slice(j);
    }
  }
  return { moved: move.map(cardTitle), last, archive };
}

function cli() {
  const [cmd] = process.argv.slice(2);
  const dry = process.argv.includes("--dry");
  const t = msg().cli;
  const lastPath = join(ROOT, LAST_SESSION_REL);
  const archPath = join(ROOT, ARCHIVE_REL);
  const last = existsSync(lastPath) ? readFileSync(lastPath, "utf8") : "";
  if (cmd === "status" || cmd === "durum") {
    console.log(JSON.stringify(cardReport(last), null, 2));
  } else if (cmd === "archive" || cmd === "arsivle") {
    const arch = existsSync(archPath) ? readFileSync(archPath, "utf8") : "";
    const r = archiveCards(last, arch);
    if (!r.moved.length) return console.log(t.cardsNone(CARDS_KEEP));
    if (!dry) {
      mkdirSync(dirname(archPath), { recursive: true });
      writeFileSync(archPath, r.archive, "utf8");
      writeFileSync(lastPath, r.last, "utf8");
    }
    console.log(`${dry ? `${t.dry} ` : ""}${t.cardsMoved(ARCHIVE_REL, r.moved.length)}\n- ${r.moved.join("\n- ")}`);
  } else {
    console.log(`${t.commands}: status · archive [--dry]`);
    process.exit(1);
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) cli();
