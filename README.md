**🌐 Dil / Language:** Türkçe | [English](README.en.md)

# devbrain

**Claude Code için Markdown tabanlı proje hafızası** (Codex için deneysel adaptörle). Yapay zekâ asistanı, kullanıcının geçmiş projelerinden onun nasıl geliştirdiğini öğrenir.

devbrain, bir GitHub profilindeki repoları inceler ve kanıta dayalı bir profil çıkarır: hangi stack'in hangi gerekçeyle seçildiği, commit ve test alışkanlıkları, arayüz tercihleri. Yeni bir proje başlatıldığında bu tercihler varsayılan olarak önerilir. Kullanıcının düzeltmeleri kural olarak kaydedilir ve profil zamanla güncellenir.

Tüm kurulumlar aynı şablonla başlar; içerik her kullanıcıda farklılaşır. Hazır bir kişilik ya da stack tercihi bulunmaz; profil yalnızca kullanıcının projelerinden ve beyanından oluşur.

## Nasıl çalışır?

```mermaid
flowchart LR
    A["GitHub repoları"] -->|"setup / project-analysis"| B["Profil · Stack · Desenler · Playbook"]
    B -->|"new-project"| C["Öğrenilen tarzda yeni proje"]
    C -->|"kararlar, düzeltmeler"| B
```

1. **Tanıma:** 2-3 soru sorulur, GitHub linki istenir, repolar ve git geçmişi okunur. Ekip projelerinde yalnızca kullanıcının kendi commit'leri dikkate alınır.
2. **Kanıtlama:** Her çıkarım bir projeye bağlanır: `(kanıt: [[proje-a]], [[proje-b]])`. 2+ projede tekrar eden seçim "varsayılan" sayılır. Belirsiz noktalar kullanıcıya soru olarak sorulur.
3. **Uygulama:** "Yeni proje başlatalım" denildiğinde öğrenilen stack, klasör yapısı ve adım sırası önerilir.
4. **Öğrenme:** "Bunu böyle yapma" gibi bir düzeltme kural olarak kaydedilir. Varsayılandan sapıldığında nedeni sorulur ve profil güncellenir.

## Kurulum

