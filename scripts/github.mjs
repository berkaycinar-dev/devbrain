// GitHub yardımcısı: setup ve project-analysis skill'leri kullanır. Bağımlılık yok (Node 18+ ve git).
//
//   node scripts/github.mjs list <kullanıcı | profil-url>   repoları JSON olarak listeler
//   node scripts/github.mjs clone [--calisma <klasör>] <sahip/repo | url> ...
//        her çağrı kendi geçici çalışma klasörünü açar (ya da --calisma ile öncekine ekler); JSON: calisma, repolar
//   node scripts/github.mjs temizle "<calisma>"           yalnızca o çalışmanın klonlarını siler
//
// GITHUB_TOKEN ortam değişkeni varsa kullanılır (özel repolar ve yüksek istek limiti için).
// Yoksa ve `gh` kurulu ve giriş yapılmışsa onun token'ı kullanılır. İkisi de yoksa herkese açık API.
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, rmdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, isAbsolute, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

function token() {
  if (process.env.GITHUB_TOKEN) return process.env.GITHUB_TOKEN;
  try {
    return execFileSync("gh", ["auth", "token"], { stdio: ["ignore", "pipe", "ignore"] }).toString().trim() || null;
  } catch {
    return null;
  }
}

function parseUser(arg) {
  const m = String(arg || "").trim().match(/^(?:https?:\/\/)?(?:www\.)?(?:github\.com\/)?@?([A-Za-z0-9-]{1,39})\/?$/);
  if (!m) throw new Error(`GitHub kullanıcı adı ya da profil linki bekleniyordu: ${arg}`);
  return m[1];
}

function parseRepo(arg) {
  const m = String(arg || "").trim().match(/^(?:https?:\/\/)?(?:www\.)?(?:github\.com\/)?([A-Za-z0-9-]{1,39})\/([A-Za-z0-9._-]+?)(?:\.git)?\/?$/);
  if (!m) throw new Error(`sahip/repo ya da repo linki bekleniyordu: ${arg}`);
  return { owner: m[1], repo: m[2] };
}

async function api(path, tok) {
  const headers = { Accept: "application/vnd.github+json", "User-Agent": "devbrain" };
  if (tok) headers.Authorization = `Bearer ${tok}`;
  const res = await fetch(`https://api.github.com${path}`, { headers });
  if (res.status === 403 || res.status === 429) {
    throw new Error("GitHub istek limiti doldu. GITHUB_TOKEN ayarla, `gh auth login` yap ya da repo linklerini elle ver.");
  }
  if (res.status === 404) throw new Error("Kullanıcı ya da repo bulunamadı.");
  if (!res.ok) throw new Error(`GitHub API hatası: HTTP ${res.status}`);
  return { data: await res.json(), link: res.headers.get("link") || "" };
}

async function list(arg) {
  const user = parseUser(arg);
  const tok = token();
  // Token'lı ve kendi hesabıysa özel repoları da al
  let me = null;
  if (tok) {
    try {
      me = (await api("/user", tok)).data.login;
    } catch {
      /* token geçersizse herkese açık listeye düş */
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
    aciklama: r.description,
    dil: r.language,
    fork: r.fork,
    arsiv: r.archived,
    ozel: r.private,
    yildiz: r.stargazers_count,
    boyut_kb: r.size,
    olusturma: r.created_at?.slice(0, 10),
    son_push: r.pushed_at?.slice(0, 10),
    url: r.html_url,
  }));
  console.log(JSON.stringify({ kullanici: user, ozel_dahil: !!own, toplam: out.length, repolar: out }, null, 2));
}
// ── Çalışma klasörleri ───────────────────────────────────────
// Her clone çağrısı kendi geçici klasörünü açar (mkdtemp); paralel analizler çakışmaz.
// Klasördeki manifest, script'in oluşturduğu yolları tutar; temizlik yalnızca bunlara dokunur.
export const RUN_PREFIX = "devbrain-analiz-";
export const MANIFEST = ".devbrain-run.json";

function readManifest(dir) {
  return JSON.parse(readFileSync(join(dir, MANIFEST), "utf8"));
}

function writeManifest(dir, m) {
  writeFileSync(join(dir, MANIFEST), JSON.stringify(m, null, 2), "utf8");
}

export function newRun(base = tmpdir()) {
  const dir = mkdtempSync(join(base, RUN_PREFIX));
  writeManifest(dir, { olusturma: new Date().toISOString(), yollar: [] });
  return dir;
}

