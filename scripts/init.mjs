// Creates the personal starter files. Never touches a file you have edited.
//   node scripts/init.mjs                create missing or blank (0 byte) files (the SessionStart hook also does this every session)
//   node scripts/init.mjs --lang <lang>  set the vault language (en, tr, …) and rewrite untouched starter files in it
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { LOCALES, ROOT, msg, normalizeLang } from "./i18n.mjs";

export { ROOT };
const PROFILE = "10-Me/Profile.md";

export function ensureStarter() {
  const created = [];
  for (const [rel, body] of Object.entries(msg().starter)) {
    const p = join(ROOT, rel);
    if (existsSync(p) && statSync(p).size) continue;
    mkdirSync(dirname(p), { recursive: true });
    writeFileSync(p, body, "utf8");
    created.push(rel);
  }
  return created;
}

// Puts `lang: <code>` in the frontmatter, leaving the rest of the text as it is.
export function withLang(text, code) {
  const t = text.replace(/\r\n/g, "\n");
  const fm = t.match(/^---\n([\s\S]*?)\n---/);
  if (!fm) return `---\nlang: ${code}\n---\n${t}`;
  const body = /^lang:.*$/m.test(fm[1]) ? fm[1].replace(/^lang:.*$/m, `lang: ${code}`) : `${fm[1]}\nlang: ${code}`;
  return `---\n${body}\n---${t.slice(fm[0].length)}`;
}

// A file counts as untouched only if it is identical to a starter file of some language.
export function setLang(value) {
  const code = normalizeLang(value);
  if (!code) throw new Error(msg().cli.badLang(value ?? "", Object.keys(LOCALES).join(", ")));
  const kept = [];
  for (const [rel, body] of Object.entries(LOCALES[code].starter)) {
    const p = join(ROOT, rel);
    if (existsSync(p)) {
      const current = readFileSync(p, "utf8").replace(/\r\n/g, "\n");
      if (current === body) continue;
      if (!Object.values(LOCALES).some((l) => l.starter[rel] === current)) {
        if (rel === PROFILE) writeFileSync(p, withLang(current, code), "utf8");
        kept.push(rel);
        continue;
      }
    }
    mkdirSync(dirname(p), { recursive: true });
    writeFileSync(p, body, "utf8");
  }
  return { code, kept };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const i = process.argv.indexOf("--lang");
  try {
    if (i > 0) {
      const { kept } = setLang(process.argv[i + 1]);
      console.log(msg().cli.initLang(msg().name));
      if (kept.length) console.log(`${msg().cli.initKept}:\n- ${kept.join("\n- ")}`);
    } else {
      const c = ensureStarter();
      console.log(c.length ? `${msg().cli.initCreated}:\n- ${c.join("\n- ")}` : msg().cli.initNothing);
    }
  } catch (e) {
    console.error(`${msg().cli.error}: ${e.message}`);
    process.exit(1);
  }
}
