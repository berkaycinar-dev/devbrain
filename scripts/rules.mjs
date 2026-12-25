// Finds which project a text, path or command belongs to and gives the rules of that project (Project.md → "## Rules").
// Also picks the topic rules (10-Me/rules/*.md) that apply to the work. Used by .claude/hooks/project-rules.mjs.
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { PROJECT_NAME_MIN, PROJECT_RULES_MAX_CHARS } from "./config.mjs";
import { RE, ROOT, field, frontmatter, msg, rulesSectionOf, section } from "./i18n.mjs";
import { projects } from "./project.mjs";

// Lower case, with the Turkish dotted/dotless i folded to "i", and forward slashes.
const plain = (s) => s.replace(/İ/g, "i").toLowerCase().replace(/ı/g, "i").replace(/\\+/g, "/");
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// The folder itself, its contents and siblings that continue with "-" (worktree, extra repo: app → app-api). Longest match wins.
export function projectOfPath(path, ps = projects()) {
  const p = plain(path);
  let best = null;
  for (const { slug, paths } of ps)
    for (const y of paths.map(plain))
      if ((p === y || p.startsWith(y + "/") || p.startsWith(y + "-")) && y.length > (best?.len ?? 0)) best = { slug, len: y.length };
  return best?.slug ?? null;
}

