import assert from "node:assert/strict";
import { test } from "node:test";
import { brokenLinks, isStale, parseOpenTopics, ruleFindings, topicStatus } from "../scripts/audit.mjs";
import { makeVault } from "./helpers.mjs";

const doc = (lines) => `# Açık Konular\n\n## Açık\n${lines.join("\n")}\n\n## Kapanan\n- 2020-01-01 · x: kapandı\n`;

test("açık konular: iç içe ve çoklu proje etiketleri", () => {
  const ts = parseOpenTopics(
    doc([
      "- 2026-01-01 · web/admin: alt proje — sonraki: a",
      "- 2026-01-01 · devbrain + my-app: iki proje — sonraki: b",
      "- 2026-01-01 · genel: genel konu — sonraki: c",
      "- tarihsiz · my-app: d",
    ])
  );
  assert.equal(ts.length, 4);
  assert.equal(ts[0].project, "web/admin");
  assert.equal(ts[0].slug, "web");
  assert.equal(ts[1].slug, "devbrain");
  assert.equal(ts[2].slug, null);
  assert.equal(ts[3].date, null);
});

test("açık konular: boş, bozuk ya da bölümsüz dosya güvenle boş döner", () => {
  assert.deepEqual(parseOpenTopics(null), []);
  assert.deepEqual(parseOpenTopics(""), []);
  assert.deepEqual(parseOpenTopics("çöp\n\x00\n- madde ama başlık yok"), []);
  assert.deepEqual(parseOpenTopics("# Açık Konular\n\n## Açık\n\n## Kapanan\n"), []);
  assert.equal(parseOpenTopics("## Açık\r\n- 2026-01-01 · a: b\r\n").length, 1);
});

test("durum etiketi ve geriye uyumlu 'hatırlatma yapma' çıkarımı", () => {
  assert.equal(topicStatus("x — sonraki: y [yanit]").status, "yanit");
  assert.equal(topicStatus("x [hatırlatma-yok]").status, "hatirlatma-yok");
  assert.equal(topicStatus("x — sonraki: kullanıcı söyleyince; hatırlatma yapma.").status, "hatirlatma-yok");
  assert.equal(topicStatus("x [bilinmeyen]").status, "bekliyor");
  const [silent, open] = parseOpenTopics(doc(["- 2020-01-01 · a: eski [hatirlatma-yok]", "- 2020-01-01 · a: eski ve açık"]));
  assert.equal(isStale(silent, 7), false);
  assert.equal(isStale(open, 7), true);
});

test("kural sözleşmesi: uzun satır ayrıntıya bağlanmalı, bağlantı başlığa çıkmalı", () => {
  const long = "x ".repeat(200);
  const rules = [
    "- 2026-01-01: kısa kural — neden: çünkü",
    `- 2026-01-01: ${long} — neden: uzun`,
    `- 2026-01-01: kısa (ayrıntı: Rules-Detail.md#var) — neden: ${long}`,
    "- 2026-01-01: kısa (ayrıntı: Rules-Detail.md#yok) — neden: kırık",
    "- tarihsiz kural",
  ].join("\n");
  const f = ruleFindings(rules, "# Ayrıntı\n\n## var\nmetin\n");
  const issues = f.map((x) => x.issues.join(","));
  assert.equal(f.length, 3);
  assert.match(issues[0], /taşınmalı/);
  assert.match(issues[1], /ayrıntı başlığı yok: #yok/);
  assert.match(issues[2], /tarih yok/);
});

test("kırık bağlantı taraması kök dosyaları, Templates ve skill'leri kapsar", () => {
  const root = makeVault({
    "AGENTS.md": "bkz [[yok-agents]]",
    "Templates/Project.md": "[[yok-template]] [[<slug>/Project]]",
    ".claude/skills/a/SKILL.md": "[[var]] `[[kod-icinde]]`",
    "10-Me/var.md": "",
  });
  const links = brokenLinks(root).map((l) => l.link).sort();
  assert.deepEqual(links, ["yok-agents", "yok-template"]);
});
