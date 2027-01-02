**🌐 Language:** English | [Türkçe](usage.tr.md) · [← README](../README.md)

# Usage

## Session start

The session-start summary is built from your files and capped at 5.9 KB; the rest is read only when it is needed. An excerpt:

```
=== UNFINISHED WORK ===
- 2026-03-09 17:40 · recipe-box · main · image upload — stopped at: API done, form not wired — next: connect the form

=== Rules ===
[General]
- Do not add a state library before two pages share state

=== Last session (past) ===
## 2026-03-08 18:10 · recipe-box · search
- Next step: image upload
```

Order: dated reminders, running work, memory debt, rules, profile, last session, open topics, projects. Within a section the newest comes first.

## Where work is tracked

| File in `Session/` | Holds |
|---|---|
| `Checkpoint.md` | Work running right now, one line per task. If a session is cut off, for example by a usage limit, the next one starts from here. |
| `Open-Topics.md` | Pending decisions and things you wait for |
| `Reminders.md` | Things with a fixed date, such as a deadline or appointment |
| `Last-Session.md` | The last 5 session cards |

- **Shelf:** a task or topic not touched for 3 days, or without a date, leaves the summary. It stays in the file and is not brought up until you ask.
- **Reminders** appear from 3 days before the date and drop out once it has passed. Nothing else is brought up on its own.
- **Memory debt:** if a session in which work was done ends without a card, the next one starts with a "MEMORY DEBT" note, so that nothing is lost silently.

## Background agents

In the recommended default, multi-step project work is handed to a background agent so that you can keep talking in the main session. Setup asks about this. To change it later, say "do tasks in the main session".

## Checking the memory

"Audit my brain" checks whether topics, rules and project records are still true: stale topics, broken links, contradicting rules, a rule you had to correct twice, similar rules in several projects, rules nobody uses. It changes nothing without your approval.

## Coming from another AI app

Say "bring over what ChatGPT knows about me" (Gemini, Claude and others work the same way). You get one question to copy into that app, and paste the answer back or give the path of a file. devbrain does not sign in anywhere.

You see a short list first and choose what to keep; nothing is written before that. Only what matters for building software is taken: role, goals, stack, way of working, projects, decisions. Passwords, keys and ID or card numbers are never written. Imported lines are marked, for example `(imported: ChatGPT, 2026-03-09)`, and count less than what your projects show.

## Updating

Say "update devbrain". It shows what is new, updates and checks the installation. The same by hand:

```sh
node scripts/update.mjs --check        # what is new
node scripts/update.mjs                # update
node scripts/update.mjs --rollback     # back to the previous version
node scripts/update.mjs --notify off   # no daily check
```

- Your notes are not touched. If you edited a system file, the update stops and changes nothing until you decide what to do with the edit.
- It always updates from the official repository, even if `origin` is your own private backup. If you have commits of your own, the update is added as a merge commit.
- At most once a day, a session start checks in the background whether there is a new version, and mentions each version once. This asks GitHub for the newest version number and sends nothing about you. It never updates on its own.
- If you use the [global bridge](#using-it-from-any-project-folder), run `node scripts/global-install.mjs` again after an update that brings new skills.

## Using it from any project folder

By default you open Claude in the devbrain folder. To reach the memory from other folders too:

```sh
node scripts/global-install.mjs --dry       # show what would change
node scripts/global-install.mjs             # install or update
node scripts/global-install.mjs --remove    # remove
```

This writes small pointer files to `~/.claude/skills/` and a marked block to `~/.claude/CLAUDE.md`. Skills of yours with the same name and text outside the block are not touched. The hooks run only in the devbrain folder.

## Other AI clients (experimental)

`AGENTS.md` is the single source of instructions for every client; `CLAUDE.md` only points to it, and `.agents/skills/` holds pointers to the skills. The hooks are set up for Claude Code only: another client runs `node scripts/context.mjs` at the start of a session and opens the rules itself. For access from other folders with Codex: `node scripts/global-install.mjs --client codex`. This has not been tested end to end with Codex.

## Languages

Setup asks which language to use. To change it later, say "change the language". File headings and script messages exist in English and Turkish; `node scripts/init.mjs --lang <lang>` changes only those (files you have edited are kept as they are). With any other language the headings stay English and the content is in your language.

To add a language, copy `scripts/locales/en.mjs`, translate the values, register it in `scripts/i18n.mjs` and run `npm test`.
