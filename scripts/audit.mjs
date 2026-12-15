// Beynin salt okunur denetimi: hiçbir dosyaya yazmaz.
//   node scripts/audit.mjs [--json] [--days N]
// Mekanik bulguları çıkarır (eski/tarihsiz açık konu, kırık bağlantı, kural biçimi,
// kart boyutu ve sayısı, proje yolu ve git durumu). Anlamı ve doğruluğu brain-audit skill'i değerlendirir.
// Sınırlar scripts/config.mjs'den gelir.
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { cardReport } from "./cards.mjs";
import { RULE_MAX_CHARS, RULE_TEXT_MAX_CHARS, TOPIC_STALE_DAYS, TOPIC_STATUSES } from "./config.mjs";
import { ROOT } from "./init.mjs";
import { gitDurum, ozet, projeler } from "./project.mjs";

const read = (rel) => {
  const p = join(ROOT, rel);
  return existsSync(p) ? readFileSync(p, "utf8").replace(/\r\n/g, "\n") : null;
};
const daysSince = (iso) => Math.floor((Date.now() - new Date(iso + "T00:00:00").getTime()) / 864e5);

// Durum etiketi: satır sonunda [bekliyor] | [yanit] | [hatirlatma-yok] (Türkçe harfli yazım da kabul).
// Etiketsiz eski satırlarda "hatırlatma yapma / hatırlatılmaz" ifadesi hatirlatma-yok sayılır (geriye uyum).
const ascii = (s) => s.toLowerCase().replace(/ı/g, "i").replace(/ş/g, "s").replace(/ğ/g, "g").replace(/ü/g, "u").replace(/ö/g, "o").replace(/ç/g, "c");
export function topicStatus(line) {
  const m = line.match(/\[([^\]]+)\]\s*$/);
  if (m) {
    const s = ascii(m[1].trim()).replace(/\s+/g, "-");
    if (TOPIC_STATUSES.includes(s)) return { status: s, explicit: true };
  }
  if (/hat[ıi]rlatma yapma|hat[ıi]rlat[ıi]lmaz|hat[ıi]rlatma yok/i.test(line)) return { status: "hatirlatma-yok", explicit: false };
  return { status: "bekliyor", explicit: false };
}

// Proje etiketi: "my-app", alt proje "web/admin", birden çok "a + b". İlk slug repo eşleşmesi için kullanılır.
const PROJECT_RE = /^- (?:\d{4}-\d{2}-\d{2} · )?([a-z0-9][a-z0-9._-]*(?:\/[a-z0-9._-]+)*(?: \+ [a-z0-9][a-z0-9._/-]*)*):/i;

// "- YYYY-MM-DD · my-app: konu — sonraki: adım [durum]". Dosya yoksa, bozuksa ya da Açık bölümü yoksa [].
export function parseOpenTopics(text) {
  if (!text) return [];
  const t = text.replace(/\r\n/g, "\n");
  const m = t.match(/^## Açık[^\n]*\n([\s\S]*?)(?=^## |(?![\s\S]))/m);
  if (!m) return [];
  return m[1]
    .split("\n")
    .filter((l) => l.startsWith("- "))
    .map((l) => {
      const d = l.match(/^- (\d{4}-\d{2}-\d{2})\b/);
      const p = l.match(PROJECT_RE);
      const project = p?.[1]?.toLowerCase() ?? null;
      const slug = project ? project.split(/ \+ /)[0].split("/")[0] : null;
      const { status, explicit } = topicStatus(l);
      return {
        line: l.slice(2),
        date: d?.[1] ?? null,
        age: d ? daysSince(d[1]) : null,
        project,
        slug: slug === "genel" ? null : slug,
        status,
        statusExplicit: explicit,
      };
    });
}

export function openTopics() {
  return parseOpenTopics(read("Session/Open-Topics.md"));
}

// Eyleme açık ve takipsiz: hatirlatma-yok olanlar yaşına rağmen eskimiş sayılmaz.
export function isStale(topic, days = TOPIC_STALE_DAYS) {
  return topic.age !== null && topic.age >= days && topic.status !== "hatirlatma-yok";
}

function mdFiles(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.name === ".git" || e.name === "node_modules" || e.name === ".obsidian" || e.name === "state") continue;
    const p = join(dir, e.name);
    if (e.isDirectory()) mdFiles(p, out);
    else if (e.name.endsWith(".md")) out.push(p);
  }
  return out;
}

// Kırık bağlantı taraması kapsamı (kök dosyalar + klasörler). Örnek bağlantılar ("<slug>", "...") atlanır.
export const LINK_SCAN = {
  files: ["CLAUDE.md", "AGENTS.md", "README.md", "README.en.md"],
  dirs: ["00-Inbox", "10-Me", "20-Stack", "30-Projects", "40-Patterns", "50-Playbook", "60-Lessons", "90-Archive", "Session", "Templates", ".claude/skills", ".agents/skills"],
};

