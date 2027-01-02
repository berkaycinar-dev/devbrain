**🌐 Dil:** [English](rules.md) | Türkçe · [← README](../README.tr.md)

# Kurallar

"Her zaman" ya da "bundan sonra" dediğinde söylediğin kural olur. O an yapılan düzeltme yalnız o iş için geçerlidir; asistan emin değilse oturum kapanırken sorar.

```
- 2026-03-09: Default export yok — neden: yeniden adlandırma daha kolay izleniyor (beyan)
```

## Kural nereye yazılır

Uyan en dar yere yazılır. Çelişkide üst satır geçerlidir; o an açıkça istediğin şey hepsinden önce gelir.

| Katman | Yer | Nerede geçerli |
|---|---|---|
| Marka | `30-Projects/<ad>/Brand.md` | O marka için yapılan her şey |
| Proje | `30-Projects/<ad>/Project.md` → Kurallar | O proje (varsayılan) |
| İş türü | `10-Me/rules/<Konu>.md` | Örneğin tasarım, kod, commit |
| Genel | `10-Me/Rules.md` | Her zaman |

## Kurallar ne zaman gösterilir

Kurallar asistanın hatırlamasına bağlı değildir. Claude Code'da bunu bir hook yapar:

- Oturumda bir projeye ya da konuya ilk dokunuşta adım bir kez durur, kurallar gösterilir ve adım tekrarlanır. Uzun bir sohbet özetlendiğinde de aynısı olur.
- Arka plan ajanı başlatılırken projesinin kuralları prompt'a eklenir. Prompt'ta proje belli değilse ajan, `proje: <ad>` ya da `proje: yok` yazılana kadar başlamaz.

Hook dosya düzenlemelerini ve terminal komutlarını görür. Bir script'in çalışırken değiştirdiklerini görmez.

## Konu dosyaları

`10-Me/rules/` içindeki dosya ne zaman geçerli olduğunu frontmatter'ında söyler. Bunları asistan yazar; bütün anahtarlar isteğe bağlıdır.

```
---
tetik-dosya: .css .jsx
tetik-komut: git commit
yasak-komut: bir metin | başka bir metin
---
# Tasarım

- 2026-03-09: Butonların çerçevesi belirgin olur — neden: bulması kolay (beyan)
```

| Anahtar | Anlamı |
|---|---|
| `tetik-dosya` | Düzenlenen dosyanın uzantısı |
| `tetik-arac` | Araç adı; `__` ile biten ad o sunucunun bütün araçlarını kapsar. Düzenleme, terminal ve ajan dışındaki araçlar için `.claude/settings.local.json`'da hook matcher'ı da gerekir. |
| `tetik-komut` | Virgülle ayrılmış terminal komutları |
| `yasak-komut` | `tetik-komut`'a uyan komut bu metni içeriyorsa her seferinde durur |
| `bolum` | Dosyanın yalnızca bu bölümünü göster |

İngilizce anahtarlar (`trigger-files`, `trigger-tools`, `trigger-commands`, `banned-text`, `section`) da okunur.

## Markalar

Bazı projeler bir marka adına çalışır; örneğin bir şirketin gönderilerini yazan sistem. Böyle bir projeye `tur: motor` ve bir sayfalık `Brand.md` ver ([şablon](../Templates/Brand.md)). Orada soru senin neyi sevdiğin değil, marka için doğrunun ne olduğudur; bu yüzden marka sayfası kişisel zevkinden önce gelir.

## Kurallar nasıl iyileşir

- İkinci kez düzelttiğin kural işaretlenir ve asistan otomatik bir kontrol önerir.
- Benzer kural 3 projede çıkarsa genele alınsın mı diye bir kez sorar.
- Değişen kural `90-Archive/`e taşınır; okunan yerde yalnızca geçerli olan durur.
- Denetim, 60 gündür kullanılmayan kural setlerini listeler.
