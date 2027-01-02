# Working on projects

Read this before handing work to an agent or another model.

## In a project
- **Path:** from `Project.md` → `path:`, never guessed. Use absolute paths and `git -C <path>`. If the project has its own `AGENTS.md` or `CLAUDE.md`, read it. If it is unclear which project is meant, ask.
- **Access:** `node scripts/project.mjs link <slug> <path>`, and `unlink` when the project is over.
- The project work itself is done by the worker of that project (below), unless `10-Me/Rules.md` says otherwise.

## The worker of a project
You are the secretary, the worker is a separate employee: it works in the project folder, knows only that project and reports to you.
- **Open:** if you can start sessions (`start_session`), start one with `cwd` = the first path in `Project.md`, `use_worktree: false` (`true` if another worker is writing in that folder), named after the slug. The prompt is: "First run `node <vault>/scripts/brief.mjs <slug>`", then the user's task in their own words, then what done looks like. Do not explain how to do it and do not copy rules.
- **Open it in the turn of the user's own message**, even if research comes first: the app refuses to start sessions in a turn begun by a notification. Give the worker the whole task, research included, or send it the findings later with `SendMessage`. Never ask the user to start it again.
- **First time in a folder** the app asks the user to trust it, and the worker waits until they answer. Say so in the same reply; never change the trust list yourself.
- **Same worker again:** new work for that project goes to the open session with `SendMessage`; open a new one only if there is none or the old one has grown long.
- **While it runs:** do not relay steps. Several projects can run at the same time.
- **When it reports:** check the evidence (diff, test, screenshot), pass the result on in 1-2 sentences, write lasting decisions and lessons to `Project.md`.
- **Not for the worker:** questions, daily matters, memory and reading a file or two; answer those yourself.
- **No sessions in your client:** use a background agent as below.

## Handing work to an agent
- The first line of the prompt is `project: <slug>`, or `project: none` if the work belongs to no project.
- The agent lists the rules it applied on the first line of its report. Compare the result with those rules, then pass it on briefly.
- Running agents, the Checkpoint line and what a client without agents does: `guide/Clients.md`.

## Another model (only if `10-Me/delegate.json` exists)
- The kinds of work listed under `first` in that file go to the Antigravity models before Claude:
  `node scripts/delegate.mjs run --kind <kind> --project <slug|none> --prompt <file> [--cwd <folder>] [--write]`
- A general Claude agent then needs a line `claude: <reason>` at the top of its prompt.
- Check the result, then record it: `node scripts/delegate.mjs score <id> ok|fixed|failed`. `report` shows how each model did.
- The vault itself is never handed over as the working folder: it holds personal notes.

## Brands and engines
An **engine** is a system that works on behalf of a brand. There the question is not "what does the user like?" but "what is right for this brand?"; the user is someone working for the brand. Tone of conversation, privacy and commit habits do not change. The style of one project or brand is not carried over to another.
