// GitHub helper used by the setup and project-analysis skills. No dependencies (Node 18+ and git).
//
//   node scripts/github.mjs list <user | profile-url>      lists the repos as JSON
//   node scripts/github.mjs clone [--run <folder>] <owner/repo | url> ...
//        every call opens its own temporary run folder (or adds to an earlier one with --run); JSON: run, repos
//   node scripts/github.mjs clean "<run>"                  deletes only the clones of that run
//
// The GITHUB_TOKEN environment variable is used if set (private repos, higher request limit).
// Otherwise the token of `gh`, if it is installed and signed in. With neither, the public API.
// The old Turkish names still work: command temizle, option --calisma.
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, rmdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, isAbsolute, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { msg } from "./i18n.mjs";

function token() {
  if (process.env.GITHUB_TOKEN) return process.env.GITHUB_TOKEN;
  try {
    return execFileSync("gh", ["auth", "token"], { timeout: 10_000, stdio: ["ignore", "pipe", "ignore"] }).toString().trim() || null;
  } catch {
    return null;
  }
}

function parseUser(arg) {
  const m = String(arg || "").trim().match(/^(?:https?:\/\/)?(?:www\.)?(?:github\.com\/)?@?([A-Za-z0-9-]{1,39})\/?$/);
  if (!m) throw new Error(msg().cli.ghUser(arg));
  return m[1];
}

function parseRepo(arg) {
  const m = String(arg || "").trim().match(/^(?:https?:\/\/)?(?:www\.)?(?:github\.com\/)?([A-Za-z0-9-]{1,39})\/([A-Za-z0-9._-]+?)(?:\.git)?\/?$/);
  if (!m) throw new Error(msg().cli.ghRepo(arg));
  return { owner: m[1], repo: m[2] };
}

async function api(path, tok) {
  const headers = { Accept: "application/vnd.github+json", "User-Agent": "devbrain" };
  if (tok) headers.Authorization = `Bearer ${tok}`;
  let res;
  try {
    res = await fetch(`https://api.github.com${path}`, { headers, signal: AbortSignal.timeout(20_000) });
  } catch {
    throw new Error(msg().cli.ghOffline);
  }
  if (res.status === 403 || res.status === 429) {
    throw new Error(msg().cli.ghLimit);
  }
  if (res.status === 404) throw new Error(msg().cli.ghNotFound);
  if (!res.ok) throw new Error(msg().cli.ghHttp(res.status));
  return { data: await res.json(), link: res.headers.get("link") || "" };
}

async function list(arg) {
  const user = parseUser(arg);
  let tok = token();
  // With a token and the user's own account, include private repos
  let me = null;
  if (tok) {
    try {
      me = (await api("/user", tok)).data.login;
    } catch {
      tok = null; // invalid token: fall back to the public list
    }
  }
  const own = me && me.toLowerCase() === user.toLowerCase();
  const base = own ? "/user/repos?affiliation=owner,collaborator&sort=pushed" : `/users/${user}/repos?type=owner&sort=pushed`;
  const repos = [];
  for (let page = 1; page <= 5; page++) {
    const { data, link } = await api(`${base}&per_page=100&page=${page}`, tok);
    repos.push(...data);
    if (!link.includes('rel="next"')) break;
  }
  const out = repos.map((r) => ({
    repo: r.full_name,
    description: r.description,
    language: r.language,
    fork: r.fork,
    archived: r.archived,
    private: r.private,
    stars: r.stargazers_count,
    size_kb: r.size,
    created: r.created_at?.slice(0, 10),
    last_push: r.pushed_at?.slice(0, 10),
    url: r.html_url,
  }));
  console.log(JSON.stringify({ user, private_included: !!own, total: out.length, repos: out }, null, 2));
}

// ── Run folders ──────────────────────────────────────────────
// Every clone call opens its own temporary folder (mkdtemp), so parallel analyses do not collide.
// The manifest in the folder lists the paths this script created; cleanup touches only those.
export const RUN_PREFIX = "devbrain-run-";
export const MANIFEST = ".devbrain-run.json";

function readManifest(dir) {
  return JSON.parse(readFileSync(join(dir, MANIFEST), "utf8"));
}

function writeManifest(dir, m) {
  writeFileSync(join(dir, MANIFEST), JSON.stringify(m, null, 2), "utf8");
}

export function newRun(base = tmpdir()) {
  const dir = mkdtempSync(join(base, RUN_PREFIX));
  writeManifest(dir, { created: new Date().toISOString(), paths: [] });
  return dir;
}

