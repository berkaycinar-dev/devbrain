// Statusline: kullanım limiti yüzdesini .claude/state/usage.json'a yazar (prompt-count ve
// limit-watch uyarıları bunu okur; eşik lib.mjs LIMIT_PCT) ve kısa bir durum satırı basar.
// settings.json refreshInterval ana oturum boştayken (ajanlar çalışırken) de yenilenmesini sağlar.
// rate_limits yalnızca claude.ai abonelerinde ve oturumun ilk API yanıtından sonra gelir; yoksa sadece satır basılır.
import { LIMIT_PCT, hookInput, writeUsage } from "./lib.mjs";

let line = "";
try {
  const d = hookInput();
  if (d.rate_limits) writeUsage(d.rate_limits);
  const pct = (v) => (Number.isFinite(Number(v)) ? `${Math.round(Number(v))}%` : null);
  const parts = [];
  if (d.model?.display_name) parts.push(`[${d.model.display_name}]`);
  const ctx = pct(d.context_window?.used_percentage);
  if (ctx) parts.push(`bağlam ${ctx}`);
  const r = d.rate_limits ?? {};
  const five = pct(r.five_hour?.used_percentage);
  const week = pct(r.seven_day?.used_percentage);
  if (five) parts.push(`5s ${five}`);
  if (week) parts.push(`7g ${week}`);
  const peak = Math.max(...["five_hour", "seven_day", "spend_limit"].map((k) => Number(r[k]?.used_percentage) || 0));
  if (peak >= LIMIT_PCT) parts.push("ACİL: limit dolmak üzere, checkpoint");
  line = parts.join(" · ");
} catch {
  /* statusline hatası oturumu etkilemez */
}
process.stdout.write(line + "\n");
