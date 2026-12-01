// GitHub yardımcısı: setup ve project-analysis skill'leri kullanır. Bağımlılık yok (Node 18+ ve git).
//
//   node scripts/github.mjs list <kullanıcı | profil-url>   repoları JSON olarak listeler
//   node scripts/github.mjs clone <sahip/repo | url> ...    geçici klasöre klonlar, yolları yazar
//   node scripts/github.mjs temizle                         geçici klasörü siler
//
// GITHUB_TOKEN ortam değişkeni varsa kullanılır (özel repolar ve yüksek istek limiti için).
// Yoksa ve `gh` kurulu ve giriş yapılmışsa onun token'ı kullanılır. İkisi de yoksa herkese açık API.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const WORK = join(tmpdir(), "devbrain-analiz");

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

function clone(args) {
  if (!args.length) throw new Error("En az bir repo ver.");
  mkdirSync(WORK, { recursive: true });
  const tok = token();
  const result = [];
  for (const a of args) {
    const { owner, repo } = parseRepo(a);
    const dir = join(WORK, `${owner}__${repo}`);
    if (existsSync(dir)) rmSync(dir, { recursive: true, force: true });
    const url = `https://github.com/${owner}/${repo}.git`;
    // Token komut satırına yazılmaz; yalnızca bu git sürecinin ortamında başlık olarak verilir.
    const env = { ...process.env, GIT_TERMINAL_PROMPT: "0" };
    if (tok) {
      env.GIT_CONFIG_COUNT = "1";
      env.GIT_CONFIG_KEY_0 = "http.https://github.com/.extraheader";
      env.GIT_CONFIG_VALUE_0 = `Authorization: Basic ${Buffer.from(`x-access-token:${tok}`).toString("base64")}`;
    }
    try {
      // Tam geçmiş (commit stili ve tarihler için) ama dosya içerikleri isteğe bağlı indirilir.
      execFileSync("git", ["clone", "--quiet", "--filter=blob:limit=1m", url, dir], { env, stdio: ["ignore", "ignore", "pipe"] });
      result.push({ repo: `${owner}/${repo}`, yol: dir });
    } catch (e) {
      result.push({ repo: `${owner}/${repo}`, hata: String(e.stderr || e.message).trim().split("\n").pop() });
    }
  }
  console.log(JSON.stringify(result, null, 2));
}

const [cmd, ...rest] = process.argv.slice(2);
try {
  if (cmd === "list") await list(rest[0]);
  else if (cmd === "clone") clone(rest);
  else if (cmd === "temizle") {
    rmSync(WORK, { recursive: true, force: true });
    console.log(`Silindi: ${WORK}`);
  } else {
    console.log("Kullanım: node scripts/github.mjs list <kullanıcı> | clone <sahip/repo>... | temizle");
    process.exit(1);
  }
} catch (e) {
  console.error(`Hata: ${e.message}`);
  process.exit(1);
}
