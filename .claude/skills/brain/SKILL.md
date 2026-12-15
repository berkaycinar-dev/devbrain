---
name: brain
description: İkinci beyinde hatırlama, kaydetme ve oturum kapatma. Tetik - "hatırla", "daha önce nasıl yapmıştık", "bunu not al", "karar olarak kaydet", "kural ekle", "oturumu kapat", "nerede kalmıştık"; kendiliğinden - anlamlı bir iş biterken veya kullanıcı bir şeyi düzelttiğinde.
---

# Beyin

<!-- VAULT_ROOT -->
Vault kökü: bu dosyanın üç üst klasörü (`.claude/skills/brain/SKILL.md`). Başka bir proje klasöründen çağrıldıysan dosyaları bu kök altında oku ve yaz.

## Hatırla

"Nerede kalmıştık" sorusunda kaynak önceliği (`AGENTS.md` → "İş durumu: kaynak önceliği"): Checkpoint (şu an süren) > görev aracı (varsa, yapılacaklar) > Open-Topics (bekleyen karar, dış bağımlılık) > Last-Session (geçmiş). Çelişkide üstteki geçerli.

1. `30-Projects/_Index.md`, `20-Stack/`, `40-Patterns/_Index.md` ile başla.
2. Sonra dar arama yap (`30-Projects/**/Project.md`, `40-Patterns/`). Bütün vault'u okuma.
3. Cevapta kaynağı göster (ör. `30-Projects/<slug>/Project.md`). Bulamazsan "bu aramada bulamadım" de, uydurma.

## Kaydet

| Tür | Hedef | Biçim |
|---|---|---|
| Düzeltme / tercih | `10-Me/Rules.md` (projeye özelse o Project.md → Kurallar; uzun ayrıntı `10-Me/Rules-Detail.md`) | `- YYYY-MM-DD: <kural> — neden: <tek cümle>` |
| Teknik karar | `30-Projects/<slug>/Project.md` → Kararlar | `- YYYY-MM-DD: <karar> — neden: ...` |
| Genel stack tercihi | `20-Stack/<alan>.md` | kanıtlı satır |
| Tekrar eden çözüm | `40-Patterns/<ad>.md` + `_Index.md` | `Templates/Pattern.md` |
| Ders / hata | `60-Lessons/Lessons.md` | `- YYYY-MM-DD [proje]: ders` |
| Ham fikir | `00-Inbox/YYYY-MM-DD-<konu>.md` | serbest |

Eklemeden önce benzerine bak: varsa birleştir, çelişiyorsa tarihiyle güncelle.

## Checkpoint (acil durum)

`Session/Checkpoint.md` o an süren işlerin listesi; limit dolar ya da oturum kesilirse sonraki oturum başında "YARIM KALAN İŞ" olarak gösterilir. `<!-- İŞLER -->` altına iş başına tek satır, en fazla ~300 karakter (`scripts/config.mjs` → `CHECKPOINT_LINE_MAX`; hook fazlasını keser). Ayrıntı, PR/commit listesi ve bekleyen kararlar satıra yığılmaz: `Project.md`'ye ya da Open-Topics'e gider.
```
- YYYY-MM-DD HH:MM · <proje> · <ana|ajan:ad> · <iş> — kalınan: <nerede> — sonraki: <adım>
```
- Çok adımlı bir işe başlarken ve her arka plan ajanı başlatırken satır ekle (ajana verilen görevi bir cümleyle yaz). Tek mesajlık işler için yazma. Satırı güncellerken eskisinin altına ekleme yapma, baştan yaz. Proje görevlerinin ajana mı ana oturuma mı verileceği: `CLAUDE.md` → "Çalışma düzeni" (başka istemcide `AGENTS.md` sonu); checkpoint her iki durumda da yazılır.
- Önemli bir adım bitince "kalınan" ve "sonraki"yi güncelle; ajan sonucu gelince ya da iş bitince satırı sil.
- Hook "ACİL" bağlamı enjekte ederse (kullanım limiti ≥%90) başka bir şeye geçmeden tüm satırları güncelle; uzun yeni iş başlatma. Ajan bu uyarıyı araç çağrısından sonra kendisi alır ve yalnızca kendi satırını günceller.
- Ajan başlatırken prompt'una ekle: "önemli adımda ve ACİL uyarısı gelince `<vault>/Session/Checkpoint.md`'deki kendi satırını güncelle" (`<vault>` mutlak yol; ajan başka cwd'de çalışabilir). Ajana SendMessage ile yeni iş ya da geri bildirim iletince satırı da güncelle.
- Kart yazarken (aşağıda) biten satırları sil; yarım kalanlar listede kalır ve kartın "Açık kalan"ında da anılır.

## Oturumu kapat

Anlamlı iş bittiğinde (her mesajda değil):

1. `Session/Last-Session.md` → `<!-- KARTLAR -->` satırının hemen altına:
   ```
   ## YYYY-MM-DD HH:MM · <proje> · <etiket>
   - Yapılan:
   - Neden:
   - Açık kalan:
   - Sonraki adım:
   ```
   Kart geçmiş özetidir: en fazla 4 madde ve ~1000 karakter (`CARD_MAX_CHARS`); hook fazlasını keser. Aynı oturumda tekrar güncellenirse yeni kart açma ve alta satır ekleme: kartı baştan yaz, "Yapılan"ı oturumun tamamını kapsayan tek özete çevir. Adım adım ayrıntı git geçmişinde ve `Project.md`'de kalır. Sonra `node scripts/cards.mjs arsivle` çalıştır: son 5 kart dışındakiler `90-Archive/Sessions.md` en üstüne taşınır.
2. `Session/Open-Topics.md`'yi yerinde güncelle; yalnızca bekleyen karar ve dış bağımlılık girer (yapılacak iş görev aracına, süren iş Checkpoint'e; aynı iş birden çok yere kopyalanmaz). Biçim: `- YYYY-MM-DD · <proje|genel>: <konu> — sonraki: <adım> [durum]`; durum isteğe bağlı: `bekliyor` (varsayılan), `yanit` (yanıt bekleniyor), `hatirlatma-yok` (kullanıcı kendisi açacak). Dokunduğun konunun tarihini bugüne çek. Biteni Kapanan'a tek satırla al.
3. `Session/Checkpoint.md`'den biten işleri sil; iş tamamen bittiyse liste boş kalır.
4. Oturumda karar, kural ya da ders çıktıysa yukarıdaki tabloya göre yaz.
5. Proje yeni bir şey öğrettiyse (yeni teknoloji, yeni desen) `20-Stack/` ve `40-Patterns/`'i de güncelle.
