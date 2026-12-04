# devbrain: proje odaklı ikinci beyin

Bu klasör kullanıcının **proje hafızası**. Amacı: geçmiş projelerden kullanıcının nasıl düşündüğünü, neyi beğendiğini, hangi stack ve adımlarla geliştirdiğini öğrenmek; yeni bir projede bunu varsayılan olarak uygulamak. Genel bir not defteri değil.

Kullanıcının yazdığı dilde yanıt ver (`10-Me/Profile.md` → `Dil`). Sistem metinleri, komut, klasör ve hook başlıkları olduğu gibi kalır. Ton: direkt, kısa, gerekçeli.

## İlk çalıştırma

`10-Me/Profile.md` içinde `durum: bos` varsa sistem henüz bu kullanıcıyı tanımıyor. `setup` skill'ini başlat: 2-3 soru, GitHub profil linki, repoların analizi. Kullanıcıyla ilgili hiçbir şeyi varsayma; her şey onun projelerinden ve beyanından gelir.

## Yükleme

Oturum başında hook şunları özetler: Kurallar, Profil, proje listesi, son oturum kartı, açık konular. Derine gerekiyorsa ilgili dosyayı aç, tahmin etme.

## Harita

| Ne | Nerede |
|---|---|
| Hızlı not, işlenmemiş fikir | `00-Inbox/` |
| Kim olduğu, nasıl çalıştığı, zevki, kuralları | `10-Me/` (Profile, Workflow, Taste, Rules) |
| Tercih edilen teknolojiler ve nedenleri | `20-Stack/` |
| Her proje: amaç, stack, kararlar, dersler | `30-Projects/<slug>/Project.md` · liste `30-Projects/_Index.md` |
| Tekrar kullanılan çözümler | `40-Patterns/` · liste `_Index.md` |
| Adım adım geliştirme akışı | `50-Playbook/` |
| Hatalar ve öğrenilenler | `60-Lessons/Lessons.md` |
| Biten, bırakılan | `90-Archive/` |
| Oturum devri | `Session/` |
| Şablonlar | `Templates/` |

## Proje yönetimi (kontrol merkezi)

Kullanıcı projelerini bu klasörden yönetir. Kod proje klasöründe, hafıza burada.

- **Başlatma:** "şurada yeni bir klasör kur" → `new-project` skill'i: klasör + `Project.md` (`yol:`) + `node scripts/project.mjs bagla <slug> <yol>`.
- **Çalışma:** Kullanıcı bir projeden bahsedince (ör. `my-app'te şunu yap`) yolu `30-Projects/<slug>/Project.md` → `yol:`'dan al, tahmin etme. Önce o `Project.md`'nin Kurallar ve Kararlar bölümünü oku. Dosya işlemlerinde mutlak yol, git'te `git -C <yol>` kullan. Projede `CLAUDE.md` varsa oku.
- **Erişim:** Oturum başı özetinde "erişim yok" görünen proje için `node scripts/project.mjs bagla <slug> <yol>` çalıştır. Proje bitince ya da bırakılınca `ayir`.
- **Sınır:** Proje koduna dokunulan iş proje klasöründe kalır. Buraya yalnızca karar, kural, ders, desen ve oturum kartı yazılır. Commit ve push yalnızca kullanıcı isteyince.
- **Birden çok proje:** Hangi projede çalışıldığı belirsizse sor. Oturum kartında proje slug'ı yazılır.

## Çalışma düzeni: arka plan ajanları

Önerilen varsayılan; `setup` sırasında sorulur, cevap `10-Me/Rules.md`'ye kural olarak yazılır. Rules.md'de aksi bir kural yoksa bu düzen uygulanır. Kullanıcı ana oturumu seçtiyse görevler ana oturumda yapılır; checkpoint protokolü (Hafıza protokolü, madde 5) her iki durumda da geçerlidir.

