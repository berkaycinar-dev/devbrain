// Kişisel başlangıç dosyalarını oluşturur. Var olan dosyaya asla dokunmaz.
// Doğrudan: `node scripts/init.mjs`  ·  SessionStart hook'u da her oturumda çağırır.
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

// DEVBRAIN_ROOT yalnızca testler içindir (geçici fixture vault); normalde script klasörünün bir üstü.
export const ROOT = process.env.DEVBRAIN_ROOT ? resolve(process.env.DEVBRAIN_ROOT) : join(dirname(fileURLToPath(import.meta.url)), "..");

const stack = (alan, satirlar) => `# ${alan}

Tercih edilen teknolojiler ve nedenleri. Her satır kanıtlı olmalı.
Durum: **varsayılan** (2+ projede) · **denendi** (1 projede) · **bırakıldı** (neden yazılır)

| Konu | Seçim | Durum | Neden | Kanıt |
|---|---|---|---|---|
${satirlar.map((s) => `| ${s} | | | | |`).join("\n")}
`;

export const STARTER = {
  "10-Me/Profile.md": `---
durum: bos
---
# Profil

<!-- setup skill'i doldurur. "durum: bos" satırı kaldırılınca profil hazır sayılır. -->

## Kim
- Ad / hitap:
- Rol ve seviye:
- Odak alanları:
- Hedef (şu an neye doğru gidiyor):
- Dil (yanıt dili):

## Tek paragrafta düşünme biçimi

## Güçlü yönler (kanıtlı)

## Gelişim alanları (kendi beyanı)
`,
  "10-Me/Workflow.md": `# Çalışma Tarzı

Nasıl geliştiriyor? Her madde kanıtlı: \`(kanıt: [[proje]])\`, \`(beyan)\`, \`(gözlem)\`, \`(çıkarım?)\`

## Planlama ve başlangıç

## Git ve sürüm akışı
<!-- commit stili, branch adlandırma, PR alışkanlığı -->

## Test ve kalite

## Dokümantasyon

## Deploy ve operasyon

## AI / ajan kullanımı
`,
  "10-Me/Taste.md": `# Zevk

Neyi beğeniyor, neyi beğenmiyor? Arayüz, kod, ürün.

## Arayüz ve tasarım dili

## Kod estetiği
<!-- isimlendirme, dosya boyutu, soyutlama seviyesi -->

## Ürün yaklaşımı

## Sevmedikleri
`,
  "10-Me/Rules.md": `# Kurallar

Kullanıcının düzeltmeleri ve açık tercihleri. Biçim: \`- YYYY-MM-DD: <kural> — neden: <tek cümle>\`. Her oturumda kısaltılarak yüklenir; satır en fazla 300 karakter, ayrıntı \`Rules-Detail.md\`'ye, burada \`(ayrıntı: Rules-Detail.md#başlık)\` kalır. Tek projeye ait kural o \`Project.md\` → \`## Kurallar\`'a.

## Genel

## Kod ve mimari

## Arayüz ve tasarım

## Süreç ve iletişim
`,
  "10-Me/Rules-Detail.md": `# Kural ayrıntıları

\`Rules.md\`'deki kısa kuralların ayrıntısı. Her oturumda yüklenmez; ilgili iş başlarken açılır. Başlıklar \`Rules.md\`'deki \`(ayrıntı: Rules-Detail.md#başlık)\` işaretçileriyle eşleşir.
`,
  "20-Stack/Frontend.md": stack("Frontend", ["Framework", "Build aracı", "Stil", "Routing", "State / veri", "UI bileşenleri", "Test", "Dil (JS/TS)"]),
  "20-Stack/Backend.md": stack("Backend", ["Dil / runtime", "Framework", "Doğrulama", "ORM / sorgu", "Auth", "Loglama", "API dokümanı", "Test"]),
  "20-Stack/Data-and-Infra.md": stack("Veri ve Altyapı", ["Veritabanı", "Cache / kuyruk", "Frontend hosting", "Backend hosting", "DB hosting", "CI", "Container", "Mail / dış servis"]),
  "20-Stack/Tools-and-AI.md": stack("Araç ve AI", ["Editör", "AI asistanı", "Ajan kullanımı", "Lint / format", "API test aracı", "Tasarım aracı"]),
  "30-Projects/_Index.md": `# Projeler

Her proje tek satır: \`- [[<slug>/Project|Ad]] — tür · stack · durum · tarih\`

`,
  "40-Patterns/_Index.md": `# Desenler

Tekrar kullanılan çözümler. Tek satır: \`- [[<ad>]] — alan · ne çözer · kanıt projeler\`

`,
  "50-Playbook/New-Project.md": `# Yeni proje playbook'u

Kullanıcının geçmiş projelerinden çıkarılmış adım sırası. setup / project-analysis skill'leri doldurur, kullanıcı düzelttikçe güncellenir.

## 0. Fikir ve kapsam

## 1. İskelet

## 2. Kalite altyapısı (lint, format, test, CI)

## 3. Çekirdek özellikler

## 4. Veri katmanı / backend

## 5. Deploy

## 6. Sağlamlaştırma (güvenlik, erişilebilirlik, performans)

## 7. Dokümantasyon ve sunum
`,
  "60-Lessons/Lessons.md": `# Dersler

\`- YYYY-MM-DD [proje]: ders — kaynak\`

`,
  "Session/Last-Session.md": `# Son Oturum

Geçmiş özeti: ne yapıldı. En yeni kart en üstte, kart en fazla ~1000 karakter. Son 5 kart kalır; fazlası \`node scripts/cards.mjs arsivle\` ile \`90-Archive/Sessions.md\`'ye.

<!-- KARTLAR -->
`,
  "Session/Checkpoint.md": `# Checkpoint

Şu an süren işler; en güncel kaynak budur (son kart ve açık konulardan üstün). Limit dolarsa ya da oturum kesilirse sonraki oturum bunu "YARIM KALAN İŞ" olarak gösterir.
Biçim: \`- YYYY-MM-DD HH:MM · <proje> · <ana|ajan:ad> · <iş> — kalınan: <nerede> — sonraki: <adım>\`
Satır en fazla ~300 karakter (hook fazlasını keser); ayrıntı Project.md'ye. Görev/ajan başlarken satır ekle, ilerledikçe güncelle, bitince sil. Oturum kartı yazılınca liste boşalır.

<!-- İŞLER -->
`,
  "Session/Open-Topics.md": `# Açık Konular

Yalnızca bekleyen kararlar ve dış bağımlılıklar; yapılacak iş listesi görev aracında (varsa), süren iş Checkpoint'te.
Biçim: \`- YYYY-MM-DD · <proje|genel>: <konu> — sonraki: <adım> [durum]\`. Durum isteğe bağlı: \`bekliyor\` (varsayılan), \`yanit\` (yanıt bekleniyor), \`hatirlatma-yok\` (kullanıcı açacak; oturum başında gösterilmez). Tarih, son güncelleme günü. Biten konu Kapanan'a tek satırla.

## Açık

## Kapanan
`,
};

export function ensureStarter() {
  const created = [];
  for (const [rel, body] of Object.entries(STARTER)) {
    const p = join(ROOT, rel);
    if (existsSync(p)) continue;
    mkdirSync(dirname(p), { recursive: true });
    writeFileSync(p, body, "utf8");
    created.push(rel);
  }
  return created;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const c = ensureStarter();
  console.log(c.length ? `Oluşturuldu:\n- ${c.join("\n- ")}` : "Her şey zaten yerinde.");
}
