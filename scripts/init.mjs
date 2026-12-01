// Kişisel başlangıç dosyalarını oluşturur. Var olan dosyaya asla dokunmaz.
// Doğrudan: `node scripts/init.mjs`  ·  SessionStart hook'u da her oturumda çağırır.
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

const stack = (alan, satirlar) => `# ${alan}

Tercih edilen teknolojiler ve nedenleri. Her satır kanıtlı olmalı.
Durum: **varsayılan** (2+ projede) · **denendi** (1 projede) · **bırakıldı** (neden yazılır)

| Konu | Seçim | Durum | Neden | Kanıt |
|---|---|---|---|---|
${satirlar.map((s) => `| ${s} | | | | |`).join("\n")}
`;

export const STARTER = {
  "10-Ben/Profil.md": `---
durum: bos
---
# Profil

<!-- kurulum skill'i doldurur. "durum: bos" satırı kaldırılınca profil hazır sayılır. -->

## Kim
- Ad / hitap:
- Rol ve seviye:
- Odak alanları:
- Hedef (şu an neye doğru gidiyor):

## Tek paragrafta düşünme biçimi

## Güçlü yönler (kanıtlı)

## Gelişim alanları (kendi beyanı)
`,
  "10-Ben/Calisma-Tarzi.md": `# Çalışma Tarzı

Nasıl geliştiriyor? Her madde kanıtlı: \`(kanıt: [[proje]])\`, \`(beyan)\`, \`(gözlem)\`, \`(çıkarım?)\`

## Planlama ve başlangıç

## Git ve sürüm akışı
<!-- commit stili, branch adlandırma, PR alışkanlığı -->

## Test ve kalite

## Dokümantasyon

## Deploy ve operasyon

## AI / ajan kullanımı
`,
  "10-Ben/Zevk.md": `# Zevk

Neyi beğeniyor, neyi beğenmiyor? Arayüz, kod, ürün.

## Arayüz ve tasarım dili

## Kod estetiği
<!-- isimlendirme, dosya boyutu, soyutlama seviyesi -->

## Ürün yaklaşımı

## Sevmedikleri
`,
  "10-Ben/Kurallar.md": `# Kurallar

Kullanıcının düzeltmeleri ve açık tercihleri. Tarihli, tek satır. Her oturumda yüklenir, kısa tut.

## Genel

## Kod ve mimari

## Arayüz ve tasarım

## Süreç ve iletişim
`,
  "20-Stack/Frontend.md": stack("Frontend", ["Framework", "Build aracı", "Stil", "Routing", "State / veri", "UI bileşenleri", "Test", "Dil (JS/TS)"]),
  "20-Stack/Backend.md": stack("Backend", ["Dil / runtime", "Framework", "Doğrulama", "ORM / sorgu", "Auth", "Loglama", "API dokümanı", "Test"]),
  "20-Stack/Veri-ve-Altyapi.md": stack("Veri ve Altyapı", ["Veritabanı", "Cache / kuyruk", "Frontend hosting", "Backend hosting", "DB hosting", "CI", "Container", "Mail / dış servis"]),
  "20-Stack/Arac-ve-AI.md": stack("Araç ve AI", ["Editör", "AI asistanı", "Ajan kullanımı", "Lint / format", "API test aracı", "Tasarım aracı"]),
  "30-Projeler/_Index.md": `# Projeler

Her proje tek satır: \`- [[<slug>/Proje|Ad]] — tür · stack · durum · tarih\`

`,
  "40-Desenler/_Index.md": `# Desenler

Tekrar kullanılan çözümler. Tek satır: \`- [[<ad>]] — alan · ne çözer · kanıt projeler\`

`,
  "50-Playbook/Yeni-Proje.md": `# Yeni proje playbook'u

Kullanıcının geçmiş projelerinden çıkarılmış adım sırası. kurulum / proje-analiz skill'leri doldurur, kullanıcı düzelttikçe güncellenir.

## 0. Fikir ve kapsam

## 1. İskelet

## 2. Kalite altyapısı (lint, format, test, CI)

## 3. Çekirdek özellikler

## 4. Veri katmanı / backend

## 5. Deploy

## 6. Sağlamlaştırma (güvenlik, erişilebilirlik, performans)

## 7. Dokümantasyon ve sunum
`,
  "60-Dersler/Dersler.md": `# Dersler

\`- YYYY-MM-DD [proje]: ders — kaynak\`

`,
  "Oturum/Son-Oturum.md": `# Son Oturum

En yeni kart en üstte. Son 5 kart kalır, eskiler \`90-Arsiv/Oturumlar.md\`'ye.

<!-- KARTLAR -->
`,
  "Oturum/Acik-Konular.md": `# Açık Konular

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
