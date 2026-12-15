// Beyin klasöründen yönetilen projeler: yol kaydı, izin ve durum özeti.
//   node scripts/project.mjs bagla <slug> <yol>   Project.md'ye yol yazar, klasörü Claude'un erişimine ekler
//   node scripts/project.mjs ayir <slug>          erişimi kaldırır (Project.md'deki yol kalır)
//   node scripts/project.mjs durum [--json]       aktif projelerin yolu ve git özeti
// Erişim listesi .claude/settings.local.json'da tutulur (kişisel, git dışı).
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { isAbsolute, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { ROOT } from "./init.mjs";

const PROJ = join(ROOT, "30-Projects");
const LOCAL = join(ROOT, ".claude", "settings.local.json");
const norm = (p) => resolve(p).replace(/\\/g, "/");

function frontmatter(text) {
  const m = text.match(/^---\n([\s\S]*?)\n---/);
  const fm = {};
  if (m) for (const line of m[1].split("\n")) {
    const i = line.indexOf(":");
    if (i > 0) fm[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  }
  return fm;
}

// "C:\a\b (not) + C:\c" → ["C:/a/b", "C:/c"]
export function parseYol(v) {
  if (!v) return [];
  return v.split(" + ").map((s) => s.replace(/\s*\(.*$/, "").trim()).filter((s) => /^([a-zA-Z]:[\\/]|\/)/.test(s)).map(norm);
}

export function projeler() {
  if (!existsSync(PROJ)) return [];
  return readdirSync(PROJ, { withFileTypes: true })
    .filter((d) => d.isDirectory() && existsSync(join(PROJ, d.name, "Project.md")))
    .map((d) => {
      const fm = frontmatter(readFileSync(join(PROJ, d.name, "Project.md"), "utf8").replace(/\r\n/g, "\n"));
      return { slug: d.name, durum: fm.durum || "", yollar: parseYol(fm.yol) };
    });
}

function git(cwd, args) {
  try {
    return execFileSync("git", ["-C", cwd, ...args], { encoding: "utf8", timeout: 1500, stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    return null;
  }
}

// git hatasını sınıflar: "git deposu değil" ile "erişilemedi" ayrı şeylerdir (izin, sahiplik, zaman aşımı).
export function classifyGitError(e) {
  if (e?.code === "ENOENT") return "git-kurulu-degil";
  if (e?.code === "ETIMEDOUT" || e?.signal === "SIGTERM") return "erisilemedi";
  const msg = String(e?.stderr || e?.message || "").toLowerCase();
  if (/not a git repository/.test(msg)) return "git-deposu-degil";
  if (/does not have any commits|unknown revision|ambiguous argument .?head/.test(msg)) return "commit-yok";
  return "erisilemedi";
}

// { tur: "repo" | "klasor-yok" | "git-deposu-degil" | "commit-yok" | "erisilemedi" | "git-kurulu-degil", branch? }
export function gitDurum(yol) {
  if (!existsSync(yol)) return { tur: "klasor-yok" };
  try {
    const out = execFileSync("git", ["-C", yol, "rev-parse", "--abbrev-ref", "HEAD"], {
      encoding: "utf8",
      timeout: 1500,
      stdio: ["ignore", "pipe", "pipe"],
    }).trim();
    return { tur: "repo", branch: out };
  } catch (e) {
    return { tur: classifyGitError(e) };
  }
}

const GIT_ETIKET = {
  "klasor-yok": "klasör yok",
  "git-deposu-degil": "git deposu değil",
  "commit-yok": "git deposu, commit yok",
  erisilemedi: "erişilemedi (izin, sahiplik ya da zaman aşımı)",
  "git-kurulu-degil": "git kurulu değil",
};

export function ozet(yol) {
  const d = gitDurum(yol);
  if (d.tur !== "repo") return GIT_ETIKET[d.tur] ?? d.tur;
  const branch = d.branch;
  const son = git(yol, ["log", "-1", "--format=%cs %s"]) || "commit yok";
  const kirli = (git(yol, ["status", "--porcelain"]) || "").split("\n").filter(Boolean).length;
  return `${branch} · son: ${son.slice(0, 80)}${kirli ? ` · ${kirli} değişiklik commit'lenmedi` : ""}`;
}

function readLocal() {
  if (!existsSync(LOCAL)) return {};
  try {
    return JSON.parse(readFileSync(LOCAL, "utf8"));
  } catch {
    throw new Error(".claude/settings.local.json okunamadı (geçersiz JSON). Elle düzelt, sonra tekrar dene.");
  }
}

function setDirs(fn) {
  const s = readLocal();
  s.permissions ??= {};
  const cur = (s.permissions.additionalDirectories ?? []).map(norm);
  s.permissions.additionalDirectories = [...new Set(fn(cur))];
  mkdirSync(join(ROOT, ".claude"), { recursive: true });
  writeFileSync(LOCAL, JSON.stringify(s, null, 2) + "\n", "utf8");
}

function bagla(slug, yolArg) {
  if (!slug || !yolArg) throw new Error("kullanım: bagla <slug> <yol>");
  if (!isAbsolute(yolArg)) throw new Error("yol mutlak olmalı (ör. /home/kullanici/proje ya da C:\\projeler\\proje)");
  const yol = norm(yolArg);
  const rel = relative(ROOT, yol);
  if (!rel.startsWith("..") && !isAbsolute(rel)) throw new Error("proje klasörü beyin klasörünün içinde olamaz");
  if (!existsSync(yol)) throw new Error(`klasör yok: ${yol}`);

  const md = join(PROJ, slug, "Project.md");
  if (existsSync(md)) {
    let t = readFileSync(md, "utf8").replace(/\r\n/g, "\n");
    const fm = frontmatter(t);
    if (!parseYol(fm.yol).includes(yol)) {
      t = /^yol:.*$/m.test(t.split("\n---")[0])
        ? t.replace(/^yol:.*$/m, fm.yol ? `yol: ${fm.yol} + ${yol}` : `yol: ${yol}`)
        : t.replace(/^(proje:.*)$/m, `$1\nyol: ${yol}`);
      writeFileSync(md, t, "utf8");
    }
  } else {
    console.log(`uyarı: 30-Projects/${slug}/Project.md yok, yalnızca erişim eklendi`);
  }
  setDirs((d) => [...d, yol]);
  console.log(`bağlandı: ${slug} → ${yol}`);
}

function ayir(slug) {
  const p = projeler().find((x) => x.slug === slug);
  if (!p) throw new Error(`proje bulunamadı: ${slug}`);
  setDirs((d) => d.filter((x) => !p.yollar.includes(x)));
  console.log(`erişim kaldırıldı: ${slug}`);
}

export function durum() {
  const izinli = new Set((readLocal().permissions?.additionalDirectories ?? []).map(norm));
  return projeler()
    .filter((p) => p.yollar.length && /^aktif/.test(p.durum))
    .map((p) => ({ slug: p.slug, yollar: p.yollar.map((y) => ({ yol: y, bagli: izinli.has(y), ozet: ozet(y) })) }));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const [cmd, a, b] = process.argv.slice(2);
  try {
    if (cmd === "bagla") bagla(a, b);
    else if (cmd === "ayir") ayir(a);
    else if (cmd === "durum") {
      const d = durum();
      if (process.argv.includes("--json")) console.log(JSON.stringify(d, null, 2));
      else for (const p of d) for (const y of p.yollar) console.log(`${p.slug}${y.bagli ? "" : " (bağlı değil)"} · ${y.yol} · ${y.ozet}`);
    } else console.log("komutlar: bagla <slug> <yol> · ayir <slug> · durum [--json]");
  } catch (e) {
    console.error("hata: " + e.message);
    process.exit(1);
  }
}
