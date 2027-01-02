// Handing work to the Antigravity CLI: quota, choice of model, reading the result and what may not be sent.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { utimesSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { DEFAULTS, dirtyFiles, groupOf, parseArgs, parseQuota, limitReached, permissions, pick, refusal, summarize, verdict, weekRuns, withDefaults } from "../scripts/delegate.mjs";
import { makeVault, run } from "./helpers.mjs";

const USAGE = "Gemini Models\tWeekly Limit Remaining\t93%\t2026-01-01T10:00:00Z\nGemini Models\tFive Hour Limit Remaining\t8%\t\nClaude and GPT models\tWeekly Limit Remaining\t96%\t\nClaude and GPT models\tFive Hour Limit Remaining\t100%";

test("quota: the tightest limit of a group counts", () => {
  const q = parseQuota(USAGE);
  assert.equal(q.gemini.left, 8);
  assert.equal(q.claude.left, 96);
  assert.deepEqual(parseQuota("not signed in"), {});
});

test("pick: the first model of the route that is not blocked", () => {
  const s = { ...DEFAULTS, routes: { code: ["gemini-4-carbon-high", "gemini-4-neon-high", "claude-sonnet-5-5-high"] }, blocked: ["carbon"] };
  assert.equal(pick("code", s), "gemini-4-neon-high");
  assert.equal(pick("unknown", s), null);
  assert.ok(limitReached("Quota exceeded for this model") && !limitReached("empty answer, refused: command"));
});

test("verdict: an empty answer is a failure even if agy says SUCCESS", () => {
  assert.equal(verdict(0, '{"status":"SUCCESS","response":"x"}').ok, true);
  const empty = verdict(0, '{"status":"SUCCESS","response":"","denied_actions":[{"action":"command"}]}');
  assert.equal(empty.ok, false);
  assert.match(empty.why, /refused: command/);
  assert.equal(verdict(1, "", "unknown model").ok, false);
  assert.equal(verdict(0, '{"status":"ERROR","error":"quota"}').why, "quota");
});

test("permissions: reading only unless --write, never commit or push", () => {
  assert.ok(permissions({}).deny.includes("write_file(*)"));
  const w = permissions(parseArgs(["--write", "--allow", "npm test"]));
  assert.ok(!w.deny.includes("write_file(*)") && w.deny.includes("command(git push)"));
  assert.deepEqual(w.allow, ["command(npm test)"]);
});

test("refusal: the vault is never the working folder", () => {
  const s = DEFAULTS;
  assert.match(refusal({ slug: "none", cwd: "/v/10-Me", s, root: "/v" }), /personal/);
  assert.match(refusal({ slug: "none", cwd: "/", s, root: "/v" }), /personal/);
  assert.equal(refusal({ slug: "none", cwd: "/vault-other", s, root: "/v" }), "");
});

test("run: private projects and projects without a source stay here", () => {
  const root = makeVault({
    "p.txt": "do it",
    "30-Projects/closed/Project.md": "---\nproject: closed\nsource: github.com/x/closed (private)\n---\n",
    "30-Projects/gizli/Project.md": "---\nproje: gizli\nkaynak: github.com/x/gizli (özel)\n---\n",
    "30-Projects/unknown/Project.md": "---\nproject: unknown\nsource:\n---\n",
  });
  for (const slug of ["closed", "gizli", "unknown", "missing"]) {
    const r = run("scripts/delegate.mjs", { root, args: ["run", "--kind", "code", "--project", slug, "--prompt", join(root, "p.txt")] });
    assert.equal(r.code, 4, slug + r.stderr);
  }
});

test("run: a bad project name, a missing prompt and bad minutes give a plain message", () => {
  const root = makeVault({ "p.txt": "do it" });
  const say = (...args) => run("scripts/delegate.mjs", { root, args: ["run", "--kind", "code", ...args] }).stderr;
  assert.match(say("--project", "../../x", "--prompt", join(root, "p.txt")), /Not a project name/);
  assert.match(say("--project", "none", "--prompt", join(root, "no.txt")), /was not found/);
  assert.match(say("--project", "none", "--prompt", join(root, "p.txt"), "--minutes", "soon"), /--minutes/);
});

