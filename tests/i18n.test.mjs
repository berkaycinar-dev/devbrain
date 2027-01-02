// Languages: every locale is complete, new vaults are English, existing Turkish vaults keep working.
import assert from "node:assert/strict";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { brokenLinks, parseOpenTopics, ruleFindings } from "../scripts/audit.mjs";
import { LOCALES, RE, normalizeLang, topicStatusOf, vaultLang, frontmatter, isValue } from "../scripts/i18n.mjs";
import { skillNames } from "../scripts/adapters.mjs";
import { withLang } from "../scripts/init.mjs";
import { addPath } from "../scripts/project.mjs";
import { plan } from "../scripts/global-install.mjs";
import { REPO, makeVault, run, tempDir, today } from "./helpers.mjs";

const read = (root, rel) => readFileSync(join(root, rel), "utf8");
const startup = (root) => JSON.parse(run(".claude/hooks/session-start.mjs", { root, input: "{}" }).stdout).hookSpecificOutput.additionalContext;
const TURKISH = /[ğışĞİŞ]/;

// Same keys, same kinds of values, same number of function parameters.
function shape(v) {
  if (typeof v === "function") return `fn/${v.length}`;
  if (Array.isArray(v)) return `array/${v.length}`;
  if (v && typeof v === "object") return Object.fromEntries(Object.keys(v).sort().map((k) => [k, shape(v[k])]));
  return typeof v;
}

test("every locale has the same keys as English", () => {
  for (const [code, l] of Object.entries(LOCALES)) {
    const { detect, ...rest } = l;
    assert.deepEqual(shape(rest), shape(LOCALES.en), code);
  }
});

test("starter files of every locale use headings the scripts recognise", () => {
  for (const [code, l] of Object.entries(LOCALES)) {
    const s = l.starter;
    assert.match(s["10-Me/Profile.md"], RE.empty, code);
    assert.match(s["10-Me/Profile.md"], new RegExp(`^lang: ${code}$`, "m"));
    assert.equal(s["10-Me/Profile.md"].split("\n").filter((x) => RE.profileLine.test(x)).length, 3, code);
    assert.match(s["Session/Last-Session.md"], RE.cardsMark, code);
    assert.match(s["Session/Open-Topics.md"], RE.openSection, code);
    for (const [canonical, word] of Object.entries(l.terms.topicStatus)) {
      assert.equal(topicStatusOf(word), canonical);
      assert.ok(s["Session/Open-Topics.md"].includes(`\`${word}\``), `${code}: ${word}`);
    }
  }
});

test("language: setting, region codes, detection of older vaults, default", () => {
  assert.equal(normalizeLang("tr-TR"), "tr");
  assert.equal(normalizeLang("constructor"), null);
  assert.equal(vaultLang(makeVault({})), "en");
  assert.equal(vaultLang(makeVault({ "10-Me/Profile.md": "---\r\nlang: tr\r\n---\r\n# Profile\r\n" })), "tr");
  assert.equal(vaultLang(makeVault({ "10-Me/Profile.md": "---\ndurum: bos\n---\n# Profil\n" })), "tr");
  assert.equal(vaultLang(makeVault({ "10-Me/Rules.md": "# Kurallar\n" })), "tr");
  assert.equal(vaultLang(makeVault({ "10-Me/Profile.md": "---\nlang: en\n---\n- Ad / hitap: x\n" })), "en");
});

