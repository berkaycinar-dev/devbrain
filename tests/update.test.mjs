// Updating devbrain itself, against local git repositories in temporary folders. Nothing here uses the network.
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe, test } from "node:test";
import { REPO, tempDir } from "./helpers.mjs";

const cfg = join(tempDir(), "gitconfig");
writeFileSync(cfg, "[user]\n\tname = Test\n\temail = test@example.com\n[init]\n\tdefaultBranch = main\n[core]\n\tautocrlf = false\n");
const base = { ...process.env, GIT_CONFIG_GLOBAL: cfg, GIT_CONFIG_NOSYSTEM: "1" };
for (const k of ["DEVBRAIN_ROOT", "DEVBRAIN_LANG", "CLAUDE_PROJECT_DIR"]) delete base[k];

const exec = (cmd, args, { cwd, env = {}, input } = {}) =>
  new Promise((done) => {
    const p = execFile(cmd, args, { cwd, env: { ...base, ...env }, encoding: "utf8" }, (e, stdout, stderr) => done({ code: e ? (e.code ?? 1) : 0, out: stdout + stderr, stdout }));
    p.stdin.end(input ?? "");
  });
const git = async (cwd, ...args) => {
  const r = await exec("git", args, { cwd });
  assert.equal(r.code, 0, `git ${args.join(" ")}: ${r.out}`);
  return r.stdout.trim();
};
const put = (root, rel, text) => {
  mkdirSync(dirname(join(root, rel)), { recursive: true });
  writeFileSync(join(root, rel), text);
};
const read = (root, rel) => readFileSync(join(root, rel), "utf8");

// An "official" repository with one version, and a user's clone of it with notes.
async function setup() {
  const dir = tempDir();
  const official = join(dir, "official");
  for (const p of ["scripts", ".claude/hooks", ".claude/settings.json", ".gitignore", ".gitattributes"]) cpSync(join(REPO, p), join(official, p), { recursive: true });
  put(official, "NOTES.txt", "one\n");
  await git(official, "init", "-q", "-b", "main");
  await git(official, "add", "-A");
  await git(official, "commit", "-qm", "feat: first version");
  const home = join(dir, "devbrain");
  await git(dir, "clone", "-q", official, home);
  put(home, "10-Me/Profile.md", "---\nlang: en\n---\n# Profile\n- Name: Sam\n");
  const update = (...args) => exec(process.execPath, [join(home, "scripts/update.mjs"), ...args], { cwd: home, env: { DEVBRAIN_UPDATE_REPO: official } });
  const release = async (rel = "NOTES.txt", text = "two\n") => {
    put(official, rel, text);
    await git(official, "add", "-Af");
    await git(official, "commit", "-qm", `feat: change ${rel}`);
    return git(official, "rev-parse", "HEAD");
  };
  return { dir, official, home, update, release, head: () => git(home, "rev-parse", "HEAD") };
}

