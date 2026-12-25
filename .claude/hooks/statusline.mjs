// Statusline: shows the model and the context and usage-limit percentages on one short line.
// rate_limits is only sent to claude.ai subscribers, after the first API reply of the session.
import { hookInput } from "./lib.mjs";
import { msg } from "../../scripts/i18n.mjs";

let line = "";
try {
  const t = msg().hooks;
  const d = hookInput();
  const pct = (v) => (Number.isFinite(Number(v)) ? `${Math.round(Number(v))}%` : null);
  const parts = [];
  if (d.model?.display_name) parts.push(`[${d.model.display_name}]`);
  const ctx = pct(d.context_window?.used_percentage);
  if (ctx) parts.push(`${t.statusContext} ${ctx}`);
  const r = d.rate_limits ?? {};
  const five = pct(r.five_hour?.used_percentage);
  const week = pct(r.seven_day?.used_percentage);
  if (five) parts.push(`${t.statusFive} ${five}`);
  if (week) parts.push(`${t.statusWeek} ${week}`);
  line = parts.join(" · ");
} catch {
  /* a statusline error does not affect the session */
}
process.stdout.write(line + "\n");
