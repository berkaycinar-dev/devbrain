// Read-only audit of the brain: writes to no file.
//   node scripts/audit.mjs [--json] [--days N]
// Finds mechanical problems (stale or undated open topics, broken links, notes without links, rule format, card size and count,
// project paths and git state). Whether the content is still true is judged by the brain-audit skill.
// Limits come from scripts/config.mjs.
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { cardReport } from "./cards.mjs";
import { RULE_MAX_CHARS, RULE_TEXT_MAX_CHARS, RULE_UNUSED_DAYS, TOPIC_STALE_DAYS } from "./config.mjs";
import { GENERAL, RE, ROOT, msg, rulesSectionOf, topicStatusOf } from "./i18n.mjs";
import { gitState, projects, summary } from "./project.mjs";

const read = (rel) => {
  const p = join(ROOT, rel);
  return existsSync(p) ? readFileSync(p, "utf8").replace(/\r\n/g, "\n") : null;
};
const daysSince = (iso) => Math.floor((Date.now() - new Date(iso + "T00:00:00").getTime()) / 864e5);

// Status tag at the end of the line: [waiting] | [reply] | [no-reminder], or the same in another vault language.
// Older untagged Turkish lines that say "hatırlatma yapma" count as no-reminder.
export function topicStatus(line) {
  const status = topicStatusOf(line.match(/\[([^\]]+)\]\s*$/)?.[1] ?? "");
  if (status) return { status, explicit: true };
  if (/hat[ıi]rlatma yapma|hat[ıi]rlat[ıi]lmaz|hat[ıi]rlatma yok/i.test(line)) return { status: "no-reminder", explicit: false };
  return { status: "waiting", explicit: false };
}

// Project field: "my-app", a sub-project "web/admin", several "a + b". The first slug is used to find the repo.
const PROJECT_RE = /^- (?:\d{4}-\d{2}-\d{2} · )?([a-z0-9][a-z0-9._-]*(?:\/[a-z0-9._-]+)*(?: \+ [a-z0-9][a-z0-9._/-]*)*):/i;

// "- YYYY-MM-DD · my-app: topic — next: step [status]". No file, a broken file or no Open section gives [].
export function parseOpenTopics(text) {
  if (!text) return [];
  const t = text.replace(/\r\n/g, "\n");
  const m = t.match(RE.openSection);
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
        slug: GENERAL.has(slug) ? null : slug,
        status,
        statusExplicit: explicit,
      };
    });
}

export function openTopics() {
  return parseOpenTopics(read("Session/Open-Topics.md"));
}

// Actionable and not followed up: no-reminder topics never count as stale, whatever their age.
export function isStale(topic, days = TOPIC_STALE_DAYS) {
  return topic.age !== null && topic.age >= days && topic.status !== "no-reminder";
}

function mdFiles(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.name === ".git" || e.name === "node_modules" || e.name === ".obsidian" || e.name === "state" || e.name === "worktrees") continue;
    const p = join(dir, e.name);
    if (e.isDirectory()) mdFiles(p, out);
    else if (e.name.endsWith(".md")) out.push(p);
  }
  return out;
}

// What the broken-link scan covers (root files + folders). Example links ("<slug>", "...") are skipped.
export const LINK_SCAN = {
  files: ["CLAUDE.md", "AGENTS.md", "README.md", "README.tr.md"],
  dirs: ["00-Inbox", "10-Me", "20-Stack", "30-Projects", "40-Patterns", "50-Playbook", "60-Lessons", "90-Archive", "Session", "Templates", "docs", "guide", ".claude/skills", ".agents/skills"],
};

const relOf = (root, p) => relative(root, p).replace(/\\/g, "/");

