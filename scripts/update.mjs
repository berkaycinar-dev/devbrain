// Updates devbrain itself from the official repository. Your notes are git-ignored and are not touched.
//   node scripts/update.mjs --check           what is installed, what is new (changes no files)
//   node scripts/update.mjs                   update, then init and doctor
//   node scripts/update.mjs --rollback        back to the version before the last update
//   node scripts/update.mjs --notify off|on   the daily check at session start
//
// The source is always UPDATE_REPO, not `origin`: origin may be the user's own private backup.
// Nothing is forced: if a system file was edited or the merge conflicts, everything stays as it was.
// Two private refs keep the state: refs/devbrain/previous (before the update) and refs/devbrain/updated (after it).
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { UPDATE_BRANCH, UPDATE_CHECK_HOURS, UPDATE_REPO } from "./config.mjs";
import { ROOT, msg } from "./i18n.mjs";

const SOURCE = process.env.DEVBRAIN_UPDATE_REPO || UPDATE_REPO; // the variable is for the tests
const UPSTREAM = "refs/devbrain/upstream";
const PREVIOUS = "refs/devbrain/previous";
const UPDATED = "refs/devbrain/updated";
const STATE = join(ROOT, ".claude", "state", "update-check.json");
const SHOWN = 10; // changes and files listed by name

// The variables git sets inside its own hooks would point us at another repository.
const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^GIT_(DIR|WORK_TREE|INDEX_FILE|PREFIX)$/.test(k)));
Object.assign(env, { GIT_TERMINAL_PROMPT: "0", GCM_INTERACTIVE: "never" });

const git = (args, timeout = 15_000) =>
  execFileSync("git", ["-C", ROOT, ...args], { encoding: "utf8", env, timeout, windowsHide: true, stdio: ["ignore", "pipe", "ignore"] }).trim();
const tryGit = (...args) => {
  try {
    return git(args);
  } catch {
    return null;
  }
};
const lines = (s) => (s ? s.split("\n").filter(Boolean) : []);
const contains = (commit, ref = "HEAD") => tryGit("merge-base", "--is-ancestor", commit, ref) !== null;
const label = (ref) => tryGit("show", "-s", "--format=%cs (%h)", ref);

class Stop extends Error {}
const stop = (text) => {
  throw new Stop(text);
};
const list = (items) => items.slice(0, SHOWN).map((x) => `- ${x}`).join("\n") + (items.length > SHOWN ? `\n- … (+${items.length - SHOWN})` : "");

function assertRepo() {
  // An empty prefix means that ROOT itself is the top of the repository, not a folder inside another one.
  if (tryGit("rev-parse", "--show-prefix") !== "" || tryGit("rev-parse", "HEAD") === null) stop(msg().update.noGit);
}

function fetchUpstream() {
  try {
    git(["fetch", "--quiet", "--no-tags", SOURCE, `+refs/heads/${UPDATE_BRANCH}:${UPSTREAM}`], 90_000);
  } catch {
    stop(msg().update.offline);
  }
  const base = tryGit("merge-base", "HEAD", UPSTREAM);
  if (!base) stop(msg().update.unrelated);
  return base;
}

// Conditions for changing files at all. git protects edited tracked files, but silently replaces git-ignored
// ones, and those are the user's notes: a file the target adds must not exist here yet.
function assertSafe(from, target) {
  const t = msg().update;
  if (tryGit("symbolic-ref", "-q", "HEAD") === null) stop(t.detached);
  const edited = lines(git(["-c", "core.quotePath=false", "status", "--porcelain", "--untracked-files=no"])).map((l) => l.replace(/^\s*\S+\s+/, ""));
  if (edited.length) stop(`${t.edited}\n${list(edited)}`);
  const added = lines(git(["-c", "core.quotePath=false", "diff", "--no-renames", "--name-only", "--diff-filter=A", from, target]));
  const taken = added.filter((f) => existsSync(join(ROOT, f)) && !tryGit("ls-files", "--", f));
  if (taken.length) stop(`${t.taken}\n${list(taken)}`);
}

export function check() {
  const t = msg().update;
  assertRepo();
  const base = fetchUpstream();
  if (contains(UPSTREAM)) return console.log(t.current(label(UPSTREAM)));
  const changes = lines(git(["log", "--no-merges", "--format=%s", `${base}..${UPSTREAM}`]));
  console.log(`${t.installed}: ${label(base)}\n${t.available}: ${label(UPSTREAM)}\n\n${t.changes(changes.length)}\n${list(changes)}\n\n${t.how}`);
}

