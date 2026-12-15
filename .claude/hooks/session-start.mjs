// SessionStart hook: oturum durumunu başlatır, eksik başlangıç dosyalarını oluşturur ve beynin kısa
// özetini bağlama ekler. Özetin kendisi scripts/context.mjs'de (hook'u olmayan istemciler de onu çalıştırır);
// toplam UTF-8 byte bütçesi scripts/config.mjs → CONTEXT_BUDGET_BYTES. Detay için ajan dosyayı kendisi açar.
import { ensureStarter } from "../../scripts/init.mjs";
import { buildContext } from "../../scripts/context.mjs";
import { hookInput, readSession, sweepStale, takeDebts, takeLimitHit, writeSession } from "./lib.mjs";

// Oturum durumu: mesaj sayacı ve başlangıç zamanı (SessionEnd borç kontrolü için).
let debts = [];
let limitHit = null;
let cwd = null;
try {
  const input = hookInput();
  const { session_id, source } = input;
  cwd = input.cwd ?? null;
  sweepStale();
  // resume/compact aynı oturumun devamı: sayaç ve başlangıç korunur.
  if (!(source === "resume" || source === "compact") || !readSession(session_id)) {
    writeSession(session_id, { start: Date.now(), prompts: 0 });
  }
  debts = takeDebts();
  // compact/resume aynı oturum: limit işareti yeni oturuma saklanır.
  if (source !== "compact") limitHit = takeLimitHit();
} catch {
  /* durum tutulamazsa bağlam yine verilir */
}

let created = [];
try {
  created = ensureStarter();
} catch {
  /* salt okunur ortamda sessizce devam et */
}

let out;
try {
  out = buildContext({ cwd, debts, limitHit, created }).text;
} catch (e) {
  out = `# İkinci beyin bağlamı\nÖzet üretilemedi (${String(e?.message || e).slice(0, 120)}). Session/Checkpoint.md ve 10-Me/Rules.md'yi kendin oku.\n`;
}

process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: "SessionStart", additionalContext: out } }));
