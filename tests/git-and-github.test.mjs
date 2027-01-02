import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { test } from "node:test";
import { MANIFEST, RUN_PREFIX, assertRun, cleanRun, newRun } from "../scripts/github.mjs";
import { classifyGitError, gitState } from "../scripts/project.mjs";
import { REPO, makeVault, run, tempDir } from "./helpers.mjs";

const git = (cwd, ...a) => execFileSync("git", ["-C", cwd, ...a], { stdio: "ignore" });

test("github list: with an invalid token the public list is still read", () => {
  const mock = join(tempDir(), "mock.mjs");
  writeFileSync(mock, `globalThis.fetch = async (url, { headers }) => headers.Authorization
    ? { ok: false, status: 401, headers: new Headers() }
    : { ok: true, status: 200, headers: new Headers(), json: async () => [{ full_name: "x/public" }] };`);
  const r = spawnSync(process.execPath, ["--import", pathToFileURL(mock).href, join(REPO, "scripts/github.mjs"), "list", "x"], { encoding: "utf8", env: { ...process.env, GITHUB_TOKEN: "bad" } });
  assert.equal(r.status, 0, r.stderr);
  assert.equal(JSON.parse(r.stdout).repos[0].repo, "x/public");
});

test("project link: no path outside 30-Projects; on Windows case makes no second entry", () => {
  const folder = tempDir();
  const root = makeVault({ "30-Projects/a/Project.md": `---\npath: ${folder}\nstatus: active\n---\n` });
  assert.equal(run("scripts/project.mjs", { root, args: ["link", "../a", folder] }).code, 1);
  const flip = folder.toUpperCase();
  if (!existsSync(flip)) return; // a case-sensitive file system
  for (const p of [folder, flip]) assert.equal(run("scripts/project.mjs", { root, args: ["link", "a", p] }).code, 0);
  if (process.platform !== "win32") return;
  assert.equal(JSON.parse(readFileSync(join(root, ".claude/settings.local.json"), "utf8")).permissions.additionalDirectories.length, 1);
  assert.doesNotMatch(readFileSync(join(root, "30-Projects/a/Project.md"), "utf8"), / \+ /);
  assert.equal(run("scripts/project.mjs", { root, args: ["unlink", "a"] }).code, 0);
  assert.equal(JSON.parse(readFileSync(join(root, ".claude/settings.local.json"), "utf8")).permissions.additionalDirectories.length, 0);
});

test("init: a blank starter file is restored, one with content is kept", () => {
  const root = makeVault({ "Session/Checkpoint.md": "", "10-Me/Rules.md": "mine" });
  run("scripts/init.mjs", { root });
  assert.match(readFileSync(join(root, "Session/Checkpoint.md"), "utf8"), /^# Checkpoint/);
  assert.equal(readFileSync(join(root, "10-Me/Rules.md"), "utf8"), "mine");
});

test("git state: missing folder, no repository, no commits and repository are told apart", () => {
  const base = tempDir();
  assert.equal(gitState(join(base, "olmayan")).kind, "no-folder");
  const plain = join(base, "duz");
  mkdirSync(plain);
  // This class cannot be tested if the temp folder is inside a git repository.
  if (gitState(plain).kind !== "repo") assert.equal(gitState(plain).kind, "not-a-repo");
  const empty = join(base, "bos");
  mkdirSync(empty);
  git(empty, "init", "-q");
  assert.equal(gitState(empty).kind, "no-commits");
  writeFileSync(join(empty, "a.txt"), "a");
  git(empty, "add", ".");
  git(empty, "-c", "user.name=t", "-c", "user.email=t@t", "commit", "-qm", "x");
  assert.equal(gitState(empty).kind, "repo");
});

test("git errors: unreachable is not confused with no repository", () => {
  assert.equal(classifyGitError({ code: "ENOENT" }), "no-git");
  assert.equal(classifyGitError({ code: "ETIMEDOUT" }), "unreachable");
  assert.equal(classifyGitError({ stderr: "fatal: not a git repository (or any of the parent directories): .git" }), "not-a-repo");
  assert.equal(classifyGitError({ stderr: "fatal: detected dubious ownership in repository at 'X'" }), "unreachable");
  assert.equal(classifyGitError({ stderr: "fatal: cannot change to 'X': Permission denied" }), "unreachable");
});

test("github run folder: every run is separate, cleaning removes only what the manifest lists", () => {
  const base = tempDir();
  const a = newRun(base);
  const b = newRun(base);
  assert.notEqual(a, b);
  assert.ok(existsSync(join(a, MANIFEST)));
  // Add a clone path to the manifest of a and create content; content outside the manifest must stay
  mkdirSync(join(a, "o__r"));
  writeFileSync(join(a, "o__r", "f"), "x");
  writeFileSync(join(a, MANIFEST), JSON.stringify({ paths: ["o__r", "../kacis"] }));
  mkdirSync(join(base, "kacis"));
  writeFileSync(join(a, "yabanci.txt"), "dokunma");
  const r = cleanRun(a, base);
  assert.deepEqual(r.deleted, ["o__r"]);
  assert.deepEqual(r.left, ["yabanci.txt"]);
  assert.ok(existsSync(join(base, "kacis")), "manifest dışarıyı gösterse de silinmez");
  assert.ok(existsSync(join(b, MANIFEST)), "paralel çalışmaya dokunulmaz");
  cleanRun(b, base);
  assert.ok(!existsSync(b));
});

test("github clean limits: folders outside the temp root, without the prefix or without a manifest are refused", () => {
  const base = tempDir();
  assert.throws(() => assertRun(base, base), /not a direct subfolder/);
  assert.throws(() => assertRun(join(base, ".."), base), /not a direct subfolder/);
  const nested = join(base, `${RUN_PREFIX}x`, `${RUN_PREFIX}y`);
  mkdirSync(nested, { recursive: true });
  assert.throws(() => assertRun(nested, base), /not a direct subfolder/);
  const other = join(base, "baska");
  mkdirSync(other);
  writeFileSync(join(other, MANIFEST), "{}");
  assert.throws(() => assertRun(other, base), /prefix/);
  assert.throws(() => assertRun(join(base, `${RUN_PREFIX}x`), base), /no manifest/);
  assert.throws(() => assertRun("", base), /give the run folder/);
});
