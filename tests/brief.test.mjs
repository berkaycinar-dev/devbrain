import assert from "node:assert/strict";
import { test } from "node:test";
import { brief } from "../scripts/brief.mjs";
import "./helpers.mjs"; // answers in English

const ps = [
  { slug: "alpha", paths: ["C:/x/alpha"] },
  { slug: "beta", paths: ["C:/x/beta"] },
];
const code = { text: "### Code (c.md)\n- commit rule" };
const opt = {
  ps,
  rulesOf: (s) => `### ${s} rules\n- keep ${s}`,
  topics: ({ command }) => (command ? [code] : [code, { text: "### Design (d.md)\n- long design rule" }]),
};

test("the brief holds only the worker's own project", () => {
  const b = brief("alpha", opt);
  assert.match(b, /C:\/x\/alpha/);
  assert.match(b, /keep alpha/);
  assert.match(b, /commit rule/);
  assert.doesNotMatch(b, /beta/);
});

test("design rules are pointed to, not printed", () => {
  const b = brief("alpha", opt);
  assert.match(b, /Design \(d\.md\)/);
  assert.doesNotMatch(b, /long design rule/);
});

test("the worker gets the safety rules and the banned commit texts", () => {
  const b = brief("alpha", { ...opt, triggers: { banned: ["Sent-By: Bot"], files: [] } });
  assert.match(b, /Not without asking/);
  assert.match(b, /Sent-By: Bot/);
});

test("rules for another file type are pointed to as well", () => {
  const topics = ({ path }) => (path === "x.py" ? [{ text: "### Python (p.md)\n- a" }] : []);
  assert.match(brief("alpha", { ...opt, topics, triggers: { banned: [], files: [".py"] } }), /Python \(p\.md\)/);
});

test("an unknown project is an error", () => {
  assert.throws(() => brief("gamma", opt), /gamma/);
});