**Gereksinimler:** [Claude Code](https://claude.com/claude-code) (ya da deneysel olarak Codex, aşağıda), Node.js 18+, Git. Obsidian isteğe bağlıdır.

```sh
git clone https://github.com/berkaycinar-dev/devbrain.git
cd devbrain
claude
```

Kurulum ilk mesajla kendiliğinden başlar (ya da "beynimi kur" komutuyla):

1. **2-3 soru:** hitap şekli, yapılan iş, hedeflenen yön, proje görevlerinin arka plan ajanlarına devredilip devredilmeyeceği
2. **GitHub linki:** ör. `https://github.com/kullanici`
3. **Repo seçimi:** fork olmayan, son dönemde aktif ve en kapsamlı repolar önerilir; liste kullanıcı tarafından düzenlenebilir
4. **Analiz:** repolar bu çalışmaya ait geçici bir klasöre klonlanır, incelenir ve yalnızca o klasör silinir. Hiçbir script çalıştırılmaz
5. **Doğrulama:** çıkarımların kısa bir özeti ve belirsiz noktalar için birkaç soru

Özel repoların da dahil edilmesi için önce `gh auth login` çalıştırılmalı ya da `GITHUB_TOKEN` ayarlanmalıdır. GitHub yerine yerel klasör yolları da verilebilir.

Dosya ve klasör adları İngilizce, içerideki talimatlar Türkçedir; asistan kullanıcının yazdığı dilde yanıt verir ve bu dili profile kaydeder. Komut adları ve hook başlıkları (`bagla`, "ACİL", "HAFIZA BORCU" gibi) Türkçe kalır.

## Projeleri beyinden yönetmek

Beyin klasörü kontrol merkezi işlevi görür: Claude bu klasörde açılır, kod ise projenin kendi klasöründe (beynin dışında) tutulur.

1. **Başlatma:** "Masaüstünde `my-app` diye yeni bir klasör kur, şöyle bir proje …" → öğrenilen stack'e göre öneri; onaydan sonra klasör, `git init` ve iskelet oluşturulur.
2. **Bağlama:** proje `30-Projects/<slug>/Project.md` dosyasına `yol:` alanıyla kaydedilir ve klasör Claude'un erişim listesine eklenir (`.claude/settings.local.json`, git dışı).
3. **Yönetme:** "X projesinde şunu yap" gibi bir istekte yol `Project.md`'den okunur, projenin kural ve kararları uygulanır. Kod proje klasörüne, kararlar ve dersler beyne yazılır.
4. **Takip:** her oturum başında ilgili projeler (checkpoint'te, son kartta ya da çalışılan klasörde geçen) ve erişimi olmayanlar yol, erişim ve commit'lenmemiş değişiklik sayısıyla; diğer aktif projeler tek satırda listelenir.

```sh
node scripts/project.mjs bagla <slug> <mutlak-yol>   # mevcut bir projeyi bağla
node scripts/project.mjs ayir <slug>                 # erişimi kaldır
node scripts/project.mjs durum                       # aktif projelerin özeti
```

### Başka proje klasörlerinde kullanmak (isteğe bağlı)

Asıl iş proje klasörlerinde yapıldığından beyin her klasörden erişilebilir hâle getirilebilir:

```sh
node scripts/global-install.mjs                    # Claude Code: kur veya güncelle
node scripts/global-install.mjs --istemci codex    # Codex (ya da: hepsi)
node scripts/global-install.mjs --kaldir           # kaldır (--istemci ile birlikte de)
node scripts/global-install.mjs --dry              # yazmadan neyin değişeceğini göster
```

Skill'ler kopyalanmaz: `~/.claude/skills/` (Codex için `~/.agents/skills/`) altına yalnızca vault'taki kaynağa yönlendiren kısa bir stub yazılır, böylece skill düzenlemeleri yeniden kurulum gerektirmez. Ayrıca `~/.claude/CLAUDE.md` (Codex için `~/.codex/AGENTS.md`) dosyasına işaretli kısa bir blok eklenir. Yalnızca seçilen istemcinin dizinine yazılır; aynı adlı başka bir skill'e ve blok dışındaki metne dokunulmaz.

## Çalışma düzeni: arka plan ajanları

Önerilen varsayılan düzende proje görevleri (kod yazma, kurulum, test, analiz gibi çok adımlı işler) ana oturumda yapılmaz; her biri bir arka plan ajanına devredilir. Ana oturum sohbet ve koordinasyon için boş kalır: işler sürerken konuşma devam eder, durum bilgisi yalnızca istendiğinde, karar gerektiğinde ya da iş bittiğinde tek satırla iletilir. Ajan raporu geldiğinde sonuç doğrulanır ve kısaca aktarılır. Kısa sorular ve hafıza dosyası işlemleri ana oturumda kalır.

Bu düzen kurulum sırasında sorulur ve cevap `10-Me/Rules.md`'ye kural olarak yazılır. `Rules.md`'de aksi bir kural yoksa ajan düzeni uygulanır; ana oturum seçildiyse görevler ana oturumda yapılır. Tercih sonradan "görevleri ana oturumda yap" gibi bir düzeltmeyle değiştirilebilir. Checkpoint mekanizması (aşağıda) her iki durumda da çalışır.

## Codex ile kullanım (deneysel)

Talimatlar istemciden bağımsız bir çekirdek ve ince adaptörlere ayrılmıştır:

- `AGENTS.md` ortak çekirdektir; Codex bunu doğrudan okur. `CLAUDE.md` onu `@AGENTS.md` ile içe aktarır ve yalnızca Claude Code'a özgü kısmı (hook'lar, arka plan ajanları) ekler.
- Skill'lerin tek kaynağı `.claude/skills/`'tir. `.agents/skills/` altındaki dosyalar yalnızca frontmatter ve kaynağa yönlendirme içeren stub'lardır; `node scripts/adapters.mjs` ile üretilir, testler kaynakla uyumunu denetler. Symlink kullanılmaz (Windows'ta güvenilir değil).
- Hook'u olmayan istemci oturum başında `node scripts/context.mjs` çalıştırarak aynı özeti alır. Claude'a özgü davranışların (arka plan ajanı, limit uyarısı, hafıza borcu, `bagla` ile erişim) karşılığı `AGENTS.md`'nin son bölümündedir.