test("a broken log line costs only that entry", () => {
  const root = makeVault({ "10-Me/Model-Log.jsonl": '{"id":"a","kind":"code","model":"m","seconds":4,"ran":true}\n{"id":"b","ki\n' });
  const r = run("scripts/delegate.mjs", { root, args: ["report"] });
  assert.match(r.stdout, /code · m: 1 runs/, r.stderr);
});

test("dirtyFiles: a new change to an already changed file is seen", () => {
  const root = makeVault({ "a.txt": "1" });
  spawnSync("git", ["init", "-q", root]);
  const before = dirtyFiles(root);
  writeFileSync(join(root, "a.txt"), "22");
  utimesSync(join(root, "a.txt"), new Date(), new Date(Date.now() + 5000));
  const line = "?? a.txt";
  assert.ok(before.has(line) && dirtyFiles(root).get(line) !== before.get(line));
});

test("summarize: a score belongs to its run", () => {
  const rows = summarize([
    { id: "a", kind: "code", model: "m", seconds: 10, ran: true },
    { id: "a", result: "fixed" },
    { id: "b", kind: "code", model: "m", seconds: 20, ran: false },
  ]);
  assert.deepEqual(rows["code · m"], { runs: 2, ok: 0, fixed: 1, failed: 1, unscored: 0, seconds: 30 });
});

test("groupOf: gemini models map to gemini, all others to claude", () => {
  assert.equal(groupOf("gemini-4-neon-high"), "gemini");
  assert.equal(groupOf("gemini-helium-medium"), "gemini");
  assert.equal(groupOf("claude-sonnet-5-5-high"), "claude");
  assert.equal(groupOf("gpt-5"), "claude");
});

test("parseArgs: collects repeated --allow, --write flag and key-value options", () => {
  assert.deepEqual(parseArgs([]), { allow: [] });
  assert.deepEqual(
    parseArgs([
      "--kind", "code",
      "--project", "app",
      "--write",
      "--prompt", "task.md",
      "--cwd", "/tmp/app",
      "--model", "gemini-4-neon-high",
      "--allow", "npm test",
      "--allow", "git status",
      "--minutes", "5",
    ]),
    {
      allow: ["npm test", "git status"],
      kind: "code",
      project: "app",
      write: true,
      prompt: "task.md",
      cwd: "/tmp/app",
      model: "gemini-4-neon-high",
      minutes: "5",
    },
  );
});

test("verdict: error paths for invalid JSON, non-zero exit, failed status and blank response", () => {
  const noJsonEmptyErr = verdict(2, "not-json");
  assert.equal(noJsonEmptyErr.ok, false);
  assert.equal(noJsonEmptyErr.why, "no JSON (exit 2)");

  const longErr = verdict(1, "{", "  " + "x".repeat(350) + "  ");
  assert.equal(longErr.ok, false);
  assert.equal(longErr.why, `no JSON (exit 1) ${"x".repeat(300)}`);

  const nonZeroSuccess = verdict(1, '{"status":"SUCCESS","response":"partial","usage":{"total_tokens":12}}');
  assert.equal(nonZeroSuccess.ok, false);
  assert.equal(nonZeroSuccess.why, "SUCCESS (exit 1)");
  assert.equal(nonZeroSuccess.response, "partial");
  assert.equal(nonZeroSuccess.tokens, 12);

  const failedNoError = verdict(0, '{"status":"FAILED","response":"out"}');
  assert.equal(failedNoError.ok, false);
  assert.equal(failedNoError.why, "FAILED (exit 0)");

  const longError = verdict(1, JSON.stringify({ status: "ERROR", error: "e".repeat(350) }));
  assert.equal(longError.ok, false);
  assert.equal(longError.why, "e".repeat(300));

  const blankNoDenied = verdict(0, '{"status":"SUCCESS","response":"  \\n\\t  "}');
  assert.equal(blankNoDenied.ok, false);
  assert.equal(blankNoDenied.why, "empty answer");
  assert.deepEqual(blankNoDenied.denied, []);

  const multiDenied = verdict(0, '{"status":"SUCCESS","response":"","denied_actions":[{"action":"command"},{"action":"write_file"}]}');
  assert.equal(multiDenied.ok, false);
  assert.equal(multiDenied.why, "empty answer, refused: command, write_file");
  assert.deepEqual(multiDenied.denied, ["command", "write_file"]);
});

