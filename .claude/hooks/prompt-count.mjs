// UserPromptSubmit hook: oturumdaki mesaj sayısını tutar. Kullanım limiti LIMIT_PCT'ye (%90) ulaştıysa
// (statusline'ın yazdığı usage.json'dan) Claude'a checkpoint'i hemen güncellemesini söyler.
import { CHECKPOINT, CHECKPOINT_LINE_MAX, LIMIT_PCT, WINDOW_NAMES, hookInput, peakUsage, readSession, writeSession } from "./lib.mjs";

try {
  const { session_id } = hookInput();
  const s = readSession(session_id) ?? { start: Date.now(), prompts: 0 };
  s.prompts += 1;
  writeSession(session_id, s);
} catch {
  /* sayaç hatası oturumu etkilemez */
}

try {
  const peak = peakUsage();
  if (peak && peak.pct >= LIMIT_PCT) {
    const ad = WINDOW_NAMES[peak.name] ?? peak.name;
    const msg =
      `ACİL: ${ad} kullanım limiti %${Math.round(peak.pct)}. Oturum her an kesilebilir. ` +
      `Kullanıcının isteğine geçmeden ÖNCE ${CHECKPOINT} dosyasını güncelle: ana oturumdaki ve arka plan ajanlarındaki ` +
      `her süren iş için proje, ne yapıldığı, nerede kalındığı, sıradaki adım (iş başına tek satır, en fazla ${CHECKPOINT_LINE_MAX} karakter). Sonra işe devam et; uzun yeni iş başlatma.`;
    process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: "UserPromptSubmit", additionalContext: msg } }));
  }
} catch {
  /* uyarı verilemezse sessiz kal */
}
