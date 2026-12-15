**🌐 Language / Dil:** English | [Türkçe](README.md)

# devbrain

**A Markdown-based project memory for Claude Code** (with an experimental Codex adapter). The AI assistant learns how the user builds software from their past projects.

devbrain reads the repositories on a GitHub profile and derives an evidence-based profile: which stacks are chosen and why, commit and testing habits, UI preferences. When a new project is started, these preferences are proposed as defaults. The user's corrections are saved as rules and the profile is updated over time.

Every installation starts from the same template; the content diverges per user. There is no built-in persona or stack preference; the profile is built only from the user's own projects and statements.

## How it works

```mermaid
flowchart LR
    A["GitHub repos"] -->|"setup / project-analysis"| B["Profile · Stack · Patterns · Playbook"]
    B -->|"new-project"| C["New project in the learned style"]
    C -->|"decisions, corrections"| B
```

1. **Learning:** 2-3 questions are asked, a GitHub link is requested, then the repositories and their git history are read. In team projects only the user's own commits are counted.
2. **Evidence:** every claim links to a project: `(kanıt: [[project-a]], [[project-b]])`. A choice seen in 2+ projects becomes a default. Uncertain points are asked as questions.
3. **Applying:** on "let's start a new project", the learned stack, folder layout and order of steps are proposed.
4. **Adapting:** a correction such as "don't do it like that" is saved as a rule. When a default is not followed, the reason is asked and the profile is updated.

## Setup