test("summarize: counts unscored runs, handles missing kind and ignores orphan scores", () => {
  const rows = summarize([
    { id: "r1", kind: "research", model: "gemini-4-neon-medium", seconds: 15, ran: true },
    { id: "r2", kind: "research", model: "gemini-4-neon-medium", seconds: 25, ran: true },
    { id: "r2", result: "ok" },
    { id: "r3", kind: "", model: "gemini-4-neon-low", seconds: 5, ran: true },
    { id: "orphan", result: "failed" },
  ]);
  assert.deepEqual(rows["research · gemini-4-neon-medium"], {
    runs: 2,
    ok: 1,
    fixed: 0,
    failed: 0,
    unscored: 1,
    seconds: 40,
  });
  assert.deepEqual(rows["- · gemini-4-neon-low"], {
    runs: 1,
    ok: 0,
    fixed: 0,
    failed: 0,
    unscored: 1,
    seconds: 5,
  });
  assert.equal(Object.keys(rows).length, 2);
});

test("settings: own routes are added to the defaults; broken input does not crash", () => {
  const s = withDefaults({ routes: { code: ["x"] } });
  assert.deepEqual(s.routes.code, ["x"]);
  assert.deepEqual(s.routes.small, DEFAULTS.routes.small);
  assert.deepEqual(withDefaults({ first: "code" }).first, DEFAULTS.first);
  assert.equal(verdict(1, "null", null).ok, false);
  assert.deepEqual(parseArgs(["--allow"]).allow, []);
});

const agent = (root, tool_input) => {
  const r = run(".claude/hooks/project-rules.mjs", { root, input: JSON.stringify({ session_id: "d", tool_name: "Agent", tool_input }) });
  assert.equal(r.code, 0, r.stderr);
  return r.stdout ? JSON.parse(r.stdout).hookSpecificOutput : null;
};

test("hook: a general agent needs a reason to stay with Claude, every time", () => {
  const root = makeVault({ "10-Me/Profile.md": "---\nlang: en\n---\n", "10-Me/delegate.json": "{}" });
  for (const subagent_type of [undefined, "general-purpose", "Explore"]) {
    for (let i = 0; i < 2; i++) assert.match(agent(root, { subagent_type, prompt: "project: none\nsummarize x" }).permissionDecisionReason, /research, small, media.*claude: <reason>/s);
    assert.equal(agent(root, { subagent_type, prompt: "project: none\nclaude: needs the vault\nsummarize x" }), null);
  }
  assert.ok(agent(root, { prompt: "claude:\nsummarize x" }), "an empty reason does not count");
  assert.equal(agent(root, { prompt: "project: none\nclaude: özel\nx" }), null, "a short reason is enough");
  assert.ok(agent(root, { prompt: "project: none\nexplain this log:\n\n\nclaude: command exited with code 1" }), "quoted text further down is not a reason");
  assert.equal(agent(root, { subagent_type: "yazar", prompt: "write" }), null, "an agent written for one job is left alone");
});

test("hook: without settings, or with broken ones, agents start as before", () => {
  for (const files of [{}, { "10-Me/delegate.json": "{broken" }, { "10-Me/delegate.json": '{"first": []}' }]) assert.equal(agent(makeVault(files), { prompt: "project: none\nx" }), null);
});

test("weekRuns: only runs of the last 7 days, scores do not count", () => {
  const now = new Date("2026-01-10T12:00:00Z");
  assert.equal(weekRuns([{ id: "a", at: "2026-01-09T12:00:00Z" }, { id: "a", result: "ok" }, { id: "b", at: "2026-01-02T12:00:00Z" }], now), 1);
});

test("summary: says what goes to Gemini and how much went this week, only if it is set up", () => {
  const base = { "10-Me/Profile.md": "---\nlang: en\n---\n- Name: T\n" };
  const text = (files) => run("scripts/context.mjs", { root: makeVault({ ...base, ...files }) }).stdout;
  assert.doesNotMatch(text({}), /Work for Gemini/);
  assert.match(text({ "10-Me/delegate.json": "{}" }), /last 7 days: 0\. Tell the user once/);
  const line = JSON.stringify({ id: "a", at: new Date().toISOString() });
  assert.match(text({ "10-Me/delegate.json": "{}", "10-Me/Model-Log.jsonl": `${line}\n` }), /last 7 days: 1\.\n/);
});
