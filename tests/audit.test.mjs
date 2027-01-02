import assert from "node:assert/strict";
import { test } from "node:test";
import { brokenLinks, isStale, learningFindings, parseOpenTopics, ruleFindings, topicStatus, unlinkedNotes, unusedRules } from "../scripts/audit.mjs";
import { makeVault, run } from "./helpers.mjs";

const doc = (lines) => `# Açık Konular\n\n## Açık\n${lines.join("\n")}\n\n## Kapanan\n- 2020-01-01 · x: kapandı\n`;

test("open topics: nested and multiple project labels", () => {
  const ts = parseOpenTopics(
    doc([
      "- 2026-01-01 · web/admin: alt proje — sonraki: a",
      "- 2026-01-01 · devbrain + my-app: iki proje — sonraki: b",
      "- 2026-01-01 · genel: genel konu — sonraki: c",
      "- tarihsiz · my-app: d",
    ])
  );
  assert.equal(ts.length, 4);
  assert.equal(ts[0].project, "web/admin");
  assert.equal(ts[0].slug, "web");
  assert.equal(ts[1].slug, "devbrain");
  assert.equal(ts[2].slug, null);
  assert.equal(ts[3].date, null);
});

test("open topics: an empty, broken or section-less file returns nothing", () => {
  assert.deepEqual(parseOpenTopics(null), []);
  assert.deepEqual(parseOpenTopics(""), []);
  assert.deepEqual(parseOpenTopics("çöp\n\x00\n- madde ama başlık yok"), []);
  assert.deepEqual(parseOpenTopics("# Açık Konular\n\n## Açık\n\n## Kapanan\n"), []);
  assert.equal(parseOpenTopics("## Açık\r\n- 2026-01-01 · a: b\r\n").length, 1);
});

test("status tag, and older untagged 'hatırlatma yapma' lines", () => {
  assert.equal(topicStatus("x — sonraki: y [yanit]").status, "reply");
  assert.equal(topicStatus("x [hatırlatma-yok]").status, "no-reminder");
  assert.equal(topicStatus("x — sonraki: kullanıcı söyleyince; hatırlatma yapma.").status, "no-reminder");
  assert.equal(topicStatus("x [bilinmeyen]").status, "waiting");
  const [silent, open] = parseOpenTopics(doc(["- 2020-01-01 · a: eski [hatirlatma-yok]", "- 2020-01-01 · a: eski ve açık"]));
  assert.equal(isStale(silent, 7), false);
  assert.equal(isStale(open, 7), true);
});

test("rule format: a long line needs a detail pointer, the pointer needs its heading", () => {
  const long = "x ".repeat(200);
  const rules = [
    "- 2026-01-01: kısa kural — neden: çünkü",
    `- 2026-01-01: ${long} — neden: uzun`,
    `- 2026-01-01: kısa (ayrıntı: Rules-Detail.md#var) — neden: ${long}`,
    "- 2026-01-01: kısa (ayrıntı: Rules-Detail.md#yok) — neden: kırık",
    "- tarihsiz kural",
  ].join("\n");
  const f = ruleFindings(rules, "# Ayrıntı\n\n## var\nmetin\n");
  const issues = f.map((x) => x.issues.join(","));
  assert.equal(f.length, 3);
  assert.match(issues[0], /move the detail/);
  assert.match(issues[1], /no such detail heading: #yok/);
  assert.match(issues[2], /no date/);
});

test("the link check covers root files, Templates and skills", () => {
  const root = makeVault({
    "AGENTS.md": "bkz [[yok-agents]]",
    "Templates/Project.md": "[[yok-template]] [[<slug>/Project]]",
    ".claude/skills/a/SKILL.md": "[[var]] `[[kod-icinde]]`",
    "10-Me/var.md": "",
  });
  const links = brokenLinks(root).map((l) => l.link).sort();
  assert.deepEqual(links, ["yok-agents", "yok-template"]);
});

test("unlinked notes: only notes nothing leads to, not READMEs, starter files, inbox or session", () => {
  const root = makeVault({
    "10-Me/Rules.md": "",
    "30-Projects/README.md": "",
    "30-Projects/app/Project.md": "[[app/Report]] [[self]]",
    "30-Projects/app/Report.md": "",
    "30-Projects/app/lonely.md": "`[[app/Report]]` [[lonely]]",
    "40-Patterns/outgoing.md": "[[app/Project]]",
    "00-Inbox/idea.md": "",
    "Session/x.md": "",
  });
  assert.deepEqual(unlinkedNotes(root), ["30-Projects/app/lonely.md"]);
});

test("routing lines are not checked as rules", () => {
  assert.deepEqual(ruleFindings("## Routing\n- Design work → `10-Me/rules/Design.md`\n", ""), []);
});

test("learningFindings: a second correction, and a similar rule in 3 projects", () => {
  const rule = "- 2026-01-01: Buttons have visible borders, shadows are never used — why: x\n";
  const p = (name, text = rule) => ({ name, project: true, text });
  assert.equal(learningFindings([p("a"), p("b"), p("c", "- 2026-01-01: Song lyrics stay short, choruses repeat twice\n")]).shared.length, 0);
  assert.deepEqual(learningFindings([p("a"), p("b"), p("c")]).shared[0].projects, ["a", "b", "c"]);
  for (const mark of ["2nd time", "3rd time", "2. kez"])
    assert.equal(learningFindings([{ name: "Rules.md", text: `- 2026-01-01: keep it short (${mark}: 2026-02-01)\n` }]).repeated.length, 1, mark);
});

test("unusedRules: lists only once the record is old enough", () => {
  const now = Date.now(), day = 864e5;
  assert.deepEqual(unusedRules(["a"], null, 60, now), []);
  assert.deepEqual(unusedRules(["a"], { since: now - 5 * day, last: {} }, 60, now), []);
  assert.deepEqual(unusedRules(["a", "b"], { since: now - 90 * day, last: { a: now } }, 60, now), ["b"]);
});

test("audit CLI: usage recorded with older ids still counts", () => {
  const old = Date.now() - 90 * 864e5;
  const root = makeVault({
    "10-Me/Profile.md": "---\nlang: en\n---\n",
    "10-Me/rules/Used.md": "- x\n",
    "10-Me/rules/Idle.md": "- y\n",
    ".claude/state/rule-use.json": JSON.stringify({ since: old, last: { "konu:Used.md": Date.now(), "topic:Idle.md": old } }),
  });
  const out = run("scripts/audit.mjs", { root }).stdout;
  assert.ok(out.includes("topic:Idle.md") && !out.includes("topic:Used.md"), out);
});

test("audit CLI: project rules are checked too; worktree copies do not hide a broken link", () => {
  const root = makeVault({
    "10-Me/Profile.md": "---\nlang: en\n---\n",
    "30-Projects/a/Project.md": "# A\n[[Gone]]\n\n## Rules\n- undated project rule\n",
    ".claude/worktrees/old/docs/Gone.md": "x",
  });
  const { stdout } = run("scripts/audit.mjs", { root });
  assert.match(stdout, /30-Projects\/a\/Project\.md: undated project rule/);
  assert.match(stdout, /\[\[Gone\]\]/);
});
