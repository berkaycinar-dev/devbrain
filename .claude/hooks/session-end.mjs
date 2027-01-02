// SessionEnd hook: if a session of meaningful length in which work was done ends without a session card, it leaves
// a debt mark; the next SessionStart shows it as "MEMORY DEBT".
// The message count alone is not enough: pure chat and research are not a debt (lib.mjs → workSignal).
// If the signal is unknown (no transcript), only the message count decides.
import { LAST_SESSION, MIN_PROMPTS, dropSession, hookInput, mtime, readSession, stamp, workSignal, writeDebt } from "./lib.mjs";
import { msg } from "../../scripts/i18n.mjs";

try {
  const { session_id, transcript_path } = hookInput();
  const s = readSession(session_id);
  if (s && s.prompts >= MIN_PROMPTS && mtime(LAST_SESSION) < s.start) {
    const work = workSignal({ transcriptPath: transcript_path, start: s.start });
    if (work !== false) {
      writeDebt(msg().hooks.debt(stamp(), s.prompts, work), session_id);
    }
  }
  dropSession(session_id);
  dropSession(`rules-${session_id}`); // written by project-rules.mjs
} catch {
  /* stay silent while closing */
}
