// Shared helpers of the hooks: session state and "memory debt" marks.
// State lives in .claude/state/ (git-ignored). No error may bring a hook down.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { DEBT_MIN_PROMPTS, DEBT_WORK_TOOLS } from "../../scripts/config.mjs";
import { ROOT } from "../../scripts/i18n.mjs";

export const STATE = join(ROOT, ".claude", "state");
export const LAST_SESSION = join(ROOT, "Session", "Last-Session.md");
// Sessions with fewer messages need no card (scripts/config.mjs).
export const MIN_PROMPTS = DEBT_MIN_PROMPTS;

export function hookInput() {
  if (process.stdin.isTTY) return {};
  try {
    return JSON.parse(readFileSync(0, "utf8") || "{}");
  } catch {
    return {};
  }
}

function stateFile(sessionId, prefix = "session") {
  if (!sessionId) return null;
  const key = createHash("sha256").update(String(sessionId)).digest("hex").slice(0, 16);
  return join(STATE, `${prefix}-${key}.json`);
}

export function readSession(sessionId) {
  const f = stateFile(sessionId);
  if (!f || !existsSync(f)) return null;
  try {
    return JSON.parse(readFileSync(f, "utf8"));
  } catch {
    return null;
  }
}

export function writeSession(sessionId, data) {
  const f = stateFile(sessionId);
  if (f) writeJson(f, data);
}

export function dropSession(sessionId) {
  const f = stateFile(sessionId);
  if (f) rmSync(f, { force: true });
}

export function stamp(d = new Date()) {
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

export function mtime(path) {
  try {
    return statSync(path).mtimeMs;
  } catch {
    return 0;
  }
}

// Reads and deletes the debt lines left by earlier sessions.
export function takeDebts() {
  if (!existsSync(STATE)) return [];
  const out = [];
  for (const name of readdirSync(STATE)) {
    if (!name.startsWith("debt-")) continue;
    const f = join(STATE, name);
    try {
      out.push(readFileSync(f, "utf8").trim());
    } catch {
      /* skip what cannot be read */
    }
    rmSync(f, { force: true });
  }
  return out.filter(Boolean);
}

// One debt file per session: if the same session closes again (after a resume) it is overwritten, not multiplied.
export function writeDebt(text, sessionId) {
  mkdirSync(STATE, { recursive: true });
  const f = stateFile(sessionId, "debt")?.replace(/\.json$/, ".txt") ?? join(STATE, `debt-${Date.now()}.txt`);
  writeFileSync(f, text, "utf8");
}

// Was work done in the session? true/false; null (unknown) if the transcript cannot be read.
// Signals: a tool call that writes files or starts an agent, a shell command with git commit/push/merge,
// or a Checkpoint updated during the session. Pure chat and research (Read, Grep, Web…) do not count.
export function workSignal({ transcriptPath, start }) {
  if (mtime(CHECKPOINT) > start) return true;
  if (!transcriptPath || !existsSync(transcriptPath)) return null;
  let t;
  try {
    t = readFileSync(transcriptPath, "utf8");
  } catch {
    return null;
  }
  const tools = DEBT_WORK_TOOLS.join("|");
  if (new RegExp(`"type":"tool_use"[^{}]*?"name":"(?:${tools})"`).test(t)) return true;
  if (/"name":"(?:Bash|PowerShell)","input":\{"command":"[^"]*\bgit\b[^"]*\b(?:commit|push|merge)\b/.test(t)) return true;
  return false;
}

// When each rule set was last used (brain-audit finds the ones unused for a long time).
export function recordRuleUse(ids) {
  const f = join(STATE, "rule-use.json");
  const v = readJson(f) ?? { since: Date.now(), last: {} };
  for (const id of ids) v.last[id] = Date.now();
  writeJson(f, v);
}

// Cleans up state files of sessions that never closed (crashed or killed).
export function sweepStale(days = 7) {
  if (!existsSync(STATE)) return;
  const limit = Date.now() - days * 864e5;
  for (const name of readdirSync(STATE)) {
    const f = join(STATE, name);
    if (name.startsWith("session-") && mtime(f) < limit) rmSync(f, { force: true });
  }
}

// ── Checkpoint and limit cut-off ─────────────────────────────
// Checkpoint: the list of work running right now. Claude writes it, SessionStart shows it on top.
export const CHECKPOINT = join(ROOT, "Session", "Checkpoint.md");
const LIMIT_HIT = join(STATE, "limit-hit.json");

function readJson(f) {
  try {
    return JSON.parse(readFileSync(f, "utf8"));
  } catch {
    return null;
  }
}

// Hooks of parallel tool calls write the same file; the rename keeps a reader from seeing half of it.
function writeJson(f, data) {
  mkdirSync(STATE, { recursive: true });
  const tmp = `${f}.${process.pid}.tmp`;
  writeFileSync(tmp, JSON.stringify(data), "utf8");
  try {
    renameSync(tmp, f);
  } catch {
    // Windows refuses while another process has the file open
    writeFileSync(f, JSON.stringify(data), "utf8");
    rmSync(tmp, { force: true });
  }
}

export function markLimitHit(error) {
  writeJson(LIMIT_HIT, { at: Date.now(), error: String(error || "rate_limit") });
}

// Reads and deletes the mark that the previous session was cut off by the limit.
export function takeLimitHit() {
  const v = readJson(LIMIT_HIT);
  rmSync(LIMIT_HIT, { force: true });
  return v;
}
