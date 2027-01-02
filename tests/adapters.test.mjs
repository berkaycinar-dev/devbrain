import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { OWNED, checkStubs, skillNames, stub } from "../scripts/adapters.mjs";
import { apply, plan } from "../scripts/global-install.mjs";
import { tempDir } from "./helpers.mjs";

test("Codex skill stubs match their source (node scripts/adapters.mjs)", () => {
  assert.ok(skillNames().length >= 5);
  assert.deepEqual(checkStubs(), []);
});

test("a stub is not a copy: only frontmatter and a pointer, with a description safe in strict YAML", () => {
  const src = "---\nname: x\ndescription: Tetik: \"a\", b\n---\n# Uzun talimat\nGİZLİ GÖVDE\n";
  const s = stub(src, { name: "x", source: ".claude/skills/x/SKILL.md", client: "codex" });
  assert.ok(!s.includes("GİZLİ GÖVDE"));
  const desc = s.match(/^description: (.*)$/m)[1];
  assert.equal(JSON.parse(desc), 'Tetik: "a", b');
  assert.match(s, /guide\/Clients\.md/);
  assert.ok(!stub(src, { name: "x", source: "s", client: "claude" }).includes("guide/Clients.md"));
});

test("global-install: a client writes only to its own settings folder", () => {
  const home = tempDir();
  const env = {};
  const claude = plan({ client: "claude", home, env });
  const codex = plan({ client: "codex", home, env });
  assert.ok(claude.every((o) => o.path.startsWith(join(home, ".claude"))));
  assert.ok(codex.every((o) => o.path.startsWith(join(home, ".agents")) || o.path.startsWith(join(home, ".codex"))));
  const codexHome = tempDir();
  assert.ok(plan({ client: "codex", home, env: { CODEX_HOME: codexHome } }).some((o) => o.path === join(codexHome, "AGENTS.md")));
  assert.throws(() => plan({ client: "cursor", home, env }), /unknown client/);
});

test("global-install: leaves foreign skills and text outside the block alone, removes only its own stubs", () => {
  const home = tempDir();
  const env = {};
  const foreign = join(home, ".claude", "skills", "brain", "SKILL.md");
  mkdirSync(join(foreign, ".."), { recursive: true });
  writeFileSync(foreign, "kullanıcının kendi skill'i");
  mkdirSync(join(home, ".claude"), { recursive: true });
  writeFileSync(join(home, ".claude", "CLAUDE.md"), "# Benim notlarım\n");
  const ops = plan({ client: "claude", home, env });
  assert.equal(ops.find((o) => o.path === foreign).action, "skip");
  apply(ops);
  const md = ops.find((o) => o.path.endsWith("CLAUDE.md")).content;
  assert.match(md, /^# Benim notlarım/);
  assert.match(md, /devbrain:begin/);
  const written = ops.find((o) => o.action === "write" && o.path.includes("brain-audit"));
  assert.ok(written.content.includes(OWNED));
  const rm = plan({ client: "claude", home, env, remove: true });
  assert.ok(rm.every((o) => o.path !== join(home, ".claude", "skills", "brain")));
  assert.equal(rm.find((o) => o.path.endsWith("CLAUDE.md")).content, "# Benim notlarım\n");
});
