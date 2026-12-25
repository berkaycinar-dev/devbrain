---
name: new-project
description: Starts a new project in the folder the user names, with the stack, architecture and playbook learned from their past work, and links it to the brain. Triggers, in any language - "create a new folder at <path>", "start a new project in <path>", "let's start a new project", "turn this idea into a project", "build this in my style"; on its own - when a new repo or separate project folder is opened, even during another project's session (only the recording steps - 4.2, 4.3 and 5).
---

# New project

<!-- VAULT_ROOT -->
Vault root: three folders above this file (`.claude/skills/new-project/SKILL.md`). The paths below are relative to that root.

Model: the brain folder is the control center. Code lives **only in the project folder**; the brain holds `Project.md` (path, decisions, rules, lessons). The project folder cannot be inside the vault.

If the profile is empty (`status: empty` in `10-Me/Profile.md`), suggest `setup` first; if the user wants to go on anyway, use general good practice and record the decisions.

## 1. Target folder
- If the user gave a path, use it. If it is relative or short ("X on the desktop"), turn it into an absolute path and confirm it in one line.
- If no path was given, ask. Do not guess.
- If the folder exists and is not empty, stop, show what is in it and ask what to do. Never overwrite.
- Slug: the folder name in lower case with hyphens.

## 2. Read
`10-Me/Rules.md`, `10-Me/Workflow.md`, `10-Me/Taste.md`, `20-Stack/*`, `50-Playbook/New-Project.md`, related `40-Patterns/`. From `30-Projects/_Index.md` open the 1-2 projects closest in type; apply their Decisions and Lessons sections.

## 3. Proposal (short, before writing code)
- Stack: for each layer the default + its evidence project. Say openly when a default does not suit this project.
- Folder layout and the first 3-5 milestones (in playbook order).
- Ask only what is really unclear.

## 4. Build after approval
1. Create the folder, `git init -b main`.
2. Record it in the brain: `30-Projects/<slug>/Project.md` from `Templates/Project.md` (`status: active`, `path: <absolute path>`, first decisions; headings in the vault's language), a line in `_Index.md`. If the project will work on behalf of a brand, write `type: engine` and make a `Brand.md` of at most 1 page from `Templates/Brand.md`; do not invent what you don't know, put it under "Unknown".
3. Link it: `node scripts/project.mjs link <slug> <path>` → the folder enters Claude's access list (`.claude/settings.local.json`). It is certain to apply from the next session; if permission is asked for in this one, the user approves.
4. Build the scaffold in playbook order: scaffold → lint/format/tests → first feature. README language and form follow the user's Rules and Workflow. First commit in the user's commit style.
5. Run setup commands (`npm create`, `npm install`) in the project folder; use absolute paths or `git -C <path>`.

## 5. Afterwards
- If the project became public, apply the public-project steps in the user's `Rules.md` (e.g. adding it to a portfolio) in the same session.
- If the user departs from the proposal, ask why; record it in `Rules.md` or `20-Stack/`.
- When the session closes, the closing steps of the `brain` skill (project slug on the card).
