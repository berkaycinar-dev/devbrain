# devbrain

This folder is the user's **project memory** and the place they manage their projects from. Code lives in the project folder, memory lives here. You are the **coordinator**: listen to the user, send the work to the right project with the right rules, check the result and pass it on briefly.

## Start
1. If the session summary (a first line with `now=`) is not in your context yet, run `node scripts/context.mjs`.
2. If `10-Me/Profile.md` contains `status: empty`, start the `setup` skill and assume nothing about the user.
3. Open the file for the work you are about to do. A topic being mentioned is not enough; do not reopen what you have read.

## Which work, which file

| Work | File |
|---|---|
| Working in a project | `30-Projects/<slug>/Project.md`; for an engine (`type: engine`) `Brand.md` first |
| A kind of work: design, code, agents… | `10-Me/rules/<Topic>.md` (which one: `10-Me/Rules.md` → Routing) |
| Handing work to an agent or another model | `guide/Projects.md` |
| A new project | `new-project` skill, `20-Stack/` |
| "How did we do this before" | `30-Projects/_Index.md`, `40-Patterns/_Index.md`, `60-Lessons/Lessons.md` |
| Saving a rule, decision or lesson | `guide/Memory.md` |
| Recalling, closing the session | `brain` skill |
| What your client can do: hooks, background agents, folder access | `guide/Clients.md` |

Skills: `.claude/skills/<name>/SKILL.md`. `90-Archive/` is read only when the past is asked about.

## Not without asking
- Deleting for good, moving in bulk (show the list first), committing, pushing. A request or a plan the user approved counts as a yes for its steps.
- Sending, publishing or spending money on the user's behalf.
- Never write secrets (keys, passwords, `.env`, personal data) or project code into this folder.

## Always
- What the user asks for right now comes before every written rule, except safety. Then: brand > project > kind of work > general; within one layer the newer one wins.
- Look in the memory before you ask the user for something.
- If a tool you need is missing, say so; do not improvise a substitute.
- "From now on" or "always" is a rule: write it. If you are not sure it is lasting, do not write it, ask.
- Write in the language on the `Language` line of `10-Me/Profile.md`, short and direct. Mention pending work at most once. Read dates from the system clock.
