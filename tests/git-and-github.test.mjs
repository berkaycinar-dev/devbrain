import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { MANIFEST, RUN_PREFIX, assertRun, cleanRun, newRun } from "../scripts/github.mjs";
import { classifyGitError, gitDurum } from "../scripts/project.mjs";
import { tempDir } from "./helpers.mjs";

const git = (cwd, ...a) => execFileSync("git", ["-C", cwd, ...a], { stdio: "ignore" });

test("git durumu: klasör yok / git deposu değil / commit yok / repo ayrı sınıflanır", () => {
  const base = tempDir();
  assert.equal(gitDurum(join(base, "olmayan")).tur, "klasor-yok");
  const plain = join(base, "duz");
  mkdirSync(plain);
  // Geçici klasör bir git deposunun içindeyse bu sınıf test edilemez.
  if (gitDurum(plain).tur !== "repo") assert.equal(gitDurum(plain).tur, "git-deposu-degil");
  const empty = join(base, "bos");
  mkdirSync(empty);
  git(empty, "init", "-q");
  assert.equal(gitDurum(empty).tur, "commit-yok");
  writeFileSync(join(empty, "a.txt"), "a");
  git(empty, "add", ".");
  git(empty, "-c", "user.name=t", "-c", "user.email=t@t", "commit", "-qm", "x");
  assert.equal(gitDurum(empty).tur, "repo");
});

test("git hata sınıflama: erişilemedi, git deposu değil ile karışmaz", () => {
  assert.equal(classifyGitError({ code: "ENOENT" }), "git-kurulu-degil");
  assert.equal(classifyGitError({ code: "ETIMEDOUT" }), "erisilemedi");
  assert.equal(classifyGitError({ stderr: "fatal: not a git repository (or any of the parent directories): .git" }), "git-deposu-degil");
  assert.equal(classifyGitError({ stderr: "fatal: detected dubious ownership in repository at 'X'" }), "erisilemedi");
  assert.equal(classifyGitError({ stderr: "fatal: cannot change to 'X': Permission denied" }), "erisilemedi");
});

test("github çalışma klasörü: her çalışma ayrı, temizlik yalnız manifesttekini siler", () => {
  const base = tempDir();
  const a = newRun(base);
  const b = newRun(base);
  assert.notEqual(a, b);
  assert.ok(existsSync(join(a, MANIFEST)));
  // a'nın manifestine bir klon yolu ekleyip içerik oluştur; manifest dışı içerik bırakılmalı
  mkdirSync(join(a, "o__r"));
  writeFileSync(join(a, "o__r", "f"), "x");
  writeFileSync(join(a, MANIFEST), JSON.stringify({ yollar: ["o__r", "../kacis"] }));
  mkdirSync(join(base, "kacis"));
  writeFileSync(join(a, "yabanci.txt"), "dokunma");
  const r = cleanRun(a, base);
  assert.deepEqual(r.silinen, ["o__r"]);
  assert.deepEqual(r.kalan, ["yabanci.txt"]);
  assert.ok(existsSync(join(base, "kacis")), "manifest dışarıyı gösterse de silinmez");
  assert.ok(existsSync(join(b, MANIFEST)), "paralel çalışmaya dokunulmaz");
  cleanRun(b, base);
  assert.ok(!existsSync(b));
});

test("github temizlik sınırları: geçici kök dışı, öneksiz ya da manifestsiz klasör reddedilir", () => {
  const base = tempDir();
  assert.throws(() => assertRun(base, base), /doğrudan alt klasörü değil/);
  assert.throws(() => assertRun(join(base, ".."), base), /doğrudan alt klasörü değil/);
  const nested = join(base, `${RUN_PREFIX}x`, `${RUN_PREFIX}y`);
  mkdirSync(nested, { recursive: true });
  assert.throws(() => assertRun(nested, base), /doğrudan alt klasörü değil/);
  const other = join(base, "baska");
  mkdirSync(other);
  writeFileSync(join(other, MANIFEST), "{}");
  assert.throws(() => assertRun(other, base), /önek/);
  assert.throws(() => assertRun(join(base, `${RUN_PREFIX}x`), base), /manifest yok/);
  assert.throws(() => assertRun("", base), /verilmedi/);
});
