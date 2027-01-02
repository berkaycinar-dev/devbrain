**🌐 Dil:** [English](reference.md) | Türkçe · [← README](../README.tr.md)

# Başvuru

## Senin dosyaların

Açıp düzenleyebileceğin düz Markdown. Hafıza bunlardır, başka kopyası yoktur. Başlıkları koru; script'ler onları arar. Gezinmek için [Obsidian](https://obsidian.md) uygundur ama gerekmez.

| Klasör | İçerik |
|---|---|
| `00-Inbox/` | Ham fikirler; yeni not bir sonraki oturumun başında söylenir |
| `10-Me/` | Profil, çalışma tarzı, zevk, kurallar |
| `20-Stack/` | Tercih ettiğin teknolojiler ve nedenleri |
| `30-Projects/<ad>/` | `Project.md`: amaç, yol, kararlar, kurallar, dersler. Proje bir marka için çalışıyorsa `Brand.md`. |
| `40-Patterns/` | Tekrar kullandığın çözümler |
| `50-Playbook/` | Yeni projede genelde izlediğin adımlar |
| `60-Lessons/` | Birden çok projede geçerli dersler |
| `90-Archive/` | Biten projeler, eski oturum kartları, kuralların önceki hâlleri |
| `Session/` | Oturumlar arası devir ([ayrıntı](usage.tr.md#iş-nerede-izlenir)) |

**Kanıt:** her iddia kaynağını yazar: `(kanıt: [[proje-a]])`, `(beyan)`, `(gözlem)`, `(çıkarım?)` ya da `(aktarıldı: …)`. İki ya da daha çok projede görülen seçim varsayılandır; bir kez görülen yalnızca "denendi" sayılır. Ekip projelerinde yalnızca senin commit'lerin dikkate alınır.

## Sistem dosyaları

| Yol | Görevi |
|---|---|
| `AGENTS.md` | Her aracın okuduğu giriş dosyası: kısa bir harita ve her zaman geçerli kurallar; İngilizcedir |
| `guide/` | Haritanın gösterdiği ayrıntılar: hafızaya kayıt, projede çalışma, araçların yapabildikleri |
| `CLAUDE.md` | Yalnız Claude Code'u `AGENTS.md`'ye yönlendirir |
| `.claude/skills/` | Yapabildikleri: `setup`, `project-analysis`, `new-project`, `brain`, `brain-audit`, `import-memory`, `update-devbrain` |
| `.claude/hooks/` | Özeti yükler, kuralları gösterir, mesajları sayar, kapanmamış oturumu not eder |
| `.agents/skills/` | Başka istemciler için skill yönlendirmeleri |
| `scripts/` | Aşağıdaki komutlar; ayarlar `config.mjs`, diller `locales/` içinde |
| `Templates/`, `tests/` | Sayfa şablonları; testler |

## Komutlar

Bunları asistan senin yerine çalıştırır, istersen sen de çalıştırabilirsin:

```sh
node scripts/doctor.mjs                              # kurulumu kontrol et
node scripts/context.mjs                             # oturum başı özetini göster
node scripts/project.mjs link <ad> <mutlak-yol>      # proje klasörüne erişim ver
node scripts/project.mjs unlink <ad>                 # erişimi kaldır
node scripts/project.mjs status                      # aktif projelerin git özeti
node scripts/brief.mjs <ad>                          # proje çalışanının işe başlarken okuduğu özet
node scripts/delegate.mjs report                     # Antigravity modellerine verilen işler (guide/Projects.md)
node scripts/audit.mjs                               # hafızanın mekanik kontrolü
node scripts/cards.mjs archive                       # eski oturum kartlarını arşive taşı
node scripts/init.mjs --lang <dil>                   # vault dili: en, tr
node scripts/update.mjs --check                      # yeni sürüm var mı
```

Eski Türkçe komutlar (`bagla`, `ayir`, `durum`, `arsivle`, `temizle`, `--istemci`, `--kaldir`) çalışmaya devam eder.

## Ayarlar

Özetin boyutu, oturum kartı sayısı, 3 günlük raf ve hatırlatma aralığı gibi sınırlar `scripts/config.mjs` içinde, açıklamalarıyla durur. Bu bir sistem dosyasıdır: düzenlersen değişikliği commit'le ki güncellemeler sürebilsin.

## Yedekleme

Yukarıdaki klasörler ve `Session/`, içlerindeki `README.md` dışında git'e girmez. `.claude/settings.local.json` (proje yolları) ve `.claude/state/` da girmez.

Hafızanı yedeklemek için, bu sırayla:

1. Kendi **özel** reponu aç.
2. Klonu ona yönlendir: `git remote set-url origin <özel-repon>`
3. `.gitignore`'daki "Personal content" bloğunu sil. Bundan sonra push profilini de içerir.
