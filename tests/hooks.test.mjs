import assert from "node:assert/strict";
import { mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { CHECKPOINT_LINE_MAX, DEBT_MIN_PROMPTS } from "../scripts/config.mjs";
import { makeVault, run, tempDir } from "./helpers.mjs";

const debts = (root) => {
  try {
    return readdirSync(join(root, ".claude", "state")).filter((n) => n.startsWith("debt-"));
  } catch {
    return [];
  }
};

// Başlangıç dosyaları önce oluşur (gerçekte zaten vardır), sonra oturum başlar ve mesajlar sayılır.
function session(root, id, prompts = DEBT_MIN_PROMPTS) {
  run("scripts/init.mjs", { root });
  const t = Date.now() + 50;
  while (Date.now() < t); // mtime'ların oturum başlangıcından önce kalması için
  run(".claude/hooks/session-start.mjs", { root, input: JSON.stringify({ session_id: id, source: "startup" }) });
  for (let i = 0; i < prompts; i++) run(".claude/hooks/prompt-count.mjs", { root, input: JSON.stringify({ session_id: id }) });
}

function transcript(lines) {
  const p = join(tempDir(), "t.jsonl");
  writeFileSync(p, lines.map((l) => JSON.stringify(l)).join("\n"));
  return p;
}
const toolUse = (name, input = {}) => ({ type: "assistant", message: { content: [{ type: "tool_use", id: "toolu_1", name, input }] } });

test("hafıza borcu: saf sohbet/araştırma oturumu borç bırakmaz", () => {
  const root = makeVault({});
  session(root, "s1");
  const tp = transcript([toolUse("Read", { file_path: "x" }), toolUse("Grep", { pattern: "y" })]);
  run(".claude/hooks/session-end.mjs", { root, input: JSON.stringify({ session_id: "s1", transcript_path: tp }) });
  assert.equal(debts(root).length, 0);
});

test("hafıza borcu: dosya yazan oturum borç bırakır, aynı oturum çoğaltmaz", () => {
  const root = makeVault({});
  session(root, "s2");
  const tp = transcript([toolUse("Edit", { file_path: "a" })]);
  run(".claude/hooks/session-end.mjs", { root, input: JSON.stringify({ session_id: "s2", transcript_path: tp }) });
  assert.equal(debts(root).length, 1);
  // Aynı oturum (ör. resume sonrası, araya SessionStart girmeden) tekrar kapanır: dosya çoğalmaz.
  for (let i = 0; i < DEBT_MIN_PROMPTS; i++) run(".claude/hooks/prompt-count.mjs", { root, input: JSON.stringify({ session_id: "s2" }) });
  run(".claude/hooks/session-end.mjs", { root, input: JSON.stringify({ session_id: "s2", transcript_path: tp }) });
  assert.equal(debts(root).length, 1);
});

test("hafıza borcu: git commit çalıştıran kabuk komutu iş sayılır; kısa oturum sayılmaz", () => {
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

test("hafıza borcu: transcript yoksa eski davranış (yalnız mesaj sayısı)", () => {
  const root = makeVault({});
  session(root, "s5");
  run(".claude/hooks/session-end.mjs", { root, input: JSON.stringify({ session_id: "s5" }) });
  assert.equal(debts(root).length, 1);
});

test("limit uyarıları geçerli JSON ve satır sınırını söyler", () => {
  const root = makeVault({});
  mkdirSync(join(root, ".claude", "state"), { recursive: true });
  const resets = Math.floor(Date.now() / 1000) + 3600;
  writeFileSync(join(root, ".claude", "state", "usage.json"), JSON.stringify({ at: Date.now(), windows: { five_hour: { pct: 95, resets } } }));
  for (const [hook, event] of [
    [".claude/hooks/prompt-count.mjs", "UserPromptSubmit"],
    [".claude/hooks/limit-watch.mjs", "PostToolUse"],
  ]) {
    const r = run(hook, { root, input: JSON.stringify({ session_id: "u1" }) });
    assert.equal(r.code, 0, r.stderr);
    const o = JSON.parse(r.stdout).hookSpecificOutput;
    assert.equal(o.hookEventName, event);
    assert.match(o.additionalContext, /^ACİL/);
    assert.ok(o.additionalContext.includes(`${CHECKPOINT_LINE_MAX} karakter`));
  }
});

test("hook'lar bozuk girdide çökmez", () => {
  const root = makeVault({});
  for (const h of ["session-start", "session-end", "prompt-count", "limit-watch", "limit-hit", "statusline"]) {
    const r = run(`.claude/hooks/${h}.mjs`, { root, input: "{bozuk json" });
    assert.equal(r.code, 0, `${h}: ${r.stderr}`);
  }
});
