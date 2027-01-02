// Showing rules automatically: finding the project of a text, path or command, and the PreToolUse hook.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { projectOfPath, projectsInText, projectsOfCommand, saysNoProject, writesFiles } from "../scripts/rules.mjs";
import { REPO, makeVault, run, today } from "./helpers.mjs";

const ps = [
  { slug: "bookshelf", paths: ["C:/dev/bookshelf"] },
  { slug: "bookshelf-api", paths: ["C:/dev/bookshelf-api"] },
  { slug: "panel", paths: ["C:/work/panel"] },
  { slug: "garden", paths: ["/home/me/garden"] },
];

test("projectOfPath: inside, sibling worktree and longest match", () => {
  assert.equal(projectOfPath("C:\\dev\\bookshelf\\src\\a.js", ps), "bookshelf");
  assert.equal(projectOfPath("c:/dev/Bookshelf-X-WT/a.cs", ps), "bookshelf");
  assert.equal(projectOfPath("C:/dev/bookshelf-api/a.js", ps), "bookshelf-api");
  assert.equal(projectOfPath("C:/dev/bookshelves/a.js", ps), null);
  assert.equal(projectOfPath("/home/me/garden/a.js", ps), "garden");
});

test("projectsInText: explicit, path, name; a short name alone does not match", () => {
  assert.deepEqual(projectsInText("project: panel\nlook in C:/dev/bookshelf", ps), ["panel"]);
  assert.deepEqual(projectsInText("proje: panel\nC:/dev/bookshelf içine bak", ps), ["panel"]);
  assert.deepEqual(projectsInText("fix `C:\\dev\\bookshelf\\x`", ps), ["bookshelf"]);
  assert.deepEqual(projectsInText("fix /home/me/garden/a.js", ps), ["garden"]);
  assert.deepEqual(projectsInText("design a search box for Bookshelf", ps), ["bookshelf"]);
  assert.deepEqual(projectsInText("make the right panel wider", ps), []);
  assert.ok(saysNoProject("project: none\nx") && saysNoProject("proje: yok\nx") && !saysNoProject("project: nonexistent"));
});

test("projectsOfCommand: commit/push and writes, Git Bash, POSIX and cwd", () => {
  const of = (c, cwd = "") => projectsOfCommand(c, cwd, ps);
  assert.deepEqual(of("cd /c/dev/bookshelf-WT && git add . && git commit -m x"), ["bookshelf"]);
  assert.deepEqual(of('git -C "C:/work/panel" push'), ["panel"]);
  assert.deepEqual(of("git push", "C:/work/panel"), ["panel"]);
  assert.deepEqual(of("git -C C:/work/panel status"), []);
  assert.deepEqual(of("cp /c/dev/bookshelf/a.js C:/work/panel/a.js"), ["bookshelf", "panel"]);
  assert.deepEqual(of("echo x > C:/temp/a.txt", "C:/work/panel"), []);
  assert.deepEqual(of("sed -i s/a/b/ a.js", "C:/work/panel"), ["panel"]);
  assert.deepEqual(of("git -C /home/me/garden commit -m x"), ["garden"]);
  assert.deepEqual(of('git commit -m "see C:/tmp/err.log"', "C:/work/panel"), ["panel"]);
  assert.deepEqual(of("sed -i '/draft/d' a.js", "/home/me/garden"), ["garden"]);
});

test("writesFiles: catches commands that write, lets reading ones pass", () => {
  for (const c of ["sed -i 's/a/b/' x.js", "echo a >> notes.md", "cat a | tee b", "cd x && rm b.js", "Set-Content -Path a.txt -Value b", "python -c \"open('a.txt','w')\"", "node -e \"fs.writeFileSync('a','b')\"", "git -C x checkout -- a.js", "git rm a.js", "git merge dev", "echo x > Makefile"])
    assert.ok(writesFiles(c), c);
  for (const c of ["ls -la", "cat a.js 2>/dev/null", "npm test 2>&1 | grep x", "sed -n 1,5p a.js", "grep '=> x.y' a.js", "git checkout main", "git branch --merged", "git merge-base a b", "awk '$1 > limit' a.txt", "python -c \"open('a.txt')\"", "Get-Content a.txt 2>$null"])
    assert.ok(!writesFiles(c), c);
});

