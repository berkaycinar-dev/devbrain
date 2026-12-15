// Oturum kartları (Session/Last-Session.md): ayrıştırma ve arşivleme.
//   node scripts/cards.mjs durum              kart sayısı, uzun kartlar (salt okunur)
//   node scripts/cards.mjs arsivle [--dry]    son CARDS_KEEP kart dışındakileri 90-Archive/Sessions.md en üstüne taşır
// brain skill'inin oturum kapanışı `arsivle`yi çağırır; audit.mjs yalnızca raporlar.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { CARDS_KEEP, CARD_MAX_CHARS } from "./config.mjs";
import { ROOT } from "./init.mjs";

export const LAST_SESSION_REL = "Session/Last-Session.md";
export const ARCHIVE_REL = "90-Archive/Sessions.md";
const MARK = "<!-- KARTLAR -->";

// Metni kart öncesi (başlık, açıklama, işaret) ve kartlara ayırır. Kart "## " ile başlar.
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

// Saf fonksiyon: yeni Last-Session ve arşiv metnini döndürür.
export function archiveCards(lastText, archiveText, keep = CARDS_KEEP) {
  const { head, cards } = splitCards(lastText);
  if (cards.length <= keep) return { moved: [], last: lastText, archive: archiveText };
  const stay = cards.slice(0, keep);
  const move = cards.slice(keep);
  const last = head.trimEnd() + "\n" + stay.join("\n\n") + "\n";
  const block = move.join("\n\n");
  let archive;
  if (!archiveText || !archiveText.trim()) {
    archive = `# Arşivlenen oturum kartları\n\n${MARK}\n${block}\n`;
  } else {
    const a = archiveText.replace(/\r\n/g, "\n");
    if (a.includes(MARK)) archive = a.replace(MARK, `${MARK}\n${block}\n`);
    else {
      // İşaret yoksa ilk kartın (ya da dosya sonunun) önüne: en yeni en üstte.
      const j = a.search(/^## /m);
      archive = j < 0 ? a.trimEnd() + "\n\n" + block + "\n" : a.slice(0, j) + block + "\n\n" + a.slice(j);
    }
  }
  return { moved: move.map(cardTitle), last, archive };
}

function cli() {
  const [cmd] = process.argv.slice(2);
  const lastPath = join(ROOT, LAST_SESSION_REL);
  const archPath = join(ROOT, ARCHIVE_REL);
  const last = existsSync(lastPath) ? readFileSync(lastPath, "utf8") : "";
  if (cmd === "durum") {
    console.log(JSON.stringify(cardReport(last), null, 2));
  } else if (cmd === "arsivle") {
    const arch = existsSync(archPath) ? readFileSync(archPath, "utf8") : "";
    const r = archiveCards(last, arch);
    if (!r.moved.length) return console.log(`Arşivlenecek kart yok (${CARDS_KEEP} ya da daha az).`);
    if (!process.argv.includes("--dry")) {
      mkdirSync(dirname(archPath), { recursive: true });
      writeFileSync(archPath, r.archive, "utf8");
      writeFileSync(lastPath, r.last, "utf8");
    }
    console.log(`${process.argv.includes("--dry") ? "(deneme) " : ""}${ARCHIVE_REL}'ye taşındı: ${r.moved.length} kart\n- ${r.moved.join("\n- ")}`);
  } else {
    console.log("komutlar: durum · arsivle [--dry]");
    process.exit(1);
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) cli();