Codex adaptörü bu repoda Codex ile uçtan uca denenmemiştir; dizin adları resmî örneklere göre seçilmiştir.

## İş durumu: hangi dosya neyi tutar

Aynı iş birden çok yere kopyalanmaz; çelişkide üstteki geçerlidir: `Session/Checkpoint.md` şu an süren iş · görev aracı (kullanıcı tanımladıysa) yapılacak iş listesi · `Session/Open-Topics.md` yalnızca bekleyen karar ve dış bağımlılık (isteğe bağlı durum: `[bekliyor]`, `[yanit]`, `[hatirlatma-yok]`) · `Session/Last-Session.md` geçmiş özeti.

## Acil durum: limit dolarsa

Kullanım limiti dolduğunda ya da oturum kesildiğinde yarım kalan iş kaybolmaz.

1. **Checkpoint:** çok adımlı bir iş ya da arka plan ajanı başlarken `Session/Checkpoint.md`'ye tek satır yazılır (proje, iş, kalınan yer, sonraki adım; en fazla ~300 karakter, hook fazlasını keser); iş bitince silinir.
2. **%90 uyarısı:** statusline limit yüzdesini kaydeder (ana oturum boştayken de dakikada bir); %90'a ulaşıldığında hem kullanıcı mesajında hem araç çağrılarından sonra (arka plan ajanları dahil) "ACİL" bağlamı verilir ve önce checkpoint güncellenir. Araç çağrısı uyarısı ajan başına 5 dakikada bir, %95 ve %98 eşikleri aşıldığında hemen tekrarlanır.
3. **Limit işareti:** tur limite takılıp kesilirse `StopFailure` hook'u bir işaret bırakır.
4. **Devam:** sonraki oturum başında yarım kalan işler "YARIM KALAN İŞ" başlığıyla en üstte gösterilir.

Limit yüzdesi yalnızca claude.ai Pro/Max/Ultra aboneliklerinde sağlanır. API anahtarıyla kullanımda %90 uyarısı çalışmaz; checkpoint mekanizması yine çalışır.

## Hafıza borcu ve denetim

- **Hafıza borcu:** iş yapılmış (dosya yazan araç, ajan, git commit ya da checkpoint güncellemesi) 5+ mesajlık bir oturum, oturum kartı yazılmadan kapanırsa `SessionEnd` hook'u oturum başına tek bir işaret bırakır; sonraki oturum "HAFIZA BORCU" uyarısıyla başlar. Saf sohbet ve araştırma oturumları borç sayılmaz.
- **Kart arşivi:** oturum kapanışında `node scripts/cards.mjs arsivle` son 5 kart dışındakileri `90-Archive/Sessions.md`'ye taşır.
- **Denetim:** "beyni denetle" komutuyla `brain-audit` açık konuların, oturum kartlarının, kuralların ve proje yollarının hâlâ doğru olup olmadığını kontrol eder. Salt okunurdur; önerdiği düzeltmeleri kullanıcı onayı olmadan yazmaz. `[hatirlatma-yok]` konular eskimiş sayılmaz; repo durumu "git deposu değil", "commit yok" ve "erişilemedi" olarak ayrılır.

Sınırlar (bağlam bütçesi, kart, kural ve checkpoint uzunluğu, borç eşiği) tek yerde, `scripts/config.mjs`'de tutulur.

## Kullanım

| Amaç | Örnek ifade |
|---|---|
| İlk kurulum | "beynimi kur" |
| Repo eklemek | "şu repoyu analiz et: https://github.com/kullanici/repo" |
| Yeni proje | "masaüstünde `my-app` diye yeni bir klasör kur: …" |
| Projede çalışmak | "X projesinde şunu yap: …" |
| Hatırlamak | "auth'u daha önce nasıl yapmıştık?" |
| Kalınan yer | "nerede kalmıştık?" |
| Kural eklemek | "bundan sonra CSS framework'ü önerme" |
| Oturumu kapatmak | "oturumu kapat" |
| Hafızayı denetlemek | "beyni denetle" |

