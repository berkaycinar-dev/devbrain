// Checks what devbrain needs before the first session. Writes nothing.
//   node scripts/doctor.mjs
// Exit code 1 if something required is missing. The syntax up to the version check is kept plain on purpose:
// an old Node must be able to parse this file and print the message instead of a stack trace.
import { execFileSync } from "node:child_process";
import { accessSync, constants, existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const MIN_NODE = 18;

function version(cmd, args) {
  // npm installs CLIs as .cmd files on Windows; those need a shell. The commands are fixed, no user input.
  try {
    return execFileSync(cmd, args, { encoding: "utf8", timeout: 10000, stdio: ["ignore", "pipe", "ignore"], shell: process.platform === "win32" }).trim().split("\n")[0];
  } catch (e) {
    return null;
  }
}

if (Number(process.versions.node.split(".")[0]) < MIN_NODE) {
  console.log("✗ Node.js " + process.versions.node + " is too old: version " + MIN_NODE + " or newer is needed (https://nodejs.org).");
  process.exit(1);
}

const { ROOT, RE, msg } = await import("./i18n.mjs");
const m = msg();
const d = m.doctor;
let failed = false;
const ok = (text) => console.log("✓ " + text);
const bad = (text) => {
  failed = true;
  console.log("✗ " + text);
};
const note = (text) => console.log("- " + text);
const read = (rel) => {
  try {
    return readFileSync(join(ROOT, rel), "utf8");
  } catch {
    return null;
  }
};

console.log(d.title + "\n");
ok("Node.js " + process.versions.node);

const git = version("git", ["--version"]);
if (git) ok(`${d.gitOk} ${git.replace("git version ", "")}`);
else bad(d.gitMissing);

try {
  accessSync(ROOT, constants.W_OK);
  ok(d.writable);
} catch {
  bad(d.notWritable);
}

let hooks = null;
try {
  hooks = JSON.parse(read(".claude/settings.json")).hooks;
} catch {
  /* reported below */
}
if (hooks?.SessionStart) ok(d.settingsOk);
else bad(d.settingsBad);

const local = read(".claude/settings.local.json");
if (local !== null) {
  try {
    const gone = (JSON.parse(local).permissions?.additionalDirectories ?? []).filter((p) => !existsSync(p));
    if (gone.length) note(d.localGone(gone));
  } catch {
    bad(d.localBad);
  }
}

// Not required: the desktop app and IDE extensions work without a command on the PATH.
const clients = ["claude", "codex"].filter((c) => version(c, ["--version"]));
if (clients.length) ok(d.clientOk(clients.join(", ")));
else note(d.clientMissing);

if (process.env.GITHUB_TOKEN || version("gh", ["auth", "token"])) ok(d.ghOk);
else note(d.ghMissing);

const profile = read("10-Me/Profile.md");
const ready = profile !== null && !RE.empty.test(profile);
note(d.lang(m.name));
note(ready ? d.profileReady : d.profileEmpty);

console.log("\n" + (failed ? d.nextFix : ready ? d.nextReady : d.nextSetup));
process.exit(failed ? 1 : 0);
