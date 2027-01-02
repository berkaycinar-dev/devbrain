// Session-start context: a short summary of the brain within a total budget of UTF-8 bytes.
//   node scripts/context.mjs [--cwd <folder>] [--stats]
// In Claude Code the SessionStart hook (.claude/hooks/session-start.mjs) calls it. Clients without hooks
// (Codex and others) run this command first thing in a session (see AGENTS.md).
//
// Priority (the budget is handed out in this order): dated reminders > unfinished work > memory debt > handing work over > rules >
// profile > last session > open topics > projects (relevant ones in full, the others on one line).
// A section that does not fit first shortens its lines, then drops lines from the end, and finally keeps only its
// title and file path; what was shortened is named at the end. Limits are in scripts/config.mjs.
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { openTopics } from "./audit.mjs";
import { splitCards } from "./cards.mjs";
import { CHECKPOINT_LINE_MAX, CONTEXT_BUDGET_BYTES, CONTEXT_CAPS, CONTEXT_LINE_LEVELS, REMINDER_DAYS, SHELF_DAYS } from "./config.mjs";
import { enabled, readLog, settings, weekRuns } from "./delegate.mjs";
import { GENERAL, RE, ROOT, msg } from "./i18n.mjs";
import { status } from "./project.mjs";
import { projectOfPath } from "./rules.mjs";

export const bytes = (s) => Buffer.byteLength(s, "utf8");

function read(rel) {
  const p = join(ROOT, rel);
  if (!existsSync(p)) return null;
  return readFileSync(p, "utf8").replace(/\r\n/g, "\n").replace(/<!--[\s\S]*?-->/g, "").trim();
}

// Cuts a long line at a word boundary; the full text is in the source file.
export function short(t, max) {
  if (!Number.isFinite(max) || t.length <= max) return t;
  const cut = t.lastIndexOf(" ", max - 1);
  return t.slice(0, cut > max / 2 ? cut : max - 1).trimEnd() + "…";
}

