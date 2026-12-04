**🌐 Dil / Language:** Türkçe | [English](README.en.md)

# devbrain

**Teach your AI how you build.** Yapay zekâ asistanın seni geçmiş projelerinden tanısın.

Claude Code için Markdown tabanlı bir proje hafızası. GitHub linkini verirsin, repolarını inceler; hangi stack'i neden seçtiğini, nasıl commit attığını, nasıl test ettiğini, arayüzde neyi sevdiğini kanıtlarıyla çıkarır. Sonra yeni bir projeye başladığında bunları varsayılan olarak önerir. Sen düzelttikçe öğrenir.

Herkes için aynı şablonla başlar ama her kullanıcıda farklı bir beyne dönüşür. İçinde hazır bir kişilik ya da stack tercihi yok; hepsi senin projelerinden gelir.

## Nasıl çalışır?

```mermaid
flowchart LR
    A["GitHub repoların"] -->|"setup / project-analysis"| B["Profil · Stack · Desenler · Playbook"]
    B -->|"new-project"| C["Senin tarzında yeni proje"]
    C -->|"kararlar, düzeltmeler"| B
```

1. **Tanır:** 2-3 soruyla seni tanır, GitHub linkini ister, repolarını okur ve git geçmişine bakar. Ekip projelerinde sadece senin commit'lerini sayar.
2. **Kanıtlar:** Her çıkarım bir projeye bağlanır: `(kanıt: [[proje-a]], [[proje-b]])`. 2+ projede tekrar eden seçim "varsayılan" olur. Emin olmadığı şeyleri sana soru olarak sorar.
3. **Uygular:** "Yeni proje başlatalım" dediğinde senin stack'ini, klasör yapını ve adım sıranı önerir.
4. **Öğrenir:** "Bunu böyle yapma" dediğinde kural olarak kaydeder. Varsayılandan saparsan nedenini sorar ve profili günceller.

## Kurulum

