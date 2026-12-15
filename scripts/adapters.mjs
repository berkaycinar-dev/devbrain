// İstemci adaptörleri: skill'lerin tek kaynağı .claude/skills/<ad>/SKILL.md (Claude Code onları doğrudan bulur).
// Diğer istemciler için kopya değil, ince yönlendirme (stub) üretilir: yalnızca frontmatter (keşif için
// name + description) ve "kaynağı oku, uygula" satırı. Talimat metni tek yerde kalır, kayma olmaz.
// Symlink kullanılmaz: Windows'ta yönetici/geliştirici modu ister, git core.symlinks=false ile düz metne döner.
//
//   node scripts/adapters.mjs           .agents/skills/<ad>/SKILL.md stub'larını üretir/günceller (Codex vb.)
//   node scripts/adapters.mjs --check   stub'lar kaynakla uyumlu mu; değilse çıkış kodu 1
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { ROOT } from "./init.mjs";

export const SKILLS_SRC_REL = ".claude/skills";
export const AGENTS_SKILLS_REL = ".agents/skills";
export const OWNED = "<!-- ikinci-beyin:global-kopya -->"; // global-install'ın sahiplik işareti (eski kopyalarla uyumlu)
export const STUB_MARK = "<!-- devbrain:skill-stub -->";

export function skillNames(root = ROOT) {
  const src = join(root, SKILLS_SRC_REL);
  if (!existsSync(src)) return [];
  return readdirSync(src, { withFileTypes: true })
    .filter((d) => d.isDirectory() && existsSync(join(src, d.name, "SKILL.md")))
    .map((d) => d.name)
    .sort();
}

// Kaynağın name ve description'ı. Description çift tırnaklı YAML olarak yazılır: kaynaktaki düz değer
// ": " içerebilir; Claude Code bunu tolere eder, katı YAML ayrıştırıcıları etmeyebilir.
export function frontmatterBlock(text) {
  const m = text.replace(/\r\n/g, "\n").match(/^---\n([\s\S]*?)\n---/);
  if (!m) throw new Error("SKILL.md frontmatter yok");
  const field = (k) => m[1].match(new RegExp(`^${k}:\\s*(.*)$`, "m"))?.[1]?.trim();
  const name = field("name");
  let desc = field("description");
  if (!name || !desc) throw new Error("SKILL.md frontmatter'ında name ya da description yok");
  if (/^".*"$/.test(desc)) desc = JSON.parse(desc);
  return `---\nname: ${name}\ndescription: ${JSON.stringify(desc)}\n---`;
}

// client: "claude" | "codex"; source: kaynağın yolu (vault köküne göre ya da mutlak); global: vault dışından mı.
export function stub(srcText, { name, source, client, vault = null, global = false }) {
  const lines = [
    frontmatterBlock(srcText),
    global ? OWNED : STUB_MARK,
    `# ${name}`,
    "",
    `Bu skill'in tek kaynağı \`${source}\`. Önce o dosyayı oku ve adımlarını uygula; oradaki göreli yollar vault köküne göredir${vault ? ` (\`${vault}\`)` : ""}.`,
  ];
  if (client !== "claude")
    lines.push(
      "Claude Code'a özgü adımlar (hook, arka plan ajanı, SendMessage, `.claude/settings.local.json` erişimi) için vault kökündeki `AGENTS.md` → \"Claude Code dışındaki istemciler\" bölümünü uygula."
    );
  lines.push(
    "",
    global
      ? "Global köprü (`node scripts/global-install.mjs` üretir). Talimatı kaynakta düzenle; açıklama değişirse script'i tekrar çalıştır."
      : "Bu dosya `node scripts/adapters.mjs` ile üretilir; elle düzenleme, kaynağı düzenleyip script'i çalıştır."
  );
  return lines.join("\n") + "\n";
}

export function repoStubs(root = ROOT) {
  return skillNames(root).map((name) => {
    const src = readFileSync(join(root, SKILLS_SRC_REL, name, "SKILL.md"), "utf8");
    return {
      name,
      path: join(root, AGENTS_SKILLS_REL, name, "SKILL.md"),
      content: stub(src, { name, source: `${SKILLS_SRC_REL}/${name}/SKILL.md`, client: "codex" }),
    };
  });
}

// Güncel olmayan ya da eksik stub'lar.
export function checkStubs(root = ROOT) {
  return repoStubs(root)
    .filter((s) => !existsSync(s.path) || readFileSync(s.path, "utf8").replace(/\r\n/g, "\n") !== s.content)
    .map((s) => s.name);
}

export function writeStubs(root = ROOT) {
  const out = [];
  for (const s of repoStubs(root)) {
    mkdirSync(join(s.path, ".."), { recursive: true });
    writeFileSync(s.path, s.content, "utf8");
    out.push(s.name);
  }
  return out;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  if (process.argv.includes("--check")) {
    const stale = checkStubs();
    if (stale.length) {
      console.log(`Güncel değil: ${stale.join(", ")} → node scripts/adapters.mjs`);
      process.exit(1);
    }
    console.log("Skill stub'ları güncel.");
  } else {
    console.log(`Yazıldı: ${AGENTS_SKILLS_REL}/{${writeStubs().join(",")}}/SKILL.md`);
  }
}
