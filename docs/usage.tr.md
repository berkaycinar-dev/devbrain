**🌐 Dil:** [English](usage.md) | Türkçe · [← README](../README.tr.md)

# Kullanım

## Oturum başı

Oturum başı özeti dosyalarından üretilir ve 5,9 KB ile sınırlıdır; gerisi gerektiğinde okunur. Bir bölümü:

```
=== YARIM KALAN İŞ ===
- 2026-03-09 17:40 · recipe-box · ana · görsel yükleme — kalınan: API bitti, form bağlanmadı — sonraki: formu bağla

=== Kurallar ===
[Genel]
- İki sayfa aynı state'i paylaşmadan state kütüphanesi ekleme

=== Son oturum (geçmiş) ===
## 2026-03-08 18:10 · recipe-box · arama
- Sonraki adım: görsel yükleme
```

Sıra: tarihli hatırlatmalar, süren iş, hafıza borcu, kurallar, profil, son oturum, açık konular, projeler. Bölüm içinde en yeni üstte durur.

## İş nerede izlenir

| `Session/` içindeki dosya | İçerik |
|---|---|
| `Checkpoint.md` | Şu an süren iş, iş başına tek satır. Oturum kesilirse (ör. kullanım limiti) sonraki oturum buradan başlar. |
| `Open-Topics.md` | Bekleyen kararlar ve dışarıdan beklenenler |
| `Reminders.md` | Günü belli şeyler: teslim tarihi, randevu |
| `Last-Session.md` | Son 5 oturum kartı |

- **Raf:** 3 gün dokunulmayan ya da tarihsiz iş ve konu özetten çıkar. Dosyada durur, sen sormadan hatırlatılmaz.
- **Hatırlatmalar** tarihine 3 gün kala görünür, tarih geçince düşer. Bunun dışında hiçbir şey kendiliğinden hatırlatılmaz.
- **Hafıza borcu:** iş yapılan bir oturum kart yazılmadan biterse sonraki oturum "HAFIZA BORCU" notuyla başlar; böylece hiçbir şey sessizce kaybolmaz.

## Arka plan ajanları

Önerilen varsayılanda çok adımlı proje işleri arka plan ajanına verilir, ana oturumda konuşmaya devam edebilirsin. Kurulum bunu sorar. Sonradan değiştirmek için "görevleri ana oturumda yap" de.

## Hafızayı denetlemek

"Beyni denetle" konuların, kuralların ve proje kayıtlarının hâlâ doğru olup olmadığına bakar: eskimiş konular, kırık bağlantılar, çelişen kurallar, iki kez düzelttiğin kural, birkaç projede benzer kurallar, hiç kullanılmayan kurallar. Onayın olmadan hiçbir şeyi değiştirmez.

## Başka bir yapay zekâdan gelmek

"ChatGPT'nin benim hakkımda bildiklerini aktar" de (Gemini, Claude ve diğerleri de aynı şekilde çalışır). O uygulamaya kopyalayacağın tek bir soru alırsın; cevabı buraya yapıştırır ya da dosya yolunu verirsin. devbrain hiçbir hesaba girmez.

Önce kısa bir liste görür, neyin kalacağını seçersin; ondan önce hiçbir şey yazılmaz. Yalnızca yazılım geliştirmeyle ilgili olanlar alınır: rol, hedefler, stack, çalışma tarzı, projeler, kararlar. Şifre, anahtar, kimlik ve kart numarası hiç yazılmaz. Aktarılan satırlar işaretlenir, ör. `(aktarıldı: ChatGPT, 2026-03-09)`, ve projelerinin gösterdiğinden zayıf sayılır.

## Güncelleme

"devbrain'i güncelle" de. Yenilikleri gösterir, günceller ve kurulumu kontrol eder. Elle yapmak istersen:

```sh
node scripts/update.mjs --check        # yenilikler
node scripts/update.mjs                # güncelle
node scripts/update.mjs --rollback     # önceki sürüme dön
node scripts/update.mjs --notify off   # günlük kontrolü kapat
```

- Notlarına dokunulmaz. Bir sistem dosyasını düzenlediysen güncelleme durur ve sen karar verene kadar hiçbir şeyi değiştirmez.
- `origin` kendi özel yedeğin olsa bile her zaman resmî depodan günceller. Kendi commit'lerin varsa güncelleme bir merge commit'i olarak eklenir.
- Oturum başında, en fazla günde bir kez, arka planda yeni sürüm olup olmadığına bakılır ve her sürüm bir kez söylenir. Bunun için GitHub'a yalnızca en yeni sürüm numarası sorulur, seninle ilgili hiçbir şey gönderilmez. Kendiliğinden güncellemez.
- [Her klasörden kullanım](#her-proje-klasöründen-kullanmak) kuruluysa, yeni skill getiren bir güncellemeden sonra `node scripts/global-install.mjs`'yi yeniden çalıştır.

## Her proje klasöründen kullanmak

Varsayılan olarak Claude devbrain klasöründe açılır. Hafızaya başka klasörlerden de erişmek için:

```sh
node scripts/global-install.mjs --dry       # neyin değişeceğini göster
node scripts/global-install.mjs             # kur ya da güncelle
node scripts/global-install.mjs --remove    # kaldır
```

`~/.claude/skills/` altına küçük yönlendirme dosyaları, `~/.claude/CLAUDE.md` içine işaretli bir blok yazar. Aynı adlı kendi skill'lerine ve blok dışındaki metne dokunulmaz. Hook'lar yalnızca devbrain klasöründe çalışır.

## Diğer yapay zekâ araçları (deneysel)

`AGENTS.md` her araç için tek talimat kaynağıdır; `CLAUDE.md` yalnız ona yönlendirir, `.agents/skills/` skill'lere yönlendirme içerir. Hook'lar yalnız Claude Code için kuruludur: başka bir araç oturum başında `node scripts/context.mjs` çalıştırır, kuralları kendisi açar. Codex'te başka klasörlerden erişim için: `node scripts/global-install.mjs --client codex`. Codex ile uçtan uca denenmemiştir.

## Diller

Kurulum hangi dili kullanacağını sorar. Sonradan "dili değiştir" demen yeter. Dosya başlıkları ve script mesajları İngilizce ve Türkçe olarak vardır; `node scripts/init.mjs --lang <dil>` yalnızca bunları değiştirir (düzenlediğin dosyalar olduğu gibi kalır). Başka bir dilde başlıklar İngilizce kalır, içerik senin dilinde yazılır. `lang:` satırı olmayan eski Türkçe vault'lar başlıklarından tanınır.

Yeni dil eklemek için `scripts/locales/en.mjs`'yi kopyala, değerleri çevir, `scripts/i18n.mjs`'ye kaydet ve `npm test` çalıştır.
