# Memory

What to save, where and how. Read it before you save or change something in the vault. Closing the session, the Checkpoint line and the format of topic files: `brain` skill.

## Before writing
- **Is it lasting?** Write it if the user says "always", "from now on" or asks you to save it. A correction made in passing applies to that piece of work only.
- **Not sure?** Do not write it. Collect such cases and ask once, when the session closes: "Shall I make these rules?" (a short numbered list).
- **Is it already there?** Search first. Update the existing entry; never open a second one on the same subject.
- **Is the reason known?** If not, ask in one sentence. The reason shows when the rule may bend. If the user does not want to give one: `why: not given (stated)`.

## Where it goes

Choose the **narrowest** place that fits; if it is unclear, the project.

| What | Where | Form |
|---|---|---|
| Rule of one brand | `30-Projects/<slug>/Brand.md` | `- YYYY-MM-DD: <rule> — why: <one sentence>` |
| Rule of one project (default) | `30-Projects/<slug>/Project.md` → Rules | same |
| Rule of one kind of work (design, code…) | `10-Me/rules/<Topic>.md` | same |
| Preference that holds for all work | `10-Me/Rules.md` (long details `Rules-Detail.md`) | same |
| Who the user is, what they know | `10-Me/Profile.md` | with its source |
| Technical decision | `30-Projects/<slug>/Project.md` → Decisions | `- YYYY-MM-DD: <decision> — why: ...` |
| General stack preference | `20-Stack/<area>.md` | row with evidence |
| Recurring solution | `40-Patterns/<name>.md` + `_Index.md` | `Templates/Pattern.md` |
| Lesson from one project | `30-Projects/<slug>/Project.md` → Problems and lessons (shown with the rules when that project is worked on) | `- YYYY-MM-DD: lesson` |
| Lesson that holds for several projects | `60-Lessons/Lessons.md` | `- YYYY-MM-DD [general]: lesson — source` |
| Raw idea | `00-Inbox/YYYY-MM-DD-<topic>.md` | free |

Link a new file from the "Related notes" section of the page it belongs to, not from a Rules section or `Session/`, which the scripts read.

## How to write it
- At most 300 characters per rule. Write dates as days, never "yesterday" or "last week".
- Every claim in `10-Me/` and `20-Stack/` names its source: `(evidence: [[project]])`, `(stated)`, `(observed)`, `(inferred?)`, `(imported: <app>, <date>)`.
- Seen in 2+ projects is a **default**, in one project **tried**. Code written by someone else is not the user's preference; what another AI knew never makes a default on its own. If the user departs from a default in a way that looks lasting, ask once and update `20-Stack/`.
- Headings and markers stay in the language the file already uses (`brain` skill → "Vault language").

## Never written
- A summary of finished work, or what the project files or the git history already show.
- A guess about the user; ask first.
- Secrets (passwords, keys, personal data) and project code.

## State of the work

On conflict the higher one wins:
1. `Session/Checkpoint.md`: running now, one line per task.
2. The task tool, if there is one: to-dos.
3. `Session/Open-Topics.md`: pending decisions, external dependencies.
4. `Session/Last-Session.md`: where work stopped and the next step.

## Upkeep
- Correct an entry that turns out to be wrong. A changed rule or decision leaves the place it is read from; the old version goes to `90-Archive/Rules.md` or `90-Archive/Decisions.md` with its date.
- The same correction a second time means the rule was not enough: add `(2nd time: YYYY-MM-DD)` to the line and suggest an automatic check (a hook, a test, or `trigger-*` / `banned-text` in a topic file).
- If the same rule turns up separately in 3 projects, ask once "shall we make this general?"; do not move it without asking.
- In an engine, a correction becomes a brand rule. If it contradicts the brand page, say so once; the user decides.
- Before deleting or moving in bulk, show the list.