// Silmeden önce doğrula: geçici kökün doğrudan çocuğu, adı önekle başlıyor, manifesti var.
export function assertRun(dir, base = tmpdir()) {
  if (!dir) throw new Error("çalışma klasörü verilmedi (clone çıktısındaki \"calisma\")");
  const abs = resolve(dir);
  const rel = relative(resolve(base), abs);
  if (!rel || rel.startsWith("..") || isAbsolute(rel) || rel.includes(sep) || rel.includes("/"))
    throw new Error(`geçici klasörün (${base}) doğrudan alt klasörü değil: ${abs}`);
  if (!basename(abs).startsWith(RUN_PREFIX)) throw new Error(`devbrain çalışma klasörü değil (önek ${RUN_PREFIX}): ${abs}`);
  if (!existsSync(join(abs, MANIFEST))) throw new Error(`manifest yok, dokunulmadı: ${abs}`);
  return abs;
}

// Yalnızca manifestteki yolları siler, sonra boş kalan çalışma klasörünü. Başka içerik varsa bırakır.
export function cleanRun(dir, base = tmpdir()) {
  const abs = assertRun(dir, base);
  const m = readManifest(abs);
  const removed = [];
  for (const p of m.yollar ?? []) {
    const full = resolve(abs, p);
    const r = relative(abs, full);
    if (!r || r.startsWith("..") || isAbsolute(r)) continue; // manifest bozulmuşsa dışarı çıkma
    rmSync(full, { recursive: true, force: true });
    removed.push(p);
  }
  rmSync(join(abs, MANIFEST), { force: true });
  let left = [];
  try {
    left = readdirSync(abs);
    if (!left.length) rmdirSync(abs);
  } catch {
    /* zaten yok */
  }
  return { calisma: abs, silinen: removed, kalan: left };
}

function cloneInto(run, owner, repo, tok) {
  const name = `${owner}__${repo}`;
  const dir = join(run, name);
  const m = readManifest(run);
  // Aynı çalışmada tekrar istenirse yalnızca bu çalışmanın kendi klonu yenilenir.
  if (existsSync(dir)) {
    if (!m.yollar.includes(name)) throw new Error(`çalışma klasöründe beklenmeyen içerik: ${dir}`);
    rmSync(dir, { recursive: true, force: true });
  }
  const url = `https://github.com/${owner}/${repo}.git`;
  // Token komut satırına yazılmaz; yalnızca bu git sürecinin ortamında başlık olarak verilir.
  const env = { ...process.env, GIT_TERMINAL_PROMPT: "0" };
  if (tok) {
    env.GIT_CONFIG_COUNT = "1";
    env.GIT_CONFIG_KEY_0 = "http.https://github.com/.extraheader";
    env.GIT_CONFIG_VALUE_0 = `Authorization: Basic ${Buffer.from(`x-access-token:${tok}`).toString("base64")}`;
  }
  if (!m.yollar.includes(name)) {
    m.yollar.push(name);
    writeManifest(run, m); // klon yarıda kalsa da temizlik bu yolu bilir
  }
  // Tam geçmiş (commit stili ve tarihler için) ama dosya içerikleri isteğe bağlı indirilir.
  execFileSync("git", ["clone", "--quiet", "--filter=blob:limit=1m", url, dir], { env, stdio: ["ignore", "ignore", "pipe"] });
  return dir;
}

function clone(args) {
  const i = args.indexOf("--calisma");
  const existing = i >= 0 ? args[i + 1] : null;
  const repos = i >= 0 ? args.filter((_, j) => j !== i && j !== i + 1) : args;
  if (!repos.length) throw new Error("En az bir repo ver.");
  const run = existing ? assertRun(existing) : newRun();
  const tok = token();
  const result = [];
  for (const a of repos) {
    const { owner, repo } = parseRepo(a);
    try {
      result.push({ repo: `${owner}/${repo}`, yol: cloneInto(run, owner, repo, tok) });
    } catch (e) {
      result.push({ repo: `${owner}/${repo}`, hata: String(e.stderr || e.message).trim().split("\n").pop() });
    }
  }
  console.log(JSON.stringify({ calisma: run, temizlik: `node scripts/github.mjs temizle "${run}"`, repolar: result }, null, 2));
}

async function main() {
  const [cmd, ...rest] = process.argv.slice(2);
  try {
    if (cmd === "list") await list(rest[0]);
    else if (cmd === "clone") clone(rest);
    else if (cmd === "temizle") {
      if (!rest[0]) throw new Error('çalışma klasörünü ver: node scripts/github.mjs temizle "<calisma>" (clone çıktısında)');
      const r = cleanRun(rest[0]);
      console.log(`Silindi: ${r.calisma} (${r.silinen.length} klon)${r.kalan.length ? ` · beklenmeyen içerik bırakıldı: ${r.kalan.join(", ")}` : ""}`);
    } else {
      console.log('Kullanım: node scripts/github.mjs list <kullanıcı> | clone [--calisma <klasör>] <sahip/repo>... | temizle "<calisma>"');
      process.exit(1);
    }
  } catch (e) {
    console.error(`Hata: ${e.message}`);
    process.exit(1);
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) await main();
