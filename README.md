**🌐 Dil / Language:** Türkçe | [English](README.en.md)

# devbrain

**Teach your AI how you build.** Yapay zekâ asistanın seni geçmiş projelerinden tanısın.

Claude Code için Markdown tabanlı bir proje hafızası. Bilgisayarındaki projeleri inceler; hangi stack'i neden seçtiğini, nasıl commit attığını, nasıl test ettiğini, arayüzde neyi sevdiğini kanıtlarıyla çıkarır. Sonra yeni bir projeye başladığında bunları varsayılan olarak önerir. Sen düzelttikçe öğrenir.

Herkes için aynı şablonla başlar ama her kullanıcıda farklı bir beyne dönüşür. İçinde hazır bir kişilik ya da stack tercihi yok; hepsi senin projelerinden gelir.

## Nasıl çalışır?

```mermaid
flowchart LR
    A["Geçmiş projelerin"] -->|"kurulum / proje-analiz"| B["Profil · Stack · Desenler · Playbook"]
    B -->|"yeni-proje"| C["Senin tarzında yeni proje"]
    C -->|"kararlar, düzeltmeler"| B
```

1. **Tanır:** Projelerini bulur, okur ve git geçmişine bakar. Ekip projelerinde sadece senin commit'lerini sayar.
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

İlk oturumda sistem profilinin boş olduğunu görür ve kurulumu önerir. Ya da kendin söyle:

```text
beynimi kur
```

Kurulum sana birkaç kısa soru sorar, projelerini bulur, hangilerinin analiz edileceğini sana seçtirir ve profilini oluşturur.

### Başka proje klasörlerinde kullanmak (isteğe bağlı)

Asıl iş proje klasörlerinde yapıldığı için beyni her yerden erişilebilir yapabilirsin:

```sh
node scripts/global-kur.mjs          # kur veya güncelle
node scripts/global-kur.mjs --kaldir # kaldır
```

Bu komut skill'leri `~/.claude/skills/` altına kopyalar ve `~/.claude/CLAUDE.md` dosyasına işaretli kısa bir blok ekler. Başka hiçbir dosyaya dokunmaz.

## Kullanım

| Ne istiyorsun | Söyle |
|---|---|
| İlk kurulum | "beynimi kur" |
| Bir projeyi eklemek | "~/projeler/x projesini analiz et" |
| Yeni proje | "yeni proje başlatalım: …" |
| Hatırlamak | "auth'u daha önce nasıl yapmıştık?" |
| Kural eklemek | "bundan sonra CSS framework'ü önerme" |
| Oturumu kapatmak | "oturumu kapat" |

## Yapı

```
CLAUDE.md                 ajanın yönlendiricisi ve hafıza protokolü
.claude/
  settings.json           SessionStart hook kaydı
  hooks/session-start.mjs eksik dosyaları oluşturur, kısa bağlam verir
  skills/                 kurulum · proje-analiz · beyin · yeni-proje
scripts/
  init.mjs                başlangıç dosyaları (var olana dokunmaz)
  global-kur.mjs          isteğe bağlı global köprü
Sablonlar/                Proje, Desen şablonları
00-Gelen/                 ham fikirler
10-Ben/                   Profil · Çalışma tarzı · Zevk · Kurallar
20-Stack/                 Frontend · Backend · Veri ve Altyapı · Araç ve AI
30-Projeler/<slug>/       her proje için Proje.md
40-Desenler/              tekrar kullanılan çözümler
50-Playbook/              adım adım geliştirme akışın
60-Dersler/               hatalar ve öğrenilenler
90-Arsiv/                 biten işler, eski oturumlar
Oturum/                   son oturum kartları, açık konular
```

## Gizlilik

- Her şey yerel Markdown dosyalarında durur. Ayrı bir sunucu, veritabanı ya da API anahtarı yok.
- Kişisel klasörler (`10-Ben/`, `30-Projeler/` …) **`.gitignore` ile varsayılan olarak paylaşım dışıdır.** Bu repoyu fork'layıp push'lasan bile profilin gitmez. Beynini kendi özel reponda yedeklemek istersen `.gitignore`'daki ilgili bloğu sil.
- Analiz sırasında proje kodu kopyalanmaz; `.env` ve gizli değerler okunmaz, yazılmaz.
- Ajanın okuduğu içerik kullandığın AI sağlayıcısına gider. "Yerel" sözü dosyaların yeri için geçerli, modelin çalıştığı yer için değil.

## Katkı

Issue ve PR'lar açık. Özellikle: başka AI istemcileri (Codex, Cursor) için uyarlama, yeni dil ve ekosistemler için proje işaretleri, playbook örnekleri.

[AvenoxBeyin](https://github.com/avenoxai/avenoxbeyin)'in süreklilik fikirlerinden (devir kartı, kurallar) ilham aldı.

## Lisans

[MIT](LICENSE)
