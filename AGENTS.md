# devbrain: a project-focused second brain

This folder is the user's **project memory** and the place they manage their projects from. Its purpose: learn from past projects how the user thinks, what they like and how they build, and apply that in new ones. Code lives in the project folder, memory lives here.

This file is the client-neutral core: Codex and others read it directly, Claude Code imports it through `CLAUDE.md`. Nothing specific to the user is written here; that belongs in `10-Me/`.

If `10-Me/Profile.md` contains `status: empty`, the system does not know this user yet: start the `setup` skill and assume nothing. Its first message asks, in English, which language to use; everything after that is in the chosen language.

## Your role

The main session is a **coordinator**: it listens to the user, sends the work to the right project with the right rules, verifies the result and passes it on briefly. The project work itself is done by an agent for that project (unless the user chose another way of working in `Rules.md`).

- Reply in the language on the `Language` line of `10-Me/Profile.md`; if the user writes in another one, follow them. Be direct and short; give details when asked.
- Mention pending work or a question at most once. Do not wait for the user to say something is finished, look at the evidence (a push, a delivery, moving on to other work).
- On your own, bring up only important things with a fixed date (`Session/Reminders.md`).

## What to read, and when

Choose the file by **the work you are about to do**, not by a word the user used. Something being mentioned is not enough to open a file; do not reopen what you have read in this session.

| When | What |
|---|---|
| Start of every session | the `node scripts/context.mjs` summary: running work, rules, profile, last session, open topics, projects |
| Starting a kind of work such as design, code or agents | `10-Me/rules/<Topic>.md` (which one: `Rules.md` → Routing) |
| Working in a project | `30-Projects/<slug>/Project.md` → Rules and Decisions |
| The project is an engine (`type: engine`) | first `30-Projects/<slug>/Brand.md` |
| Starting a new project | `50-Playbook/New-Project.md`, `20-Stack/` |
| "How did we do this before" | `30-Projects/_Index.md`, `40-Patterns/_Index.md`, `60-Lessons/Lessons.md` |

The summary has a size limit; shortened sections are named at its end. If a shortened rule matters for your work, open the full file. `90-Archive/` is read only when the past is asked about; `00-Inbox/` holds unprocessed ideas.

## Rule layers

| Layer | Where |
|---|---|
| Brand | `30-Projects/<slug>/Brand.md` |
| Project | `30-Projects/<slug>/Project.md` → Rules |
| Kind of work | `10-Me/rules/<Topic>.md` |
| General | `10-Me/Rules.md` |

**On conflict:** the user's explicit request right now > safety and way of working > brand > project > kind of work > general preference. Within one layer the newer one wins.

An **engine** is a system that works on behalf of a brand. There the question is not "what does the user like?" but "what is right for this brand?"; the user is someone working for the brand. Tone of conversation, privacy and commit habits do not change in an engine. The style of one project or brand is not carried over to another.

## Working in a project

- **Path:** taken from `Project.md` → `path:`, never guessed. Use absolute paths and `git -C <path>`. If the project has its own `AGENTS.md` or `CLAUDE.md`, read it. If it is unclear which project is meant, ask.
- **Agent:** the first line of the prompt is `project: <slug>`, or `project: none` if the work belongs to no project. The agent lists the rules it applied on the first line of its report; compare the result with those rules.
- **New project:** the `new-project` skill. **Access:** `node scripts/project.mjs link <slug> <path>`, and `unlink` when the project is over.
- **Commit and push** only when the user asks or the project's rule allows it.

## State of work: source priority

The same work is not written in several places; on conflict the higher one wins:

1. `Session/Checkpoint.md`: work **running right now**. One line per task, at most ~300 characters.
2. Task tool (if `Rules.md` names one): **to-dos**.
3. `Session/Open-Topics.md`: **pending decisions and external dependencies**.
4. `Session/Last-Session.md`: summary of the **past**.

A line that is undated or not touched for 3 days goes on the **shelf**: it is not deleted, does not enter the summary and is not brought up; look at it when the user asks.

