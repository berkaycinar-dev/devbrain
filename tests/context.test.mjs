import assert from "node:assert/strict";
import { existsSync, utimesSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { CHECKPOINT_LINE_MAX, CONTEXT_BUDGET_BYTES } from "../scripts/config.mjs";
import { dueReminders, fitSections, short, splitCheckpoint } from "../scripts/context.mjs";
import { REPO, bytes, denseVault, makeVault, run, today } from "./helpers.mjs";

const sec = (title, n, len, extra = {}) => ({
  title,
  path: `${title}.md`,
  lines: Array.from({ length: n }, (_, i) => `- ${title} ${i} ` + "ğ".repeat(len)),
  ...extra,
});

test("short: cuts at a word boundary, leaves short text alone", () => {
  assert.equal(short("kısa", 10), "kısa");
  const s = short("bir iki üç dört beş altı yedi", 12);
  assert.ok(s.length <= 12 && s.endsWith("…"));
});

test("fitSections: the total stays within the budget in UTF-8 bytes", () => {
  for (const budget of [800, 2000, 5500]) {
    const r = fitSections("# başlık\n", [sec("A", 30, 200), sec("B", 40, 150, { levels: [100, 60] }), sec("C", 10, 50)], budget);
    assert.ok(r.bytes <= budget, `${r.bytes} > ${budget}`);
    assert.equal(r.bytes, bytes(r.text));
  }
});

test("fitSections: priority is kept, the shortened section is named at the end", () => {
  const r = fitSections("# h\n", [sec("Önce", 5, 40), sec("Sonra", 200, 100)], 2000);
  assert.ok(r.text.includes("Önce 4"), "the section with higher priority stays complete");
  assert.match(r.text, /more lines, full text: Sonra\.md/);
  assert.match(r.text, /Shortened: Sonra:/);
});

test("fitSections: a section that does not fit stays as title and file path", () => {
  const r = fitSections("# h\n", [sec("Büyük", 50, 300, { tail: ["x".repeat(900)] }), sec("Küçük", 1, 5)], 1200);
  assert.match(r.text, /=== Büyük ===\n\(over budget; full text: Büyük\.md\)/);
  assert.ok(r.text.includes("Küçük 0"));
});

test("hook: with a dense memory the output is valid JSON and within budget", () => {
  const root = denseVault();
  const r = run(".claude/hooks/session-start.mjs", { root, input: JSON.stringify({ session_id: "t1", source: "startup", cwd: root }) });
  assert.equal(r.code, 0, r.stderr);
  const ctx = JSON.parse(r.stdout).hookSpecificOutput.additionalContext;
  assert.ok(bytes(ctx) <= CONTEXT_BUDGET_BYTES, `${bytes(ctx)} B`);
  // Unfinished work on top, lines clipped, and the output says so
  assert.ok(ctx.indexOf("=== YARIM KALAN İŞ ===") < ctx.indexOf("=== Kurallar ==="));
  const cpLines = ctx.split("\n").filter((l) => /^- \d{4}-\d{2}-\d{2} 00:0\d · proje-/.test(l));
  assert.ok(cpLines.length > 0);
  for (const l of cpLines) assert.ok(l.length <= CHECKPOINT_LINE_MAX + 1, `${l.length}`);
  assert.match(ctx, /karakterde kırpıldı/);
  assert.match(ctx, /Bağlam bütçesi \d+ B\. Kısalan:/);
});

test("hook: no-reminder and old topics are not shown, only counted", () => {
  const root = makeVault({
    "10-Me/Profile.md": "# Profil\n- Ad / hitap: T\n",
    "Session/Open-Topics.md": `## Açık\n- ${today()} · a: görünür — sonraki: x\n- 2026-01-01 · a: bayat konu — sonraki: x\n- ${today()} · a: sessiz konu [hatirlatma-yok]\n`,
  });
  const ctx = JSON.parse(run(".claude/hooks/session-start.mjs", { root, input: "{}" }).stdout).hookSpecificOutput.additionalContext;
  assert.ok(ctx.includes("görünür") && !ctx.includes("sessiz konu") && !ctx.includes("bayat konu"));
  assert.match(ctx, /1 konu rafta/);
  assert.match(ctx, /1 konu hatırlatma-yok, gösterilmedi/);
});

test("splitCheckpoint: newest first; undated lines and those untouched for 3 days are on the shelf", () => {
  const now = new Date(2026, 0, 10, 12, 0);
  const r = splitCheckpoint(["- 2026-01-07 11:59 · old", "- 2026-01-07 · during the day", "- undated", "- 2026-01-10 09:00 · new", "- 2026-01-08 10:00 · middle"], now);
  assert.deepEqual(r.active, ["- 2026-01-10 09:00 · new", "- 2026-01-08 10:00 · middle", "- 2026-01-07 · during the day"]);
  assert.equal(r.shelved, 2);
});

test("dueReminders: only those within 3 days; past and distant ones drop out", () => {
  const now = new Date(2026, 0, 10, 12, 0);
  const text = "Format line\n- 2026-01-12 17:00 · report\n- 2026-01-10 11:00 · over\n- 2026-01-10 · today\n- 2026-01-20 · distant\n- undated";
  assert.deepEqual(dueReminders(text, now), ["- 2026-01-10 · today", "- 2026-01-12 17:00 · report"]);
  assert.deepEqual(dueReminders(null, now), []);
});

test("summary: section order; shelved work is counted, not shown", () => {
  const root = makeVault({
    "10-Me/Profile.md": "---\nlang: en\n---\n# Profile\n- Name: T\n",
    "10-Me/Rules.md": "# Rules\n- 2026-01-01: keep it short\n",
    "Session/Reminders.md": `- ${today()} · hand in the report\n`,
    "Session/Checkpoint.md": `- 2026-01-01 10:00 · a · main · stale work\n- ${today()} · a · main · live work\n`,
    "Session/Last-Session.md": "<!-- CARDS -->\n## 2026-01-01 10:00 · a · x\n- Next step: go on\n",
    "Session/Open-Topics.md": `## Open\n- ${today()} · a: a question\n`,
    "30-Projects/a/Project.md": "---\npath: /missing/a\nstatus: active\n---\n",
  });
  const out = run("scripts/context.mjs", { root }).stdout;
  const at = ["DATED REMINDERS", "UNFINISHED WORK", "Rules", "Profile", "Last session", "Open topics", "Projects"].map((h) => out.indexOf(`=== ${h}`));
  assert.ok(at.every((x, i) => x > (at[i - 1] ?? -1)), at.join());
  assert.ok(out.includes("live work") && !out.includes("stale work"));
  assert.match(out, /On the shelf: 1/);
});

test("hook: setup section when the profile is empty", () => {
  const root = makeVault({ "10-Me/Profile.md": "---\ndurum: bos\n---\n# Profil\n" });
  const r = run(".claude/hooks/session-start.mjs", { root, input: "{}" });
  const ctx = JSON.parse(r.stdout).hookSpecificOutput.additionalContext;
  assert.match(ctx, /=== KURULUM GEREKLİ ===/);
});

test("context.mjs CLI: a client without hooks gets the same summary", () => {
  const root = denseVault();
  const r = run("scripts/context.mjs", { root, args: ["--stats"] });
  assert.equal(r.code, 0, r.stderr);
  assert.ok(bytes(r.stdout) <= CONTEXT_BUDGET_BYTES);
  assert.match(r.stderr, /B \/ \d+ B/);
});

// Measured with the real memory, if there is one. Read-only: the CLI does not delete debt and limit marks.
test("the real vault (if any) is within budget", { skip: !existsSync(join(REPO, "10-Me", "Rules.md")) }, () => {
  const r = run("scripts/context.mjs", { args: ["--stats"] });
  assert.equal(r.code, 0, r.stderr);
  assert.ok(bytes(r.stdout) <= CONTEXT_BUDGET_BYTES, `${bytes(r.stdout)} B`);
});

test("summary: a new inbox note is mentioned; blank, old and README files are not", () => {
  const root = makeVault({ "10-Me/Profile.md": "---\nlang: en\n---\n- Name: T\n", "00-Inbox/README.md": "x", "00-Inbox/blank.md": "", "00-Inbox/idea.md": "an idea", "00-Inbox/old.md": "x" });
  const past = new Date(Date.now() - 10 * 86400000);
  utimesSync(join(root, "00-Inbox/old.md"), past, past);
  const { stdout } = run("scripts/context.mjs", { root });
  assert.match(stdout, /NEW IN THE INBOX[\s\S]*idea\.md/);
  assert.doesNotMatch(stdout, /README\.md|blank\.md|old\.md/);
});