## Test

```sh
npm test        # ya da: node --test (bağımlılık yok)
```

Testler geçici fixture vault'larla çalışır (`DEVBRAIN_ROOT`); kişisel dosyalara yazmaz.

## Yapı

```
AGENTS.md                 istemciden bağımsız çekirdek: yönlendirici, kaynak önceliği, hafıza protokolü
CLAUDE.md                 @AGENTS.md + Claude Code'a özgü ek (hook'lar, arka plan ajanları)
.agents/skills/           Codex vb. için skill stub'ları (üretilir)
.claude/
  settings.json           hook ve statusline kaydı
  hooks/session-start.mjs oturum durumunu başlatır, eksik dosyaları oluşturur, scripts/context.mjs özetini verir
  hooks/prompt-count.mjs  mesaj sayar; limit %90'daysa acil uyarı verir
  hooks/statusline.mjs    kullanım limiti yüzdesini kaydeder
  hooks/limit-watch.mjs   %90'da araç çağrısından sonra (ajanlarda da) checkpoint uyarısı verir
  hooks/limit-hit.mjs     tur limite takılıp kesilirse işaret bırakır
  hooks/session-end.mjs   kartsız kapanan uzun oturum için hafıza borcu işareti bırakır
  hooks/lib.mjs           hook'ların ortak yardımcıları
  skills/                 setup · project-analysis · brain · brain-audit · new-project
scripts/
  config.mjs              tek ayar kaynağı (bütçe ve sınırlar)
  context.mjs             oturum başı özeti: öncelik sırasıyla <5.5 KB UTF-8 bütçe, taşanı başlık + yol ile kısaltır
  init.mjs                başlangıç dosyaları (var olana dokunmaz)
  cards.mjs               oturum kartı raporu ve arşivleme
  adapters.mjs            .agents/skills stub'larını üretir ve denetler
  github.mjs              repo listeleme, çalışma başına geçici klonlama, yalnız o çalışmayı temizleme
  project.mjs             proje klasörü bağlama, erişim, durum özeti
  audit.mjs               beynin salt okunur mekanik denetimi
  global-install.mjs      isteğe bağlı global köprü (--istemci claude|codex|hepsi)
tests/                    node --test testleri
Templates/                Proje, Desen şablonları
00-Inbox/                 ham fikirler
10-Me/                    Profil · Çalışma tarzı · Zevk · Kurallar
20-Stack/                 Frontend · Backend · Veri ve Altyapı · Araç ve AI
30-Projects/<slug>/       her proje için Project.md
40-Patterns/              tekrar kullanılan çözümler
50-Playbook/              adım adım geliştirme akışı
60-Lessons/               hatalar ve öğrenilenler
90-Archive/               biten işler, eski oturumlar
Session/                  son oturum kartları, açık konular, süren işler (Checkpoint)
```

## Gizlilik

- Tüm veriler yerel Markdown dosyalarında tutulur. Ayrı bir sunucu, veritabanı ya da API anahtarı gerekmez.
- Kişisel klasörler (`10-Me/`, `30-Projects/` …) **`.gitignore` ile varsayılan olarak paylaşım dışıdır.** Repo fork'lanıp push'lansa bile profil yayımlanmaz. Beyni özel bir repoda yedeklemek için `.gitignore`'daki ilgili blok kaldırılabilir.
- Repolar işletim sisteminin geçici klasörüne klonlanır ve analizden sonra silinir; içlerindeki hiçbir script çalıştırılmaz. Proje kodu beyne kopyalanmaz; `.env` dosyaları ve gizli değerler okunmaz, yazılmaz.
- Ajanın okuduğu içerik kullanılan AI sağlayıcısına gönderilir. "Yerel" ifadesi dosyaların konumunu belirtir, modelin çalıştığı yeri değil.

## Katkı

Issue ve PR'lar açıktır. Özellikle beklenen katkılar: Codex adaptörünün gerçek kullanımda doğrulanması, başka AI istemcileri (Cursor vb.) için uyarlama, yeni dil ve ekosistemler için proje işaretleri, playbook örnekleri.

## Lisans

[MIT](LICENSE)
