import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { MANIFEST, RUN_PREFIX, assertRun, cleanRun, newRun } from "../scripts/github.mjs";
import { classifyGitError, gitState } from "../scripts/project.mjs";
import { tempDir } from "./helpers.mjs";

const git = (cwd, ...a) => execFileSync("git", ["-C", cwd, ...a], { stdio: "ignore" });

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
