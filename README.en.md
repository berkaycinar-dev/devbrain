**🌐 Language / Dil:** English | [Türkçe](README.md)

# devbrain

**Teach your AI how you build.**

A project-focused second brain for Claude Code. It reads the projects on your machine and works out, with evidence, which stacks you pick and why, how you commit and test, and what you like in a UI. When you start a new project it proposes those choices as defaults, and it keeps learning as you correct it.

Everyone starts from the same template, but it grows into a different brain for each user. It ships with no built-in persona or stack preferences; all of it comes from your own projects.

## How it works

```mermaid
flowchart LR
    A["Your past projects"] -->|"kurulum / proje-analiz"| B["Profile · Stack · Patterns · Playbook"]
    B -->|"yeni-proje"| C["New project, your way"]
    C -->|"decisions, corrections"| B
```

1. **Learns:** finds your projects, reads them and looks at their git history. In team projects it only counts your own commits.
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

On the first session it notices your profile is empty and offers to set it up, or you can ask for it yourself: `beynimi kur` ("set up my brain"). It asks a few short questions, finds your projects, lets you pick which ones to analyze and builds your profile.

The folder names and instructions are in Turkish, but the assistant replies in your language.

### Use it from any project folder (optional)

```sh
node scripts/global-kur.mjs          # install or update
node scripts/global-kur.mjs --kaldir # remove
```

This copies the skills to `~/.claude/skills/` and adds a short marked block to `~/.claude/CLAUDE.md`. It touches nothing else.

## Privacy

- Everything lives in local Markdown files. No server, database or API key.
- Your personal folders (`10-Ben/`, `30-Projeler/` …) are **git-ignored by default**, so pushing a fork never publishes your profile. Remove that block from `.gitignore` if you want to back up your brain in your own private repo.
- Project code is not copied; `.env` files and secrets are never read or written.
- Whatever the assistant reads is sent to your AI provider. "Local" describes where the files live, not where the model runs.

## License

[MIT](LICENSE)