// First an explicit "project: <slug>"; otherwise folder paths and project names in the text. Short names (e.g. "panel")
// are only found when written explicitly or through a path, so that they do not match by accident.
export function projectsInText(text, ps = projects()) {
  const t = plain(text);
  const known = new Set(ps.map((p) => p.slug));
  const named = [...t.matchAll(RE.projectName)].map((m) => m[1].replace(/[._-]+$/, "")).filter((s) => known.has(s));
  if (named.length) return [...new Set(named)];
  const out = new Set();
  for (const m of t.matchAll(/(?:[a-z]:\/|\/)[^\s"'`<>|()]+/g)) {
    const s = projectOfPath(m[0], ps);
    if (s) out.add(s);
  }
  for (const { slug } of ps)
    if (slug.length >= PROJECT_NAME_MIN && new RegExp(`(?<![a-z0-9/_-])${esc(slug)}(?![a-z0-9/_-])`).test(t)) out.add(slug);
  return [...out];
}

// If an agent prompt names neither a project nor "project: none", there is no telling which rules apply.
export const saysNoProject = (text) => RE.noProject.test(text);

const readMd = (f) => readFileSync(f, "utf8").replace(/\r\n/g, "\n");

function block(title, file, raw) {
  const body = raw.replace(/<!--[\s\S]*?-->/g, "").trim();
  if (!/^- \S/m.test(body)) return null;
  const cut = body.length > PROJECT_RULES_MAX_CHARS ? `${body.slice(0, body.lastIndexOf("\n", PROJECT_RULES_MAX_CHARS))}\n${msg().hooks.more}` : body;
  return `### ${title} (${file.replace(/\\/g, "/")})\n${cut}`;
}

// The items of the "## Rules" section. For an engine (type: engine) the brand page (Brand.md) comes first. null if there is neither.
export function projectRules(slug) {
  const dir = join(ROOT, "30-Projects", slug);
  const f = join(dir, "Project.md");
  if (!existsSync(f)) return null;
  const t = msg().hooks;
  const brand = join(dir, "Brand.md");
  const engine = projects().find((p) => p.slug === slug)?.engine;
  const parts = [
    engine && existsSync(brand) ? block(t.brandTitle(slug), brand, readMd(brand)) : null,
    block(t.rulesTitle(slug), f, rulesSectionOf(readMd(f))),
  ].filter(Boolean);
  return parts.length ? parts.join("\n\n") : null;
}

// A topic file says in its own frontmatter when it applies:
//   trigger-files: .css .jsx                extension of the edited file
//   trigger-tools: Agent mcp__calendar__    tool name (ending in "__": every tool of that server)
//   trigger-commands: git commit, git init  the command being run (options may come in between: git -C x commit)
//   banned-text: text | text                a command matching trigger-commands is stopped every time it contains this
//   section: Rules                          give only this section (otherwise the whole file)
// The keys in other languages are in locales → terms.keys.
const TOPIC_FILES = [["10-Me", "rules"], ["50-Playbook"]];
const commandHas = (command, phrase) => {
  const option = String.raw`(?:\s+-{1,2}[^\s;&|]+(?:\s+(?:"[^"]*"|'[^']*'|[^-\s;&|][^\s;&|]*))?)*?\s+`;
  return new RegExp(`(?:^|[;&|(\\n]\\s*)${phrase.split(/\s+/).map(esc).join(option)}(?![\\w-])`).test(command);
};

// Does the terminal command change files? Looks for known forms; it cannot see inside a script that is run.
const WRITES = [
  /(?:^|[;&|(\n]\s*|\b(?:sudo|xargs)\s+)(?:tee|cp|mv|rm|patch|truncate|(?:sed|perl)\b[^;&|\n]*?\s-[a-z]*i|git\b[^;&|\n]*?\s(?:apply|restore|checkout\s[^;&|\n]*?--)|set-content|add-content|out-file|copy-item|move-item|remove-item|rename-item|new-item)(?![\w-])/i,
  /(?<![=<>&\d-])>>?\s*["']?(?!\/dev\/null|\$null|&)[^\s"'<>|;&]*[./\\][^\s"'<>|;&]/i, // > file.txt
  /\bopen\([^)\n]*,\s*(?:mode=)?["'][wax]|write_(?:text|bytes)\(|(?:write|append)File(?:Sync)?\(|\]::(?:Write|Append)All/i, // python, node, .NET
];
export const writesFiles = (command) => WRITES.some((r) => r.test(command));

// Projects of a command that changes files, commits or pushes: the folder paths in it, or the working folder if there is none.
export function projectsOfCommand(command, cwd = "", ps = projects()) {
  if (!commandHas(command, "git commit") && !commandHas(command, "git push") && !writesFiles(command)) return [];
  const t = plain(command).replace(/(^|[\s"'=(>])\/([a-z])\//g, "$1$2:/"); // Git Bash: /c/x → c:/x
  const drive = [...t.matchAll(/(?<![a-z])[a-z]:\/[^\s"'`<>|();&]+/g)].map((m) => m[0]);
  // On macOS and Linux "/x/y" may also be a sed pattern, so such a path counts only if it leads to a project.
  const posix = [...t.matchAll(/(?<![\w.:~/-])\/[^\s"'`<>|();&]+/g)].map((m) => m[0]).filter((p) => projectOfPath(p, ps));
  const paths = [...drive, ...posix];
  return [...new Set((paths.length ? paths : cwd ? [cwd] : []).map((p) => projectOfPath(p, ps)).filter(Boolean))];
}

export function topicsFor({ tool = "", path = "", command = "" }) {
  const out = [];
  const files = path ? [path.toLowerCase()] : writesFiles(command) ? (command.toLowerCase().match(/[^\s"'`<>|();&,]+\.[a-z]+(?![\w.(])/g) ?? []) : [];
  for (const parts of TOPIC_FILES) {
    const dir = join(ROOT, ...parts);
    if (!existsSync(dir)) continue;
    for (const name of readdirSync(dir).filter((n) => n.endsWith(".md"))) {
      const f = join(dir, name);
      const text = readMd(f);
      const head = text.match(/^---\n[\s\S]*?\n---\n/)?.[0];
      if (!head) continue;
      const fm = frontmatter(text);
      const byCommand = Boolean(command) && field(fm, "commands").split(/\s*,\s*/).some((x) => x && commandHas(command, x));
      const banned = byCommand && field(fm, "banned").split(/\s+\|\s+/).find((x) => x && command.toLowerCase().includes(x.toLowerCase()));
      const hit =
        field(fm, "files").split(/\s+/).some((x) => x && files.some((p) => p.endsWith(x))) ||
        field(fm, "tools").split(/\s+/).some((x) => x && (x === tool || (x.endsWith("__") && tool.startsWith(x)))) ||
        byCommand;
      if (!hit) continue;
      const body = text.slice(head.length);
      const only = field(fm, "section");
      const rules = block(name.replace(/\.md$/, ""), f, only ? section(body, only) : body);
      if (rules || banned) out.push({ id: `topic:${name}`, text: rules, banned });
    }
  }
  return out;
}
