import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { CHECKPOINT_LINE_MAX, CONTEXT_BUDGET_BYTES } from "../scripts/config.mjs";
import { fitSections, short } from "../scripts/context.mjs";
import { REPO, bytes, denseVault, makeVault, run } from "./helpers.mjs";

const sec = (title, n, len, extra = {}) => ({
  title,
  path: `${title}.md`,
  lines: Array.from({ length: n }, (_, i) => `- ${title} ${i} ` + "ğ".repeat(len)),
  ...extra,
});

test("short: kelime sınırında keser, kısa metne dokunmaz", () => {
  assert.equal(short("kısa", 10), "kısa");
  const s = short("bir iki üç dört beş altı yedi", 12);
  assert.ok(s.length <= 12 && s.endsWith("…"));
});

test("fitSections: toplam UTF-8 byte bütçeyi aşmaz", () => {
  for (const budget of [800, 2000, 5500]) {
    const r = fitSections("# başlık\n", [sec("A", 30, 200), sec("B", 40, 150, { levels: [100, 60] }), sec("C", 10, 50)], budget);
    assert.ok(r.bytes <= budget, `${r.bytes} > ${budget}`);
    assert.equal(r.bytes, bytes(r.text));
  }
});

test("fitSections: öncelik sırası korunur, kısalan bölüm sonda yazılır", () => {
  const r = fitSections("# h\n", [sec("Önce", 5, 40), sec("Sonra", 200, 100)], 2000);
  assert.ok(r.text.includes("Önce 4"), "yüksek öncelikli bölüm tam kalmalı");
  assert.match(r.text, /satır daha, tamamı: Sonra\.md/);
  assert.match(r.text, /Kısalan: Sonra:/);
});

test("fitSections: sığmayan bölüm başlık + dosya yolu olarak kalır", () => {
  const r = fitSections("# h\n", [sec("Büyük", 50, 300, { tail: ["x".repeat(900)] }), sec("Küçük", 1, 5)], 1200);
  assert.match(r.text, /=== Büyük ===\n\(bütçe dışı kaldı; tamamı: Büyük\.md\)/);
  assert.ok(r.text.includes("Küçük 0"));
});

test("hook: yoğun bellekle çıktı geçerli JSON ve bütçe içinde", () => {
  const root = denseVault();
  const r = run(".claude/hooks/session-start.mjs", { root, input: JSON.stringify({ session_id: "t1", source: "startup", cwd: root }) });
  assert.equal(r.code, 0, r.stderr);
  const ctx = JSON.parse(r.stdout).hookSpecificOutput.additionalContext;
  assert.ok(bytes(ctx) <= CONTEXT_BUDGET_BYTES, `${bytes(ctx)} B`);
  // YARIM KALAN İŞ en üstte, satırlar kırpılmış ve kırpıldığı söylenmiş
  assert.ok(ctx.indexOf("=== YARIM KALAN İŞ ===") < ctx.indexOf("=== Kurallar ==="));
  const cpLines = ctx.split("\n").filter((l) => l.startsWith("- 2026-01-01 10:0"));
  assert.ok(cpLines.length > 0);
  for (const l of cpLines) assert.ok(l.length <= CHECKPOINT_LINE_MAX + 1, `${l.length}`);
  assert.match(ctx, /karakterde kırpıldı/);
  assert.match(ctx, /Bağlam bütçesi \d+ B\. Kısalan:/);
});

test("hook: hatirlatma-yok konu gösterilmez, sayısı söylenir", () => {
  const root = makeVault({
    "10-Me/Profile.md": "# Profil\n- Ad / hitap: T\n",
    "Session/Open-Topics.md": "## Açık\n- 2026-01-01 · a: görünür — sonraki: x\n- 2026-01-01 · a: sessiz konu [hatirlatma-yok]\n",
  });
  const ctx = JSON.parse(run(".claude/hooks/session-start.mjs", { root, input: "{}" }).stdout).hookSpecificOutput.additionalContext;
  assert.ok(ctx.includes("görünür") && !ctx.includes("sessiz konu"));
  assert.match(ctx, /1 konu hatırlatma-yok, gösterilmedi/);
});

test("hook: profil boşsa kurulum bölümü", () => {
  const root = makeVault({ "10-Me/Profile.md": "---\ndurum: bos\n---\n# Profil\n" });
  const r = run(".claude/hooks/session-start.mjs", { root, input: "{}" });
  const ctx = JSON.parse(r.stdout).hookSpecificOutput.additionalContext;
  assert.match(ctx, /=== KURULUM GEREKLİ ===/);
});

test("context.mjs CLI: hook'suz istemci aynı özeti alır", () => {
  const root = denseVault();
  const r = run("scripts/context.mjs", { root, args: ["--stats"] });
  assert.equal(r.code, 0, r.stderr);
  assert.ok(bytes(r.stdout) <= CONTEXT_BUDGET_BYTES);
  assert.match(r.stderr, /B \/ \d+ B/);
});

// Gerçek kişisel bellekle ölçüm (varsa). Salt okunur: CLI borç ve limit işaretlerini silmez.
test("gerçek vault (varsa) bütçe içinde", { skip: !existsSync(join(REPO, "10-Me", "Rules.md")) }, () => {
  const r = run("scripts/context.mjs", { args: ["--stats"] });
  assert.equal(r.code, 0, r.stderr);
  assert.ok(bytes(r.stdout) <= CONTEXT_BUDGET_BYTES, `${bytes(r.stdout)} B`);
});