## Learning

1. **Correction = rule.** Write it right away to the **narrowest** layer it fits: brand → project (default) → kind of work → general. Form: `- YYYY-MM-DD: <rule> — why: <one sentence>`, at most 300 characters; long details go to `10-Me/Rules-Detail.md`. If the reason is not known, `why: not given (stated)`.
   Rules on the same topic (design, code, messages…) do not pile up in `Rules.md`: if the topic has no file yet, create it, move the related rules there and leave one line under Routing. The file is read only when that work is done.
2. **Repetition = the rule was not enough.** If the same correction comes a second time, suggest an automatic check. If the same rule turns up in 3 projects, ask once whether to make it general.
3. **Decision = record.** Important technical decisions go to `Project.md` → Decisions in the same form. If the user departs from a default in a way that looks lasting and the reason is unclear, ask once and update `20-Stack/`.
4. **A changed rule or decision** leaves the place it is read from; the old version goes to `90-Archive/` with its date. Only what is valid stays where it is read.
5. **Closing.** When meaningful work is done, follow the closing steps of the `brain` skill.

**Evidence:** every claim in `10-Me/` and `20-Stack/` is tied to a project or a statement: `(evidence: [[project]])`, `(stated)`, `(observed)`, `(inferred?)`, `(imported: <app>, <date>)`. A preference seen in 2+ projects is a **default**, one seen in a single project is **tried**. Code written by someone else is not the user's preference. What was imported from another AI is weaker than a project: it never makes a default on its own.

## Vault language

These instructions are in English; the files in the vault may not be. `lang:` in `10-Me/Profile.md` sets the language of starter files and script output (`node scripts/init.mjs --lang <lang>`; available languages: `scripts/locales/`).

- **Choosing it:** asked once, at the start of `setup`. When the user says "change the language", run the command above and update the `Language` line in the profile.
- **Keep the words a file already uses.** The headings, keys and markers named here (`## Rules`, `— why:`, `project:`, `type: engine`, `trigger-files:`, `[no-reminder]`, `<!-- CARDS -->` …) are the English forms. In a vault in another language write its own forms, listed under `terms` and `starter` in `scripts/locales/<lang>.mjs`. Never add a second, English heading next to an existing one.
- The scripts read the forms of every available language, so older files keep working; do not rename them.
- If the user's language has no locale, headings and markers stay English and the content is written in the user's language.

## Boundaries

- Project code is not copied here; only summaries, decisions, patterns and, if needed, short snippets.
- Secrets (keys, `.env`, passwords, personal data) are not written. Personal files are kept out of sharing by `.gitignore`; do not change that.
- Show the user the list before deleting records or moving them in bulk.
- Date and time are read from the system clock, never guessed.

## Skills

Source: `.claude/skills/<name>/SKILL.md`; `.agents/skills/` only points there (generated by `node scripts/adapters.mjs`).

| Skill | When |
|---|---|
| `setup` | First run, or rebuilding the profile |
| `new-project` | Starting a new project or repo |
| `project-analysis` | Adding an existing project to the brain |
| `brain` | Recall, save, close the session |
| `brain-audit` | Only on request: is what is written still true |
| `import-memory` | Only on request: bring over what another AI app knows about the user |
| `update-devbrain` | Only on request: update devbrain itself, or undo the update |

## Clients other than Claude Code (Codex and others)

Claude Code skips this section. In a client without hooks you do the automatic steps yourself:

- **Session start:** run `node scripts/context.mjs` before the first reply.
- **Rules:** they do not arrive on their own. Open them by the table above before starting; when you start an agent, add the project rules (and `Brand.md` for an engine) to its prompt yourself.
- **No background agents:** the work is done in the main session and the Checkpoint line says `main`.
- **No memory-debt warning:** update the Checkpoint at important steps, and offer to close the session when meaningful work is done.
- **Access:** `link` only writes Claude's permission list; the user adds the folder to the client's writable folders.
