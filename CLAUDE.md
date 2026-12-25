@AGENTS.md

# Claude Code addendum

The core instructions are in `AGENTS.md` above (client-neutral). This part only describes mechanisms specific to Claude Code; the section "Clients other than Claude Code" in `AGENTS.md` does not apply here.

## Hooks

Hook messages appear in the vault's language; the English forms are used here.

- **SessionStart** adds the session summary to the context; do not run `node scripts/context.mjs` by hand.
- **Rules (PreToolUse):** the first time a project or topic is touched, the call stops once and the rules for that work are shown. This is not an error: check that the work follows them and repeat the same call. Project rules (for an engine also the brand page) are added to agent prompts automatically; do not copy them by hand. File changes made inside a script you run are not visible to the hook; open the rules yourself in that case.
- **Dates (UserPromptSubmit):** if a session stays open for days, upcoming dates arrive once a day.
- **Memory debt (SessionEnd):** if a session of 5+ messages in which work was done ends without a card, the next one starts with "MEMORY DEBT". Pure chat and research do not count.

## Background agents

The recommended default; it is asked during `setup` and the answer is written to `10-Me/Rules.md`. Unless a rule there says otherwise, this applies.

- **Hand over:** multi-step project work goes to a background agent (Agent, `run_in_background`); the main session stays free for conversation. When starting one, add a line to `Session/Checkpoint.md` and put this in the prompt: "at important steps update your own line in `<vault>/Session/Checkpoint.md` (one line, at most 300 characters)" (`<vault>` = absolute path of this folder).
- **Stays in the main session:** short questions, memory files, coordination.
- **While it runs:** give the status in one line, only when asked, when a decision is needed or when the work is done. When you send the agent new work (SendMessage), update its Checkpoint line too.
- **When it finishes:** verify the result, pass it on briefly, delete the Checkpoint line.