const hook = (root, o) => {
  const r = run(".claude/hooks/project-rules.mjs", { root, input: JSON.stringify({ session_id: "s", ...o }) });
  assert.equal(r.code, 0, r.stderr);
  return r.stdout ? JSON.parse(r.stdout).hookSpecificOutput : null;
};

// The same behaviour in both languages: file forms, prompt markers and messages.
const FORMS = {
  en: { path: "path", type: "type", engine: "engine", rules: "Rules", project: "project", none: "none", files: "trigger-files", tools: "trigger-tools", commands: "trigger-commands", banned: "banned-text", section: "section", first: /have not been shown/, stop: /must not contain/, order: /On conflict/ },
  tr: { path: "yol", type: "tur", engine: "motor", rules: "Kurallar", project: "proje", none: "yok", files: "tetik-dosya", tools: "tetik-arac", commands: "tetik-komut", banned: "yasak-komut", section: "bolum", first: /daha görülmedi/, stop: /yer alamaz/, order: /Çelişkide sıra/ },
};

for (const [lang, w] of Object.entries(FORMS)) {
  const profile = { "10-Me/Profile.md": `---\nlang: ${lang}\n---\n` };
  const project = (type = "site") => `---\n${w.path}: C:/dev/bookshelf\n${w.type}: ${type}\n---\n# A\n\n## ${w.rules}\n- 2026-01-01: covers are square\n\n## Other\n- a lesson\n`;
  const vault = (files = {}) => makeVault({ ...profile, "30-Projects/bookshelf/Project.md": project(), ...files });

  test(`hook (${lang}): the lessons of the project come after its rules`, () => {
    const heading = lang === "tr" ? "Sorunlar ve dersler" : "Problems and lessons";
    const root = vault({ "30-Projects/bookshelf/Project.md": `${project()}\n## ${heading}\n- 2026-01-02: the cache hid old covers\n` });
    const { prompt } = hook(root, { tool_name: "Agent", tool_input: { prompt: "a search box for bookshelf" } }).updatedInput;
    assert.match(prompt, /covers are square[\s\S]*the cache hid old covers/);
    assert.doesNotMatch(prompt, /a lesson/);
  });

  test(`hook (${lang}): only the rules are added to an agent prompt, other fields are kept`, () => {
    const root = vault();
    const o = hook(root, { tool_name: "Agent", tool_input: { prompt: "a search box for bookshelf", model: "sonnet" } });
    assert.match(o.updatedInput.prompt, /^a search box for bookshelf[\s\S]*covers are square/);
    assert.match(o.updatedInput.prompt, w.order);
    assert.ok(!o.updatedInput.prompt.includes("a lesson"));
    assert.equal(o.updatedInput.model, "sonnet");
    const edit = (agent_id) => hook(root, { agent_id, tool_name: "Edit", tool_input: { file_path: "C:/dev/bookshelf/x.js" } });
    assert.equal(edit("a1"), null, "the agent has seen them in its prompt");
    const no = `${w.project}: ${w.none}`;
    assert.ok(hook(root, { tool_name: "Agent", tool_input: { prompt: "the weather" } }).permissionDecisionReason.includes(no));
    assert.equal(hook(root, { tool_name: "Agent", tool_input: { prompt: `${no}\nthe weather` } }), null);
    assert.equal(hook(root, { tool_name: "Agent", tool_input: { prompt: "bookshelf", subagent_type: "Explore" } }), null);
    assert.match(edit("a2").permissionDecisionReason, /covers are square/, "it may be the agent that was started without them");
    assert.equal(edit("a2"), null);
  });

  test(`hook (${lang}): an edit stops once until the rules are seen, and again after compacting`, () => {
    const root = vault();
    const edit = { tool_name: "Write", tool_input: { file_path: "C:\\dev\\bookshelf\\x.js" } };
    const o = hook(root, edit);
    assert.equal(o.permissionDecision, "deny");
    assert.match(o.permissionDecisionReason, w.first);
    assert.match(o.permissionDecisionReason, /covers are square/);
    assert.equal(hook(root, edit), null);
    assert.equal(hook(root, { tool_name: "Edit", tool_input: { file_path: "C:/other/y.js" } }), null);
    run(".claude/hooks/session-start.mjs", { root, input: JSON.stringify({ session_id: "s", source: "compact" }) });
    assert.ok(hook(root, edit));
  });

  test(`hook (${lang}): topic rules come once by file type, command and tool`, () => {
    const root = makeVault({
      ...profile,
      "10-Me/rules/Design.md": `---\n${w.files}: .css .jsx\n---\n# D\n- visible buttons\n`,
      "10-Me/rules/Code.md": `---\n${w.files}: .jsx\n${w.commands}: git commit\n---\n- messages in English\n`,
      "10-Me/rules/Calendar.md": `---\n${w.tools}: mcp__calendar__\n---\n- look first\n`,
      "50-Playbook/New-Project.md": `---\n${w.commands}: git init\n${w.section}: ${w.rules}\n---\n## ${w.rules}\n- two languages\n\n## Steps\n- scaffold\n`,
    });
    const reason = (o) => hook(root, o)?.permissionDecisionReason ?? "";
    const jsx = { tool_name: "Edit", tool_input: { file_path: "C:/x/a.jsx" } };
    const first = reason(jsx);
    assert.ok(first.includes("visible buttons") && first.includes("messages in English"));
    assert.equal(reason(jsx), "");
    assert.equal(reason({ tool_name: "Edit", tool_input: { file_path: "C:/x/note.md" } }), "");
    assert.match(reason({ agent_id: "a", tool_name: "Bash", tool_input: { command: "cd x && git -C y commit -m z" } }), /messages in English/);
    assert.equal(reason({ agent_id: "b", tool_name: "Bash", tool_input: { command: "git log --grep commit; echo git commit" } }), "");
    assert.match(reason({ tool_name: "mcp__calendar__add" }), /look first/);
    const fresh = reason({ tool_name: "PowerShell", tool_input: { command: "git init -b main" } });
    assert.ok(fresh.includes("two languages") && !fresh.includes("scaffold"));
  });

  test(`hook (${lang}): writing from the terminal brings project and file-type rules once`, () => {
    const root = vault({ "10-Me/rules/Design.md": `---\n${w.files}: .css\n---\n- visible buttons\n` });
    const bash = (command) => hook(root, { tool_name: "Bash", tool_input: { command } });
    assert.equal(bash("cat C:/dev/bookshelf/a.css"), null);
    const r = bash("sed -i s/a/b/ C:/dev/bookshelf/a.css").permissionDecisionReason;
    assert.ok(r.includes("covers are square") && r.includes("visible buttons"));
    assert.equal(bash("sed -i s/a/b/ C:/dev/bookshelf/a.css"), null);
  });

  test(`hook (${lang}): banned text stops every time, a clean commit passes`, () => {
    const root = makeVault({ ...profile, "10-Me/rules/Code.md": `---\n${w.commands}: git commit\n${w.banned}: Sent-By: Bot | signature\n---\n- messages in English\n` });
    const bash = (command) => hook(root, { tool_name: "Bash", tool_input: { command } });
    for (let i = 0; i < 2; i++) assert.match(bash('git commit -m "x\n\nsent-by: bot"').permissionDecisionReason, w.stop);
    for (const git of ["GIT", "GIT_AUTHOR_DATE=now git", "/usr/bin/git", '& "C:\\Program Files\\Git\\bin\\git.exe"', "git.exe -C C:/x"])
      assert.match(bash(`${git} commit -m "x Sent-By: Bot"`)?.permissionDecisionReason ?? "", w.stop, git);
    assert.match(bash("git commit -m x").permissionDecisionReason, /messages in English/);
    assert.equal(bash("git commit -m x"), null);
    assert.equal(bash("git log --grep 'Sent-By: Bot'"), null);
  });

  test(`hook (${lang}): an engine gets the brand page before the rules, other projects do not`, () => {
    const prompt = (type) =>
      hook(vault({ "30-Projects/bookshelf/Project.md": project(type), "30-Projects/bookshelf/Brand.md": "# Brand\n## Tone\n- formal\n" }), {
        tool_name: "Agent",
        tool_input: { prompt: `${w.project}: bookshelf\ndraw a screen` },
      }).updatedInput.prompt;
    assert.match(prompt(w.engine), /formal[\s\S]*covers are square/);
    assert.ok(!prompt("site").includes("formal"));
    const audit = (files) => run("scripts/audit.mjs", { root: vault(files) }).stdout;
    const engine = { "30-Projects/bookshelf/Project.md": project(w.engine) };
    assert.match(audit(engine), /Brand\.md/);
    assert.doesNotMatch(audit({ ...engine, "30-Projects/bookshelf/Brand.md": "x" }), /Brand\.md/);
  });
}

