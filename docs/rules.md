**🌐 Language:** English | [Türkçe](rules.tr.md) · [← README](../README.md)

# Rules

When you say "always" or "from now on", it becomes a rule. A correction made in passing applies only to that piece of work; if the assistant is not sure, it asks when the session closes.

```
- 2026-03-09: No default exports — why: renames are easier to follow (stated)
```

## Where a rule goes

It goes to the narrowest place it fits. On conflict the higher row wins; what you ask for right now wins over all of them.

| Layer | Place | Applies to |
|---|---|---|
| Brand | `30-Projects/<name>/Brand.md` | Everything made for that brand |
| Project | `30-Projects/<name>/Project.md` → Rules | That project (the default) |
| Kind of work | `10-Me/rules/<Topic>.md` | For example design, code, commits |
| General | `10-Me/Rules.md` | Always |

## When rules are shown

Rules do not depend on the assistant remembering them. In Claude Code a hook does it:

- The first time a project or topic is touched in a session, the step stops once, the rules are shown, and the step is repeated. The same happens after a long conversation is compacted.
- When a background agent is started, the rules of its project are added to the prompt. If the prompt names no project, the agent does not start until it says `project: <name>` or `project: none`.

The hook sees file edits and terminal commands. It does not see what a script changes while it runs.

## Topic files

A file in `10-Me/rules/` says in its frontmatter when it applies. The assistant writes these for you; every key is optional.

```
---
trigger-files: .css .jsx
trigger-commands: git commit
banned-text: some text | another text
---
# Design

- 2026-03-09: Buttons have a visible border — why: easier to find (stated)
```

| Key | Meaning |
|---|---|
| `trigger-files` | Extensions of the edited file |
| `trigger-tools` | Tool names; a name ending in `__` covers every tool of that server. Tools other than editing, terminal and agents also need a hook matcher in `.claude/settings.local.json`. |
| `trigger-commands` | Terminal commands, separated by commas |
| `banned-text` | A command from `trigger-commands` that contains this is stopped every time |
| `section` | Show only this section of the file |

## Brands

Some projects work on behalf of a brand, for example a system that writes a company's posts. Give such a project `type: engine` and a one-page `Brand.md` ([template](../Templates/Brand.md)). The question there is what is right for the brand, not what you like, so the brand page comes before your own taste.

## How rules improve

- A rule you correct a second time is marked, and the assistant suggests an automatic check.
- If similar rules turn up in 3 projects, it asks once whether to make the rule general.
- A changed rule moves to `90-Archive/`; only what is valid stays where it is read.
- The audit lists rule sets that were not used for 60 days.
