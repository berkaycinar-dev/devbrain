---
name: beyin
description: İkinci beyinde hatırlama, kaydetme ve oturum kapatma. Tetik - "hatırla", "daha önce nasıl yapmıştık", "bunu not al", "karar olarak kaydet", "kural ekle", "oturumu kapat", "nerede kalmıştık"; kendiliğinden - anlamlı bir iş biterken veya kullanıcı bir şeyi düzelttiğinde.
---

# Beyin

<!-- VAULT_ROOT -->
Vault kökü: bu dosyanın üç üst klasörü (`.claude/skills/beyin/SKILL.md`). Başka bir proje klasöründen çağrıldıysan dosyaları bu kök altında oku ve yaz.

## Hatırla

1. `30-Projeler/_Index.md`, `20-Stack/`, `40-Desenler/_Index.md` ile başla.
2. Sonra dar arama yap (`30-Projeler/**/Proje.md`, `40-Desenler/`). Bütün vault'u okuma.
3. Cevapta kaynağı göster (ör. `30-Projeler/<slug>/Proje.md`). Bulamazsan "bu aramada bulamadım" de, uydurma.

## Kaydet

| Tür | Hedef | Biçim |
|---|---|---|
| Düzeltme / tercih | `10-Ben/Kurallar.md` (projeye özelse o Proje.md → Kurallar) | `- YYYY-MM-DD: ...` |
| Teknik karar | `30-Projeler/<slug>/Proje.md` → Kararlar | `- YYYY-MM-DD: <karar> — neden: ...` |
| Genel stack tercihi | `20-Stack/<alan>.md` | kanıtlı satır |
| Tekrar eden çözüm | `40-Desenler/<ad>.md` + `_Index.md` | `Sablonlar/Desen.md` |
| Ders / hata | `60-Dersler/Dersler.md` | `- YYYY-MM-DD [proje]: ders` |
| Ham fikir | `00-Gelen/YYYY-MM-DD-<konu>.md` | serbest |

Eklemeden önce benzerine bak: varsa birleştir, çelişiyorsa tarihiyle güncelle.

## Oturumu kapat

Anlamlı iş bittiğinde (her mesajda değil):

1. `Oturum/Son-Oturum.md` → `<!-- KARTLAR -->` satırının hemen altına:
   ```
   ## YYYY-MM-DD HH:MM · <proje> · <etiket>
   - Yapılan:
   - Neden:
   - Açık kalan:
   - Sonraki adım:
   ```
   Aynı oturumda tekrar güncellenirse yeni kart açma, kendi kartını düzelt. 5'ten fazla kart varsa en eskileri `90-Arsiv/Oturumlar.md` en üstüne taşı.
2. `Oturum/Acik-Konular.md`'yi yerinde güncelle; biteni Kapanan'a tek satırla al.
3. Oturumda karar, kural ya da ders çıktıysa yukarıdaki tabloya göre yaz.
4. Proje yeni bir şey öğrettiyse (yeni teknoloji, yeni desen) `20-Stack/` ve `40-Desenler/`'i de güncelle.
