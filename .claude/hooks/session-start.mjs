// SessionStart hook: starts the session state, creates missing starter files and adds the short summary of the brain
// to the context. The summary itself comes from scripts/context.mjs (clients without hooks run that directly);
// its byte budget is scripts/config.mjs → CONTEXT_BUDGET_BYTES. For details the agent opens the file itself.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ensureStarter } from "../../scripts/init.mjs";
import { buildContext } from "../../scripts/context.mjs";
import { RE, ROOT, msg } from "../../scripts/i18n.mjs";
import { updateNotice } from "../../scripts/update.mjs";
import { dropSession, hookInput, readSession, sweepStale, takeDebts, takeLimitHit, writeSession } from "./lib.mjs";

// Session state: message counter and start time (for the debt check at SessionEnd).
let debts = [];
let limitHit = null;
let cwd = null;
let source = null;
try {
  const input = hookInput();
  const { session_id } = input;
  source = input.source ?? null;
  cwd = input.cwd ?? null;
  sweepStale();
  // resume/compact continue the same session: counter and start are kept.
  if (!(source === "resume" || source === "compact") || !readSession(session_id)) {
    writeSession(session_id, { start: Date.now(), prompts: 0 });
  }
  // In a compacted conversation the rules shown earlier are gone: let project-rules show them again.
  if (source !== "resume") dropSession(`rules-${session_id}`);
  debts = takeDebts();
  // compact is the same session: the limit mark is kept for the next new one.
  if (source !== "compact") limitHit = takeLimitHit();
} catch {
  /* the context is given even if the state cannot be kept */
}

let created = [];
try {
  created = ensureStarter();
} catch {
  /* carry on silently in a read-only environment */
}

// A new version of devbrain: only when a session really starts, and not while setup is still open.
let update = false;
try {
  if (source === "startup" && !RE.empty.test(readFileSync(join(ROOT, "10-Me", "Profile.md"), "utf8"))) update = updateNotice();
} catch {
  /* the check never gets in the way of a session */
}

let out;
try {
  out = buildContext({ cwd, debts, limitHit, created, update }).text;
} catch (e) {
  out = `# ${msg().context.title}\n${msg().context.failed(String(e?.message || e).slice(0, 120))}\n`;
}

process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: "SessionStart", additionalContext: out } }));
