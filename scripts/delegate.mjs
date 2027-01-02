// Hands work to the models of the Antigravity CLI (`agy`), so that not every task uses the Claude limit.
//   node scripts/delegate.mjs quota                       what is left of the Antigravity limits
//   node scripts/delegate.mjs run --kind <kind> --project <slug|none> --prompt <file> [--cwd <dir>] [--write]
//                                 [--model <id>] [--allow "<command>"]... [--minutes <n>]
//   node scripts/delegate.mjs score <id> ok|fixed|failed [note]   how the result turned out after checking it
//   node scripts/delegate.mjs report                      the score of each model per kind of work
// Settings (which model gets which kind of work) are personal: 10-Me/delegate.json. The log is 10-Me/Model-Log.jsonl.
// Code of a private project is not sent unless the settings allow it: on a personal account the provider may learn from it.
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { appendFileSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { ROOT, frontmatter } from "./i18n.mjs";
import { projectOfPath, projectRules } from "./rules.mjs";

const SETTINGS = join(ROOT, "10-Me", "delegate.json");
const LOG = join(ROOT, "10-Me", "Model-Log.jsonl");
const OUT = join(ROOT, ".claude", "state", "delegate");
const PROMPT_MAX = 28000; // the prompt is one argument; Windows allows about 32000 characters for all of them
const SHOWN = 4000;

export const DEFAULTS = {
  routes: {
    small: ["gemini-4-neon-low", "gemini-helium-medium"],
    code: ["gemini-4-neon-high"],
    research: ["gemini-4-neon-medium"],
    media: ["gemini-4-neon-high"],
    ui: ["gemini-4-neon-high"],
  },
  first: ["research", "small", "media"], // kinds that go to Antigravity unless there is a reason to keep them
  blocked: [],
  privateOk: [], // slugs whose private code may be sent, or true for all
};

const list = (v, fallback) => (Array.isArray(v) ? v : fallback);
export const withDefaults = (own) => ({ ...DEFAULTS, ...own, first: list(own.first, DEFAULTS.first), blocked: list(own.blocked, []), privateOk: own.privateOk === true || list(own.privateOk, []), routes: { ...DEFAULTS.routes, ...own.routes } });
export const settings = () => withDefaults(existsSync(SETTINGS) ? JSON.parse(readFileSync(SETTINGS, "utf8")) : {});

// On once the user has a settings file; "first": [] turns the check and the summary line off.
export const enabled = () => existsSync(SETTINGS) && settings().first.length > 0;

// A general Claude agent needs a line "claude: <reason>" at the top of its prompt (lower down it may be quoted text); agents written for one job are left alone.
const GENERAL_AGENTS = new Set(["", "claude", "general-purpose", "Explore"]);
export const needsReason = (type, prompt) => GENERAL_AGENTS.has(type ?? "") && !(prompt ?? "").trimStart().split("\n", 4).some((l) => /^claude:\s*\S{3}/i.test(l));

// How many tasks were handed over in the last 7 days.
export const weekRuns = (entries, now = new Date()) =>
  entries.filter((e) => e.at && !e.result && now - new Date(e.at) >= 0 && now - new Date(e.at) < 7 * 86_400_000).length;

export const groupOf = (model) => (model.startsWith("gemini") ? "gemini" : "claude");

// `agy usage` → { gemini: { left: 93, limits: [...] }, claude: {...} }; left is the tightest limit of the group.
export function parseQuota(text) {
  const groups = {};
  for (const line of text.split(/\r?\n/)) {
    const [name, limit, left, reset = ""] = line.split("\t").map((s) => s.trim());
    if (!/^\d+(\.\d+)?%$/.test(left ?? "")) continue;
    const g = (groups[/gemini/i.test(name) ? "gemini" : "claude"] ??= { left: 100, limits: [] });
    g.limits.push({ limit, left: parseFloat(left), reset });
    g.left = Math.min(g.left, parseFloat(left));
  }
  return groups;
}

// The first model of the route that is not blocked. The limits are not asked before every task; a used-up limit shows as a failed run.
export const pick = (kind, s) => (s.routes[kind] ?? []).find((m) => !s.blocked.some((b) => m.includes(b))) ?? null;

export const limitReached = (why) => /quota|rate.?limit|limit (reached|exceeded)|exhausted|\b429\b/i.test(why ?? "");

// agy ends with exit code 0 and "SUCCESS" even if a refused tool left the answer empty.
export function verdict(code, out, err = "") {
  let r = null;
  try {
    r = JSON.parse(out);
  } catch {
    /* handled below */
  }
  if (!r || typeof r !== "object") {
    return { ok: false, why: `no JSON (exit ${code}) ${(err ?? "").trim().slice(0, 300)}`.trim() };
  }
  const denied = (r.denied_actions ?? []).map((d) => d.action);
  const base = { response: r.response ?? "", tokens: r.usage?.total_tokens ?? 0, denied };
  if (code !== 0 || r.status !== "SUCCESS") return { ...base, ok: false, why: r.error ? String(r.error).slice(0, 300) : `${r.status} (exit ${code})` };
  if (!base.response.trim()) return { ...base, ok: false, why: denied.length ? `empty answer, refused: ${denied.join(", ")}` : "empty answer" };
  return { ...base, ok: true, why: "" };
}

// A project without a recorded source counts as private.
export function isPrivate(slug) {
  const p = join(ROOT, "30-Projects", slug, "Project.md");
  if (!existsSync(p)) return true;
  const fm = frontmatter(readFileSync(p, "utf8").replace(/\r\n/g, "\n"));
  const source = fm.source ?? fm.kaynak;
  return !source || /\((private|özel|gizli)/i.test(source);
}

// Why this work may not leave the computer, or "".
export function refusal({ slug, cwd, s, root = ROOT }) {
  const inside = (a, b) => (a + "/").toLowerCase().startsWith((b + "/").toLowerCase());
  const norm = (p) => resolve(p).replace(/\\/g, "/").replace(/\/$/, "");
  if (cwd && (inside(norm(cwd), norm(root)) || inside(norm(root), norm(cwd)))) return "the vault holds personal notes; use another folder";
  if (slug === "none") return "";
  if (isPrivate(slug) && s.privateOk !== true && !s.privateOk.includes(slug)) return `${slug} is private (or has no recorded source) and is not in privateOk of 10-Me/delegate.json`;
  return "";
}

export function parseArgs(argv) {
  const o = { allow: [] };
  for (let i = 0; i < argv.length; i++) {
    const k = argv[i].replace(/^--/, "");
    if (k === "write") o.write = true;
    else if (k === "allow") {
      if (argv[i + 1]) o.allow.push(argv[++i]);
    }
    else o[k] = argv[++i];
  }
  return o;
}

export function permissions({ write, allow = [] }) {
  const deny = ["command(git push)", "command(git commit)", "command(git reset)", "command(git clean)"];
  if (!write) deny.push("write_file(*)");
  return { allow: allow.map((c) => `command(${c})`), deny };
}

const agy = (args, opt = {}) => spawnSync("agy", args, { encoding: "utf8", windowsHide: true, maxBuffer: 64e6, stdio: ["ignore", "pipe", "pipe"], ...opt });
const log = (o) => appendFileSync(LOG, JSON.stringify(o) + "\n");
const stop = (text, code = 1) => {
  console.error(text);
  process.exit(code);
};
// A broken line (an interrupted write) costs only that entry.
const parseLine = (l) => {
  try {
    return [JSON.parse(l)];
  } catch {
    return [];
  }
};
export const readLog = () => (existsSync(LOG) ? readFileSync(LOG, "utf8").split("\n").flatMap(parseLine) : []);

// Changed files of the repo with their time, so that a new change to a file that was already dirty is seen too.
export function dirtyFiles(cwd) {
  const git = (...a) => spawnSync("git", ["-C", cwd, ...a], { encoding: "utf8" }).stdout ?? "";
  const top = git("rev-parse", "--show-toplevel").trim();
  return new Map(git("-c", "core.quotepath=off", "status", "--porcelain").split("\n").filter(Boolean).map((l) => {
    const file = l.slice(3).split(" -> ").at(-1).replace(/^"|"$/g, "");
    const s = statSync(join(top, file), { throwIfNoEntry: false });
    return [l, s ? `${s.mtimeMs}/${s.size}` : ""];
  }));
}

function quotaNow() {
  const r = agy(["usage"], { timeout: 40000 });
  const q = parseQuota(r.stdout ?? "");
  if (!Object.keys(q).length) stop(`The quota could not be read: ${(r.error?.message ?? r.stderr ?? "").slice(0, 300)}`);
  return q;
}

function runWork(o) {
  const s = settings();
  if (!o.prompt || !o.project) stop("--prompt <file> and --project <slug|none> are needed.");
  if (!/^[a-z0-9][a-z0-9._-]*$/i.test(o.project)) stop(`Not a project name: ${o.project}`);
  if (!existsSync(o.prompt)) stop(`The prompt file was not found: ${o.prompt}`);
  const minutes = Number(o.minutes ?? 15);
  if (!(minutes > 0 && minutes <= 600)) stop("--minutes must be a number between 1 and 600.");
  // Without --cwd the model works in an empty temporary folder, never in the vault.
  const start = Date.now();
  const id = start.toString(36) + randomBytes(2).toString("hex");
  const cwd = resolve(o.cwd ?? join(tmpdir(), `devbrain-delegate-${id}`));
  const slug = (o.cwd && projectOfPath(cwd)) || o.project;
  const no = refusal({ slug, cwd, s });
  if (no) stop(`Not sent: ${no}`, 4);
  if (o.model && s.blocked.some((b) => o.model.includes(b))) stop(`${o.model} is blocked in 10-Me/delegate.json`, 4);
  const model = o.model ?? pick(o.kind, s);
  if (!model) stop(`No model for "${o.kind}" in the routes; give it to Claude.`, 3);

  const rules = slug === "none" ? "" : projectRules(slug);
  const prompt = [
    readFileSync(o.prompt, "utf8").trim(),
    "---",
    `Work only inside ${cwd.replace(/\\/g, "/")}. ${o.write ? "Change only what the task needs." : "Change no file."} Do not commit or push, and add no AI signature.`,
    o.allow.length ? `Allowed shell commands: ${o.allow.join(" ; ")}. No other command will run.` : "Shell commands are not available; use the file tools. Always finish with a written answer.",
    rules,
  ].filter(Boolean).join("\n\n");
  if (prompt.length > PROMPT_MAX) stop(`The prompt is too long (${prompt.length}); put the details in a file inside --cwd.`);

  mkdirSync(OUT, { recursive: true });
  mkdirSync(cwd, { recursive: true });
  const before = dirtyFiles(cwd);
  const args = ["-p", prompt, "--model", model, "--output-format", "json", "--settings", JSON.stringify({ permissions: permissions(o) })];
  if (o.write) args.push("--mode", "accept-edits");
  const r = agy(args, { cwd, timeout: minutes * 60000 });
  const v = r.error ? { ok: false, why: r.error.code === "ETIMEDOUT" ? "timed out" : r.error.message, response: "", tokens: 0, denied: [] } : verdict(r.status, r.stdout, r.stderr);
  const seconds = Math.round((Date.now() - start) / 1000);
  const file = join(OUT, `${id}.md`);
  writeFileSync(file, `${v.response ?? ""}\n`);
  log({ id, at: new Date(start).toISOString(), kind: o.kind ?? "", project: slug, model, seconds, tokens: v.tokens ?? 0, ran: v.ok, why: v.why });
  console.log(`${v.ok ? "done" : "FAILED"} · ${id} · ${model} · ${seconds} s${v.why ? ` · ${v.why}` : ""}${v.denied?.length ? ` · refused: ${v.denied.join(", ")}` : ""}`);
  const changed = [...dirtyFiles(cwd)].filter(([l, at]) => before.get(l) !== at).map(([l]) => l);
  if (changed.length) console.log(`changed:\n${changed.join("\n")}`);
  if (v.response) console.log(`\n${v.response.slice(0, SHOWN)}${v.response.length > SHOWN ? `\n… whole answer: ${file}` : ""}`);
  if (!v.ok && limitReached(v.why)) stop("The limit of this side is used up; give the work to the other side.", 3);
  process.exit(v.ok ? 0 : 2);
}

export function summarize(entries) {
  const runs = new Map();
  for (const e of entries) e.result ? Object.assign(runs.get(e.id) ?? {}, { result: e.result }) : runs.set(e.id, { ...e });
  const rows = {};
  for (const r of runs.values()) {
    const row = (rows[`${r.kind || "-"} · ${r.model}`] ??= { runs: 0, ok: 0, fixed: 0, failed: 0, unscored: 0, seconds: 0 });
    row.runs++;
    row.seconds += r.seconds;
    row[r.result ?? (r.ran ? "unscored" : "failed")]++;
  }
  return rows;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [cmd, ...rest] = process.argv.slice(2);
  if (cmd === "quota") {
    for (const [g, q] of Object.entries(quotaNow())) console.log(`${g}: ${q.left}% left (${q.limits.map((l) => `${l.limit} ${l.left}%`).join(", ")})`);
  } else if (cmd === "run") runWork(parseArgs(rest));
  else if (cmd === "score") {
    const [id, result, ...note] = rest;
    if (!["ok", "fixed", "failed"].includes(result) || !readLog().some((e) => e.id === id)) stop("score <id> ok|fixed|failed [note]");
    log({ id, result, note: note.join(" ") });
  } else if (cmd === "report") {
    for (const [k, r] of Object.entries(summarize(readLog()))) console.log(`${k}: ${r.runs} runs, ok ${r.ok}, fixed ${r.fixed}, failed ${r.failed}, unscored ${r.unscored}, average ${Math.round(r.seconds / r.runs)} s`);
  } else stop("quota | run | score | report");
}