**Gerekenler:** [Claude Code](https://claude.com/claude-code), Node.js 18+, Git. Obsidian isteğe bağlı.

```sh
git clone https://github.com/berkaycinar-dev/devbrain.git
cd devbrain
claude
```

İlk mesajında kurulum kendiliğinden başlar (istersen "beynimi kur" de):

1. **2-3 soru:** nasıl hitap edileceği, ne yaptığın, neye doğru ilerlediğin
2. **GitHub linkin:** ör. `https://github.com/kullanici`
3. **Repo seçimi:** fork olmayan, son dönemde aktif, en dolu repoları önerir; sen eklersin ya da çıkarırsın
4. **Analiz:** repolar geçici bir klasöre klonlanır, incelenir, sonra silinir. Hiçbir script çalıştırılmaz
5. **Doğrulama:** "senin hakkında şunları çıkardım" özeti ve emin olmadığı birkaç soru

Özel repoların da girmesini istersen önce `gh auth login` yap ya da `GITHUB_TOKEN` ayarla. GitHub kullanmıyorsan yerel klasör yollarını da verebilirsin.

## Projeleri beyinden yönetmek

Beyin klasörü kontrol merkezidir: Claude'u burada açarsın, kod ise projenin kendi klasöründe (beynin yanında, dışında) yaşar.

1. **Başlat:** "Masaüstünde `todo-app` diye yeni bir klasör kur, şöyle bir proje …" → senin stack'inle öneri, onaydan sonra klasör + `git init` + iskelet.
2. **Bağla:** proje `30-Projects/<slug>/Project.md` dosyasına `yol:` ile kaydedilir ve klasör Claude'un erişim listesine eklenir (`.claude/settings.local.json`, git dışı).
3. **Yönet:** "anchorly'de şunu yap" dediğinde yol `Project.md`'den okunur, projenin kural ve kararları uygulanır. Kod proje klasörüne, karar ve dersler beyne yazılır.
4. **Takip:** her oturum başında aktif projelerin klasörü, branch'i, son commit'i ve commit'lenmemiş değişiklikleri özetlenir.

```sh
node scripts/project.mjs bagla <slug> <mutlak-yol>   # mevcut bir projeyi bağla
node scripts/project.mjs ayir <slug>                 # erişimi kaldır
node scripts/project.mjs durum                       # aktif projelerin özeti
```

### Başka proje klasörlerinde kullanmak (isteğe bağlı)

Asıl iş proje klasörlerinde yapıldığı için beyni her yerden erişilebilir yapabilirsin:

```sh
node scripts/global-install.mjs          # kur veya güncelle
node scripts/global-install.mjs --kaldir # kaldır
```

Bu komut skill'leri `~/.claude/skills/` altına kopyalar ve `~/.claude/CLAUDE.md` dosyasına işaretli kısa bir blok ekler. Başka hiçbir dosyaya dokunmaz.

## Çalışma düzeni: arka plan ajanları

Proje görevleri (kod yazma, kurulum, test, analiz gibi çok adımlı işler) ana oturumda yapılmaz; her biri arka plan ajanına verilir. Ana oturum sohbet ve koordinasyon için boş kalır: işler sürerken konuşmaya devam edersin, durum yalnızca sorduğunda, karar gerektiğinde ya da iş bittiğinde tek satırla gelir. Ajan raporu gelince sonuç doğrulanıp kısaca aktarılır. Kısa sorular ve hafıza dosyaları ana oturumda kalır. Bu düzen herkes için varsayılandır.

## Acil durum: limit dolarsa

Kullanım limiti dolar ya da oturum kesilirse yarım iş kaybolmaz.

1. **Checkpoint:** çok adımlı bir iş ya da arka plan ajanı başlarken `Session/Checkpoint.md`'ye tek satır yazılır (proje, iş, kalınan yer, sonraki adım); iş bitince silinir.
2. **%90 uyarısı:** statusline limit yüzdesini kaydeder (ana oturum boştayken de dakikada bir); %90'a gelince hem kullanıcı mesajında hem araç çağrılarından sonra (arka plan ajanları dahil) "ACİL" bağlamı verilir ve önce checkpoint güncellenir. Araç çağrısı uyarısı ajan başına 5 dakikada bir, %95 ve %98'e geçince hemen tekrarlanır.
3. **Limit işareti:** tur limite takılıp kesilirse `StopFailure` hook'u işaret bırakır.
4. **Devam:** sonraki oturum başında yarım kalan işler "YARIM KALAN İŞ" olarak en üstte gösterilir.

Limit yüzdesi yalnızca claude.ai Pro/Max/Ultra aboneliklerinde gelir. API anahtarıyla kullanımda %90 uyarısı çalışmaz; checkpoint yine çalışır.

## Hafıza borcu ve denetim

- **Hafıza borcu:** 5+ mesajlık bir oturum oturum kartı yazılmadan kapanırsa `SessionEnd` hook'u işaret bırakır; sonraki oturum "HAFIZA BORCU" uyarısıyla başlar ve kartı yazmayı önerir.
- **Denetim:** "beyni denetle" dediğinde `brain-audit` açık konuların, oturum kartlarının, kuralların ve proje yollarının hâlâ doğru olup olmadığını kontrol eder. Salt okunurdur; önerdiği düzeltmeleri onayın olmadan yazmaz.

## Kullanım

| Ne istiyorsun | Söyle |
|---|---|
| İlk kurulum | "beynimi kur" |
| Bir repo eklemek | "şu repoyu analiz et: https://github.com/kullanici/repo" |
| Yeni proje | "masaüstünde `x` diye yeni bir klasör kur: …" |
| Projede çalışmak | "anchorly'de şunu yap: …" |
| Hatırlamak | "auth'u daha önce nasıl yapmıştık?" |
| Kaldığın yer | "nerede kalmıştık?" |
| Kural eklemek | "bundan sonra CSS framework'ü önerme" |
| Oturumu kapatmak | "oturumu kapat" |
| Hafızayı denetlemek | "beyni denetle" |

## Yapı

```
CLAUDE.md                 ajanın yönlendiricisi ve hafıza protokolü
.claude/
  settings.json           hook ve statusline kaydı
  hooks/session-start.mjs eksik dosyaları oluşturur, kısa bağlam verir (yarım kalan iş en üstte)
  hooks/prompt-count.mjs  mesaj sayar; limit %90'daysa acil uyarı verir
  hooks/statusline.mjs    kullanım limiti yüzdesini kaydeder
  hooks/limit-watch.mjs   %90'da araç çağrısından sonra (ajanlarda da) checkpoint uyarısı verir
  hooks/limit-hit.mjs     tur limite takılıp kesilirse işaret bırakır
  hooks/session-end.mjs   kartsız kapanan uzun oturum için hafıza borcu işareti bırakır
  hooks/lib.mjs           hook'ların ortak yardımcıları
  skills/                 setup · project-analysis · brain · brain-audit · new-project
scripts/
  init.mjs                başlangıç dosyaları (var olana dokunmaz)
  github.mjs              repo listeleme, geçici klonlama, temizlik
  project.mjs             proje klasörü bağlama, erişim, durum özeti
  audit.mjs               beynin salt okunur mekanik denetimi
  global-install.mjs      isteğe bağlı global köprü
Templates/                Proje, Desen şablonları
00-Inbox/                 ham fikirler
10-Me/                    Profil · Çalışma tarzı · Zevk · Kurallar
20-Stack/                 Frontend · Backend · Veri ve Altyapı · Araç ve AI
30-Projects/<slug>/       her proje için Project.md
40-Patterns/              tekrar kullanılan çözümler
50-Playbook/              adım adım geliştirme akışın
60-Lessons/               hatalar ve öğrenilenler
90-Archive/               biten işler, eski oturumlar
Session/                  son oturum kartları, açık konular, süren işler (Checkpoint)
```

## Gizlilik

- Her şey yerel Markdown dosyalarında durur. Ayrı bir sunucu, veritabanı ya da API anahtarı yok.
- Kişisel klasörler (`10-Me/`, `30-Projects/` …) **`.gitignore` ile varsayılan olarak paylaşım dışıdır.** Bu repoyu fork'layıp push'lasan bile profilin gitmez. Beynini kendi özel reponda yedeklemek istersen `.gitignore`'daki ilgili bloğu sil.
- Repolar işletim sisteminin geçici klasörüne klonlanır ve analizden sonra silinir; içlerindeki hiçbir script çalıştırılmaz. Proje kodu beyne kopyalanmaz; `.env` ve gizli değerler okunmaz, yazılmaz.
- Ajanın okuduğu içerik kullandığın AI sağlayıcısına gider. "Yerel" sözü dosyaların yeri için geçerli, modelin çalıştığı yer için değil.

## Katkı

Issue ve PR'lar açık. Özellikle: başka AI istemcileri (Codex, Cursor) için uyarlama, yeni dil ve ekosistemler için proje işaretleri, playbook örnekleri.

## Lisans

[MIT](LICENSE)
