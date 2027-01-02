// Single source of settings: hooks, scripts and tests read their limits from here.
// The docs (AGENTS.md, skills, README) refer to these values; if you change one, update them too.

// ── Session cards (Session/Last-Session.md) ───────────────────
export const CARDS_KEEP = 5; // this many cards stay, older ones go to 90-Archive/Sessions.md (scripts/cards.mjs archive)
export const CARD_MAX_CHARS = 1000; // upper limit per card (heading included)

// ── Rules (10-Me/Rules.md) ────────────────────────────────────
export const RULE_MAX_CHARS = 300; // a longer line should move its detail to Rules-Detail.md and leave (detail: …)
export const RULE_TEXT_MAX_CHARS = 200; // rule text without "— why:" and the detail pointer

// ── Showing rules automatically (scripts/rules.mjs) ───────────
export const RULE_UNUSED_DAYS = 60; // the audit lists rule sets that entered no work for this many days
export const PROJECT_RULES_MAX_CHARS = 6000; // upper limit of the rule text added per project
export const PROJECT_LESSONS_MAX_CHARS = 2500; // the same for its lessons; newest on top, the rest stays in the file
export const PROJECT_NAME_MIN = 7; // shorter project names are not searched in plain text; "project: <slug>" or the folder path is needed

// ── Checkpoint (Session/Checkpoint.md) ────────────────────────
export const CHECKPOINT_LINE_MAX = 300; // per line; details go to Project.md or the agent's report
export const SHELF_DAYS = 3; // work and open topics untouched for this long (or undated) go on the shelf: kept, but not in the summary

// ── Dated reminders (Session/Reminders.md) ────────────────────
export const REMINDER_DAYS = 3; // deadline, exam, appointment: enters the summary this many days before, drops out once it has passed

// ── Open topics (Session/Open-Topics.md) ──────────────────────
export const TOPIC_STALE_DAYS = 7;
// Optional status tag at the end of a line: "… — next: <step> [status]". No tag means "waiting".
//   waiting      actionable; the audit flags it when stale
//   reply        waiting for an answer from the user or someone else; the audit flags it when stale
//   no-reminder  the user will bring it up; not shown at session start, never stale
// Other languages write these in their own words (locales → terms.topicStatus).
export const TOPIC_STATUSES = ["waiting", "reply", "no-reminder"];

// ── Memory debt (SessionEnd) ──────────────────────────────────
export const DEBT_MIN_PROMPTS = 5; // shorter sessions need no card
// If one of these tools was used, the session did work (pure chat or research is not a debt).
export const DEBT_WORK_TOOLS = ["Edit", "Write", "MultiEdit", "NotebookEdit", "Agent", "Task"];

// ── Updating devbrain (scripts/update.mjs) ────────────────────
export const UPDATE_REPO = "https://github.com/berkaycinar-dev/devbrain.git"; // always updated from here, whatever origin is
export const UPDATE_BRANCH = "main";
export const UPDATE_CHECK_HOURS = 24; // turned off with: node scripts/update.mjs --notify off

// ── Session-start context (scripts/context.mjs) ───────────────
// Total budget in UTF-8 bytes. Claude Code may put large hook output in a file and show the model only
// its beginning; the budget keeps the summary below that.
export const CONTEXT_BUDGET_BYTES = 5900;
// First-round limits per section (bytes). What is left is handed out in priority order in a second round.
export const CONTEXT_CAPS = {
  reminders: 400,
  inbox: 350,
  checkpoint: 1200,
  debt: 500,
  update: 300,
  delegate: 500,
  rules: 2200,
  profile: 400,
  projects: 600,
  lastCard: 600,
  topics: 800,
};
// Clipping steps (characters): lines are shortened first; if that is not enough, lines drop from the end.
export const CONTEXT_LINE_LEVELS = {
  checkpoint: [CHECKPOINT_LINE_MAX, 130],
  rules: [160, 120, 90, 70],
  topics: [100, 80],
  lastCard: [300, 200],
  projects: [200],
};
