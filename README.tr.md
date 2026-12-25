**🌐 Dil:** [English](README.md) | Türkçe

# devbrain

**Claude Code için, düz Markdown dosyalarında tutulan proje hafızası.** Yapay zekâ asistanı nasıl yazılım geliştirdiğini geçmiş projelerinden öğrenir ve bir sonraki oturumda da hatırlar.

- **Seni tanır.** Seçtiğin repoları okur; stack'ini, alışkanlıklarını ve zevkini kanıtıyla yazar.
- **Düzeltmelerinden öğrenir.** "Böyle yapma" dediğin şey tarihli bir kural olur ve o tür iş yeniden başlarken gösterilir.
- **Kaldığın yerden devam eder.** Her oturum süren işlerin, kuralların ve açık kararların kısa özetiyle başlar.

Sunucu, veritabanı, hesap ya da kurulacak bağımlılık yoktur: yalnızca Markdown dosyaları ve küçük Node.js script'leri.

**Sana uygun**, eğer Claude Code'u birden çok projede kullanıyor ve aynı şeyleri tekrar anlatmaktan sıkıldıysan. **Muhtemelen uygun değil**, eğer tek projen varsa (o repodaki bir `CLAUDE.md` yeter) ya da genel bir not sistemi arıyorsan.

## Hızlı başlangıç

Gerekenler: [Claude Code](https://claude.com/claude-code), [Node.js](https://nodejs.org) 18 veya üstü, [Git](https://git-scm.com).

```sh
git clone https://github.com/berkaycinar-dev/devbrain.git
cd devbrain
node scripts/doctor.mjs
claude
```

`doctor.mjs` gereksinimleri kontrol eder ve neyin düzeltileceğini söyler. Claude Code klasöre güvenip güvenmediğini sorduğunda onayla: hafızayı bu klasördeki hook'lar yükler.

Sonra **"beynimi kur"** de (ya da yalnızca "selam"):

1. Hangi dili kullanacağını İngilizce sorar, sonra seçtiğin dilde devam eder.
2. Nasıl çalıştığını birkaç satırda anlatır, seninle ilgili en fazla 3 soru sorar. İstediğini atlayabilirsin.
3. GitHub linkini ya da klasör yollarını verir, projeleri seçersin. "Sonra" da diyebilirsin.
4. Projeleri okur, içlerindeki hiçbir şeyi çalıştırmaz. GitHub repoları geçici bir klasöre iner ve sonra silinir.
5. Öğrendiklerini gösterir, sen düzeltirsin. Sonra yeni bir oturum açıp "Benim hakkımda ne biliyorsun?" diye sor; hatırladığını gör.

Özel repolar için önce `gh auth login` çalıştır.

## Nasıl çalışır

```mermaid
flowchart LR
    A["Repoların"] -->|"kurulum"| B["Profil · Stack · Kurallar · Desenler"]
    B -->|"özet ve kurallar"| C["Projelerindeki iş"]
    C -->|"kararlar, düzeltmeler"| B
```

Claude'u bu klasörde açar, bütün projelerini buradan yönetirsin. Kod proje klasörlerinde kalır; buraya yalnızca öğrenilenler yazılır.

| Sen dersin | O yapar |
|---|---|
| "nerede kalmıştık?" | Süren işi ve sıradaki adımı söyler |
| "my-app'te şunu yap: …" | Projeyi bulur, kurallarını uygular, orada çalışır |
| "default export kullanma" | Gerekçenle birlikte kural yazar |
| "auth'u daha önce nasıl yapmıştık?" | Geçmiş projelerine bakar |
| "masaüstünde `my-app` diye yeni bir klasör kur: …" | Alışık olduğun stack'i önerir, onayından sonra kurar |
| "oturumu kapat" | Sonraki sefer için kısa bir kart yazar |
| "ChatGPT'nin benim hakkımda bildiklerini aktar" | Orada soracağın soruyu verir, sonra neyin kalacağını sana seçtirir |

Bunlar komut değil, örnektir.

## Daha fazlası

- [Kullanım](docs/usage.tr.md): günlük akış, arka plan ajanları, hatırlatmalar, başka klasörler, Codex, diller
- [Kurallar](docs/rules.tr.md): kurallar nerede durur, ne zaman gösterilir, markalar
- [Başvuru](docs/reference.tr.md): klasörler, komutlar, ayarlar

## Gizlilik

- Notların git'e girmez: fork'u push'lamak profilini yayımlamaz. [Yedekleme](docs/reference.tr.md#yedekleme) için özel bir repo gerekir.
- Asistanın okuduğu her şey, her oturumda olduğu gibi, kullandığın AI sağlayıcısına gönderilir. Script'ler yalnızca GitHub'a bağlanır: istediğin repolar için ve günde bir kez yeni sürüm için ([kapatılabilir](docs/usage.tr.md#güncelleme)).
- Gizli değerler, `.env` içerikleri ve proje kodu hafızaya yazılmaz.

## Sorun giderme

| Sorun | Çözüm |
|---|---|
| Neyin yanlış olduğu belli değil | `node scripts/doctor.mjs` |
| Kurulum başlamıyor ya da Claude seni tanımıyor | `claude`'u devbrain klasörünün **içinde** başlat ve güven sorusunu onayla. Sonra "beynimi kur" de. |
| Oturum başında hook hatası | Genelde Node.js yoktur ya da 18'den eskidir. `node --version` ile bak, yeni bir terminal aç. |
| Düzenleme "Bu işin kuralları bu oturumda daha görülmedi…" diye duruyor | Hata değil: asistan kuralları okur ve adımı tekrarlar. |
| "GitHub istek limiti doldu" ya da özel repolar listede yok | `gh auth login`, ya da profil linki yerine repo linklerini yapıştır. |
| Projede "erişim yok" yazıyor | `node scripts/project.mjs link <ad> <mutlak-yol>`, sonra yeni oturum aç. |
| Dosya ya da mesaj dili yanlış | `node scripts/init.mjs --lang tr` |
| Baştan başlamak istiyorsun | `10-Me/Profile.md`'yi taşı ya da sil, yeni oturum aç ve "beynimi kur" de. |

Güncellemek için: "devbrain'i güncelle" de. Kendi dosyaların etkilenmez ([ayrıntı](docs/usage.tr.md#güncelleme)).

## Katkı

Issue ve pull request'ler açıktır; özellikle yeni diller ve Codex deneyimi. Önce `npm test` çalıştır; testler geçici klasör kullanır, dosyalarına dokunmaz.

[MIT](LICENSE)
