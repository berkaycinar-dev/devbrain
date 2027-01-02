// What a project worker reads before starting: only its own project, nothing about the coordinator.
//   node scripts/brief.mjs <slug>
// The worker is a separate session opened in the project folder (guide/Projects.md); the hooks of the vault do not run there,
// so it runs this once and gets the paths, the rules and lessons of the project, and the rules for code and commits.
import { fileURLToPath } from "node:url";
import { ROOT, msg } from "./i18n.mjs";
import { projects } from "./project.mjs";
import { projectRules, topicTriggers, topicsFor } from "./rules.mjs";

export function brief(slug, { ps = projects(), rulesOf = projectRules, topics = topicsFor, triggers = topicTriggers() } = {}) {
  const p = ps.find((x) => x.slug === slug);
  if (!p) throw new Error(msg().cli.projectNotFound(slug));
  const t = msg().hooks;
  const work = topics({ command: "git commit" }).map((r) => r.text).filter(Boolean);
  const byFile = [".css", ...triggers.files].flatMap((ext) => topics({ path: `x${ext}` })).map((r) => r.text);
  const design = [...new Set(byFile)].filter((x) => x && !work.includes(x)).map((x) => x.split("\n", 1)[0].replace(/^#+ /, ""));
  return [
    t.workerIntro(slug, ROOT.replace(/\\/g, "/")),
    p.paths.map((x) => `- ${x}`).join("\n"),
    t.workerSafety,
    triggers.banned.length ? t.workerBanned(triggers.banned) : "",
    rulesOf(slug),
    ...work,
    design.length ? `${t.workerDesign}\n${design.map((d) => `- ${d}`).join("\n")}` : "",
    t.precedence,
    t.workerReport,
  ].filter(Boolean).join("\n\n");
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  try {
    console.log(brief(process.argv[2]));
  } catch (e) {
    console.error(`${msg().cli.error}: ${e.message}`);
    process.exit(1);
  }
}
