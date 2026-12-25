// Test helpers: temporary fixture vaults and running scripts. No dependencies.
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

// Functions called in-process answer in English, even if the checkout holds a vault in another language.
process.env.DEVBRAIN_LANG = "en";

export const REPO = join(dirname(fileURLToPath(import.meta.url)), "..");

export function tempDir(prefix = "devbrain-test-") {
  return mkdtempSync(join(tmpdir(), prefix));
}

// files: { "rel/path.md": "content" }
export function makeVault(files = {}) {
  const root = tempDir();
  for (const [rel, body] of Object.entries(files)) {
    const p = join(root, rel);
    mkdirSync(dirname(p), { recursive: true });
    writeFileSync(p, body, "utf8");
  }
  return root;
}

// Runs a script of the repo against a fixture vault.
export function run(rel, { root, input = "", args = [], env = {} } = {}) {
  const e = { ...process.env, ...env };
  if (!env.DEVBRAIN_LANG) delete e.DEVBRAIN_LANG; // scripts detect the language of the fixture vault
  if (root) e.DEVBRAIN_ROOT = root;
  else delete e.DEVBRAIN_ROOT;
  const r = spawnSync(process.execPath, [join(REPO, rel), ...args], { input, env: e, encoding: "utf8" });
  return { code: r.status, stdout: r.stdout, stderr: r.stderr };
}

export const bytes = (s) => Buffer.byteLength(s, "utf8");

export function today(d = new Date()) {
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

const long = (n, seed) => Array.from({ length: n }, (_, i) => `${seed}${i} kelime`).join(" ");

// A dense Turkish memory: long rules, long checkpoint lines, many projects and topics.
export function denseVault() {
  const rules = ["# Kurallar", "", "## Genel"];
  for (let i = 0; i < 45; i++) rules.push(`- 2026-01-${String((i % 28) + 1).padStart(2, "0")}: Kural ${i} ${long(25, "çğüşöı")} — neden: ${long(10, "gerekçe")} (beyan)`);
  const day = today();
  const cp = ["# Checkpoint", "", "<!-- İŞLER -->"];
  for (let i = 0; i < 8; i++) cp.push(`- ${day} 00:0${i} · proje-${i} · ajan:a${i} · iş ${i} ${long(90, "ayrıntı")} — kalınan: x — sonraki: y`);
  const topics = ["# Açık Konular", "", "## Açık"];
  for (let i = 0; i < 25; i++) topics.push(`- ${day} · proje-${i % 5}: konu ${i} ${long(30, "konu")} — sonraki: adım`);
  topics.push("- 2026-01-01 · genel: sessiz konu — sonraki: kullanıcı açacak [hatirlatma-yok]", "", "## Kapanan");
  const cards = ["# Son Oturum", "", "<!-- KARTLAR -->"];
  for (let i = 0; i < 7; i++) cards.push(`## 2026-01-0${i + 1} 10:00 · proje-${i} · etiket`, `- Yapılan: ${long(40, "y")}`, `- Açık kalan: ${long(60, "a")}`, `- Sonraki adım: ${long(60, "s")}`, "");
  const files = {
    "10-Me/Profile.md": "# Profil\n\n## Kim\n- Ad / hitap: Test (beyan)\n- Rol ve seviye: geliştirici\n- Dil (yanıt dili): Türkçe\n",
    "10-Me/Rules.md": rules.join("\n") + "\n",
    "Session/Checkpoint.md": cp.join("\n") + "\n",
    "Session/Open-Topics.md": topics.join("\n") + "\n",
    "Session/Last-Session.md": cards.join("\n") + "\n",
  };
  for (let i = 0; i < 20; i++) files[`30-Projects/proje-${i}/Project.md`] = `---\nproje: proje-${i}\nyol: C:/yok/proje-${i}\ndurum: aktif\n---\n# p${i}\n`;
  return makeVault(files);
}