describe("update.mjs", { concurrency: true }, () => {
  test("check, clean update, notes untouched, rollback", async () => {
    const v = await setup();
    const first = await v.head();
    assert.match((await v.update("--check")).out, /up to date/);
    const latest = await v.release();
    const c = await v.update("--check");
    assert.match(c.out, /New version: \d{4}-\d{2}-\d{2} \([0-9a-f]+\)[\s\S]*What is new \(1\):\n- feat: change NOTES\.txt/);
    assert.equal(await v.head(), first, "--check changes nothing");

    const profile = read(v.home, "10-Me/Profile.md");
    const u = await v.update();
    assert.equal(u.code, 0, u.out);
    assert.match(u.out, /Updated:[\s\S]*devbrain check/);
    assert.equal(await v.head(), latest);
    assert.equal(read(v.home, "NOTES.txt"), "two\n");
    assert.equal(read(v.home, "10-Me/Profile.md"), profile);
    assert.ok(existsSync(join(v.home, "Session/Checkpoint.md")), "init ran");

    const r = await v.update("--rollback");
    assert.equal(r.code, 0, r.out);
    assert.equal(await v.head(), first);
    assert.equal(read(v.home, "NOTES.txt"), "one\n");
    assert.equal(read(v.home, "10-Me/Profile.md"), profile);
    assert.match((await v.update("--rollback")).out, /no update to undo/);
  });

  test("an edited system file stops the update and the rollback, and is kept", async () => {
    const v = await setup();
    await v.release();
    const first = await v.head();
    put(v.home, "NOTES.txt", "mine\n");
    const u = await v.update();
    assert.equal(u.code, 1);
    assert.match(u.out, /Not started[\s\S]*- NOTES\.txt/);
    assert.equal(read(v.home, "NOTES.txt"), "mine\n");
    assert.equal(await v.head(), first);
    await git(v.home, "checkout", "-q", "--", "NOTES.txt");
    assert.equal((await v.update()).code, 0);
    put(v.home, "NOTES.txt", "mine again\n");
    assert.equal((await v.update("--rollback")).code, 1);
    assert.equal(read(v.home, "NOTES.txt"), "mine again\n");
  });

  test("a new version that brings a file the user already has does not overwrite it", async () => {
    const v = await setup();
    await v.release("10-Me/Profile.md", "not yours\n");
    const u = await v.update();
    assert.equal(u.code, 1);
    assert.match(u.out, /- 10-Me\/Profile\.md/);
    assert.match(read(v.home, "10-Me/Profile.md"), /Name: Sam/);
  });

  test("private backup as origin with committed notes: updates from the official repository; undo keeps later commits", async () => {
    const v = await setup();
    const backup = join(v.dir, "backup.git");
    await git(v.dir, "init", "-q", "--bare", backup);
    await git(v.home, "remote", "set-url", "origin", backup);
    await git(v.home, "add", "-f", "10-Me/Profile.md");
    await git(v.home, "commit", "-qm", "my notes");
    await git(v.home, "push", "-q", "origin", "main");
    const mine = await v.head();
    const latest = await v.release();
    const u = await v.update();
    assert.equal(u.code, 0, u.out);
    assert.equal(read(v.home, "NOTES.txt"), "two\n");
    assert.match(read(v.home, "10-Me/Profile.md"), /Name: Sam/);
    await git(v.home, "merge-base", "--is-ancestor", latest, "HEAD");
    assert.equal(await git(v.home, "remote", "get-url", "origin"), backup);
    assert.equal(await git(backup, "rev-parse", "main"), mine, "nothing is pushed");

    assert.equal((await v.update("--rollback")).code, 0);
    assert.equal(await v.head(), mine);
    assert.equal((await v.update()).code, 0);
    put(v.home, "10-Me/Profile.md", "newer\n");
    await git(v.home, "commit", "-qam", "more notes");
    const later = await v.head();
    const r = await v.update("--rollback");
    assert.equal(r.code, 1);
    assert.match(r.out, /newer commits/);
    assert.equal(await v.head(), later);
  });

  test("a clash with the user's own commit is cancelled without a trace", async () => {
    const v = await setup();
    put(v.home, "NOTES.txt", "mine\n");
    await git(v.home, "commit", "-qam", "my change");
    const mine = await v.head();
    await v.release();
    const u = await v.update();
    assert.equal(u.code, 1);
    assert.match(u.out, /cancelled[\s\S]*- NOTES\.txt/);
    assert.equal(await v.head(), mine);
    assert.equal(read(v.home, "NOTES.txt"), "mine\n");
    assert.equal(await git(v.home, "status", "--porcelain", "--untracked-files=no"), "");
  });

  test("no network, no git and wrong options: a plain message, nothing changed", async () => {
    const v = await setup();
    const first = await v.head();
    const offline = (...args) => exec(process.execPath, [join(v.home, "scripts/update.mjs"), ...args], { cwd: v.home, env: { DEVBRAIN_UPDATE_REPO: join(v.dir, "missing") } });
    for (const args of [[], ["--check"]]) {
      const r = await offline(...args);
      assert.equal(r.code, 1);
      assert.match(r.out, /could not be reached/);
    }
    assert.deepEqual(await offline("--look-up"), { code: 0, out: "", stdout: "" });
    assert.equal((await v.update("--force")).code, 1);
    assert.equal(await v.head(), first);
    // Copied without git, inside someone else's repository.
    const copy = join(v.official, "copy");
    cpSync(join(REPO, "scripts"), join(copy, "scripts"), { recursive: true });
    const r = await exec(process.execPath, [join(copy, "scripts/update.mjs")], { cwd: copy, env: { DEVBRAIN_UPDATE_REPO: v.official } });
    assert.match(r.out, /not installed with git/);
  });

  test("session start: checks at most once a day, mentions a version once, can be turned off", async () => {
    const v = await setup();
    const state = join(v.home, ".claude/state/update-check.json");
    const save = (o) => put(v.home, ".claude/state/update-check.json", JSON.stringify(o));
    const load = () => JSON.parse(readFileSync(state, "utf8"));
    const start = async (source = "startup", env = {}) =>
      (await exec(process.execPath, [join(v.home, ".claude/hooks/session-start.mjs")], { cwd: v.home, env: { DEVBRAIN_UPDATE_REPO: v.official, ...env }, input: JSON.stringify({ session_id: "u", source }) })).out;
    const latest = await v.release();

    // The first session only starts the check in the background.
    assert.doesNotMatch(await start(), /NEW VERSION/);
    for (let i = 0; i < 100 && !load().latest; i++) await new Promise((r) => setTimeout(r, 100));
    assert.equal(load().latest, latest);
    const checked = load().checked;
    assert.doesNotMatch(await start("compact"), /NEW VERSION/);
    assert.match(await start(), /NEW VERSION[\s\S]*update devbrain/);
    assert.doesNotMatch(await start(), /NEW VERSION/, "each version once");
    assert.equal(load().checked, checked, "no second check on the same day");

    save({ checked: Date.now(), latest });
    assert.equal((await v.update("--notify", "off")).code, 0);
    assert.doesNotMatch(await start(), /NEW VERSION/);
    assert.equal((await v.update("--notify", "on")).code, 0);
    assert.match(await start(), /NEW VERSION/);

    save({ checked: Date.now(), latest });
    assert.equal((await v.update()).code, 0);
    assert.doesNotMatch(await start(), /NEW VERSION/, "already updated");
    // During setup nothing is mentioned and nothing is looked up.
    save({ checked: 0, latest: "0".repeat(40) });
    put(v.home, "10-Me/Profile.md", "---\nstatus: empty\nlang: en\n---\n");
    assert.doesNotMatch(await start(), /NEW VERSION/);
    assert.equal(load().checked, 0);
  });
});

test("the update never uses commands that throw work away", () => {
  const code = read(REPO, "scripts/update.mjs").replace(/\/\/.*$/gm, "");
  assert.doesNotMatch(code, /"--hard"|"clean"|"stash"|"--force"|"-f"|"push"/);
});