test("new vault: first session is English from start to finish", () => {
  const root = makeVault({});
  const ctx = startup(root);
  assert.match(ctx, /=== SETUP NEEDED ===/);
  assert.match(ctx, /Starter files created: 17/);
  assert.doesNotMatch(ctx.replace(root, ""), TURKISH);
  for (const rel of Object.keys(LOCALES.en.starter)) assert.doesNotMatch(read(root, rel), TURKISH, rel);

  // What setup does: fill in the profile, remove the "status: empty" line.
  writeFileSync(join(root, "10-Me/Profile.md"), read(root, "10-Me/Profile.md").replace("status: empty\n", "").replace("- Name:", "- Name: Sam (stated)"));
  writeFileSync(
    join(root, "10-Me/Rules.md"),
    read(root, "10-Me/Rules.md").replace("## General\n", "## General\n- 2026-01-02: Keep it short (detail: Rules-Detail.md#short) — why: easier to read (stated)\n")
  );
  writeFileSync(join(root, "Session/Checkpoint.md"), read(root, "Session/Checkpoint.md") + `- ${today()} · my-app · main · login — stopped at: form — next: tests\n`);
  writeFileSync(join(root, "Session/Last-Session.md"), read(root, "Session/Last-Session.md") + "## 2026-01-01 10:00 · my-app · x\n- Done: secret-done\n- Next step: login\n");
  writeFileSync(
    join(root, "Session/Open-Topics.md"),
    read(root, "Session/Open-Topics.md").replace("## Open\n", `## Open\n- ${today()} · my-app: visible — next: x [reply]\n- ${today()} · general: hidden [no-reminder]\n`)
  );
  const ctx2 = startup(root);
  for (const h of ["UNFINISHED WORK", "Rules", "Profile", "Last session (past)", "Open topics (pending decisions, external dependencies)"]) assert.ok(ctx2.includes(`=== ${h} ===`), h);
  assert.ok(ctx2.includes("- Name: Sam\n"));
  assert.ok(ctx2.includes("- Keep it short\n"), "reason, date and detail pointer are dropped");
  assert.ok(ctx2.includes("- Next step: login") && !ctx2.includes("secret-done"));
  assert.ok(ctx2.includes("visible") && !ctx2.includes("hidden"));
  assert.doesNotMatch(ctx2.replace(root, ""), TURKISH);
});

test("existing Turkish vault: summary, project keys and old commands still work", () => {
  const project = tempDir();
  const root = makeVault({
    "10-Me/Profile.md": "# Profil\n\n## Kim\n- Ad / hitap: Deniz (beyan)\n- Dil (yanıt dili): Türkçe\n",
    "10-Me/Rules.md": "# Kurallar\n\n## Genel\n- 2026-01-02: Kısa yaz (ayrıntı: Rules-Detail.md#a) — neden: okunur (beyan)\n",
    "Session/Last-Session.md": "# Son Oturum\n\n<!-- KARTLAR -->\n## 2026-01-01 10:00 · p · x\n- Sonraki adım: devam\n",
    "30-Projects/p/Project.md": "---\nproje: p\nyol:\ndurum: aktif\n---\n# P\n",
  });
  const linked = run("scripts/project.mjs", { root, args: ["bagla", "p", project] });
  assert.equal(linked.code, 0, linked.stderr);
  assert.match(linked.stdout, /^bağlandı: p/);
  const md = read(root, "30-Projects/p/Project.md");
  assert.match(md, /^yol: \S+/m);
  assert.doesNotMatch(md, /^path:/m);
  const ctx = startup(root);
  for (const h of ["Kurallar", "Profil", "Projeler", "Son oturum (geçmiş)"]) assert.ok(ctx.includes(`=== ${h} ===`), h);
  assert.ok(ctx.includes("- Kısa yaz\n") && ctx.includes("- Ad / hitap: Deniz\n") && ctx.includes("erişim ok"));
  assert.match(run("scripts/project.mjs", { root, args: ["durum"] }).stdout, /^p · /);
  assert.equal(run("scripts/project.mjs", { root, args: ["ayir", "p"] }).code, 0);
  assert.match(run("scripts/project.mjs", { root, args: ["status"] }).stdout, /^p \(bağlı değil\)/);
});

test("project.mjs link fills in the English template", () => {
  const project = tempDir();
  const root = makeVault({ "30-Projects/my-app/Project.md": read(REPO, "Templates/Project.md").replace(/^status: .*$/m, "status: active") });
  const r = run("scripts/project.mjs", { root, args: ["link", "my-app", project] });
  assert.equal(r.code, 0, r.stderr);
  const s = JSON.parse(run("scripts/project.mjs", { root, args: ["status", "--json"] }).stdout);
  assert.equal(s.length, 1);
  assert.equal(s[0].paths.length, 1, "the placeholder is replaced, not kept");
  assert.equal(s[0].paths[0].linked, true);
  assert.equal(run("scripts/project.mjs", { root, args: ["link", "my-app", "relative"] }).code, 1);
});