test("a rule text without line breaks is still cut to the limit", () => {
  const root = makeVault({ "10-Me/Profile.md": "---\nlang: en\n---\n", "30-Projects/bookshelf/Project.md": `---\npath: C:/dev/bookshelf\n---\n## Rules\n- ${"x".repeat(20000)}\n` });
  assert.ok(hook(root, { tool_name: "Edit", tool_input: { file_path: "C:/dev/bookshelf/a.js" } }).permissionDecisionReason.length < 8000);
});

test("session end removes both state files of the session", () => {
  const root = makeVault({ "30-Projects/bookshelf/Project.md": "---\npath: C:/dev/bookshelf\n---\n## Rules\n- a rule\n" });
  const left = () => readdirSync(join(root, ".claude", "state")).filter((n) => n.startsWith("session-"));
  hook(root, { tool_name: "Edit", tool_input: { file_path: "C:/dev/bookshelf/a.js" } });
  assert.equal(left().length, 1);
  run(".claude/hooks/session-end.mjs", { root, input: JSON.stringify({ session_id: "s" }) });
  assert.deepEqual(left(), []);
});

test("the hook is registered for the tools it handles", () => {
  const [h] = JSON.parse(readFileSync(join(REPO, ".claude/settings.json"), "utf8")).hooks.PreToolUse;
  for (const tool of ["Agent", "Task", "Edit", "Write", "Bash", "PowerShell"]) assert.match(tool, new RegExp(`^(?:${h.matcher})$`));
  assert.match(h.hooks[0].command, /project-rules\.mjs/);
});

test("prompt-count: when the day changes, upcoming dates arrive once", () => {
  const root = makeVault({ "Session/Reminders.md": `- ${today()} · hand in the report\n` });
  const key = createHash("sha256").update("r1").digest("hex").slice(0, 16);
  mkdirSync(join(root, ".claude", "state"), { recursive: true });
  writeFileSync(join(root, ".claude", "state", `session-${key}.json`), JSON.stringify({ start: Date.now() - 2 * 86400000, prompts: 3 }));
  const say = (id) => run(".claude/hooks/prompt-count.mjs", { root, input: JSON.stringify({ session_id: id }) }).stdout;
  assert.match(say("r1"), /hand in the report/);
  assert.equal(say("r1"), "");
  assert.equal(say("new"), "");
});
