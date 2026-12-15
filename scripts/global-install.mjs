// İsteğe bağlı global köprü: beyni her proje klasöründen kullanılabilir yapar.
//   node scripts/global-install.mjs [--istemci claude|codex|hepsi] [--kaldir] [--dry]
// Varsayılan istemci: claude. Yalnızca seçilen istemcinin ayar dizinine yazar:
//   claude  ~/.claude/skills/<skill>/SKILL.md (stub) + ~/.claude/CLAUDE.md içinde işaretli blok
//   codex   ~/.agents/skills/<skill>/SKILL.md (stub) + $CODEX_HOME/AGENTS.md (varsayılan ~/.codex) içinde işaretli blok
// Skill'ler kopyalanmaz: stub yalnızca frontmatter ve vault'taki kaynağa yönlendirme taşır (bkz. scripts/adapters.mjs).
// İşaretsiz (başkasına ait) aynı adlı skill'e ve dosyanın blok dışındaki kısmına dokunulmaz.
// Codex yolları resmî örneklere göre seçildi; bu repoda Codex ile doğrulanmadı.
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { OWNED, SKILLS_SRC_REL, skillNames, stub } from "./adapters.mjs";
import { ROOT } from "./init.mjs";

const MARK = "ikinci-beyin";
const BEGIN = `<!-- ${MARK}:begin -->`;
const END = `<!-- ${MARK}:end -->`;

export function targets(home = homedir(), env = process.env) {
  return {
    claude: { skills: join(home, ".claude", "skills"), md: join(home, ".claude", "CLAUDE.md") },
    codex: { skills: join(home, ".agents", "skills"), md: join(env.CODEX_HOME || join(home, ".codex"), "AGENTS.md") },
  };
}

function stripBlock(text) {
  const re = new RegExp(`\\n?${BEGIN}[\\s\\S]*?${END}\\n?`, "g");
  return text.replace(re, "\n").replace(/\n{3,}/g, "\n\n");
}

function block(client, vault) {
  const common =
    `Kullanıcının proje hafızası şurada: \`${vault}\`. Yeni proje başlatırken, mimari ya da stack kararı verirken, "daha önce nasıl yapmıştık" sorulduğunda oradan oku (\`10-Me/\`, \`20-Stack/\`, \`30-Projects/_Index.md\`, \`40-Patterns/\`, \`50-Playbook/\`). ` +
    "Kullanıcının düzeltmelerini, kararlarını ve anlamlı oturum sonuçlarını `brain` skill'iyle oraya yaz. Proje kodunu oraya kopyalama.";
  const extra =
    client === "codex"
      ? `\nHook yok: kalınan yer ya da beyin özeti gerekince \`node "${vault}/scripts/context.mjs" --cwd <çalışılan klasör>\` çalıştır. Claude Code'a özgü adımların karşılığı: \`${vault}/AGENTS.md\` → "Claude Code dışındaki istemciler".`
      : "";
  return `${BEGIN}\n## İkinci beyin\n${common}${extra}\n${END}`;
}

// Planı üretir (yazmadan): [{ path, action: "yaz" | "sil" | "atla", content?, reason? }]
export function plan({ client = "claude", kaldir = false, home = homedir(), env = process.env, root = ROOT } = {}) {
  const t = targets(home, env)[client];
  if (!t) throw new Error(`bilinmeyen istemci: ${client} (claude | codex | hepsi)`);
  const vault = root.replace(/\\/g, "/");
  const ops = [];
  for (const name of skillNames(root)) {
    const dst = join(t.skills, name, "SKILL.md");
    if (existsSync(dst) && !readFileSync(dst, "utf8").includes(OWNED)) {
      ops.push({ path: dst, action: "atla", reason: "aynı adlı başka bir skill var" });
      continue;
    }
    if (kaldir) {
      if (existsSync(dst)) ops.push({ path: join(t.skills, name), action: "sil" });
      continue;
    }
    const src = readFileSync(join(root, SKILLS_SRC_REL, name, "SKILL.md"), "utf8");
    ops.push({ path: dst, action: "yaz", content: stub(src, { name, source: `${vault}/${SKILLS_SRC_REL}/${name}/SKILL.md`, client, vault, global: true }) });
  }
  const current = existsSync(t.md) ? readFileSync(t.md, "utf8") : "";
  const cleaned = stripBlock(current).trimEnd();
  const md = kaldir ? (cleaned ? cleaned + "\n" : "") : (cleaned ? cleaned + "\n\n" : "") + block(client, vault) + "\n";
  if (!(kaldir && !current)) ops.push({ path: t.md, action: "yaz", content: md });
  return ops;
}

export function apply(ops) {
  for (const op of ops) {
    if (op.action === "yaz") {
      mkdirSync(join(op.path, ".."), { recursive: true });
      writeFileSync(op.path, op.content, "utf8");
    } else if (op.action === "sil") rmSync(op.path, { recursive: true, force: true });
  }
}

function main() {
  const i = process.argv.indexOf("--istemci");
  const sel = i > 0 ? process.argv[i + 1] : "claude";
  const clients = sel === "hepsi" ? ["claude", "codex"] : [sel];
  const kaldir = process.argv.includes("--kaldir");
  const dry = process.argv.includes("--dry");
  for (const client of clients) {
    const ops = plan({ client, kaldir });
    if (!dry) apply(ops);
    for (const op of ops) console.log(`${dry ? "(deneme) " : ""}${client} · ${op.action}: ${op.path}${op.reason ? ` (${op.reason}, dokunulmadı)` : ""}`);
  }
  console.log(kaldir ? "Global köprü kaldırıldı." : `Vault: ${ROOT.replace(/\\/g, "/")}`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  try {
    main();
  } catch (e) {
    console.error("hata: " + e.message);
    process.exit(1);
  }
}