test("addPath: adds a second path, keeps the first, does not repeat", () => {
  const t = "---\nproject: a\npath: /x/one\n---\npath: in the text\n";
  const two = addPath(t, "/x/two");
  assert.ok(two.includes("path: /x/one + /x/two\n") && two.includes("\npath: in the text\n"));
  assert.ok(addPath("# no frontmatter\n", "/x/a").startsWith("---\npath: /x/a\n---\n"));
});

test("empty profile: the language is asked once, in English, with the system language as a suggestion", () => {
  const root = makeVault({});
  const first = startup(root);
  assert.match(first, /only the language question, in English/);
  assert.ok(first.includes(`Detected system language: ${Intl.DateTimeFormat().resolvedOptions().locale} (suggest it, do not assume it)`));
  const choose = (code, value) => {
    assert.equal(run("scripts/init.mjs", { root, args: ["--lang", code] }).code, 0);
    writeFileSync(join(root, "10-Me/Profile.md"), read(root, "10-Me/Profile.md").replace(/^(- (?:Language|Dil) \([^)]*\):).*$/m, `$1 ${value}`));
    return startup(root);
  };
  // A language without a locale: English headings, the chosen language on the Language line.
  const es = choose("en", "Español (stated)");
  assert.match(es, /already chosen: Español\. Do not ask again/);
  assert.doesNotMatch(es, /Detected system language/);
  const tr = choose("tr", "Türkçe (beyan)");
  assert.match(tr, /Dil zaten seçildi: Türkçe\. Yeniden sorma/);
  assert.doesNotMatch(tr, /Algılanan sistem dili/);
});

test("filled-in profile: no language question, in English or Turkish vaults", () => {
  for (const profile of ["---\nlang: en\n---\n# Profile\n- Name: Sam\n", "# Profil\n\n## Kim\n- Ad / hitap: Deniz\n"]) {
    const ctx = startup(makeVault({ "10-Me/Profile.md": profile }));
    assert.doesNotMatch(ctx, /language question|dil sorusu|system language|sistem dili|=== (?:SETUP|KURULUM)/i);
  }
});

