// Projects managed from the brain folder: recorded path, access and a status summary.
//   node scripts/project.mjs link <slug> <path>   writes the path to Project.md, gives Claude access to the folder
//   node scripts/project.mjs unlink <slug>        removes the access (the path stays in Project.md)
//   node scripts/project.mjs status [--json]      path and git summary of the active projects
// The access list lives in .claude/settings.local.json (personal, git-ignored).
// The old Turkish names still work: commands bagla, ayir, durum; frontmatter keys proje, yol, durum: aktif.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { isAbsolute, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { KEYS, ROOT, field, frontmatter, isValue, msg } from "./i18n.mjs";

const PROJ = join(ROOT, "30-Projects");
const LOCAL = join(ROOT, ".claude", "settings.local.json");
const norm = (p) => resolve(p).replace(/\\/g, "/");
// Windows does not tell C:/dev/App and c:/dev/app apart.
const pathKey = (p) => (process.platform === "win32" ? p.toLowerCase() : p);
const hasPath = (list, path) => list.some((x) => pathKey(x) === pathKey(path));
const SLUG = /^[a-z0-9][a-z0-9._-]*$/i;

// "C:\a\b (note) + C:\c" → ["C:/a/b", "C:/c"]
export function parsePaths(v) {
  if (!v) return [];
  return v.split(" + ").map((s) => s.replace(/\s*\(.*$/, "").trim()).filter((s) => /^([a-zA-Z]:[\\/]|\/)/.test(s)).map(norm);
}

export function projects() {
  if (!existsSync(PROJ)) return [];
  return readdirSync(PROJ, { withFileTypes: true })
    .filter((d) => d.isDirectory() && existsSync(join(PROJ, d.name, "Project.md")))
    .map((d) => {
      const fm = frontmatter(readFileSync(join(PROJ, d.name, "Project.md"), "utf8").replace(/\r\n/g, "\n"));
      return { slug: d.name, active: isValue(field(fm, "status"), "active"), engine: isValue(field(fm, "type"), "engine"), paths: parsePaths(field(fm, "path")) };
    });
}

function git(cwd, args) {
  try {
    return execFileSync("git", ["-C", cwd, ...args], { encoding: "utf8", timeout: 1500, stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    return null;
  }
}

// Classifies a git error: "not a repository" and "unreachable" (permission, ownership, timeout) are different things.
export function classifyGitError(e) {
  if (e?.code === "ENOENT") return "no-git";
  if (e?.code === "ETIMEDOUT" || e?.signal === "SIGTERM") return "unreachable";
  const msg = String(e?.stderr || e?.message || "").toLowerCase();
  if (/not a git repository/.test(msg)) return "not-a-repo";
  if (/does not have any commits|unknown revision|ambiguous argument .?head/.test(msg)) return "no-commits";
  return "unreachable";
}

// { kind: "repo" | "no-folder" | "not-a-repo" | "no-commits" | "unreachable" | "no-git", branch? }
export function gitState(path) {
  if (!existsSync(path)) return { kind: "no-folder" };
  try {
    const out = execFileSync("git", ["-C", path, "rev-parse", "--abbrev-ref", "HEAD"], {
      encoding: "utf8",
      timeout: 1500,
      stdio: ["ignore", "pipe", "pipe"],
      env: { ...process.env, LC_ALL: "C" }, // git translates its errors; the classification reads English
    }).trim();
    return { kind: "repo", branch: out };
  } catch (e) {
    return { kind: classifyGitError(e) };
  }
}

// { text, dirty }: one-line summary and number of uncommitted changes
export function summary(path) {
  const m = msg();
  const s = gitState(path);
  if (s.kind !== "repo") return { text: m.cli.git[s.kind], dirty: 0 };
  const last = git(path, ["log", "-1", "--format=%cs %s"]) || m.cli.git["no-commits"];
  const dirty = (git(path, ["status", "--porcelain"]) || "").split("\n").filter(Boolean).length;
  return { text: `${s.branch} · ${m.cli.lastCommit}: ${last.slice(0, 80)}${dirty ? ` · ${m.context.uncommitted(dirty)}` : ""}`, dirty };
}

function readLocal() {
  if (!existsSync(LOCAL)) return {};
  try {
    return JSON.parse(readFileSync(LOCAL, "utf8"));
  } catch {
    throw new Error(msg().cli.badLocalSettings);
  }
}

function setDirs(fn) {
  const s = readLocal();
  s.permissions ??= {};
  const cur = (s.permissions.additionalDirectories ?? []).map(norm);
  s.permissions.additionalDirectories = fn(cur).filter((x, i, all) => all.findIndex((y) => pathKey(y) === pathKey(x)) === i);
  mkdirSync(join(ROOT, ".claude"), { recursive: true });
  writeFileSync(LOCAL, JSON.stringify(s, null, 2) + "\n", "utf8");
}

// Adds the path to the frontmatter, under the key the file already uses.
export function addPath(text, path) {
  const t = text.replace(/\r\n/g, "\n");
  const fm = t.match(/^---\n([\s\S]*?)\n---/);
  if (!fm) return `---\npath: ${path}\n---\n\n${t}`;
  const old = field(frontmatter(t), "path");
  const line = new RegExp(`^(${KEYS.path.join("|")}):.*$`, "m");
  if (hasPath(parsePaths(old), path)) return t;
  // A template placeholder ("<absolute path…>") is replaced, a real path is kept.
  const value = parsePaths(old).length ? `${old} + ${path}` : path;
  const body = line.test(fm[1]) ? fm[1].replace(line, (_, k) => `${k}: ${value}`) : `${fm[1]}\npath: ${value}`;
  return `---\n${body}\n---${t.slice(fm[0].length)}`;
}

function link(slug, pathArg) {
  const t = msg().cli;
  if (!slug || !pathArg) throw new Error(t.linkUsage);
  if (!SLUG.test(slug)) throw new Error(t.projectNotFound(slug));
  if (!isAbsolute(pathArg)) throw new Error(t.pathAbsolute);
  const path = norm(pathArg);
  const rel = relative(ROOT, path);
  if (!rel.startsWith("..") && !isAbsolute(rel)) throw new Error(t.pathInside);
  if (!existsSync(path)) throw new Error(t.pathMissing(path));

  const md = join(PROJ, slug, "Project.md");
  if (existsSync(md)) {
    const before = readFileSync(md, "utf8").replace(/\r\n/g, "\n");
    const after = addPath(before, path);
    if (after !== before) writeFileSync(md, after, "utf8");
  } else {
    console.log(t.noProjectFile(slug));
  }
  setDirs((d) => [...d, path]);
  console.log(t.linked(slug, path));
}

function unlink(slug) {
  const t = msg().cli;
  if (!slug) throw new Error(t.unlinkUsage);
  const p = projects().find((x) => x.slug === slug);
  if (!p) throw new Error(t.projectNotFound(slug));
  setDirs((d) => d.filter((x) => !hasPath(p.paths, x)));
  console.log(t.unlinked(slug));
}

export function status() {
  const allowed = (readLocal().permissions?.additionalDirectories ?? []).map(norm);
  return projects()
    .filter((p) => p.paths.length && p.active)
    .map((p) => ({
      slug: p.slug,
      paths: p.paths.map((path) => {
        const s = summary(path);
        return { path, linked: hasPath(allowed, path), summary: s.text, dirty: s.dirty };
      }),
    }));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const [cmd, a, b] = process.argv.slice(2);
  const t = msg().cli;
  try {
    if (cmd === "link" || cmd === "bagla") link(a, b);
    else if (cmd === "unlink" || cmd === "ayir") unlink(a);
    else if (cmd === "status" || cmd === "durum") {
      const s = status();
      if (process.argv.includes("--json")) console.log(JSON.stringify(s, null, 2));
      else if (!s.length) console.log(t.noProjects);
      else for (const p of s) for (const y of p.paths) console.log(`${p.slug}${y.linked ? "" : ` (${t.notLinked})`} · ${y.path} · ${y.summary}`);
    } else {
      console.log(`${t.commands}: ${t.projectUsage}`);
      if (cmd) process.exit(1);
    }
  } catch (e) {
    console.error(`${t.error}: ${e.message}`);
    process.exit(1);
  }
}