// Check before deleting: a direct child of the temp root, the name starts with the prefix, it has a manifest.
export function assertRun(dir, base = tmpdir()) {
  if (!dir) throw new Error(msg().cli.ghNeedRun);
  const abs = resolve(dir);
  const rel = relative(resolve(base), abs);
  if (!rel || rel.startsWith("..") || isAbsolute(rel) || rel.includes(sep) || rel.includes("/"))
    throw new Error(msg().cli.ghNotChild(base, abs));
  if (!basename(abs).startsWith(RUN_PREFIX)) throw new Error(msg().cli.ghNotRun(RUN_PREFIX, abs));
  if (!existsSync(join(abs, MANIFEST))) throw new Error(msg().cli.ghNoManifest(abs));
  return abs;
}

// Deletes only the paths in the manifest, then the run folder if it is empty. Other content is left in place.
export function cleanRun(dir, base = tmpdir()) {
  const abs = assertRun(dir, base);
  const m = readManifest(abs);
  const removed = [];
  for (const p of m.paths ?? []) {
    const full = resolve(abs, p);
    const r = relative(abs, full);
    if (!r || r.startsWith("..") || isAbsolute(r)) continue; // never leave the folder, even with a corrupted manifest
    rmSync(full, { recursive: true, force: true });
    removed.push(p);
  }
  rmSync(join(abs, MANIFEST), { force: true });
  let left = [];
  try {
    left = readdirSync(abs);
    if (!left.length) rmdirSync(abs);
  } catch {
    /* already gone */
  }
  return { run: abs, deleted: removed, left };
}

function cloneInto(run, owner, repo, tok) {
  const name = `${owner}__${repo}`;
  const dir = join(run, name);
  const m = readManifest(run);
  // Asked for again in the same run: only this run's own clone is replaced.
  if (existsSync(dir)) {
    if (!m.paths.includes(name)) throw new Error(msg().cli.ghUnexpected(dir));
    rmSync(dir, { recursive: true, force: true });
  }
  const url = `https://github.com/${owner}/${repo}.git`;
  // The token is not written on the command line; it is passed as a header in the environment of this git process only.
  const env = { ...process.env, GIT_TERMINAL_PROMPT: "0" };
  if (tok) {
    env.GIT_CONFIG_COUNT = "1";
    env.GIT_CONFIG_KEY_0 = "http.https://github.com/.extraheader";
    env.GIT_CONFIG_VALUE_0 = `Authorization: Basic ${Buffer.from(`x-access-token:${tok}`).toString("base64")}`;
  }
  if (!m.paths.includes(name)) {
    m.paths.push(name);
    writeManifest(run, m); // cleanup knows this path even if the clone is interrupted
  }
  // Full history (for commit style and dates), but large file contents are fetched on demand.
  execFileSync("git", ["clone", "--quiet", "--filter=blob:limit=1m", url, dir], { env, timeout: 600_000, stdio: ["ignore", "ignore", "pipe"] });
  return dir;
}

function clone(args) {
  const i = args.findIndex((a) => a === "--run" || a === "--calisma");
  const existing = i >= 0 ? args[i + 1] : null;
  const repos = i >= 0 ? args.filter((_, j) => j !== i && j !== i + 1) : args;
  if (!repos.length) throw new Error(msg().cli.ghNeedRepo);
  const run = existing ? assertRun(existing) : newRun();
  const tok = token();
  const result = [];
  for (const a of repos) {
    const { owner, repo } = parseRepo(a);
    try {
      result.push({ repo: `${owner}/${repo}`, path: cloneInto(run, owner, repo, tok) });
    } catch (e) {
      result.push({ repo: `${owner}/${repo}`, error: String(e.stderr || e.message).trim().split("\n").pop() });
    }
  }
  console.log(JSON.stringify({ run, cleanup: `node scripts/github.mjs clean "${run}"`, repos: result }, null, 2));
}

async function main() {
  const [cmd, ...rest] = process.argv.slice(2);
  const t = msg().cli;
  try {
    if (cmd === "list") await list(rest[0]);
    else if (cmd === "clone") clone(rest);
    else if (cmd === "clean" || cmd === "temizle") {
      const r = cleanRun(rest[0]);
      console.log(`${t.ghDeleted(r.run, r.deleted.length)}${r.left.length ? ` · ${t.ghLeft(r.left.join(", "))}` : ""}`);
    } else {
      console.log(`${t.usage}: node scripts/github.mjs ${t.ghUsage}`);
      process.exit(1);
    }
  } catch (e) {
    console.error(`${t.error}: ${e.message}`);
    process.exit(1);
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) await main();
