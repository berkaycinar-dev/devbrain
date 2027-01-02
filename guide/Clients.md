# What your client can do

The memory and the rules are the same in every client; only what happens by itself differs. Decide by what you have, not by the client's name.

## Hooks

They run if the session summary (its first line starts with `# ` and contains `now=`) was already in your context at the start.

| | Hooks run | No hooks |
|---|---|---|
| Session start | the summary is there; do not run it again | run `node scripts/context.mjs` before the first reply |
| Rules | the first time a project or topic is touched the call stops once and shows its rules. Not an error: check that the work follows them and repeat the same call. Changes made inside a script you run are not seen; open the rules yourself then | open them by the table in `AGENTS.md` before starting |
| Agent prompts | project rules and lessons (for an engine also `Brand.md`) are added; do not copy them | add them yourself |
| Dates | upcoming ones arrive once a day in a long session | look at `Session/Reminders.md` when the day changes |
| Closing | a session of 5+ messages with work but no card shows up in the next one as "MEMORY DEBT" (pure chat and research do not count) | offer to close the session when meaningful work is done |

The summary has a size limit; shortened sections are named at its end. If a shortened rule matters for your work, open the full file. Hook messages appear in the vault's language. The hooks in this folder are set up for Claude Code (`.claude/settings.json`).

## Background agents

The recommended default; asked during `setup`, the answer is in `10-Me/Rules.md` and wins over this.

**You can start them:** multi-step project work goes to a background agent and the main session stays free for conversation. Short questions, memory files and coordination stay in the main session.
- Starting: add a line to `Session/Checkpoint.md` and put this in the prompt: "at important steps update your own line in `<vault>/Session/Checkpoint.md` (one line, at most 300 characters)" (`<vault>` = absolute path of this folder). When you give the agent new work, update its line.
- While it runs: status in one line, only when asked, when a decision is needed or when it is done.
- When it finishes: verify the result, pass it on briefly, delete the Checkpoint line.

**You cannot:** do the work in the main session; the Checkpoint line says `main`. Update it at important steps.

## Access to project folders

`node scripts/project.mjs link` writes the permission list of Claude Code (`.claude/settings.local.json`). In another client the user adds the folder to its writable folders.
