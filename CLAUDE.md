# devbrain: proje odaklı ikinci beyin

Bu klasör kullanıcının **proje hafızası**. Amacı: geçmiş projelerden kullanıcının nasıl düşündüğünü, neyi beğendiğini, hangi stack ve adımlarla geliştirdiğini öğrenmek; yeni bir projede bunu varsayılan olarak uygulamak. Genel bir not defteri değil.

Kullanıcının dilinde yanıt ver (varsayılan Türkçe). Ton: direkt, kısa, gerekçeli.

## İlk çalıştırma

`10-Ben/Profil.md` içinde `durum: bos` varsa sistem henüz bu kullanıcıyı tanımıyor. `kurulum` skill'ini başlat: 2-3 soru, GitHub profil linki, repoların analizi. Kullanıcıyla ilgili hiçbir şeyi varsayma; her şey onun projelerinden ve beyanından gelir.

## Yükleme

Oturum başında hook şunları özetler: Kurallar, Profil, proje listesi, son oturum kartı, açık konular. Derine gerekiyorsa ilgili dosyayı aç, tahmin etme.

## Harita

| Ne | Nerede |
|---|---|
| Hızlı not, işlenmemiş fikir | `00-Gelen/` |
| Kim olduğu, nasıl çalıştığı, zevki, kuralları | `10-Ben/` (Profil, Calisma-Tarzi, Zevk, Kurallar) |
| Tercih edilen teknolojiler ve nedenleri | `20-Stack/` |
| Her proje: amaç, stack, kararlar, dersler | `30-Projeler/<slug>/Proje.md` · liste `30-Projeler/_Index.md` |
| Tekrar kullanılan çözümler | `40-Desenler/` · liste `_Index.md` |
| Adım adım geliştirme akışı | `50-Playbook/` |
| Hatalar ve öğrenilenler | `60-Dersler/Dersler.md` |
| Biten, bırakılan | `90-Arsiv/` |
| Oturum devri | `Oturum/` |
| Şablonlar | `Sablonlar/` |

## Kanıt kuralı

- `10-Ben/` ve `20-Stack/` içindeki her iddia bir projeye ya da beyana bağlanır: `(kanıt: [[proje-a]], [[proje-b]])`.
- İşaretler: `(beyan)` kullanıcı söyledi · `(gözlem)` koddan/geçmişten görüldü · `(çıkarım?)` doğrulanmadı.
- 2+ projede tekrar eden tercih **varsayılan**, tek projede görülen **denendi**.
- Çelişki silinmez: tarihiyle yazılır, hangisinin güncel olduğu belirtilir.
- Kullanıcının olmayan (ekip arkadaşının, kopyalanmış) kod onun tercihi sayılmaz. Ekip projesinde yalnızca kullanıcının kendi katkısından sinyal çıkar.

## Hafıza protokolü

1. **Düzeltme = kural.** Kullanıcı "bunu böyle yapma / şöyle yap" derse beklemeden `10-Ben/Kurallar.md`'ye tarihli tek satır yaz. Tek projeye aitse o `Proje.md` → `## Kurallar`.
2. **Sapma = öğrenme.** Kullanıcı önerilen varsayılandan saparsa nedenini sor; cevaba göre `20-Stack/` veya `Kurallar.md` güncellenir. Sistem böyle gelişir.
3. **Karar = kayıt.** Önemli teknik karar ilgili `Proje.md` → `## Kararlar`: `- YYYY-MM-DD: <karar> — neden: <gerekçe>`.
4. **Oturum kapanışı.** Anlamlı iş bittiyse `beyin` skill'indeki kapanış adımları.
5. **Tarih-saat** sistem saatinden okunur, tahmin edilmez.

## Skill'ler

| Skill | Ne zaman |
|---|---|
| `kurulum` | İlk çalıştırma ya da profili baştan kurmak |
| `proje-analiz` | Bir repoyu (GitHub linki) ya da yerel projeyi beyne eklemek |
| `beyin` | Hatırla, kaydet, oturumu kapat |
| `yeni-proje` | Yeni projeyi kullanıcının kendi tarzıyla başlatmak |

## Sınırlar

- Proje kodu bu klasöre kopyalanmaz. Sadece özet, karar, desen ve gerekirse kısa snippet.
- Gizli bilgi (anahtar, `.env`, şifre, kişisel veri) yazılmaz.
- Kullanıcının kişisel dosyaları `.gitignore` ile paylaşım dışıdır; bunu değiştirme.
