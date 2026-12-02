// Hook'ların ortak yardımcıları: oturum durumu ve "hafıza borcu" işaretleri.
// Durum .claude/state/ altında tutulur (git dışı). Hiçbir hata hook'u düşürmez.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "../../scripts/init.mjs";

export const STATE = join(ROOT, ".claude", "state");
export const LAST_SESSION = join(ROOT, "Session", "Last-Session.md");
// Bu kadar mesajdan kısa oturumlar kart gerektirmez.
export const MIN_PROMPTS = 5;

export function hookInput() {
  if (process.stdin.isTTY) return {};
  try {
    return JSON.parse(readFileSync(0, "utf8") || "{}");
  } catch {
    return {};
  }
}

function stateFile(sessionId) {
  if (!sessionId) return null;
  const key = createHash("sha256").update(String(sessionId)).digest("hex").slice(0, 16);
  return join(STATE, `session-${key}.json`);
}

export function readSession(sessionId) {
  const f = stateFile(sessionId);
  if (!f || !existsSync(f)) return null;
  try {
    return JSON.parse(readFileSync(f, "utf8"));
  } catch {
    return null;
  }
}

export function writeSession(sessionId, data) {
  const f = stateFile(sessionId);
  if (!f) return;
  mkdirSync(STATE, { recursive: true });
  writeFileSync(f, JSON.stringify(data), "utf8");
}

export function dropSession(sessionId) {
  const f = stateFile(sessionId);
  if (f) rmSync(f, { force: true });
}

export function stamp(d = new Date()) {
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

export function mtime(path) {
  try {
    return statSync(path).mtimeMs;
  } catch {
    return 0;
  }
}

// Önceki oturumlardan kalan borç satırlarını okur ve siler.
export function takeDebts() {
  if (!existsSync(STATE)) return [];
  const out = [];
  for (const name of readdirSync(STATE)) {
    if (!name.startsWith("debt-")) continue;
    const f = join(STATE, name);
    try {
      out.push(readFileSync(f, "utf8").trim());
    } catch {
      /* okunamayanı atla */
    }
    rmSync(f, { force: true });
  }
  return out.filter(Boolean);
}

export function writeDebt(text) {
  mkdirSync(STATE, { recursive: true });
  writeFileSync(join(STATE, `debt-${Date.now()}.txt`), text, "utf8");
}

// Kapanmadan kalmış (çöken, zorla kapatılan) oturumların durum dosyalarını temizler.
export function sweepStale(days = 7) {
  if (!existsSync(STATE)) return;
  const limit = Date.now() - days * 864e5;
  for (const name of readdirSync(STATE)) {
    const f = join(STATE, name);
    if (name.startsWith("session-") && mtime(f) < limit) rmSync(f, { force: true });
  }
}

// ── Acil durum protokolü ─────────────────────────────────────
// Checkpoint: o an süren işlerin listesi. Claude yazar, SessionStart en üstte gösterir.
export const CHECKPOINT = join(ROOT, "Session", "Checkpoint.md");
// Kullanım limiti bu yüzdeye ulaşınca UserPromptSubmit acil uyarı enjekte eder.
export const LIMIT_PCT = 98;
const USAGE = join(STATE, "usage.json");
const LIMIT_HIT = join(STATE, "limit-hit.json");

// Checkpoint'teki iş satırları ("- " ile başlayan, yorum dışı). Boşsa [].
export function checkpointItems() {
  try {
    return readFileSync(CHECKPOINT, "utf8")
      .replace(/<!--[\s\S]*?-->/g, "")
      .split("\n")
      .map((l) => l.trimEnd())
      .filter((l) => /^\s*- \S/.test(l));
  } catch {
    return [];
  }
}

function readJson(f) {
  try {
    return JSON.parse(readFileSync(f, "utf8"));
  } catch {
    return null;
  }
}

function writeJson(f, data) {
  mkdirSync(STATE, { recursive: true });
  writeFileSync(f, JSON.stringify(data), "utf8");
}

// Statusline girdisindeki rate_limits penceresini sadeleştirir.
function windowOf(w) {
  const pct = Number(w?.used_percentage);
  if (!Number.isFinite(pct)) return null;
  const resets = Number(w?.resets_at);
  return { pct, resets: Number.isFinite(resets) ? resets : null };
}

export function writeUsage(rateLimits) {
  const windows = {};
  for (const k of ["five_hour", "seven_day", "spend_limit"]) {
    const w = windowOf(rateLimits?.[k]);
    if (w) windows[k] = w;
  }
  if (Object.keys(windows).length) writeJson(USAGE, { at: Date.now(), windows });
}

// Süresi dolmamış pencereler arasında en yüksek kullanım. Veri yoksa null.
export function peakUsage() {
  const u = readJson(USAGE);
  if (!u?.windows) return null;
  const now = Date.now() / 1000;
  let peak = null;
  for (const [name, w] of Object.entries(u.windows)) {
    if (w.resets && w.resets <= now) continue;
    if (!peak || w.pct > peak.pct) peak = { name, pct: w.pct, resets: w.resets };
  }
  return peak;
}

export function markLimitHit(error) {
  writeJson(LIMIT_HIT, { at: Date.now(), error: String(error || "rate_limit") });
}

// Önceki oturumun limite takılarak kesildiği işaretini okur ve siler.
export function takeLimitHit() {
  const v = readJson(LIMIT_HIT);
  rmSync(LIMIT_HIT, { force: true });
  return v;
}