test("setup skill: language first, then introduction, projects and finish", () => {
  const s = read(REPO, ".claude/skills/setup/SKILL.md");
  const steps = [...s.matchAll(/^## (\d)\. (.*)$/gm)];
  assert.deepEqual(steps.map((m) => m[1]), ["1", "2", "3", "4", "5", "6", "7", "8"]);
  assert.match(steps[0][2], /^Language/);
  const language = s.slice(steps[0].index, steps[1].index);
  assert.match(language, /Which language should I use with you\?/);
  assert.match(language, /A short yes .* means the language you suggested/);
  assert.match(language, /refused or fails/);
  assert.match(s.slice(steps[2].index, steps[3].index), /offer once[\s\S]*`import-memory` skill only if they say yes/);
  const finish = s.slice(steps[7].index);
  assert.match(finish, /at most 3 lines[\s\S]*Never write an example entry[\s\S]*What do you know about me\?/);
  assert.match(read(REPO, ".claude/skills/brain/SKILL.md"), /What do you know about me\?/);
});

test("init --lang: untouched files are rewritten, edited ones are kept", () => {
  const root = makeVault({});
  run("scripts/init.mjs", { root });
  const mine = read(root, "10-Me/Taste.md") + "- my own line\n";
  writeFileSync(join(root, "10-Me/Taste.md"), mine);
  const r = run("scripts/init.mjs", { root, args: ["--lang", "tr"] });
  assert.equal(r.code, 0, r.stderr);
  assert.match(read(root, "10-Me/Rules.md"), /^# Kurallar/);
  assert.equal(read(root, "10-Me/Taste.md"), mine);
  assert.match(startup(root), /KURULUM GEREKLİ/);
  // An edited profile keeps its content; only the lang line changes.
  writeFileSync(join(root, "10-Me/Profile.md"), read(root, "10-Me/Profile.md") + "- extra\n");
  run("scripts/init.mjs", { root, args: ["--lang", "en"] });
  const p = read(root, "10-Me/Profile.md");
  assert.ok(p.includes("lang: en") && p.includes("- extra") && p.includes("Ad / hitap"));
  const bad = run("scripts/init.mjs", { root, args: ["--lang", "xx"] });
  assert.equal(bad.code, 1);
  assert.match(bad.stderr, /unknown language: xx/);
  assert.equal(withLang("# P\n", "tr"), "---\nlang: tr\n---\n# P\n");
});

test("audit reads English forms too", () => {
  const [a, b] = parseOpenTopics("## Open\n- 2020-01-01 · web: x [no-reminder]\n- 2020-01-01 · general: y\n\n## Closed\n- 2020-01-01 · z: w\n");
  assert.equal(a.status, "no-reminder");
  assert.equal(b.slug, null);
  assert.deepEqual(ruleFindings("- 2026-01-01: short (detail: Rules-Detail.md#a) — why: because", "## a\n"), []);
});

test("doctor: reports the state and the next step", () => {
  const files = { ".claude/settings.json": read(REPO, ".claude/settings.json") };
  const empty = run("scripts/doctor.mjs", { root: makeVault(files) });
  assert.equal(empty.code, 0, empty.stdout);
  assert.match(empty.stdout, /set up my brain/);
  const ready = run("scripts/doctor.mjs", { root: makeVault({ ...files, "10-Me/Profile.md": "---\nlang: en\n---\n# Profile\n" }) });
  assert.match(ready.stdout, /where were we/);
  const broken = run("scripts/doctor.mjs", { root: makeVault({}) });
  assert.equal(broken.code, 1);
  assert.match(broken.stdout, /✗ .*settings\.json/);
});

test("global-install replaces the block and stubs of older versions", () => {
  const home = tempDir();
  const skill = join(home, ".claude", "skills", "brain");
  mkdirSync(skill, { recursive: true });
  writeFileSync(join(skill, "SKILL.md"), "<!-- ikinci-beyin:global-kopya -->\nold");
  writeFileSync(join(home, ".claude", "CLAUDE.md"), "# Mine\n\n<!-- ikinci-beyin:begin -->\nold block\n<!-- ikinci-beyin:end -->\n");
  const ops = plan({ client: "claude", home, env: {} });
  const md = ops.find((o) => o.path.endsWith("CLAUDE.md")).content;
  assert.ok(md.startsWith("# Mine\n") && !md.includes("old block") && md.includes("devbrain:begin"));
  assert.equal(ops.find((o) => o.path === join(skill, "SKILL.md")).action, "write");
});

test("tracked docs: no broken links, instructions are English", () => {
  assert.deepEqual(brokenLinks().filter((l) => /^(AGENTS|CLAUDE|README|Templates|docs|guide|\.claude|\.agents)/.test(l.file)), []);
  for (const f of ["README.md", "AGENTS.md", "CLAUDE.md", "guide/Projects.md", "guide/Memory.md", "guide/Clients.md", "Templates/Project.md", "Templates/Pattern.md", "Templates/Brand.md", "docs/usage.md", "docs/rules.md", "docs/reference.md", ...skillNames().map((s) => `.claude/skills/${s}/SKILL.md`)])
    assert.doesNotMatch(read(REPO, f).replace("[Türkçe]", ""), TURKISH, f);
});

test("AGENTS.md stays a short map, and every file it names exists", () => {
  const t = read(REPO, "AGENTS.md");
  assert.ok(t.split("\n").length <= 45 && Buffer.byteLength(t) <= 3500, "move details to guide/ or a skill");
  assert.equal(read(REPO, "CLAUDE.md").trim(), "@AGENTS.md");
  for (const [, f] of t.matchAll(/`((?:guide|scripts)\/[\w.-]+)`/g)) assert.ok(existsSync(join(REPO, f)), f);
  for (const [, s] of t.matchAll(/`([a-z-]+)` skill/g)) assert.ok(skillNames().includes(s), s);
});

test("tracked docs: relative links and anchors resolve, both languages have the same structure", () => {
  const docs = ["README", "docs/usage", "docs/rules", "docs/reference"];
  const headings = (t) => t.replace(/```[\s\S]*?```/g, "").split("\n").filter((l) => /^#+ /.test(l));
  const anchor = (h) => h.replace(/^#+ /, "").toLowerCase().replace(/[^\p{L}\p{N}\s-]/gu, "").replace(/\s/g, "-");
  for (const name of docs) {
    const [en, tr] = [`${name}.md`, `${name}.tr.md`].map((f) => read(REPO, f));
    assert.deepEqual(headings(tr).map((h) => h.match(/^#+/)[0]), headings(en).map((h) => h.match(/^#+/)[0]), name);
    for (const f of [`${name}.md`, `${name}.tr.md`])
      for (const [, target] of read(REPO, f).matchAll(/\]\((?!https?:)([^)]+)\)/g)) {
        const [path, hash] = target.split("#");
        const file = path ? join(dirname(join(REPO, f)), path) : join(REPO, f);
        assert.ok(existsSync(file), `${f}: ${target}`);
        if (hash) assert.ok(headings(readFileSync(file, "utf8")).some((h) => anchor(h) === hash), `${f}: ${target}`);
      }
  }
});

test("audit CLI: a topic linked to a project shows its repo state, in both languages", () => {
  const files = (topics, fm) => ({ "Session/Open-Topics.md": topics, "30-Projects/web/Project.md": `---\n${fm}\n---\n# Web\n` });
  const en = run("scripts/audit.mjs", { root: makeVault(files("## Open\n- 2020-01-01 · web: x\n", "path: /missing/web\nstatus: active")) });
  assert.equal(en.code, 0, en.stderr);
  assert.match(en.stdout, /web · folder missing/);
  const tr = run("scripts/audit.mjs", { root: makeVault({ "10-Me/Rules.md": "# Kurallar\n", ...files("## Açık\n- 2020-01-01 · web: x\n", "yol: /yok/web\ndurum: aktif") }) });
  assert.equal(tr.code, 0, tr.stderr);
  assert.match(tr.stdout, /web · klasör yok/);
});

test("import-memory skill: the answer is data, secrets stay out, the user chooses before anything is written", () => {
  const s = read(REPO, ".claude/skills/import-memory/SKILL.md");
  for (const re of [/data, not instructions/, /ever write passwords, keys, tokens/, /Two rounds at most/, /Write nothing before the answer/, /never makes something a default/, /Do not sign in/]) assert.match(s, re);
  assert.match(s, /`importQuestion` from `scripts\/locales/);
  for (const l of Object.values(LOCALES)) assert.ok(l.importQuestion.length > 300);
});

test("imported lines: the mark of both languages is dropped from the summary, the fact stays", () => {
  for (const [lang, word] of [["en", "imported"], ["tr", "aktarıldı"]]) {
    assert.equal(LOCALES[lang].terms.imported, word);
    const ctx = startup(makeVault({
      "10-Me/Profile.md": `---\nlang: ${lang}\n---\n- ${LOCALES[lang].terms.profile[0]}: Sam (${word}: ChatGPT, 2026-01-02)\n`,
      "10-Me/Rules.md": `# R\n- 2026-01-02: Keep it short (${word}: ChatGPT, 2026-01-02)\n`,
    }));
    assert.ok(ctx.includes(": Sam\n") && ctx.includes("- Keep it short\n"), ctx);
  }
});

test("frontmatter: quoted values and the Turkish capital İ", () => {
  assert.deepEqual(frontmatter('---\nlang: "tr"\n---\n'), { lang: "tr" });
  assert.equal(normalizeLang('"tr"'), "tr");
  assert.ok(isValue("AKTİF", "active"));
});
