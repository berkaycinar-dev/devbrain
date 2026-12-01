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

## Privacy

- Everything lives in local Markdown files. No server, database or API key.
- Your personal folders (`10-Me/`, `30-Projects/` …) are **git-ignored by default**, so pushing a fork never publishes your profile. Remove that block from `.gitignore` if you want to back up your brain in your own private repo.
- Repos are cloned to your OS temp folder and deleted after analysis; nothing in them is executed. Project code is not copied into the brain; `.env` files and secrets are never read or written.
- Whatever the assistant reads is sent to your AI provider. "Local" describes where the files live, not where the model runs.

## License

[MIT](LICENSE)
