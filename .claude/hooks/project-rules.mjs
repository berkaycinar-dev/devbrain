// PreToolUse hook: rules should not depend on being remembered.
//   Starting an agent  the rules of the project named in the prompt (for an engine also the brand page) are appended to it;
//                      if no project is named the agent does not start and `project: <slug>` or `project: none` is asked for.
//   Banned text        the banned-text of a topic file (e.g. an AI signature in a commit) is stopped every time.
//   Every tool         if the rules of the project or topic (design, code, commit…) have not been shown in this session,
//                      the call stops once and the rules are given as the reason; the same call passes when repeated.
//   Handing over       if the user hands work to Antigravity (10-Me/delegate.json), a general agent starts only with "claude: <reason>".
// The tools it runs for are in the settings.json matcher; add personal ones in settings.local.json.
// On an error it stays silent and does not block the work.
import { enabled, needsReason, settings } from "../../scripts/delegate.mjs";
import { msg } from "../../scripts/i18n.mjs";
import { projects } from "../../scripts/project.mjs";
import { projectOfPath, projectRules, projectsInText, projectsOfCommand, saysNoProject, topicsFor } from "../../scripts/rules.mjs";
import { hookInput, readSession, recordRuleUse, writeSession } from "./lib.mjs";

const READ_ONLY_AGENTS = new Set(["web-fetch", "Explore", "claude-code-guide", "statusline-setup"]);
const emit = (o) => process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: "PreToolUse", ...o } }));
const deny = (reason) => emit({ permissionDecision: "deny", permissionDecisionReason: reason });

try {
  const { session_id, agent_id, cwd, tool_name = "", tool_input = {} } = hookInput();
  const key = `rules-${session_id}`;
  const seen = readSession(key) ?? {};
  const mark = (who, ids) => {
    writeSession(key, { ...seen, [who]: [...new Set([...(seen[who] ?? []), ...ids])] });
    recordRuleUse(ids);
  };
  // A sub-agent does not say which prompt it was started with, so it is trusted only with rules that every agent of the session got.
  const markAgents = (ids) => {
    writeSession(key, { ...seen, agents: seen.agents ? seen.agents.filter((x) => ids.includes(x)) : ids });
    if (ids.length) recordRuleUse(ids);
  };
  const isAgent = tool_name === "Agent" || tool_name === "Task";

  let handOver = "";
  try {
    if (isAgent && enabled() && needsReason(tool_input.subagent_type, tool_input.prompt)) handOver = msg().hooks.delegateFirst(settings().first.join(", "));
  } catch {
    /* a broken settings file must not switch the rules off */
  }

  if (!(isAgent && READ_ONLY_AGENTS.has(tool_input.subagent_type))) {
    const t = msg().hooks;
    const who = agent_id || "main";
    const known = new Set([...(seen[who] ?? []), ...(agent_id ? (seen.agents ?? []) : [])]);
    const path = tool_input.file_path ?? tool_input.notebook_path ?? "";
    const command = tool_input.command ?? "";
    const slugs = path ? [projectOfPath(path)].filter(Boolean) : command ? projectsOfCommand(command, cwd) : [];
    const topics = topicsFor({ tool: tool_name, path, command });
    const banned = topics.find((r) => r.banned)?.banned;
    const due = [...slugs.map((s) => ({ id: s, text: projectRules(s) })), ...topics].filter((r) => r.text && !known.has(r.id));
    const prompt = isAgent ? tool_input.prompt : "";
    const named = prompt ? projectsInText(prompt) : [];
    const unnamed = prompt && !named.length && !saysNoProject(prompt) && projects().some((p) => projectRules(p.slug));

    if (banned) {
      deny(t.banned(banned));
    } else if (due.length) {
      mark(who, due.map((r) => r.id));
      deny([t.rulesFirst, ...due.map((r) => r.text), t.precedence, ...(unnamed ? [t.askProject] : []), ...(handOver ? [handOver] : [])].join("\n\n"));
    } else if (unnamed || handOver) {
      deny([unnamed && t.askProject, handOver].filter(Boolean).join("\n\n"));
    } else if (prompt) {
      const found = named.map((s) => ({ id: s, text: projectRules(s) })).filter((r) => r.text);
      markAgents(found.map((r) => r.id));
      if (found.length) {
        const add = `\n\n---\n${t.agentRules} ${t.precedence}\n\n${found.map((r) => r.text).join("\n\n")}`;
        emit({ updatedInput: { ...tool_input, prompt: prompt + add } });
      }
    }
  } else if (handOver) {
    deny(handOver);
  }
} catch {
  /* stay silent */
}
