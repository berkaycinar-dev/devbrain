// PostToolUse hook: her araç çağrısından sonra kullanım limitine bakar. Ana oturumda ve
// arka plan ajanlarında da çalışır (ajan çağrılarında girdi agent_id taşır). Limit eşiği
// aştıysa checkpoint'i güncelleme talimatı enjekte eder. Her çağrıda çalıştığı için yalnızca
// küçük JSON dosyaları okur. Gürültü sınırı: ajan/oturum başına en fazla QUIET_MS'de bir,
// yüzde bir üst banda (LIMIT_BANDS) geçerse beklemeden.
import { CHECKPOINT, CHECKPOINT_LINE_MAX, LIMIT_BANDS, LIMIT_PCT, WINDOW_NAMES, hookInput, peakUsage, readWarn, writeWarn } from "./lib.mjs";

const QUIET_MS = 5 * 60 * 1000;

try {
  const input = hookInput(); // stdin her durumda okunur (yazan taraf boru hatası almasın)
  const peak = peakUsage();
  if (peak && peak.pct >= LIMIT_PCT) {
    const key = input.agent_id || input.session_id || "anon";
    const band = Math.max(...LIMIT_BANDS.filter((b) => peak.pct >= b));
    const last = readWarn(key);
    const now = Date.now();
    if (!last || band > (last.band ?? 0) || now - (last.at ?? 0) >= QUIET_MS) {
      writeWarn(key, { at: now, band });
      const who = input.agent_id ? `ajan (${input.agent_type || input.agent_id})` : "ana oturum";
      const msg =
        `ACİL: ${WINDOW_NAMES[peak.name] ?? peak.name} kullanım limiti %${Math.round(peak.pct)}. Oturum her an kesilebilir. ` +
        `Şimdi ${CHECKPOINT} dosyasında kendi satırını güncelle (yoksa ekle; sen: ${who}): proje, ne yapıldı, ` +
        `nerede kalındı, sıradaki adım (tek satır, en fazla ${CHECKPOINT_LINE_MAX} karakter). Sonra sürdürdüğün işe devam et; uzun yeni iş başlatma.`;
      process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: "PostToolUse", additionalContext: msg } }));
    }
  }
} catch {
  /* uyarı verilemezse sessiz kal; araç çağrısını etkilemez */
}
