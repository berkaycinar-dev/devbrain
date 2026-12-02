// SessionEnd hook: anlamlı uzunlukta bir oturum oturum kartı yazılmadan bittiyse
// borç işareti bırakır; bir sonraki SessionStart bunu uyarı olarak gösterir.
import { LAST_SESSION, MIN_PROMPTS, dropSession, hookInput, mtime, readSession, stamp, writeDebt } from "./lib.mjs";

try {
  const { session_id } = hookInput();
  const s = readSession(session_id);
  if (s && s.prompts >= MIN_PROMPTS && mtime(LAST_SESSION) < s.start) {
    writeDebt(`${stamp()} biten oturum (${s.prompts} mesaj) oturum kartı yazılmadan kapandı.`);
  }
  dropSession(session_id);
} catch {
  /* kapanışta sessiz kal */
}
