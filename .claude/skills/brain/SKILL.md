---
name: brain
description: Recalling, saving and closing sessions in the second brain. Triggers, in any language - "remember", "how did we do this before", "note this down", "save this as a decision", "add a rule", "close the session", "where were we", "what do you know about me"; on its own - when meaningful work is finishing or the user corrects something.
---

# Brain

<!-- VAULT_ROOT -->
Vault root: three folders above this file (`.claude/skills/brain/SKILL.md`). If you were called from another project folder, read and write the files under this root.

Headings and markers below are the English forms; in a vault in another language use the ones already in the file (`AGENTS.md` → "Vault language").

## Recall

For "where were we", the source priority is (`AGENTS.md` → "State of work: source priority"): Checkpoint (running now) > task tool (if any, to-dos) > Open-Topics (pending decisions, external dependencies) > Last-Session (past). On conflict the higher one wins.

1. Start with `30-Projects/_Index.md`, `20-Stack/`, `40-Patterns/_Index.md`.
2. Then search narrowly (`30-Projects/**/Project.md`, `40-Patterns/`). Do not read the whole vault.
3. Show the source in the answer (e.g. `30-Projects/<slug>/Project.md`). If you can't find it, say "I did not find it in this search"; do not make it up.

**"What do you know about me?"** Answer from `10-Me/Profile.md` and `10-Me/Rules.md` in at most 5 short lines, each with its file; if there are projects, name them from `30-Projects/_Index.md`. Only what is written there; say that they can correct any of it.

## Save

| Kind | Target | Form |
|---|---|---|
| Correction / preference | the **narrowest** place it fits: only this brand → `Brand.md` · only this project → `Project.md` → Rules (default) · only this kind of work → `10-Me/rules/<Topic>.md` · always → `10-Me/Rules.md` (long details `Rules-Detail.md`) | `- YYYY-MM-DD: <rule> — why: <one sentence>` |
| Technical decision | `30-Projects/<slug>/Project.md` → Decisions | `- YYYY-MM-DD: <decision> — why: ...` |
| General stack preference | `20-Stack/<area>.md` | row with evidence |
| Recurring solution | `40-Patterns/<name>.md` + `_Index.md` | `Templates/Pattern.md` |
| Lesson / mistake | `60-Lessons/Lessons.md` | `- YYYY-MM-DD [project]: lesson` |
| Raw idea | `00-Inbox/YYYY-MM-DD-<topic>.md` | free |

Look for something similar before adding, and merge if it exists. A changed rule or decision leaves the place it is read from; the old version goes to `90-Archive/Rules.md` or `90-Archive/Decisions.md` with its date, so that only what is valid stays where it is read.

**Learning from corrections:**
- The same correction a second time means the rule was not enough: add `(2nd time: YYYY-MM-DD)` to the line and suggest an automatic check (a hook, a test, or `trigger-*` / `banned-text` in a topic file).
- If the same rule turns up separately in 3 projects, ask once "shall we make this general?"; do not move it without asking.
- In an engine, a correction becomes a brand rule. If it contradicts the brand page, say so once; the user decides.

### Topic files

Rules for one kind of work go to `10-Me/rules/<Topic>.md`, not to `Rules.md`. When a general rule turns out to share a topic with another one, move both to that topic's file (create it if needed), with one line under `Rules.md` → Routing (`- <when> → `10-Me/rules/<Topic>.md``). The frontmatter says when the hook shows the file; every key is optional, but without a trigger it is never shown automatically:
```
---
trigger-files: .css .jsx
trigger-tools: Agent mcp__calendar__
trigger-commands: git commit, git push
banned-text: text one | text two
section: Rules
---
```
`trigger-files`: extensions of the edited file · `trigger-tools`: tool names, or all tools of a server when it ends in `__` (tools other than editing, terminal and agents also need a matcher in `.claude/settings.local.json`) · `trigger-commands`: terminal commands · `banned-text`: a command matched by `trigger-commands` is stopped every time it contains this · `section`: show only this section. `50-Playbook/` files can carry the same keys.

## Checkpoint

`Session/Checkpoint.md` lists the work running at the moment; if the limit is reached or the session is cut off, the next session shows it as "UNFINISHED WORK". One line per task under `<!-- TASKS -->`, at most ~300 characters (`scripts/config.mjs` → `CHECKPOINT_LINE_MAX`; the hook clips the rest). Details, PR/commit lists and pending decisions are not piled onto the line: they go to `Project.md` or Open-Topics.
```
- YYYY-MM-DD HH:MM · <project> · <main|agent:name> · <task> — stopped at: <where> — next: <step>
```
- Add a line when starting multi-step work and for every background agent you start (the task given to it, in one sentence). Not for single-message work. When updating a line, rewrite it instead of appending below. Whether project tasks go to an agent or the main session: `CLAUDE.md` → "Background agents" (in another client, the end of `AGENTS.md`); the checkpoint is written either way.
- The date is required and renewed with every update: the summary shows the newest work first, and a line that is undated or not touched for 3 days goes on the shelf (not deleted, not in the summary).
- Important things with a fixed day or time (deadline, exam, appointment) go to `Session/Reminders.md`: `- YYYY-MM-DD HH:MM · <what>`. Only these are brought up on their own at session start; project work does not go there.
- After an important step update "stopped at" and "next"; delete the line when the agent's result arrives or the work is done.
- When starting an agent, add to its prompt: "at important steps update your own line in `<vault>/Session/Checkpoint.md`" (`<vault>` is an absolute path; the agent may run in another cwd). When you send the agent new work or feedback with SendMessage, update the line too.
- When writing the card (below), delete the finished lines; unfinished ones stay in the list and are also mentioned under "Left open" on the card.

## Close the session

When meaningful work is done (not on every message):

1. `Session/Last-Session.md`, directly under the `<!-- CARDS -->` line:
   ```
   ## YYYY-MM-DD HH:MM · <project> · <label>
   - Done:
   - Why:
   - Left open:
   - Next step:
   ```
   The card is a summary of the past: at most 4 items and ~1000 characters (`CARD_MAX_CHARS`). If it is updated again in the same session, don't open a new card or append lines: rewrite it, with "Done" as one summary of the whole session. Step-by-step detail stays in the git history and `Project.md`. Then run `node scripts/cards.mjs archive`: all but the last 5 cards move to the top of `90-Archive/Sessions.md`.
2. Update `Session/Open-Topics.md` in place; only pending decisions and external dependencies go in (to-dos to the task tool, running work to the Checkpoint; the same work is not copied to several places). Form: `- YYYY-MM-DD · <project|general>: <topic> — next: <step> [status]`; the status is optional: `waiting` (default), `reply` (waiting for an answer), `no-reminder` (the user will bring it up). Set the date of a topic you touched to today; a topic not updated for 3 days goes on the shelf (not deleted, not in the summary). Move a finished one to Closed as one line.
3. Delete finished work from `Session/Checkpoint.md`; if everything is done the list is empty.
4. If the session produced a decision, rule or lesson, write it according to the table above.
5. If the project taught something new (a new technology or pattern), update `20-Stack/` and `40-Patterns/` too.
