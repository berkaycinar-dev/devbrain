// UserPromptSubmit hook: counts the messages of the session (for the memory debt). If the day changes while a session
// is open, it adds the upcoming dates (Session/Reminders.md) once a day; session-start shows them at the beginning.
import { remindersDue } from "../../scripts/context.mjs";
import { msg } from "../../scripts/i18n.mjs";
import { hookInput, readSession, stamp, writeSession } from "./lib.mjs";

try {
  const { session_id } = hookInput();
  const s = readSession(session_id) ?? { start: Date.now(), prompts: 0 };
  const today = stamp().slice(0, 10);
  const newDay = stamp(new Date(s.start)).slice(0, 10) !== today && s.day !== today;
  s.prompts += 1;
  s.day = today;
  writeSession(session_id, s);
  const due = newDay ? remindersDue() : [];
  if (due.length) {
    const additionalContext = `${msg().hooks.dueDates}\n${due.join("\n")}`;
    process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: "UserPromptSubmit", additionalContext } }));
  }
} catch {
  /* a counter error does not affect the session */
}