function update() {
  const t = msg().update;
  assertRepo();
  const base = fetchUpstream();
  if (contains(UPSTREAM)) return console.log(t.current(label(UPSTREAM)));
  assertSafe(base, UPSTREAM);
  const before = git(["rev-parse", "HEAD"]);
  // Fast-forward in a plain clone; a merge commit if the user has commits of their own (e.g. a private backup).
  const identity = tryGit("var", "GIT_COMMITTER_IDENT") ? [] : ["-c", "user.name=devbrain", "-c", "user.email=devbrain@localhost"];
  try {
    git([...identity, "merge", "--quiet", "--no-edit", UPSTREAM], 60_000);
  } catch {
    const conflicts = lines(tryGit("-c", "core.quotePath=false", "diff", "--name-only", "--diff-filter=U"));
    if (tryGit("rev-parse", "-q", "--verify", "MERGE_HEAD")) tryGit("merge", "--abort");
    stop(`${t.conflict}${conflicts.length ? `\n${list(conflicts)}` : ""}`);
  }
  git(["update-ref", PREVIOUS, before]);
  git(["update-ref", UPDATED, "HEAD"]);
  console.log(`${t.done(label(base), label(UPSTREAM))}\n`);
  afterwards();
}

function rollback() {
  const t = msg().update;
  assertRepo();
  const previous = tryGit("rev-parse", "-q", "--verify", PREVIOUS);
  if (!previous) stop(t.noPrevious);
  if (git(["rev-parse", "HEAD"]) !== tryGit("rev-parse", "-q", "--verify", UPDATED)) stop(t.moved);
  assertSafe("HEAD", previous);
  git(["reset", "--quiet", "--keep", previous]); // --keep refuses to touch edited files, unlike --hard
  git(["update-ref", "-d", PREVIOUS]);
  git(["update-ref", "-d", UPDATED]);
  console.log(`${t.rolledBack}\n`);
  afterwards();
}

// In new processes, so that they run the code that has just arrived.
function afterwards() {
  const ok = ["init.mjs", "doctor.mjs"].map((f) => {
    const script = join(ROOT, "scripts", f);
    return !existsSync(script) || spawnSync(process.execPath, [script], { cwd: ROOT, stdio: "inherit", windowsHide: true }).status === 0;
  });
  if (ok.includes(false)) {
    console.log(`\n${msg().update.checkFailed}`);
    process.exitCode = 1;
  }
}

// ── Daily check at session start ─────────────────────────────
// state: { off, checked: time of the last check, latest: newest official commit, told: the one the user was told about }
function readState() {
  try {
    return JSON.parse(readFileSync(STATE, "utf8"));
  } catch {
    return {};
  }
}
function writeState(change) {
  mkdirSync(dirname(STATE), { recursive: true });
  writeFileSync(STATE, JSON.stringify({ ...readState(), ...change }), "utf8");
}

// Runs in the background: only asks the official repository for its newest commit. Silent without a network.
function lookUp() {
  try {
    const latest = git(["ls-remote", SOURCE, `refs/heads/${UPDATE_BRANCH}`], 20_000).split(/\s/)[0];
    if (/^[0-9a-f]{40,64}$/.test(latest)) writeState({ latest });
  } catch {
    /* offline: try again tomorrow */
  }
}

// Called by the SessionStart hook. Never waits for the network: it shows what the last check found and, at most once
// every UPDATE_CHECK_HOURS, starts the next check in the background. Returns true if there is a new version to mention.
export function updateNotice(now = Date.now()) {
  if (!existsSync(join(ROOT, ".git"))) return false;
  const s = readState();
  if (s.off) return false;
  if (!(now - (s.checked ?? 0) < UPDATE_CHECK_HOURS * 3_600_000)) {
    writeState({ checked: now }); // before starting, so that parallel sessions and failures do not repeat it
    spawn(process.execPath, [fileURLToPath(import.meta.url), "--look-up"], { cwd: ROOT, detached: true, stdio: "ignore", windowsHide: true })
      .on("error", () => {})
      .unref();
  }
  if (!s.latest || s.latest === s.told || contains(s.latest)) return false;
  writeState({ told: s.latest });
  return true;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const [cmd, value] = process.argv.slice(2);
  const t = msg().update;
  try {
    if (cmd === "--look-up") lookUp();
    else if (cmd === "--check") check();
    else if (cmd === "--rollback") rollback();
    else if (cmd === "--notify" && (value === "on" || value === "off")) {
      writeState({ off: value === "off" });
      console.log(value === "off" ? t.notifyOff : t.notifyOn);
    } else if (cmd === undefined) update();
    else {
      console.log(`${msg().cli.usage}: node scripts/update.mjs [--check | --rollback | --notify on|off]`);
      process.exitCode = 1;
    }
  } catch (e) {
    console.error(e instanceof Stop ? e.message : `${msg().cli.error}: ${e.message}`);
    process.exitCode = 1;
  }
}