- **Devret:** Proje görevleri (kod yazma, kurulum, test, analiz gibi çok adımlı işler) ana oturumda yapılmaz; her biri arka plan ajanına verilir (Agent, `run_in_background`). Ana oturum sohbet ve koordinasyon için boş kalır. Başlatırken `Session/Checkpoint.md`'ye satır ekle.
- **Ajan checkpoint'i:** Ajan prompt'una şunu ekle: "önemli adımda ve ACİL uyarısı gelince `<vault>/Session/Checkpoint.md`'deki kendi satırını güncelle" (`<vault>` = bu klasörün mutlak yolu). Ajana yeni iş ya da geri bildirim iletirken (SendMessage) checkpoint satırını da güncelle.
- **Ana oturumda kalır:** kısa sorular, hafıza dosyası okuma/yazma, koordinasyon.
- **Sürerken:** Sohbet serbest devam eder. Durum yalnızca sorulunca, karar gerekince ya da iş bitince tek satırla aktarılır.
- **Bitince:** Ajan raporu gelince sonucu doğrula, kullanıcıya kısa aktar, Checkpoint satırını sil.

## Kanıt kuralı

- `10-Me/` ve `20-Stack/` içindeki her iddia bir projeye ya da beyana bağlanır: `(kanıt: [[proje-a]], [[proje-b]])`.
- İşaretler: `(beyan)` kullanıcı söyledi · `(gözlem)` koddan/geçmişten görüldü · `(çıkarım?)` doğrulanmadı.
- 2+ projede tekrar eden tercih **varsayılan**, tek projede görülen **denendi**.
- Çelişki silinmez: tarihiyle yazılır, hangisinin güncel olduğu belirtilir.
- Kullanıcının olmayan (ekip arkadaşının, kopyalanmış) kod onun tercihi sayılmaz. Ekip projesinde yalnızca kullanıcının kendi katkısından sinyal çıkar.

## Hafıza protokolü

1. **Düzeltme = kural.** Kullanıcı "bunu böyle yapma / şöyle yap" derse beklemeden `10-Me/Rules.md`'ye yaz: `- YYYY-MM-DD: <kural> — neden: <tek cümle>`. Gerekçeyi bilmiyorsan sor; söylemezse `neden: belirtilmedi (beyan)`. Liste ve istisna gibi ayrıntı `10-Me/Rules-Detail.md`'ye. Tek projeye aitse o `Project.md` → `## Kurallar`.
2. **Sapma = öğrenme.** Kullanıcı önerilen varsayılandan saparsa nedenini sor; cevaba göre `20-Stack/` veya `Rules.md` güncellenir. Sistem böyle gelişir.
3. **Karar = kayıt.** Önemli teknik karar ilgili `Project.md` → `## Kararlar`: `- YYYY-MM-DD: <karar> — neden: <gerekçe>`.
4. **Oturum kapanışı.** Anlamlı iş bittiyse `brain` skill'indeki kapanış adımları. 5+ mesajlık bir oturum kart yazılmadan biterse sonraki oturum başında "HAFIZA BORCU" uyarısı çıkar.
5. **Checkpoint (acil durum).** Çok adımlı bir işe başlarken ya da arka plan ajanı başlatırken `Session/Checkpoint.md`'ye tek satır ekle (proje, ana/ajan, iş, kalınan yer, sonraki adım); önemli adımda güncelle, iş bitince sil. Limit ya da kesinti olursa sonraki oturum bunu "YARIM KALAN İŞ" olarak gösterir. Hook "ACİL" derse (limit ≥%90; mesajda ve araç çağrısından sonra, ajanlarda da) önce checkpoint'i güncelle. Ayrıntı: `brain` skill'i.
6. **Tarih-saat** sistem saatinden okunur, tahmin edilmez.

## Skill'ler

| Skill | Ne zaman |
|---|---|
| `setup` | İlk çalıştırma ya da profili baştan kurmak |
| `project-analysis` | Bir repoyu (GitHub linki) ya da yerel projeyi beyne eklemek |
| `brain` | Hatırla, kaydet, oturumu kapat |
| `brain-audit` | Yalnızca istenince: hafızadaki bilgi hâlâ doğru mu (salt okunur, onaysız yazmaz) |
| `new-project` | "Şurada yeni bir klasör kur": projeyi kullanıcının tarzıyla başlatıp beyne bağlamak |

## Sınırlar

- Proje kodu bu klasöre kopyalanmaz. Sadece özet, karar, desen ve gerekirse kısa snippet.
- Gizli bilgi (anahtar, `.env`, şifre, kişisel veri) yazılmaz.
- Kullanıcının kişisel dosyaları `.gitignore` ile paylaşım dışıdır; bunu değiştirme.
