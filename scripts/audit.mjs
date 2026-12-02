// Beynin salt okunur denetimi: hiçbir dosyaya yazmaz.
//   node scripts/audit.mjs [--json] [--days N]
// Mekanik bulguları çıkarır (eski/tarihsiz açık konu, kırık bağlantı, kural biçimi,
// kart boyutu, proje yolu). Anlamı ve doğruluğu brain-audit skill'i değerlendirir.
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { ROOT } from "./init.mjs";
import { ozet, projeler } from "./project.mjs";

const read = (rel) => {
  const p = join(ROOT, rel);
  return existsSync(p) ? readFileSync(p, "utf8").replace(/\r\n/g, "\n") : null;
};
const daysSince = (iso) => Math.floor((Date.now() - new Date(iso + "T00:00:00").getTime()) / 864e5);

// "- 2026-12-02 · pilates-site: konu — sonraki: adım"
export function openTopics() {
  const t = read("Session/Open-Topics.md");
  if (!t) return [];
  const m = t.match(/^## Açık\n([\s\S]*?)(?=^## |(?![\s\S]))/m);
  if (!m) return [];
  return m[1]
    .split("\n")
    .filter((l) => l.startsWith("- "))
    .map((l) => {
      const d = l.match(/^- (\d{4}-\d{2}-\d{2})\b/);
      const p = l.match(/^- (?:\d{4}-\d{2}-\d{2} · )?([a-z0-9-]+):/);
      return { line: l.slice(2), date: d?.[1] ?? null, age: d ? daysSince(d[1]) : null, project: p?.[1] ?? null };
    });
}

function mdFiles(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) mdFiles(p, out);
    else if (e.name.endsWith(".md")) out.push(p);
  }
  return out;
}

// Obsidian gibi çözer: yol sonu eşleşen herhangi bir .md, büyük/küçük harf duyarsız.
function brokenLinks() {
  const dirs = ["10-Me", "20-Stack", "30-Projects", "40-Patterns", "50-Playbook", "60-Lessons", "Session"];
  const files = dirs.flatMap((d) => mdFiles(join(ROOT, d)));
  const all = mdFiles(ROOT).map((p) => relative(ROOT, p).replace(/\\/g, "/").toLowerCase());
  const found = [];
  for (const f of files) {
    if (f.endsWith("README.md")) continue;
    const text = readFileSync(f, "utf8").replace(/```[\s\S]*?```/g, "").replace(/`[^`\n]*`/g, "");
    for (const m of text.matchAll(/\[\[([^\]|#]+)(?:[#|][^\]]*)?\]\]/g)) {
      const target = m[1].trim().toLowerCase();
      if (target.includes("...") || target.startsWith("<")) continue;
      const hit = all.some((a) => a === `${target}.md` || a.endsWith(`/${target}.md`));
      if (!hit) found.push({ file: relative(ROOT, f).replace(/\\/g, "/"), link: m[1].trim() });
    }
  }
  return found;
}

function ruleFindings(rel) {
  const t = read(rel);
  if (!t) return [];
  return t
    .replace(/<!--[\s\S]*?-->/g, "")
    .split("\n")
    .filter((l) => l.startsWith("- "))
    .flatMap((l) => {
      const issues = [];
      if (!/^- \d{4}-\d{2}-\d{2}:/.test(l)) issues.push("tarih yok");
      if (!/— neden:/.test(l)) issues.push("neden yok");
      if (l.length > 300) issues.push(`${l.length} karakter, ayrıntı Rules-Detail.md'ye`);
      return issues.length ? [{ file: rel, rule: l.slice(2, 90), issues }] : [];
    });
}

function sessionCards() {
  const t = read("Session/Last-Session.md");
  if (!t) return { count: 0, long: [] };
  const cards = t.split(/^## /m).slice(1);
  return {
    count: cards.length,
    long: cards.filter((c) => c.length > 1100).map((c) => ({ title: c.split("\n")[0], chars: c.length })),
  };
}

function projectFindings() {
  const idx = (read("30-Projects/_Index.md") ?? "").replace(/`[^`\n]*`/g, "");
  const listed = new Set([...idx.matchAll(/\[\[([^/\]|]+)\/Project/g)].map((m) => m[1]));
  const out = [];
  const ps = projeler();
  for (const p of ps) {
    if (!listed.has(p.slug)) out.push({ slug: p.slug, issue: "_Index.md'de yok" });
    for (const y of p.yollar) if (!existsSync(y)) out.push({ slug: p.slug, issue: `yol yok: ${y}` });
  }
  for (const s of listed) if (!ps.some((p) => p.slug === s)) out.push({ slug: s, issue: "listede var, Project.md yok" });
  return out;
}

export function audit({ days = 7 } = {}) {
  const slugs = new Map(projeler().map((p) => [p.slug, p]));
  const topics = openTopics().map((t) => {
    const p = t.project && slugs.get(t.project);
    return { ...t, repo: p?.yollar[0] ? ozet(p.yollar[0]) : null };
  });
  const stateDir = join(ROOT, ".claude", "state");
  const debts = existsSync(stateDir) ? readdirSync(stateDir).filter((n) => n.startsWith("debt-")).length : 0;
  return {
    topics: {
      undated: topics.filter((t) => !t.date),
      stale: topics.filter((t) => t.age !== null && t.age >= days),
      withRepo: topics.filter((t) => t.repo),
    },
    links: brokenLinks(),
    rules: [...ruleFindings("10-Me/Rules.md")],
    cards: sessionCards(),
    projects: projectFindings(),
    debts,
  };
}

function human(r, days) {
  const L = [];
  const sec = (title, items, fmt) => {
    L.push(`\n${title}: ${items.length ? items.length : "temiz"}`);
    for (const i of items) L.push(`  - ${fmt(i)}`);
  };
  sec("Tarihsiz açık konu", r.topics.undated, (t) => t.line);
  sec(`${days}+ gündür güncellenmeyen açık konu`, r.topics.stale, (t) => `${t.age} gün · ${t.line}`);
  sec("Projeye bağlı açık konu (repo durumu)", r.topics.withRepo, (t) => `${t.project} · ${t.repo}`);
  sec("Kırık bağlantı", r.links, (l) => `${l.file} → [[${l.link}]]`);
  sec("Kural biçimi", r.rules, (x) => `${x.rule}… (${x.issues.join(", ")})`);
  sec("Uzun oturum kartı", r.cards.long, (c) => `${c.title} (${c.chars} karakter)`);
  if (r.cards.count > 5) L.push(`  - ${r.cards.count} kart var, 5'ten fazlası 90-Archive/Sessions.md'ye`);
  sec("Proje kaydı", r.projects, (p) => `${p.slug}: ${p.issue}`);
  if (r.debts) L.push(`\nKartsız kapanmış oturum: ${r.debts}`);
  return L.join("\n").trim();
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const i = process.argv.indexOf("--days");
  const days = i > 0 ? Number(process.argv[i + 1]) || 7 : 7;
  const r = audit({ days });
  console.log(process.argv.includes("--json") ? JSON.stringify(r, null, 2) : human(r, days));
}
