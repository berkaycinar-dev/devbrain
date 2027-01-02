---
name: brain
description: Recalling, saving and closing sessions in the second brain. Triggers, in any language - "remember", "how did we do this before", "note this down", "save this as a decision", "add a rule", "close the session", "where were we", "what do you know about me"; on its own - when meaningful work is finishing or the user corrects something.
---

# Brain

<!-- VAULT_ROOT -->
Vault root: three folders above this file (`.claude/skills/brain/SKILL.md`). If you were called from another project folder, read and write the files under this root.

Headings and markers below are the English forms; in a vault in another language use the ones already in the file (see "Vault language" at the end).

## Recall

For "where were we", the source priority is in `guide/Memory.md` → State of the work.

1. Start with `30-Projects/_Index.md`, `20-Stack/`, `40-Patterns/_Index.md`.
2. Then search narrowly (`30-Projects/**/Project.md`, `40-Patterns/`). Do not read the whole vault.
3. Show the source in the answer (e.g. `30-Projects/<slug>/Project.md`). If you can't find it, say "I did not find it in this search"; do not make it up.

**"What do you know about me?"** Answer from `10-Me/Profile.md` and `10-Me/Rules.md` in at most 5 short lines, each with its file; if there are projects, name them from `30-Projects/_Index.md`. Only what is written there; say that they can correct any of it.

## Save

Read `guide/Memory.md` and follow it: what is lasting, where it goes, how it is written, what is never written, upkeep.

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
- Add a line when starting multi-step work and for every background agent you start (the task given to it, in one sentence). Not for single-message work. When updating a line, rewrite it instead of appending below. Whether project tasks go to an agent or the main session: `guide/Clients.md`; the checkpoint is written either way.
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
   - Left open:
   - Next step:
   ```
   The card says where work stopped, not what was done: the label names the work, the git history and `Project.md` have the rest. At most 4 lines (`CARD_MAX_CHARS` is the hard limit). If it is updated again in the same session, rewrite it; don't open a new card or append lines. Then run `node scripts/cards.mjs archive`: all but the last 5 cards move to the top of `90-Archive/Sessions.md`.
2. Update `Session/Open-Topics.md` in place; only pending decisions and external dependencies go in (to-dos to the task tool, running work to the Checkpoint; the same work is not copied to several places). Form: `- YYYY-MM-DD · <project|general>: <topic> — next: <step> [status]`; the status is optional: `waiting` (default), `reply` (waiting for an answer), `no-reminder` (the user will bring it up). Set the date of a topic you touched to today; a topic not updated for 3 days goes on the shelf (not deleted, not in the summary). Move a finished one to Closed as one line.
3. Delete finished work from `Session/Checkpoint.md`; if everything is done the list is empty.
4. If the session produced a decision, rule or lesson, write it according to `guide/Memory.md`. Ask now, in one list, about the corrections you were not sure of.
5. If the project taught something new (a new technology or pattern), update `20-Stack/` and `40-Patterns/` too.

## Vault language

The instructions are in English; the files in the vault may not be. `lang:` in `10-Me/Profile.md` sets the language of starter files and script output (changing it: `setup` skill, step 1).

- **Keep the words a file already uses.** The headings, keys and markers named here (`## Rules`, `— why:`, `project:`, `type: engine`, `trigger-files:`, `[no-reminder]`, `<!-- CARDS -->` …) are the English forms. In a vault in another language write its own forms, listed under `terms` and `starter` in `scripts/locales/<lang>.mjs`. Never add a second, English heading next to an existing one.
- The scripts read the forms of every available language, so older files keep working; do not rename them.
- If the user's language has no locale, headings and markers stay English and the content is written in the user's language.