// Targets of the [[links]] in a file, lower case, without code and example links.
function linksIn(file) {
  const text = readFileSync(file, "utf8").replace(/```[\s\S]*?```/g, "").replace(/`[^`\n]*`/g, "");
  return [...text.matchAll(/\[\[([^\]|#]+)(?:[#|][^\]]*)?\]\]/g)]
    .map((m) => ({ link: m[1].trim(), target: m[1].trim().toLowerCase().replace(/\.md$/, "") }))
    .filter((l) => !l.target.includes("...") && !l.target.includes("<"));
}

// Resolves like Obsidian: any .md whose path ends with the target, case-insensitive.
const matches = (path, target) => path === `${target}.md` || path.endsWith(`/${target}.md`);

export function brokenLinks(root = ROOT) {
  const files = [
    ...LINK_SCAN.files.map((f) => join(root, f)).filter((p) => existsSync(p)),
    ...LINK_SCAN.dirs.flatMap((d) => mdFiles(join(root, d))),
  ];
  const all = mdFiles(root).map((p) => relOf(root, p).toLowerCase());
  const found = [];
  for (const f of files) {
    for (const { link, target } of linksIn(f)) if (!all.some((a) => matches(a, target))) found.push({ file: relOf(root, f), link });
  }
  return found;
}

// Notes that no note links to and that link to none, so nothing leads to them. The inbox, the archive, session files,
// READMEs, project and brand pages and the starter files are left out: they are found by their fixed place.
const NOTE_DIRS = ["10-Me", "20-Stack", "30-Projects", "40-Patterns", "50-Playbook", "60-Lessons"];
export function unlinkedNotes(root = ROOT) {
  const starter = new Set(Object.keys(msg().starter));
  const files = [...NOTE_DIRS, "00-Inbox", "90-Archive", "Session"].flatMap((d) => mdFiles(join(root, d))).map((p) => relOf(root, p));
  const linked = new Set();
  for (const f of files)
    for (const { target } of linksIn(join(root, f)))
      for (const hit of files.filter((x) => x !== f && matches(x.toLowerCase(), target))) linked.add(f).add(hit);
  return files.filter((f) => NOTE_DIRS.includes(f.split("/")[0]) && !/(^|\/)(README|Project|Brand)\.md$/i.test(f) && !starter.has(f) && !linked.has(f));
}

// Routing lines ("- Design work → `10-Me/rules/Design.md`") are not rules.
const ROUTE = / → `/;

// Contract of short rule + detail pointer: a long line must point to a detail, and the pointer must match a heading in Rules-Detail.md.
export function ruleFindings(text, detailText = "", rel = "10-Me/Rules.md", max = RULE_MAX_CHARS) {
  if (!text) return [];
  const t = msg().audit;
  const anchors = new Set([...(detailText || "").matchAll(/^##+ (.+)$/gm)].map((m) => m[1].trim().toLowerCase()));
  return text
    .replace(/\r\n/g, "\n")
    .replace(/<!--[\s\S]*?-->/g, "")
    .split("\n")
    .filter((l) => l.startsWith("- ") && !ROUTE.test(l))
    .flatMap((l) => {
      const issues = [];
      const refs = [...l.matchAll(RE.detailAnchor)].map((m) => m[1].toLowerCase());
      const rule = l.replace(RE.whyTail, "").replace(RE.detailRef, "").replace(/^- \d{4}-\d{2}-\d{2}:\s*/, "");
      if (!/^- \d{4}-\d{2}-\d{2}:/.test(l)) issues.push(t.noDate);
      if (!RE.whyTail.test(l)) issues.push(t.noWhy);
      if (l.length > max) {
        if (!refs.length) issues.push(t.tooLong(l.length));
        else if (rule.length > RULE_TEXT_MAX_CHARS) issues.push(t.ruleTooLong(rule.length, RULE_TEXT_MAX_CHARS));
      }
      for (const r of refs) if (!anchors.has(r)) issues.push(t.noAnchor(r));
      return issues.length ? [{ file: rel, rule: l.slice(2, 90), issues }] : [];
    });
}

function projectFindings() {
  const t = msg().audit;
  const idx = (read("30-Projects/_Index.md") ?? "").replace(/`[^`\n]*`/g, "");
  const listed = new Set([...idx.matchAll(/\[\[([^/\]|]+)\/Project/g)].map((m) => m[1]));
  const out = [];
  const ps = projects();
  for (const p of ps) {
    if (!listed.has(p.slug)) out.push({ slug: p.slug, issue: t.notInIndex });
    for (const y of p.paths) if (!existsSync(y)) out.push({ slug: p.slug, issue: t.pathMissing(y) });
    if (p.engine && !existsSync(join(ROOT, "30-Projects", p.slug, "Brand.md"))) out.push({ slug: p.slug, issue: t.noBrand });
  }
  for (const s of listed) if (!ps.some((p) => p.slug === s)) out.push({ slug: s, issue: t.noProjectFile });
  return out;
}

const ruleLines = (text) =>
  (text ?? "").replace(/\r\n/g, "\n").replace(/<!--[\s\S]*?-->/g, "").split("\n").filter((l) => /^- \S/.test(l) && !ROUTE.test(l));
const stems = (l) => new Set((l.replace(RE.whyTail, "").toLowerCase().match(/\p{L}{4,}/gu) ?? []).map((w) => w.slice(0, 5)));

// Learning from corrections: rules corrected a second time, and similar rules that came up separately in 3+ projects.
// sets: [{ name, project, text }]
export function learningFindings(sets) {
  const all = sets.flatMap((s) => ruleLines(s.text).map((line) => ({ ...s, line, stems: stems(line) })));
  const repeated = all.filter((r) => RE.repeated.test(r.line)).map((r) => ({ where: r.name, rule: r.line.slice(2, 90) }));
  const shared = [];
  const used = new Set();
  const rules = all.filter((r) => r.project && r.stems.size >= 4);
  for (const a of rules) {
    if (used.has(a)) continue;
    const group = rules.filter((b) => [...a.stems].filter((w) => b.stems.has(w)).length / Math.min(a.stems.size, b.stems.size) >= 0.6);
    const names = [...new Set(group.map((g) => g.name))];
    if (names.length < 3) continue;
    group.forEach((g) => used.add(g));
    shared.push({ projects: names, rule: a.line.slice(2, 90) });
  }
  return { repeated, shared };
}

// Empty until the record is old enough: before that there is not enough data to call a rule unused.
export function unusedRules(ids, use, days = RULE_UNUSED_DAYS, now = Date.now()) {
  const limit = now - days * 864e5;
  if (!use || use.since > limit) return [];
  return ids.filter((id) => (use.last[id] ?? 0) < limit);
}

function learning() {
  const dir = join(ROOT, "10-Me", "rules");
  const topics = existsSync(dir) ? readdirSync(dir).filter((n) => n.endsWith(".md")) : [];
  const ps = projects().map((p) => ({ name: p.slug, project: true, text: rulesSectionOf(read(`30-Projects/${p.slug}/Project.md`) ?? "") }));
  let use = null;
  try {
    use = JSON.parse(read(".claude/state/rule-use.json"));
    // Records written before the ids were in English.
    for (const [k, v] of Object.entries(use.last)) if (k.startsWith("konu:")) use.last[k.replace("konu:", "topic:")] ??= v;
  } catch {
    /* no record yet */
  }
  return {
    ...learningFindings([{ name: "Rules.md", text: read("10-Me/Rules.md") }, ...topics.map((n) => ({ name: n, text: read(`10-Me/rules/${n}`) })), ...ps]),
    unused: unusedRules([...topics.map((n) => `topic:${n}`), ...ps.filter((p) => ruleLines(p.text).length).map((p) => p.name)], use),
  };
}

export function audit({ days = TOPIC_STALE_DAYS } = {}) {
  const slugs = new Map(projects().map((p) => [p.slug, p]));
  const repoCache = new Map();
  const repoOf = (path) => {
    if (!repoCache.has(path)) repoCache.set(path, { git: gitState(path).kind, summary: summary(path).text });
    return repoCache.get(path);
  };
  const topics = openTopics().map((t) => {
    const p = t.slug && slugs.get(t.slug);
    const r = p?.paths[0] ? repoOf(p.paths[0]) : null;
    return { ...t, repo: r?.summary ?? null, git: r?.git ?? null };
  });
  const stateDir = join(ROOT, ".claude", "state");
  const debts = existsSync(stateDir) ? readdirSync(stateDir).filter((n) => n.startsWith("debt-")).length : 0;
  return {
    topics: {
      undated: topics.filter((t) => !t.date),
      stale: topics.filter((t) => isStale(t, days)),
      silenced: topics.filter((t) => t.status === "no-reminder"),
      withRepo: topics.filter((t) => t.repo),
    },
    links: brokenLinks(),
    unlinked: unlinkedNotes(),
    rules: [
      ["10-Me/Rules.md", read("10-Me/Rules.md")],
      ...[...slugs.keys()].map((s) => [`30-Projects/${s}/Project.md`, rulesSectionOf(read(`30-Projects/${s}/Project.md`) ?? ""), Infinity]), // loaded only for that project, so length does not matter
    ].flatMap(([rel, text, max]) => ruleFindings(text, read("10-Me/Rules-Detail.md"), rel, max)),
    cards: cardReport(read("Session/Last-Session.md")),
    projects: projectFindings(),
    learning: learning(),
    debts,
  };
}

function human(r, days) {
  const t = msg().audit;
  const L = [];
  const sec = (title, items, fmt) => {
    L.push(`\n${title}: ${items.length ? items.length : t.clean}`);
    for (const i of items) L.push(`  - ${fmt(i)}`);
  };
  sec(t.undated, r.topics.undated, (x) => x.line);
  sec(t.stale(days), r.topics.stale, (x) => `${t.days(x.age)} · [${msg().terms.topicStatus[x.status]}] · ${x.line}`);
  if (r.topics.silenced.length) L.push(`  ${t.silenced(r.topics.silenced.length)}`);
  sec(t.withRepo, r.topics.withRepo.filter((x, i, all) => all.findIndex((y) => y.slug === x.slug) === i), (x) => `${x.project} · ${x.repo}`);
  sec(t.links, r.links, (l) => `${l.file} → [[${l.link}]]`);
  sec(t.unlinked, r.unlinked, (f) => f);
  sec(t.rules, r.rules, (x) => `${x.file}: ${x.rule}… (${x.issues.join(", ")})`);
  sec(t.longCards, r.cards.long, (c) => `${c.title} (${c.chars}/${c.max} ${t.chars})`);
  if (r.cards.toArchive.length) L.push(`  - ${t.tooManyCards(r.cards.count, r.cards.keep, r.cards.toArchive.length)}`);
  sec(t.projects, r.projects, (p) => `${p.slug}: ${p.issue}`);
  sec(t.repeated, r.learning.repeated, (x) => `${x.where}: ${x.rule}…`);
  sec(t.shared, r.learning.shared, (x) => `${x.projects.join(", ")}: ${x.rule}…`);
  sec(t.unused(RULE_UNUSED_DAYS), r.learning.unused, (x) => x);
  if (r.debts) L.push(`\n${t.debts}: ${r.debts}`);
  return L.join("\n").trim();
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const i = process.argv.indexOf("--days");
  const days = i > 0 ? Number(process.argv[i + 1]) || TOPIC_STALE_DAYS : TOPIC_STALE_DAYS;
  const r = audit({ days });
  console.log(process.argv.includes("--json") ? JSON.stringify(r, null, 2) : human(r, days));
}
