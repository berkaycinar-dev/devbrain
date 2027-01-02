// Vault language. All system text lives in scripts/locales/<lang>.mjs; nothing else needs translating.
//   To add a language: copy locales/en.mjs, translate the values, register it in LOCALES below, run `npm test`.
//
// The language is the `lang:` line in 10-Me/Profile.md (set with `node scripts/init.mjs --lang <lang>`).
// It decides what the scripts print and what starter files look like. Reading is language-independent:
// headings and markers of every registered language are recognised, so a mixed vault still works.
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import en from "./locales/en.mjs";
import tr from "./locales/tr.mjs";

export const LOCALES = { en, tr };
export const DEFAULT_LANG = "en";

// DEVBRAIN_ROOT is for tests only (a temporary fixture vault); normally the folder above scripts/.
export const ROOT = process.env.DEVBRAIN_ROOT ? resolve(process.env.DEVBRAIN_ROOT) : join(dirname(fileURLToPath(import.meta.url)), "..");

// "tr", "TR", "tr-TR" → "tr"; unknown → null
export function normalizeLang(v) {
  const code = String(v ?? "").trim().replace(/^["']|["']$/g, "").toLowerCase().split(/[-_]/)[0];
  return Object.hasOwn(LOCALES, code) ? code : null;
}

const DETECT_FILES = ["10-Me/Profile.md", "10-Me/Rules.md", "Session/Open-Topics.md", "Session/Last-Session.md"];

export function vaultLang(root = ROOT) {
  const read = (rel) => {
    const p = join(root, rel);
    return existsSync(p) ? readFileSync(p, "utf8").replace(/\r\n/g, "\n") : "";
  };
  const fm = read("10-Me/Profile.md").match(/^---\n([\s\S]*?)\n---/)?.[1] ?? "";
  const set = normalizeLang(fm.match(/^lang:\s*(\S+)/m)?.[1]);
  if (set) return set;
  // Vaults created before `lang:` existed are recognised by their headings.
  for (const rel of DETECT_FILES) {
    const text = read(rel);
    for (const [code, l] of Object.entries(LOCALES)) if (l.detect?.test(text)) return code;
  }
  return DEFAULT_LANG;
}

// Texts in the vault's language: msg().cli.linked(...). DEVBRAIN_LANG overrides it (used by the tests).
export const msg = () => LOCALES[normalizeLang(process.env.DEVBRAIN_LANG) ?? vaultLang()];

// ── Words recognised in vault files, from every language ─────
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
const all = (pick) => [...new Set(Object.values(LOCALES).flatMap((l) => pick(l.terms)))];
const alt = (pick) => `(?:${all(pick).map(esc).join("|")})`;

// "## <heading>" up to the next "## ", for any of the given headings; the body is group 1.
const sectionRE = (headings) => new RegExp(`^## (?:${headings.map(esc).join("|")})(?=\\s|$)[^\\n]*\\n([\\s\\S]*?)(?=^## |(?![\\s\\S]))`, "m");
export const section = (text, ...headings) => text.match(sectionRE(headings))?.[1] ?? "";
export const rulesSectionOf = (text) => section(text, ...all((t) => t.rules));
export const lessonsSectionOf = (text) => section(text, ...all((t) => t.lessons));

// Frontmatter: KEYS.path = ["path", "yol"]; field(fm, "path") reads whichever the file uses.
export const KEYS = Object.fromEntries(Object.keys(en.terms.keys).map((k) => [k, all((t) => t.keys[k])]));
export function frontmatter(text) {
  const m = text.match(/^---\n([\s\S]*?)\n---(?=\n|$)/);
  const fm = {};
  if (m) for (const line of m[1].split("\n")) {
    const i = line.indexOf(":");
    if (i > 0) fm[line.slice(0, i).trim()] = line.slice(i + 1).trim().replace(/^(["'])(.*)\1$/, "$2");
  }
  return fm;
}
export const field = (fm, key) => KEYS[key].map((k) => fm[k]).find(Boolean) ?? "";
export const isValue = (value, key) => KEYS[key].includes(value.split(/[\s(|,]/)[0].replace(/İ/g, "i").toLowerCase());

export const RE = {
  empty: /^(?:status:\s*empty|durum:\s*bos)\b/m,
  whyTail: new RegExp(`\\s+—\\s+${alt((t) => t.why)}:.*$`),
  detailRef: new RegExp(`\\s*\\(${alt((t) => t.detail)}:[^)]*\\)`, "g"),
  detailAnchor: new RegExp(`\\(${alt((t) => t.detail)}:\\s*[^)#]*#([^)\\s]+)\\)`, "g"),
  stated: new RegExp(`\\s*\\(${alt((t) => [t.stated, t.imported])}[^)]*\\)`, "g"),
  profileLine: new RegExp(`^- ${alt((t) => t.profile)}(?: \\([^)]*\\))?:`),
  languageLine: new RegExp(`^- ${alt((t) => t.language)}(?: \\([^)\\n]*\\))?:[ \\t]*(\\S.*)$`, "m"),
  openSection: sectionRE(all((t) => t.open)),
  repeated: new RegExp(`\\((?:${all((t) => t.repeated).join("|")}): \\d{4}-`),
  // "project: <slug>" and "project: none" in an agent prompt
  projectName: new RegExp(`(?:^|\\s)${alt((t) => t.keys.project)}:\\s*\`?([a-z0-9][a-z0-9._-]*)`, "gi"),
  noProject: new RegExp(`(?:^|\\s)${alt((t) => t.keys.project)}:\\s*\`?${alt((t) => t.keys.none)}\\b`, "i"),
  cardLine: new RegExp(`^- ${alt((t) => t.card)}:`),
  cardsMark: new RegExp(`<!-- ${alt((t) => t.cardsMark)} -->`),
};
export const GENERAL = new Set(all((t) => t.general));

const plain = (s) => s.toLowerCase().replace(/ı/g, "i").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, "-");
const STATUS_ALIASES = new Map(
  Object.values(LOCALES).flatMap((l) => Object.entries(l.terms.topicStatus).map(([canonical, word]) => [plain(word), canonical]))
);
// "[hatırlatma-yok]" / "no-reminder" → "no-reminder"; unknown → null
export const topicStatusOf = (word) => STATUS_ALIASES.get(plain(word.trim())) ?? null;
