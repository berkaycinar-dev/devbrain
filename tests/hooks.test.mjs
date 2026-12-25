import assert from "node:assert/strict";
import { readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { DEBT_MIN_PROMPTS } from "../scripts/config.mjs";
import { makeVault, run, tempDir } from "./helpers.mjs";

const debts = (root) => {
  try {
    return readdirSync(join(root, ".claude", "state")).filter((n) => n.startsWith("debt-"));
  } catch {
    return [];
  }
};

// Starter files are created first (in real use they exist already), then the session starts and messages are counted.
function session(root, id, prompts = DEBT_MIN_PROMPTS) {
  run("scripts/init.mjs", { root });
  const t = Date.now() + 50;
  while (Date.now() < t); // so that the mtimes are older than the session start
  run(".claude/hooks/session-start.mjs", { root, input: JSON.stringify({ session_id: id, source: "startup" }) });
  for (let i = 0; i < prompts; i++) run(".claude/hooks/prompt-count.mjs", { root, input: JSON.stringify({ session_id: id }) });
}

function transcript(lines) {
  const p = join(tempDir(), "t.jsonl");
  writeFileSync(p, lines.map((l) => JSON.stringify(l)).join("\n"));
  return p;
}
const toolUse = (name, input = {}) => ({ type: "assistant", message: { content: [{ type: "tool_use", id: "toolu_1", name, input }] } });

test("memory debt: pure chat or research leaves none", () => {
  const root = makeVault({});
  session(root, "s1");
  const tp = transcript([toolUse("Read", { file_path: "x" }), toolUse("Grep", { pattern: "y" })]);
  run(".claude/hooks/session-end.mjs", { root, input: JSON.stringify({ session_id: "s1", transcript_path: tp }) });
  assert.equal(debts(root).length, 0);
});

test("memory debt: a session that wrote files leaves one, and only one", () => {
  const root = makeVault({});
  session(root, "s2");
  const tp = transcript([toolUse("Edit", { file_path: "a" })]);
  run(".claude/hooks/session-end.mjs", { root, input: JSON.stringify({ session_id: "s2", transcript_path: tp }) });
  assert.equal(debts(root).length, 1);
  // The same session closes again (e.g. after a resume, without a SessionStart in between): no second file.
  for (let i = 0; i < DEBT_MIN_PROMPTS; i++) run(".claude/hooks/prompt-count.mjs", { root, input: JSON.stringify({ session_id: "s2" }) });
  run(".claude/hooks/session-end.mjs", { root, input: JSON.stringify({ session_id: "s2", transcript_path: tp }) });
  assert.equal(debts(root).length, 1);
});

test("memory debt: a shell command with git commit counts as work; a short session does not", () => {
  const root = makeVault({});
  session(root, "s3");
  const tp = transcript([toolUse("Bash", { command: "git -C /x commit -m y" })]);
  run(".claude/hooks/session-end.mjs", { root, input: JSON.stringify({ session_id: "s3", transcript_path: tp }) });
  assert.equal(debts(root).length, 1);
  const root2 = makeVault({});
  session(root2, "s4", DEBT_MIN_PROMPTS - 1);
  run(".claude/hooks/session-end.mjs", { root: root2, input: JSON.stringify({ session_id: "s4", transcript_path: tp }) });
  assert.equal(debts(root2).length, 0);
});

test("memory debt: without a transcript only the message count decides", () => {
  const root = makeVault({});
  session(root, "s5");
  run(".claude/hooks/session-end.mjs", { root, input: JSON.stringify({ session_id: "s5" }) });
  assert.equal(debts(root).length, 1);
});

test("close to the usage limit nothing is added to messages; the statusline only shows the number", () => {
  const root = makeVault({});
  const input = JSON.stringify({ session_id: "u1", rate_limits: { five_hour: { used_percentage: 95 } } });
  assert.equal(run(".claude/hooks/statusline.mjs", { root, input }).stdout, "5h 95%\n");
  assert.equal(run(".claude/hooks/prompt-count.mjs", { root, input }).stdout, "");
});

test("a session cut off by the usage limit is reported once by the next one", () => {
  const root = makeVault({ "10-Me/Profile.md": "---\nlang: en\n---\n# Profile\n" });
  run(".claude/hooks/limit-hit.mjs", { root, input: JSON.stringify({ session_id: "l1", error: "rate_limit" }) });
  const start = (session_id) => run(".claude/hooks/session-start.mjs", { root, input: JSON.stringify({ session_id, source: "startup" }) }).stdout;
  assert.match(start("l2"), /cut off by the usage limit/);
  assert.doesNotMatch(start("l3"), /cut off by the usage limit/);
});

test("hooks do not crash on broken input", () => {
  const root = makeVault({});
  for (const h of ["session-start", "session-end", "prompt-count", "project-rules", "limit-hit", "statusline"]) {
    const r = run(`.claude/hooks/${h}.mjs`, { root, input: "{broken json" });
    assert.equal(r.code, 0, `${h}: ${r.stderr}`);
  }
});
