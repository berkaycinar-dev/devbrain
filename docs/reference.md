**🌐 Language:** English | [Türkçe](reference.tr.md) · [← README](../README.md)

# Reference

## Your files

Plain Markdown you can open and edit. They are the memory; there is no other copy. Keep the headings, because the scripts look for them. [Obsidian](https://obsidian.md) works well for browsing, but is not needed.

| Folder | Holds |
|---|---|
| `00-Inbox/` | Raw ideas; a new note is mentioned at the next session start |
| `10-Me/` | Profile, way of working, taste, rules |
| `20-Stack/` | Technologies you prefer, and why |
| `30-Projects/<name>/` | `Project.md`: purpose, path, decisions, rules, lessons. `Brand.md` if the project works for a brand. |
| `40-Patterns/` | Solutions you reuse |
| `50-Playbook/` | The steps you usually follow in a new project |
| `60-Lessons/` | Lessons that hold for several projects |
| `90-Archive/` | Finished projects, old session cards, earlier versions of rules |
| `Session/` | Handover between sessions ([details](usage.md#where-work-is-tracked)) |

**Evidence:** every claim names its source: `(evidence: [[project-a]])`, `(stated)`, `(observed)`, `(inferred?)` or `(imported: …)`. A choice seen in two or more projects is a default; one seen once is only "tried". In team projects only your own commits count.

## System files

| Path | Purpose |
|---|---|
| `AGENTS.md` | The entry file every client reads: a short map and the rules that always apply |
| `guide/` | Details the map points to: saving to memory, working on projects, what each client can do |
| `CLAUDE.md` | Only points Claude Code to `AGENTS.md` |
| `.claude/skills/` | What it can do: `setup`, `project-analysis`, `new-project`, `brain`, `brain-audit`, `import-memory`, `update-devbrain` |
| `.claude/hooks/` | Load the summary, show rules, count messages, note an unclosed session |
| `.agents/skills/` | Pointers to the skills for other clients |
| `scripts/` | The commands below; settings in `config.mjs`, languages in `locales/` |
| `Templates/`, `tests/` | Page templates; tests |

## Commands

The assistant runs these for you, but you can too:

```sh
node scripts/doctor.mjs                                 # check the installation
node scripts/context.mjs                                # show the session-start summary
node scripts/project.mjs link <name> <absolute-path>    # give access to a project folder
node scripts/project.mjs unlink <name>                  # remove the access
node scripts/project.mjs status                         # git summary of active projects
node scripts/brief.mjs <name>                           # what the worker of a project reads first
node scripts/delegate.mjs report                        # work given to the Antigravity models (guide/Projects.md)
node scripts/audit.mjs                                  # mechanical checks of the memory
node scripts/cards.mjs archive                          # move old session cards to the archive
node scripts/init.mjs --lang <lang>                     # language of the vault: en, tr
node scripts/update.mjs --check                         # is there a new version
```

## Settings

Limits such as the size of the summary, the number of session cards, the 3-day shelf and the reminder window are in `scripts/config.mjs`, each with a comment. It is a system file: after editing it, commit the change so that updates can go on.

## Backing up

Everything in the folders above and `Session/` is git-ignored except each folder's `README.md`. So are `.claude/settings.local.json` (project paths) and `.claude/state/`.

To back up your memory, in this order:

1. Create your own **private** repository.
2. Point the clone at it: `git remote set-url origin <your-private-repo>`
3. Delete the "Personal content" block in `.gitignore`. From now on a push contains your profile.
