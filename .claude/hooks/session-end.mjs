// SessionEnd hook: iş yapılmış ve anlamlı uzunlukta bir oturum, oturum kartı yazılmadan bittiyse
// borç işareti bırakır; bir sonraki SessionStart bunu "HAFIZA BORCU" olarak gösterir.
// Mesaj sayısı tek başına yetmez: saf sohbet ve araştırma oturumları borç sayılmaz (lib.mjs → workSignal).
// Sinyal bilinemiyorsa (transcript yok) eski davranış: yalnız mesaj sayısı.
import { LAST_SESSION, MIN_PROMPTS, dropSession, hookInput, mtime, readSession, stamp, workSignal, writeDebt } from "./lib.mjs";

try {
  const { session_id, transcript_path } = hookInput();
  const s = readSession(session_id);
  if (s && s.prompts >= MIN_PROMPTS && mtime(LAST_SESSION) < s.start) {
    const work = workSignal({ transcriptPath: transcript_path, start: s.start });
    if (work !== false) {
      writeDebt(`${stamp()} biten oturum (${s.prompts} mesaj${work ? ", iş yapıldı" : ""}) oturum kartı yazılmadan kapandı.`, session_id);
    }
  }
  dropSession(session_id);
} catch {
  /* kapanışta sessiz kal */
}
