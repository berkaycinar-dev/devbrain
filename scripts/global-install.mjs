// Optional global bridge: makes the brain usable from every project folder.
//   node scripts/global-install.mjs [--client claude|codex|all] [--remove] [--dry]
// Default client: claude. Writes only to the settings folder of the chosen client:
//   claude  ~/.claude/skills/<skill>/SKILL.md (stub) + a marked block in ~/.claude/CLAUDE.md
//   codex   ~/.agents/skills/<skill>/SKILL.md (stub) + a marked block in $CODEX_HOME/AGENTS.md (default ~/.codex)
// Skills are not copied: a stub has only the frontmatter and a pointer to the source in the vault (see scripts/adapters.mjs).
// An unmarked skill with the same name (someone else's) and the text outside the block are left untouched.
// The Codex paths follow the official examples; they were not verified with Codex in this repo.
// The old Turkish options still work: --istemci (claude|codex|hepsi), --remove.
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { OWNED_MARKS, SKILLS_SRC_REL, skillNames, stub } from "./adapters.mjs";
import { ROOT, msg } from "./i18n.mjs";

const MARKS = ["devbrain", "ikinci-beyin"]; // the first is written; the second was written by older versions
const BEGIN = `<!-- ${MARKS[0]}:begin -->`;
const END = `<!-- ${MARKS[0]}:end -->`;

export function targets(home = homedir(), env = process.env) {
  return {
    claude: { skills: join(home, ".claude", "skills"), md: join(home, ".claude", "CLAUDE.md") },
    codex: { skills: join(home, ".agents", "skills"), md: join(env.CODEX_HOME || join(home, ".codex"), "AGENTS.md") },
  };
}

function stripBlock(text) {
  let t = text;
  for (const m of MARKS) t = t.replace(new RegExp(`\\n?<!-- ${m}:begin -->[\\s\\S]*?<!-- ${m}:end -->\\n?`, "g"), "\n");
  return t.replace(/\n{3,}/g, "\n\n");
}

function block(client, vault) {
  const common =
    `The user's project memory is at \`${vault}\`. When starting a new project, making an architecture or stack decision, or when asked "how did we do this before", read from there (\`10-Me/\`, \`20-Stack/\`, \`30-Projects/_Index.md\`, \`40-Patterns/\`, \`50-Playbook/\`). ` +
    "Write the user's corrections, decisions and meaningful session results there with the `brain` skill. Do not copy project code there.";
  const extra =
    client === "codex"
      ? `\nThere are no hooks: when you need the brain summary or where work stopped, run \`node "${vault}/scripts/context.mjs" --cwd <working folder>\`. Equivalents of Claude Code-specific steps: \`${vault}/AGENTS.md\` → "Clients other than Claude Code".`
      : "";
  return `${BEGIN}\n## Second brain\n${common}${extra}\n${END}`;
}

// Builds the plan without writing: [{ path, action: "write" | "delete" | "skip", content?, reason? }]
export function plan({ client = "claude", remove = false, home = homedir(), env = process.env, root = ROOT } = {}) {
  const t = targets(home, env)[client];
  if (!t) throw new Error(msg().cli.unknownClient(client));
  const vault = root.replace(/\\/g, "/");
  const ops = [];
  for (const name of skillNames(root)) {
    const dst = join(t.skills, name, "SKILL.md");
    if (existsSync(dst) && !OWNED_MARKS.some((m) => readFileSync(dst, "utf8").includes(m))) {
      ops.push({ path: dst, action: "skip", reason: msg().cli.foreignSkill });
      continue;
    }
    if (remove) {
      if (existsSync(dst)) ops.push({ path: join(t.skills, name), action: "delete" });
      continue;
    }
    const src = readFileSync(join(root, SKILLS_SRC_REL, name, "SKILL.md"), "utf8");
    ops.push({ path: dst, action: "write", content: stub(src, { name, source: `${vault}/${SKILLS_SRC_REL}/${name}/SKILL.md`, client, vault, global: true }) });
  }
  const current = existsSync(t.md) ? readFileSync(t.md, "utf8") : "";
  const cleaned = stripBlock(current).trimEnd();
  const md = remove ? (cleaned ? cleaned + "\n" : "") : (cleaned ? cleaned + "\n\n" : "") + block(client, vault) + "\n";
  if (!(remove && !current)) ops.push({ path: t.md, action: "write", content: md });
  return ops;
}

export function apply(ops) {
  for (const op of ops) {
    if (op.action === "write") {
      mkdirSync(join(op.path, ".."), { recursive: true });
      writeFileSync(op.path, op.content, "utf8");
    } else if (op.action === "delete") rmSync(op.path, { recursive: true, force: true });
  }
}

function main() {
  const t = msg().cli;
  const i = process.argv.findIndex((a) => a === "--client" || a === "--istemci");
  const sel = i > 0 ? process.argv[i + 1] : "claude";
  const clients = sel === "all" || sel === "hepsi" ? ["claude", "codex"] : [sel];
  const remove = process.argv.includes("--remove") || process.argv.includes("--kaldir");
  const dry = process.argv.includes("--dry");
  for (const client of clients) {
    const ops = plan({ client, remove });
    if (!dry) apply(ops);
    for (const op of ops) console.log(`${dry ? `${t.dry} ` : ""}${client} · ${t.actions[op.action]}: ${op.path}${op.reason ? ` (${op.reason})` : ""}`);
  }
  if (!remove) console.log(`Vault: ${ROOT.replace(/\\/g, "/")}`);
  else if (!dry) console.log(t.bridgeRemoved);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  try {
    main();
  } catch (e) {
    console.error(`${msg().cli.error}: ${e.message}`);
    process.exit(1);
  }
}