export function stamp(d = new Date()) {
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

// ── Budget ───────────────────────────────────────────────────
// Section: { title, path, head: [], lines: [], tail: [], levels: [characters…], cap: bytes }
// head and tail are fixed; only lines are shortened or dropped.
const render = (s, lines) => `\n=== ${s.title} ===\n${[...(s.head ?? []), ...lines, ...(s.tail ?? [])].join("\n")}\n`;
const stub = (s) => `\n=== ${s.title} ===\n${msg().context.overBudget(s.path)}\n`;

function fitOne(s, allowance) {
  const full = render(s, s.lines);
  if (bytes(full) <= allowance) return { text: full, note: null };
  const levels = s.levels?.length ? s.levels : [Infinity];
  for (const max of levels) {
    const t = render(s, s.lines.map((l) => short(l, max)));
    if (bytes(t) <= allowance) return { text: t, note: msg().context.linesShortened(max) };
  }
  const ls = s.lines.map((l) => short(l, levels[levels.length - 1]));
  for (let n = ls.length - 1; n >= 0; n--) {
    const t = render(s, [...ls.slice(0, n), msg().context.moreLines(ls.length - n, s.path)]);
    if (bytes(t) <= allowance) return { text: t, note: msg().context.lineCount(n, ls.length) };
  }
  const st = stub(s);
  return bytes(st) <= allowance ? { text: st, note: msg().context.titleOnly } : { text: "", note: msg().context.skipped };
}

const FOOTER_RESERVE = 320;

// Fits the sections into the budget by priority. First round: each section up to its cap, keeping room for the
// title and path of those after it. Second round: what is left goes to the shortened sections, by priority.
export function fitSections(header, sections, budget = CONTEXT_BUDGET_BYTES) {
  const live = sections.filter((s) => s && (s.lines?.length || s.head?.length || s.tail?.length));
  let remaining = budget - bytes(header) - FOOTER_RESERVE;
  const stubs = live.map((s) => bytes(stub(s)));
  const res = [];
  live.forEach((s, i) => {
    const reserve = stubs.slice(i + 1).reduce((a, b) => a + b, 0);
    const r = fitOne(s, Math.min(s.cap ?? Infinity, remaining - reserve));
    res.push(r);
    remaining -= bytes(r.text);
  });
  live.forEach((s, i) => {
    if (!res[i].note || remaining <= 0) return;
    const r = fitOne(s, bytes(res[i].text) + remaining);
    remaining -= bytes(r.text) - bytes(res[i].text);
    res[i] = r;
  });
  const notes = live.map((s, i) => (res[i].note ? `${s.title}: ${res[i].note}` : null)).filter(Boolean);
  let out = header + res.map((r) => r.text).join("");
  if (notes.length) {
    const footer = `\n${msg().context.footer(budget, notes.join("; "))}\n`;
    out += bytes(footer) <= FOOTER_RESERVE ? footer : `\n${msg().context.footerShort(budget, notes.length)}\n`;
  }
  return { text: out, bytes: bytes(out), notes };
}

// ── Sources ──────────────────────────────────────────────────
// Task lines of the Checkpoint (starting with "- ", outside comments). [] if empty.
export function checkpointItems() {
  const t = read("Session/Checkpoint.md");
  if (!t) return [];
  return t
    .split("\n")
    .map((l) => l.trimEnd())
    .filter((l) => /^\s*- \S/.test(l));
}

const DAY = 86_400_000;

// "- 2026-01-01 10:00 · …" → { start, end } (ms). Without a time: start and end of the day; without a date: null.
function lineTime(l) {
  const m = l.match(/^\s*- (\d{4})-(\d{2})-(\d{2})(?: (\d{2}):(\d{2}))?/);
  if (!m) return null;
  const start = new Date(+m[1], m[2] - 1, +m[3], +(m[4] ?? 0), +(m[5] ?? 0)).getTime();
  return { start, end: m[4] ? start : start + DAY - 1 };
}

const isFresh = (l, now) => (lineTime(l)?.end ?? -Infinity) >= now.getTime() - SHELF_DAYS * DAY;

// Running work, newest first; lines untouched for SHELF_DAYS and undated ones are on the shelf (they stay in the file).
export function splitCheckpoint(items, now = new Date()) {
  const active = items.filter((l) => isFresh(l, now));
  active.sort((a, b) => lineTime(b).start - lineTime(a).start);
  return { active, shelved: items.length - active.length };
}

// Deadlines, exams, appointments: only those not over yet and within REMINDER_DAYS, nearest first.
export function dueReminders(text, now = new Date()) {
  const t = now.getTime();
  return (text ?? "")
    .split("\n")
    .filter((l) => {
      const d = lineTime(l);
      return d && d.end >= t && d.start <= t + REMINDER_DAYS * DAY;
    })
    .sort((a, b) => lineTime(a).end - lineTime(b).end);
}

export const remindersDue = (now = new Date()) => dueReminders(read("Session/Reminders.md"), now);

function remindersSection(now) {
  const lines = remindersDue(now);
  if (!lines.length) return null;
  const t = msg().context;
  return { title: t.reminders, path: "Session/Reminders.md", lines, tail: [t.remindersNote], cap: CONTEXT_CAPS.reminders };
}

// Notes changed in the inbox within SHELF_DAYS, newest first; blank ones and the README do not count.
export function inboxNotes(now = new Date()) {
  const dir = join(ROOT, "00-Inbox");
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((n) => n.endsWith(".md") && n !== "README.md")
    .map((name) => ({ name, s: statSync(join(dir, name)) }))
    .filter(({ s }) => s.size && s.mtimeMs >= now.getTime() - SHELF_DAYS * DAY)
    .sort((a, b) => b.s.mtimeMs - a.s.mtimeMs)
    .map(({ name }) => name);
}

function inboxSection(now) {
  const names = inboxNotes(now);
  if (!names.length) return null;
  const t = msg().context;
  return { title: t.inbox, path: "00-Inbox/", lines: names.map((n) => `- 00-Inbox/${n}`), tail: [t.inboxNote], cap: CONTEXT_CAPS.inbox };
}

// "- 2026-01-01 10:00 · a + b/c · main · …" and "## 2026-01-01 10:00 · a + b · label" → ["a", "b"]
function slugsIn(field) {
  return (field ?? "")
    .split(/\s*(?:\+|,)\s*/)
    .map((s) => s.trim().toLowerCase().split("/")[0])
    .filter((s) => /^[a-z0-9][a-z0-9._-]*$/.test(s) && !GENERAL.has(s));
}

function relevantSlugs(items, cardHead, cwd) {
  const out = new Set();
  for (const l of items) slugsIn(l.match(/^\s*- \d{4}-\d{2}-\d{2}(?: \d{2}:\d{2})? · ([^·]+?) ·/)?.[1]).forEach((s) => out.add(s));
  slugsIn(cardHead?.match(/^## [^·]+· ([^·]+?)(?: ·|$)/)?.[1]).forEach((s) => out.add(s));
  return { set: out, cwd: cwd ? resolve(cwd).replace(/\\/g, "/").toLowerCase() : null };
}

function checkpointSection(items, limitHit, shelved = 0) {
  const t = msg().context;
  const head = [];
  const tail = [];
  if (limitHit) head.push(t.limitCut(stamp(new Date(limitHit.at))));
  let clipped = 0;
  const lines = items.map((l) => {
    if (l.length <= CHECKPOINT_LINE_MAX) return l;
    clipped++;
    return short(l, CHECKPOINT_LINE_MAX);
  });
  if (items.length) {
    if (clipped) tail.push(t.clipped(clipped, CHECKPOINT_LINE_MAX));
    tail.push(t.checkpointNote);
  } else if (limitHit) {
    tail.push(t.checkpointEmpty);
  }
  if (shelved) tail.push(t.shelvedWork(shelved, SHELF_DAYS));
  if (!items.length && !limitHit && !shelved) return null;
  return { title: t.unfinished, path: "Session/Checkpoint.md", head, lines, tail, levels: CONTEXT_LINE_LEVELS.checkpoint, cap: CONTEXT_CAPS.checkpoint };
}

// Rules: only the rule text; date, reason, detail pointer and the (stated) mark are dropped.
function rulesSection() {
  const t = read("10-Me/Rules.md");
  if (!t) return null;
  const lines = [];
  for (const l of t.split("\n")) {
    if (l.startsWith("## ")) lines.push(`[${l.slice(3).trim()}]`);
    else if (l.startsWith("- ")) {
      const rule = l
        .replace(/^- \d{4}-\d{2}-\d{2}:\s*/, "- ")
        .replace(RE.whyTail, "")
        .replace(RE.detailRef, "")
        .replace(RE.stated, "")
        .trim();
      lines.push(rule);
    }
  }
  // Drop the headings of empty sections.
  const compact = lines.filter((l, i) => !(l.startsWith("[") && (!lines[i + 1] || lines[i + 1].startsWith("["))));
  if (!compact.length) return null;
  return {
    title: msg().context.rules,
    path: "10-Me/Rules.md",
    lines: compact,
    tail: [msg().context.rulesNote],
    levels: CONTEXT_LINE_LEVELS.rules,
    cap: CONTEXT_CAPS.rules,
  };
}

// Which work goes to Antigravity first, and how much went there this week. Only if the user has set it up.
function delegateSection(now) {
  try {
    if (!enabled()) return null;
    const t = msg().context;
    return { title: t.delegate, path: "10-Me/rules/", lines: [], tail: [t.delegateNote(settings().first.join(", ")), t.delegateWeek(weekRuns(readLog(), now))], cap: CONTEXT_CAPS.delegate };
  } catch {
    return null; // a broken settings file or log must not take the summary down
  }
}

// Profile: only name, language and role.
function profileSection(t) {
  const lines = t
    .split("\n")
    .filter((l) => RE.profileLine.test(l))
    .map((l) => l.replace(RE.stated, ""));
  return { title: msg().context.profile, path: "10-Me/Profile.md", lines, tail: [msg().context.profileNote], cap: CONTEXT_CAPS.profile };
}

// Relevant projects (checkpoint, last card, cwd) and those without access get a full line; the other active ones a short list.
function projectsSection(rel) {
  const t = msg().context;
  let ps;
  try {
    ps = status();
  } catch {
    return { title: t.projects, path: "30-Projects/_Index.md", lines: [], tail: [t.projectsList], cap: CONTEXT_CAPS.projects };
  }
  if (!ps.length) return null;
  const full = [];
  const others = [];
  for (const p of ps) {
    const inCwd = rel.cwd && projectOfPath(rel.cwd, [{ slug: p.slug, paths: p.paths.map((y) => y.path) }]);
    const unbound = p.paths.some((y) => !y.linked);
    if (rel.set.has(p.slug) || inCwd || unbound) {
      for (const y of p.paths) {
        full.push(`- ${p.slug} · ${y.path} · ${t.access} ${y.linked ? "ok" : t.noAccess}${y.dirty ? ` · ${t.uncommitted(y.dirty)}` : ""}`);
      }
    } else {
      const n = p.paths.reduce((a, y) => a + y.dirty, 0);
      others.push(n ? `${p.slug} (${t.changes(n)})` : p.slug);
    }
  }
  const lines = [...full];
  // The others are split into lines of ~100 characters; if the budget is tight they drop from the end.
  let cur = "";
  for (const o of others) {
    if (cur && (cur + ", " + o).length > 100) {
      lines.push(cur);
      cur = "";
    }
    cur = cur ? `${cur}, ${o}` : `${t.otherActive}: ${o}`;
  }
  if (cur) lines.push(cur);
  return {
    title: t.projects,
    path: "30-Projects/_Index.md",
    lines,
    tail: [t.projectsNote],
    levels: CONTEXT_LINE_LEVELS.projects,
    cap: CONTEXT_CAPS.projects,
  };
}

function lastCardSection() {
  const { cards } = splitCards(read("Session/Last-Session.md"));
  if (!cards.length) return null;
  const [head, ...rest] = cards[0].split("\n");
  const keep = rest.filter((l) => RE.cardLine.test(l));
  return {
    title: msg().context.lastSession,
    path: "Session/Last-Session.md",
    head: [head.trim()],
    lines: keep,
    levels: CONTEXT_LINE_LEVELS.lastCard,
    cap: CONTEXT_CAPS.lastCard,
    _head: head,
  };
}

function topicsSection(rel, now) {
  let ts;
  try {
    ts = openTopics();
  } catch {
    return null;
  }
  if (!ts.length) return null;
  const open = ts.filter((t) => t.status !== "no-reminder");
  const silent = ts.length - open.length;
  const shown = open.filter((t) => isFresh(`- ${t.line}`, now));
  const shelved = open.length - shown.length;
  // Newest first, topics of relevant projects before the rest: if the budget is tight the irrelevant ones drop.
  shown.sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""));
  const ordered = [...shown.filter((t) => t.slug && rel.set.has(t.slug)), ...shown.filter((t) => !(t.slug && rel.set.has(t.slug)))];
  const lines = ordered.map((t) => `- ${t.line}`);
  const tail = [];
  const notes = [];
  if (shelved) notes.push(msg().context.shelvedTopics(shelved, SHELF_DAYS));
  if (silent) notes.push(msg().context.silentTopics(silent));
  if (notes.length) tail.push(`(${notes.join("; ")}. ${msg().context.topicsNote})`);
  if (!lines.length && !tail.length) return null;
  return {
    title: msg().context.topics,
    path: "Session/Open-Topics.md",
    lines,
    tail,
    levels: CONTEXT_LINE_LEVELS.topics,
    cap: CONTEXT_CAPS.topics,
  };
}

// ── Putting it together ────────────────────────────────────────────
export function buildContext({ cwd = null, debts = [], limitHit = null, created = [], update = false, budget = CONTEXT_BUDGET_BYTES, now = new Date() } = {}) {
  const t = msg().context;
  const profile = read("10-Me/Profile.md") || "";
  const empty = RE.empty.test(profile);
  const { active: items, shelved } = splitCheckpoint(checkpointItems(), now);
  let header =
    `# ${t.title} (now=${stamp(now)})\n${t.root}: ${ROOT}\n${t.dataNote}\n`;
  const sections = [remindersSection(now), checkpointSection(items, limitHit, shelved)];

  if (empty) {
    // The language is asked once: as soon as the Language line is filled in, setup goes on in that language.
    const language = profile.match(RE.languageLine)?.[1].replace(RE.stated, "").trim();
    sections.push({
      title: t.setup,
      path: "10-Me/Profile.md",
      lines: [],
      tail: [
        t.setupNote,
        language ? t.setupLanguageChosen(language) : t.setupAskLanguage(Intl.DateTimeFormat().resolvedOptions().locale),
        ...(created.length ? [t.starterCreated(created.length)] : []),
      ],
    });
    return fitSections(header, sections, budget);
  }

  header += t.priority + "\n";
  const card = lastCardSection();
  const rel = relevantSlugs(items, card?._head, cwd);
  if (debts.length) {
    sections.push({
      title: t.debt,
      path: ".claude/state/",
      lines: debts,
      tail: [t.debtNote],
      cap: CONTEXT_CAPS.debt,
    });
  }
  if (update) sections.push({ title: t.update, path: "scripts/update.mjs", lines: [], tail: [t.updateNote], cap: CONTEXT_CAPS.update });
  sections.push(inboxSection(now), delegateSection(now), rulesSection(), profileSection(profile), card, topicsSection(rel, now), projectsSection(rel));
  return fitSections(header, sections, budget);
}

// For clients without hooks: debt marks are read but not deleted (the Claude hook consumes them).
export function peekDebts() {
  const dir = join(ROOT, ".claude", "state");
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((n) => n.startsWith("debt-"))
    .map((n) => {
      try {
        return readFileSync(join(dir, n), "utf8").trim();
      } catch {
        return "";
      }
    })
    .filter(Boolean);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const i = process.argv.indexOf("--cwd");
  const r = buildContext({ cwd: i > 0 ? process.argv[i + 1] : process.cwd(), debts: peekDebts() });
  process.stdout.write(r.text);
  if (process.argv.includes("--stats")) console.error(`\n[${r.bytes} B / ${CONTEXT_BUDGET_BYTES} B${r.notes.length ? `; ${msg().context.shortened}: ` + r.notes.join("; ") : ""}]`);
}