**Requirements:** [Claude Code](https://claude.com/claude-code) (or, experimentally, Codex; see below), Node.js 18+, Git. Obsidian is optional.

```sh
git clone https://github.com/berkaycinar-dev/devbrain.git
cd devbrain
claude
```

Setup starts automatically on the first message (or with `beynimi kur`, "set up my brain"):

1. **2-3 questions:** preferred form of address, current work, intended direction, whether project tasks should be handed to background agents
2. **GitHub link**, e.g. `https://github.com/username`
3. **Repo selection:** non-fork, recently active, most substantial repos are suggested; the list can be edited
4. **Analysis:** repos are cloned to a temp folder owned by this run, read, and then only that folder is deleted. No scripts from them are run
5. **Verification:** a short summary of the findings and a few questions about uncertain points

To include private repos, run `gh auth login` or set `GITHUB_TOKEN` first. Local folder paths can be used instead of GitHub.

File and folder names are in English; the instructions inside are in Turkish. The assistant replies in the language the user writes in and records it in the profile. Command names and hook headings (`bagla`, "ACİL", "HAFIZA BORCU" and so on) stay in Turkish.

## Managing projects from the brain

The brain folder acts as a control center: Claude is opened here, while the code lives in each project's own folder, outside the brain.

1. **Start:** "create a new folder called `my-app` on the desktop for …" → a proposal based on the learned stack, then folder + `git init` + scaffold after approval.
2. **Link:** the project is recorded in `30-Projects/<slug>/Project.md` with its `yol:` (path) and the folder is added to Claude's allowed directories (`.claude/settings.local.json`, git-ignored).
3. **Work:** for a request such as "do this in project X", the path is read from `Project.md` and the project's rules and decisions are applied. Code goes to the project folder; decisions and lessons go to the brain.
4. **Track:** every session starts with the relevant projects (mentioned in the checkpoint, the last card or the current folder) and those without access, with path, access and uncommitted change count; other active projects are listed on one line.

```sh
node scripts/project.mjs bagla <slug> <absolute-path>   # link an existing project
node scripts/project.mjs ayir <slug>                    # remove access
node scripts/project.mjs durum                          # summary of active projects
```

### Using it from other project folders (optional)

Since most work happens in project folders, the brain can be made available from any folder:

```sh
node scripts/global-install.mjs                    # Claude Code: install or update
node scripts/global-install.mjs --istemci codex    # Codex (or: hepsi = both)
node scripts/global-install.mjs --kaldir           # remove (also with --istemci)
node scripts/global-install.mjs --dry              # show what would change without writing
```

Skills are not copied: only a short stub that points to the source in the vault is written to `~/.claude/skills/` (`~/.agents/skills/` for Codex), so skill edits need no reinstall. A short marked block is also added to `~/.claude/CLAUDE.md` (`~/.codex/AGENTS.md` for Codex). Only the selected client's directory is written; a different skill with the same name and any text outside the block are left untouched.

## Workflow: background agents

In the recommended default, project tasks (multi-step work such as writing code, setup, testing, analysis) are not done in the main session; each one is handed to a background agent. The main session stays free for conversation and coordination: the conversation continues while work runs, and status is reported in a single line only on request, when a decision is needed or when the work is done. When an agent reports back, the result is verified and summarized briefly. Quick questions and memory file operations stay in the main session.

This workflow is asked about during setup, and the answer is written to `10-Me/Rules.md` as a rule. Unless `Rules.md` has a rule saying otherwise, the agent workflow applies; if the main session was chosen, tasks are done in the main session. The choice can be changed later with a correction such as "do tasks in the main session". The checkpoint mechanism (below) works either way.

## Using it with Codex (experimental)

The instructions are split into a client-neutral core and thin adapters:

- `AGENTS.md` is the shared core; Codex reads it directly. `CLAUDE.md` imports it with `@AGENTS.md` and adds only the Claude Code-specific part (hooks, background agents).
- The single source of the skills is `.claude/skills/`. The files under `.agents/skills/` are stubs with only the frontmatter and a pointer to the source; they are generated by `node scripts/adapters.mjs`, and the tests check that they match the source. Symlinks are not used (unreliable on Windows).
- A client without hooks gets the same summary by running `node scripts/context.mjs` at the start of a session. The equivalents of Claude-specific behavior (background agents, limit warning, memory debt, access via `bagla`) are in the last section of `AGENTS.md`.

The Codex adapter has not been tested end to end with Codex in this repo; the directory names follow the official examples.

## Work state: which file holds what

The same work is not copied to several places; on conflict the one listed first wins: `Session/Checkpoint.md` work in progress right now · task tool (if the user defined one) the to-do list · `Session/Open-Topics.md` only pending decisions and external dependencies (optional status: `[bekliyor]` waiting, `[yanit]` awaiting reply, `[hatirlatma-yok]` no reminders) · `Session/Last-Session.md` summary of the past.

## Emergency: when the limit is reached

If the usage limit runs out or the session is cut off, unfinished work is not lost.

1. **Checkpoint:** when a multi-step task or a background agent starts, one line is written to `Session/Checkpoint.md` (project, task, where it stopped, next step; at most ~300 characters, the hook trims the rest); it is removed when the work is done.
2. **90% warning:** the statusline records limit usage (once a minute even while the main session is idle); at 90% an "ACİL" (urgent) context is injected both on the user's message and after tool calls (background agents included), and the checkpoint is updated first. The tool-call warning repeats every 5 minutes per agent, and immediately when crossing 95% and 98%.
3. **Limit marker:** if a turn is cut off by the limit, a `StopFailure` hook leaves a marker.
4. **Resume:** the next session starts with the unfinished work at the top as "YARIM KALAN İŞ" (unfinished work).

The usage percentage is only provided on claude.ai Pro/Max/Ultra plans. With an API key the 90% warning does not fire; the checkpoint still works.

## Memory debt and audit

- **Memory debt:** if a session of 5+ messages in which work was done (a file-writing tool, an agent, a git commit or a checkpoint update) ends without a session card, a `SessionEnd` hook leaves a single marker per session; the next session starts with a "HAFIZA BORCU" (memory debt) warning. Pure chat and research sessions do not count.
- **Card archive:** when a session is closed, `node scripts/cards.mjs arsivle` moves every card beyond the latest 5 to `90-Archive/Sessions.md`.
- **Audit:** the command "audit my brain" runs `brain-audit`, which checks whether open topics, session cards, rules and project paths are still accurate. It is read-only and does not write its suggested fixes without the user's approval. `[hatirlatma-yok]` topics are not counted as stale; repo state distinguishes "not a git repository", "no commits" and "inaccessible".

Limits (context budget, card, rule and checkpoint length, debt threshold) live in one place: `scripts/config.mjs`.

## Usage

| Goal | Example phrase |
|---|---|
| First setup | "set up my brain" (`beynimi kur`) |
| Add a repo | "analyze this repo: https://github.com/username/repo" |
| New project | "create a new folder called `my-app` on the desktop: …" |
| Work on a project | "do this in project X: …" |
| Recall | "how did we do auth before?" |
| Resume | "where were we?" |
| Add a rule | "don't suggest a CSS framework from now on" |
| Close the session | "close the session" |
| Audit memory | "audit my brain" |

## Tests

```sh
npm test        # or: node --test (no dependencies)
```

The tests run against temporary fixture vaults (`DEVBRAIN_ROOT`); they do not write to personal files.

## Structure

```
AGENTS.md                 client-neutral core: router, source priority, memory protocol
CLAUDE.md                 @AGENTS.md + Claude Code-specific part (hooks, background agents)
.agents/skills/           skill stubs for Codex and others (generated)
.claude/
  settings.json           hook and statusline registration
  hooks/session-start.mjs starts session state, creates missing files, injects the scripts/context.mjs summary
  hooks/prompt-count.mjs  counts messages; injects an urgent warning at 90% usage
  hooks/statusline.mjs    records limit usage
  hooks/limit-watch.mjs   at 90%, warns after tool calls (agents too) to update the checkpoint
  hooks/limit-hit.mjs     leaves a marker if a turn is cut off by the limit
  hooks/session-end.mjs   leaves a memory-debt marker when a long session ends without a card
  hooks/lib.mjs           shared hook helpers
  skills/                 setup · project-analysis · brain · brain-audit · new-project
scripts/
  config.mjs              single source of settings (budget and limits)
  context.mjs             session-start summary: <5.5 KB UTF-8 budget by priority, overflow shortened to title + path
  init.mjs                starter files (never touches existing ones)
  cards.mjs               session card report and archiving
  adapters.mjs            generates and checks the .agents/skills stubs
  github.mjs              repo listing, per-run temp cloning, cleanup of that run only
  project.mjs             project folder linking, access, status summary
  audit.mjs               read-only mechanical audit of the brain
  global-install.mjs      optional global bridge (--istemci claude|codex|hepsi)
tests/                    node --test tests
Templates/                Project, Pattern templates
00-Inbox/                 raw ideas
10-Me/                    Profile · Workflow · Taste · Rules
20-Stack/                 Frontend · Backend · Data and Infra · Tools and AI
30-Projects/<slug>/       a Project.md per project
40-Patterns/              reusable solutions
50-Playbook/              step-by-step development flow
60-Lessons/               mistakes and lessons
90-Archive/               finished work, old sessions
Session/                  recent session cards, open topics, running work (Checkpoint)
```

## Privacy

- All data is stored in local Markdown files. No separate server, database or API key is required.
- Personal folders (`10-Me/`, `30-Projects/` …) are **git-ignored by default**, so pushing a fork does not publish the profile. To back up the brain in a private repo, the corresponding block in `.gitignore` can be removed.
- Repos are cloned to the OS temp folder and deleted after analysis; nothing in them is executed. Project code is not copied into the brain; `.env` files and secrets are never read or written.
- Content read by the assistant is sent to the AI provider in use. "Local" describes where the files live, not where the model runs.

## Contributing

Issues and PRs are welcome. Areas of particular interest: validating the Codex adapter in real use, adaptations for other AI clients (Cursor and others), project markers for new languages and ecosystems, playbook examples.

## License

[MIT](LICENSE)