// Obsidian gibi çözer: yol sonu eşleşen herhangi bir .md, büyük/küçük harf duyarsız.
export function brokenLinks(root = ROOT) {
  const files = [
    ...LINK_SCAN.files.map((f) => join(root, f)).filter((p) => existsSync(p)),
    ...LINK_SCAN.dirs.flatMap((d) => mdFiles(join(root, d))),
  ];
  const all = mdFiles(root).map((p) => relative(root, p).replace(/\\/g, "/").toLowerCase());
  const found = [];
  for (const f of files) {
    const text = readFileSync(f, "utf8").replace(/```[\s\S]*?```/g, "").replace(/`[^`\n]*`/g, "");
    for (const m of text.matchAll(/\[\[([^\]|#]+)(?:[#|][^\]]*)?\]\]/g)) {
      const target = m[1].trim().toLowerCase().replace(/\.md$/, "");
      if (target.includes("...") || target.includes("<")) continue;
      const hit = all.some((a) => a === `${target}.md` || a.endsWith(`/${target}.md`));
      if (!hit) found.push({ file: relative(root, f).replace(/\\/g, "/"), link: m[1].trim() });
    }
  }
  return found;
}

// Kısa kural + ayrıntı bağlantısı sözleşmesi: uzun satır ayrıntıya bağlanmalı, bağlantı Rules-Detail.md'de bir başlığa çıkmalı.
export function ruleFindings(text, detailText = "", rel = "10-Me/Rules.md") {
  if (!text) return [];
  const anchors = new Set([...(detailText || "").matchAll(/^##+ (.+)$/gm)].map((m) => m[1].trim().toLowerCase()));
  return text
    .replace(/\r\n/g, "\n")
    .replace(/<!--[\s\S]*?-->/g, "")
    .split("\n")
    .filter((l) => l.startsWith("- "))
    .flatMap((l) => {
      const issues = [];
      const refs = [...l.matchAll(/\(ayrıntı:\s*[^)#]*#([^)\s]+)\)/g)].map((m) => m[1].toLowerCase());
      const kural = l.replace(/\s+—\s+neden:.*$/, "").replace(/\s*\(ayrıntı:[^)]*\)/g, "").replace(/^- \d{4}-\d{2}-\d{2}:\s*/, "");
      if (!/^- \d{4}-\d{2}-\d{2}:/.test(l)) issues.push("tarih yok");
      if (!/— neden:/.test(l)) issues.push("neden yok");
      if (l.length > RULE_MAX_CHARS) {
        if (!refs.length) issues.push(`${l.length} karakter, ayrıntı Rules-Detail.md'ye taşınmalı`);
        else if (kural.length > RULE_TEXT_MAX_CHARS) issues.push(`ayrıntı bağlantısı var ama kural metni ${kural.length} karakter (sınır ${RULE_TEXT_MAX_CHARS})`);
      }
      for (const r of refs) if (!anchors.has(r)) issues.push(`ayrıntı başlığı yok: #${r}`);
      return issues.length ? [{ file: rel, rule: l.slice(2, 90), issues }] : [];
    });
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

export function audit({ days = TOPIC_STALE_DAYS } = {}) {
  const slugs = new Map(projeler().map((p) => [p.slug, p]));
  const repoCache = new Map();
  const repoOf = (yol) => {
    if (!repoCache.has(yol)) repoCache.set(yol, { git: gitDurum(yol).tur, ozet: ozet(yol) });
    return repoCache.get(yol);
  };
  const topics = openTopics().map((t) => {
    const p = t.slug && slugs.get(t.slug);
    const r = p?.yollar[0] ? repoOf(p.yollar[0]) : null;
    return { ...t, repo: r?.ozet ?? null, git: r?.git ?? null };
  });
  const stateDir = join(ROOT, ".claude", "state");
  const debts = existsSync(stateDir) ? readdirSync(stateDir).filter((n) => n.startsWith("debt-")).length : 0;
  return {
    topics: {
      undated: topics.filter((t) => !t.date),
      stale: topics.filter((t) => isStale(t, days)),
      silenced: topics.filter((t) => t.status === "hatirlatma-yok"),
      withRepo: topics.filter((t) => t.repo),
    },
    links: brokenLinks(),
    rules: ruleFindings(read("10-Me/Rules.md"), read("10-Me/Rules-Detail.md")),
    cards: cardReport(read("Session/Last-Session.md")),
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
  sec(`${days}+ gündür güncellenmeyen, eyleme açık konu`, r.topics.stale, (t) => `${t.age} gün · [${t.status}] · ${t.line}`);
  if (r.topics.silenced.length) L.push(`  (hatırlatma-yok: ${r.topics.silenced.length} konu eskimiş sayılmadı)`);
  sec("Projeye bağlı açık konu (repo durumu)", r.topics.withRepo, (t) => `${t.project} · ${t.repo}`);
  sec("Kırık bağlantı", r.links, (l) => `${l.file} → [[${l.link}]]`);
  sec("Kural biçimi", r.rules, (x) => `${x.rule}… (${x.issues.join(", ")})`);
  sec("Uzun oturum kartı", r.cards.long, (c) => `${c.title} (${c.chars}/${c.max} karakter)`);
  if (r.cards.toArchive.length)
    L.push(`  - ${r.cards.count} kart var, ${r.cards.keep}'ten fazlası arşive: node scripts/cards.mjs arsivle (${r.cards.toArchive.length} kart)`);
  sec("Proje kaydı", r.projects, (p) => `${p.slug}: ${p.issue}`);
  if (r.debts) L.push(`\nKartsız kapanmış oturum: ${r.debts}`);
  return L.join("\n").trim();
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const i = process.argv.indexOf("--days");
  const days = i > 0 ? Number(process.argv[i + 1]) || TOPIC_STALE_DAYS : TOPIC_STALE_DAYS;
  const r = audit({ days });
  console.log(process.argv.includes("--json") ? JSON.stringify(r, null, 2) : human(r, days));
}
