// UserPromptSubmit hook: oturumdaki mesaj sayısını tutar. Bağlama hiçbir şey eklemez.
import { hookInput, readSession, writeSession } from "./lib.mjs";

try {
  const { session_id } = hookInput();
  const s = readSession(session_id) ?? { start: Date.now(), prompts: 0 };
  s.prompts += 1;
  writeSession(session_id, s);
} catch {
  /* sayaç hatası oturumu etkilemez */
}
