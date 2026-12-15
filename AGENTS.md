# devbrain: proje odaklı ikinci beyin

Bu klasör kullanıcının **proje hafızası**. Amacı: geçmiş projelerden kullanıcının nasıl düşündüğünü, neyi beğendiğini, hangi stack ve adımlarla geliştirdiğini öğrenmek; yeni bir projede bunu varsayılan olarak uygulamak. Genel bir not defteri değil.

Bu dosya istemciden bağımsız çekirdektir: Codex vb. doğrudan okur, Claude Code `CLAUDE.md` üzerinden içe aktarır.

Kullanıcının yazdığı dilde yanıt ver (`10-Me/Profile.md` → `Dil`). Sistem metinleri, komut, klasör ve hook başlıkları olduğu gibi kalır. Ton: direkt, kısa, gerekçeli.

## İlk çalıştırma

`10-Me/Profile.md` içinde `durum: bos` varsa sistem henüz bu kullanıcıyı tanımıyor. `setup` skill'ini başlat: 2-3 soru, GitHub profil linki, repoların analizi. Kullanıcıyla ilgili hiçbir şeyi varsayma; her şey onun projelerinden ve beyanından gelir.

## Yükleme

Oturum başı özeti `node scripts/context.mjs` üretir (Claude Code'da hook otomatik çalıştırır): yarım kalan iş, hafıza borcu, kurallar, profil, ilgili projeler, son oturum kartı, açık konular. Toplam boyut sınırlıdır (`scripts/config.mjs` → `CONTEXT_BUDGET_BYTES`); kısalan bölüm sonda yazılır. Kısalan bir kural ya da konu işinle ilgiliyse dosyanın tamamını aç, tahmin etme.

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
- **Çalışma:** Kullanıcı bir projeden bahsedince (ör. `my-app'te şunu yap`) yolu `30-Projects/<slug>/Project.md` → `yol:`'dan al, tahmin etme. Önce o `Project.md`'nin Kurallar ve Kararlar bölümünü oku. Dosya işlemlerinde mutlak yol, git'te `git -C <yol>` kullan. Projede `AGENTS.md` ya da `CLAUDE.md` varsa oku.
- **Erişim:** Özette "erişim yok" görünen proje için `node scripts/project.mjs bagla <slug> <yol>` çalıştır. Proje bitince ya da bırakılınca `ayir`.
- **Sınır:** Proje koduna dokunulan iş proje klasöründe kalır. Buraya yalnızca karar, kural, ders, desen ve oturum kartı yazılır. Commit ve push yalnızca kullanıcı isteyince.
- **Birden çok proje:** Hangi projede çalışıldığı belirsizse sor. Oturum kartında proje slug'ı yazılır.

## İş durumu: kaynak önceliği

Aynı iş birden çok yere kopyalanmaz; çelişkide üstteki geçerli:

1. `Session/Checkpoint.md`: **şu an süren** iş; bitene ya da kullanıcı durdurana kadar en günceli. İş başına tek satır, en fazla ~300 karakter.
2. Görev aracı (`Rules.md`'de tanımlıysa): **yapılacak iş listesi**.
3. `Session/Open-Topics.md`: yalnızca **bekleyen karar ve dış bağımlılık**. Satır sonu durumu isteğe bağlı: `[bekliyor]` (varsayılan), `[yanit]`, `[hatirlatma-yok]` (hatırlatılmaz, eskimiş sayılmaz).
4. `Session/Last-Session.md`: **geçmiş** özeti; iş listesi değil.

## Kanıt kuralı

- `10-Me/` ve `20-Stack/` içindeki her iddia bir projeye ya da beyana bağlanır: `(kanıt: [[proje-a]], [[proje-b]])`.
- İşaretler: `(beyan)` kullanıcı söyledi · `(gözlem)` koddan/geçmişten görüldü · `(çıkarım?)` doğrulanmadı.
- 2+ projede tekrar eden tercih **varsayılan**, tek projede görülen **denendi**.
- Çelişki silinmez: tarihiyle yazılır, hangisinin güncel olduğu belirtilir.
- Kullanıcının olmayan (ekip arkadaşının, kopyalanmış) kod onun tercihi sayılmaz. Ekip projesinde yalnızca kullanıcının kendi katkısından sinyal çıkar.

## Hafıza protokolü

1. **Düzeltme = kural.** Kullanıcı "bunu böyle yapma / şöyle yap" derse beklemeden `10-Me/Rules.md`'ye yaz: `- YYYY-MM-DD: <kural> — neden: <tek cümle>`. Satır en fazla 300 karakter; liste, istisna gibi ayrıntı `10-Me/Rules-Detail.md`'ye, kuralda `(ayrıntı: Rules-Detail.md#başlık)` kalır. Gerekçeyi bilmiyorsan sor; söylemezse `neden: belirtilmedi (beyan)`. Tek projeye aitse o `Project.md` → `## Kurallar`.
2. **Sapma = öğrenme.** Kullanıcı önerilen varsayılandan saparsa nedenini sor; cevaba göre `20-Stack/` veya `Rules.md` güncellenir.
3. **Karar = kayıt.** Önemli teknik karar ilgili `Project.md` → `## Kararlar`: `- YYYY-MM-DD: <karar> — neden: <gerekçe>`.
4. **Oturum kapanışı.** Anlamlı iş bittiyse `brain` skill'indeki kapanış adımları.
5. **Checkpoint.** Çok adımlı bir işe başlarken `Session/Checkpoint.md`'ye tek satır ekle (proje, ana/ajan, iş, kalınan yer, sonraki adım); önemli adımda güncelle, iş bitince sil. Kesinti olursa sonraki oturum bunu "YARIM KALAN İŞ" olarak gösterir. Ayrıntı: `brain` skill'i.
6. **Tarih-saat** sistem saatinden okunur, tahmin edilmez.

## Skill'ler

Tek kaynak `.claude/skills/<ad>/SKILL.md`. `.agents/skills/` altındakiler yalnızca oraya yönlendiren stub'lardır (`node scripts/adapters.mjs` üretir).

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

## Claude Code dışındaki istemciler (Codex vb.)

Claude Code bu bölümü atlar. Diğer istemcilerde Claude'a özgü mekanizmaların karşılığı:

- **Oturum başı:** hook yok; ilk yanıttan önce `node scripts/context.mjs` çalıştır, çıktıyı özet say.
- **Arka plan ajanı / SendMessage:** istemci desteklemiyorsa `Rules.md`'deki ajan kuralına rağmen görev ana oturumda yapılır; checkpoint satırı `ana` yazılır.
- **Limit uyarısı (ACİL) ve hafıza borcu:** yok. Checkpoint'i her önemli adımda kendiliğinden güncelle; anlamlı iş bitince kapanışı (`brain`) sen öner.
- **Erişim:** `project.mjs bagla` yalnızca Claude'un izin listesini (`.claude/settings.local.json`) yazar; proje klasörünü istemcinin yazılabilir dizinlerine kullanıcı ekler.
- **Skill'ler:** `.agents/skills/` stub'ları `.claude/skills/` kaynağını açtırır.
