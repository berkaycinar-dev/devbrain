// İsteğe bağlı global köprü: beyni her proje klasöründen kullanılabilir yapar.
//   node scripts/global-install.mjs          kur / güncelle
//   node scripts/global-install.mjs --kaldir kaldır
// Yaptıkları: ~/.claude/skills/<skill> altına vault yolunu içeren kopyalar,
// ~/.claude/CLAUDE.md içine işaretli kısa bir blok. Başka hiçbir dosyaya dokunmaz.
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { ROOT } from "./init.mjs";

const CLAUDE_DIR = join(homedir(), ".claude");
const SKILLS_SRC = join(ROOT, ".claude", "skills");
const SKILLS_DST = join(CLAUDE_DIR, "skills");
const GLOBAL_MD = join(CLAUDE_DIR, "CLAUDE.md");
const MARK = "ikinci-beyin";
const BEGIN = `<!-- ${MARK}:begin -->`;
const END = `<!-- ${MARK}:end -->`;
const OWNED = `<!-- ${MARK}:global-kopya -->`;

const kaldir = process.argv.includes("--kaldir");
const skills = readdirSync(SKILLS_SRC, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
const vault = ROOT.replace(/\\/g, "/");

function stripBlock(text) {
  const re = new RegExp(`\\n?${BEGIN}[\\s\\S]*?${END}\\n?`, "g");
  return text.replace(re, "\n").replace(/\n{3,}/g, "\n\n");
}

const block = `${BEGIN}
## İkinci beyin
Kullanıcının proje hafızası şurada: \`${vault}\`. Yeni proje başlatırken, mimari ya da stack kararı verirken, "daha önce nasıl yapmıştık" sorulduğunda oradan oku (\`10-Me/\`, \`20-Stack/\`, \`30-Projects/_Index.md\`, \`40-Patterns/\`, \`50-Playbook/\`). Kullanıcının düzeltmelerini, kararlarını ve anlamlı oturum sonuçlarını \`brain\` skill'iyle oraya yaz. Proje kodunu oraya kopyalama.
${END}`;

mkdirSync(SKILLS_DST, { recursive: true });

for (const name of skills) {
  const dst = join(SKILLS_DST, name, "SKILL.md");
  if (existsSync(dst) && !readFileSync(dst, "utf8").includes(OWNED)) {
    console.log(`atlandı: ~/.claude/skills/${name} (aynı adlı başka bir skill var, dokunulmadı)`);
    continue;
  }
  if (kaldir) {
    if (existsSync(dst)) rmSync(join(SKILLS_DST, name), { recursive: true, force: true });
    continue;
  }
  const src = readFileSync(join(SKILLS_SRC, name, "SKILL.md"), "utf8");
  const out = src.replace(
    /<!-- VAULT_ROOT -->\n[^\n]*/,
    `${OWNED}\nVault kökü: \`${vault}\` (global kopya; kaynak vault içindedir, düzenlemeyi orada yap ve script'i tekrar çalıştır).`
  );
  mkdirSync(join(SKILLS_DST, name), { recursive: true });
  writeFileSync(dst, out, "utf8");
  console.log(`kuruldu: ~/.claude/skills/${name}`);
}

const current = existsSync(GLOBAL_MD) ? readFileSync(GLOBAL_MD, "utf8") : "";
const cleaned = stripBlock(current).trimEnd();
writeFileSync(GLOBAL_MD, kaldir ? (cleaned ? cleaned + "\n" : "") : (cleaned ? cleaned + "\n\n" : "") + block + "\n", "utf8");
console.log(kaldir ? "Global köprü kaldırıldı." : `~/.claude/CLAUDE.md güncellendi. Vault: ${vault}`);
