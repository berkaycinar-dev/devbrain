**🌐 Language:** English | [Türkçe](README.tr.md)

# devbrain

**A project memory for Claude Code, kept in plain Markdown files.** Your AI assistant learns how you build software from your past projects, and still knows it in the next session.

- **It knows you.** It reads the repositories you choose and writes down your stack, habits and taste, with evidence.
- **It learns from corrections.** "Don't do it like this" becomes a dated rule, and the rule is shown when that kind of work starts again.
- **It picks up where you left off.** Every session begins with a short summary of running work, rules and open decisions.

There is no server, database, account or dependency to install: just Markdown files and small Node.js scripts.

**For you if** you use Claude Code on more than one project and are tired of repeating yourself. **Probably not for you if** you have a single project (a `CLAUDE.md` in that repo is enough) or want a general note-taking system.

## Quick start

You need [Claude Code](https://claude.com/claude-code), [Node.js](https://nodejs.org) 18 or newer, and [Git](https://git-scm.com).

```sh
git clone https://github.com/berkaycinar-dev/devbrain.git
cd devbrain
node scripts/doctor.mjs
claude
```

`doctor.mjs` checks the requirements and tells you what to fix. When Claude Code asks whether you trust the folder, accept: the memory is loaded by hooks in this folder.

Then say **"set up my brain"** (or just "hi"):

1. It asks, in English, which language to use, and continues in that one.
2. It explains in a few lines how it works, then asks up to 3 questions about you. You can skip any of them.
3. You share your GitHub link or folder paths and pick the projects. "Later" is fine too.
4. It reads them without running anything in them. GitHub repos go to a temporary folder that is deleted afterwards.
5. It shows what it learned and you correct it. Then open a new session and ask "What do you know about me?" to see that it remembers.

For private repos, run `gh auth login` first.

## How it works

```mermaid
flowchart LR
    A["Your repos"] -->|"setup"| B["Profile · Stack · Rules · Patterns"]
    B -->|"summary and rules"| C["Work in your projects"]
    C -->|"decisions, corrections"| B
```

You open Claude in this folder and manage all your projects from here. Code stays in the project folders; only what was learned is written here.

| You say | It does |
|---|---|
| "where were we?" | Tells you what is running and what is next |
| "do this in my-app: …" | Finds the project, applies its rules, works there |
| "don't use default exports" | Writes a rule with your reason |
| "how did we do auth before?" | Looks it up in your past projects |
| "create a new folder called `my-app` on the desktop: …" | Proposes your usual stack, builds after you approve |
| "close the session" | Writes a short card for next time |
| "bring over what ChatGPT knows about me" | Gives you a question to ask there, then lets you choose what to keep |

These are examples, not commands.

## More

- [Usage](docs/usage.md): daily flow, background agents, reminders, other folders, Codex, languages
- [Rules](docs/rules.md): where rules live, when they are shown, brands
- [Reference](docs/reference.md): folders, commands, settings

## Privacy

- Your notes are git-ignored: pushing a fork does not publish your profile. [Backing up](docs/reference.md#backing-up) takes a private repository.
- What the assistant reads is sent to the AI provider you use, as in any session. The scripts only contact GitHub: for the repos you ask for, and once a day for a new version ([can be turned off](docs/usage.md#updating)).
- Secrets, `.env` contents and project code are not written to the memory.

## Troubleshooting

| Problem | Fix |
|---|---|
| Not sure what is wrong | `node scripts/doctor.mjs` |
| Setup does not start, or Claude knows nothing about you | Start `claude` **inside** the devbrain folder and accept the trust question. Then say "set up my brain". |
| Hook errors at session start | Usually Node.js is missing or older than 18. Check `node --version`, then open a new terminal. |
| An edit stops with "The rules for this work have not been shown…" | Not an error: the assistant reads the rules and repeats the step. |
| "GitHub request limit reached", or private repos are missing | `gh auth login`, or paste repo links instead of your profile link. |
| A project shows "access none" | `node scripts/project.mjs link <name> <absolute-path>`, then start a new session. |
| Wrong language in files or messages | `node scripts/init.mjs --lang en` |
| You want to start over | Move or delete `10-Me/Profile.md`, open a new session and say "set up my brain". |

To update: say "update devbrain". Your own files are not affected ([details](docs/usage.md#updating)).

## Contributing

Issues and pull requests are welcome, especially new languages and experience with Codex. Run `npm test` first; the tests use temporary folders and do not touch your files.

[MIT](LICENSE)
