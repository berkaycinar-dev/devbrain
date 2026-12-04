**🌐 Language / Dil:** English | [Türkçe](README.md)

# devbrain

**Teach your AI how you build.**

A project-focused second brain for Claude Code. Give it your GitHub link; it reads your repositories and works out, with evidence, which stacks you pick and why, how you commit and test, and what you like in a UI. When you start a new project it proposes those choices as defaults, and it keeps learning as you correct it.

Everyone starts from the same template, but it grows into a different brain for each user. It ships with no built-in persona or stack preferences; all of it comes from your own projects.

## How it works

```mermaid
flowchart LR
    A["Your GitHub repos"] -->|"setup / project-analysis"| B["Profile · Stack · Patterns · Playbook"]
    B -->|"new-project"| C["New project, your way"]
    C -->|"decisions, corrections"| B
```

1. **Learns:** asks you 2-3 questions, asks for your GitHub link, then reads your repositories and their git history. In team projects it only counts your own commits.
2. **Backs every claim:** each one links to a project, `(kanıt: [[project-a]], [[project-b]])`. A choice seen in 2+ projects becomes a default. It asks you about anything it isn't sure of.
3. **Applies:** when you say "let's start a new project", it proposes your stack, folder layout and order of steps.
4. **Adapts:** when you say "don't do it like that", it saves that as a rule. If you deviate from a default, it asks why and updates your profile.

## Setup

**Requirements:** [Claude Code](https://claude.com/claude-code), Node.js 18+, Git. Obsidian is optional.

```sh
git clone https://github.com/berkaycinar-dev/devbrain.git
cd devbrain
claude
```

Setup starts on your first message (or say `beynimi kur`, "set up my brain"):

1. **2-3 questions:** what to call you, what you do, where you're heading
2. **Your GitHub link**, e.g. `https://github.com/username`
3. **Pick repos:** it suggests your own, recently active, most substantial repos; add or remove any
4. **Analysis:** repos are cloned to a temp folder, read and then deleted. No scripts from them are ever run
5. **Check:** a short "here's what I learned about you" summary and a few questions about anything uncertain

To include private repos, run `gh auth login` or set `GITHUB_TOKEN` first. Local folder paths work too.

File and folder names are in English; the instructions inside are in Turkish, and the assistant replies in your language.

## Manage your projects from the brain

The brain folder is your control center: you open Claude here, while the code lives in each project's own folder, next to the brain, not inside it.

1. **Start:** "create a new folder called `todo-app` on my desktop for …" → a proposal in your stack, then folder + `git init` + scaffold after you approve.
2. **Link:** the project is recorded in `30-Projects/<slug>/Project.md` with its `yol:` (path) and the folder is added to Claude's allowed directories (`.claude/settings.local.json`, git-ignored).
3. **Work:** say "do X in anchorly"; the path is read from `Project.md` and the project's rules and decisions are applied. Code goes to the project folder; decisions and lessons go to the brain.
4. **Track:** every session starts with each active project's folder, branch, last commit and uncommitted changes.

```sh
node scripts/project.mjs bagla <slug> <absolute-path>   # link an existing project
node scripts/project.mjs ayir <slug>                    # remove access
node scripts/project.mjs durum                          # summary of active projects
```

### Use it from any project folder (optional)

```sh
node scripts/global-install.mjs          # install or update
node scripts/global-install.mjs --kaldir # remove
```

This copies the skills to `~/.claude/skills/` and adds a short marked block to `~/.claude/CLAUDE.md`. It touches nothing else.

## Workflow: background agents

Project tasks (multi-step work such as writing code, setup, testing, analysis) are not done in the main session; each one is handed to a background agent. The main session stays free for conversation and coordination: you keep talking while work runs, and status arrives in a single line only when you ask, when a decision is needed or when the work is done. When an agent reports back, the result is verified and summarized briefly. Quick questions and memory files stay in the main session. This is the default for everyone.

## Emergency: when you hit the limit

If your usage limit runs out or the session is cut off, unfinished work is not lost.

1. **Checkpoint:** when a multi-step task or a background agent starts, one line is written to `Session/Checkpoint.md` (project, task, where it stopped, next step); it is removed when the work is done.
2. **90% warning:** the statusline records your limit usage (once a minute even while the main session is idle); at 90% an "ACİL" (urgent) context is injected both on your message and after tool calls (background agents included), and the checkpoint is updated first. The tool-call warning repeats every 5 minutes per agent, and immediately when crossing 95% and 98%.
3. **Limit marker:** if a turn is cut off by the limit, a `StopFailure` hook leaves a marker.
4. **Resume:** the next session starts with the unfinished work at the top as "YARIM KALAN İŞ" (unfinished work).

The usage percentage is only provided on claude.ai Pro/Max/Ultra plans. With an API key the 90% warning does not fire; the checkpoint still works.

## Memory debt and audit

- **Memory debt:** if a session of 5+ messages ends without a session card, a `SessionEnd` hook leaves a marker; the next session starts with a "HAFIZA BORCU" (memory debt) warning and offers to write the card.
- **Audit:** say "audit my brain" and `brain-audit` checks whether open topics, session cards, rules and project paths are still accurate. It is read-only and never writes its suggested fixes without your approval.

## Usage

| What you want | Say |
|---|---|
| First setup | "set up my brain" (`beynimi kur`) |
| Add a repo | "analyze this repo: https://github.com/username/repo" |
| New project | "create a new folder called `x` on my desktop: …" |
| Work on a project | "do this in anchorly: …" |
| Recall | "how did we do auth before?" |
| Where you left off | "where were we?" |
| Add a rule | "don't suggest a CSS framework from now on" |
| Close the session | "close the session" |
| Audit memory | "audit my brain" |

## Structure

```
CLAUDE.md                 the agent's router and memory protocol
.claude/
  settings.json           hook and statusline registration
  hooks/session-start.mjs creates missing files, gives a short context (unfinished work first)
  hooks/prompt-count.mjs  counts messages; injects an urgent warning at 90% usage
  hooks/statusline.mjs    records limit usage
  hooks/limit-watch.mjs   at 90%, warns after tool calls (agents too) to update the checkpoint
  hooks/limit-hit.mjs     leaves a marker if a turn is cut off by the limit
  hooks/session-end.mjs   leaves a memory-debt marker when a long session ends without a card
  hooks/lib.mjs           shared hook helpers
  skills/                 setup · project-analysis · brain · brain-audit · new-project
scripts/
  init.mjs                starter files (never touches existing ones)
  github.mjs              repo listing, temp cloning, cleanup
  project.mjs             project folder linking, access, status summary
  audit.mjs               read-only mechanical audit of the brain
  global-install.mjs      optional global bridge
Templates/                Project, Pattern templates
00-Inbox/                 raw ideas
10-Me/                    Profile · Workflow · Taste · Rules
20-Stack/                 Frontend · Backend · Data and Infra · Tools and AI
30-Projects/<slug>/       a Project.md per project
40-Patterns/              reusable solutions
50-Playbook/              your step-by-step dev flow
60-Lessons/               mistakes and lessons
90-Archive/               finished work, old sessions
Session/                  recent session cards, open topics, running work (Checkpoint)
```

## Privacy

- Everything lives in local Markdown files. No server, database or API key.
- Your personal folders (`10-Me/`, `30-Projects/` …) are **git-ignored by default**, so pushing a fork never publishes your profile. Remove that block from `.gitignore` if you want to back up your brain in your own private repo.
- Repos are cloned to your OS temp folder and deleted after analysis; nothing in them is executed. Project code is not copied into the brain; `.env` files and secrets are never read or written.
- Whatever the assistant reads is sent to your AI provider. "Local" describes where the files live, not where the model runs.

## Contributing

Issues and PRs are welcome. Especially: adaptations for other AI clients (Codex, Cursor), project markers for new languages and ecosystems, playbook examples.

## License

[MIT](LICENSE)
