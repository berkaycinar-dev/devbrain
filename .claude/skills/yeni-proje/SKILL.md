---
name: yeni-proje
description: Yeni bir projeyi kullanıcının kendi geçmişinden öğrenilmiş stack, mimari ve playbook ile başlatır. Tetik - "yeni proje başlatalım", "şu fikri projeye dönüştür", "bunu benim tarzımda kur".
---

# Yeni proje

<!-- VAULT_ROOT -->
Vault kökü: bu dosyanın üç üst klasörü (`.claude/skills/yeni-proje/SKILL.md`). Aşağıdaki yollar bu köke göredir.

Profil boşsa (`10-Ben/Profil.md` içinde `durum: bos`) önce `kurulum`'u öner; yine de devam etmek isterse genel iyi pratiklerle ilerle ve kararları kaydet.

1. **Oku:** `10-Ben/Kurallar.md`, `10-Ben/Calisma-Tarzi.md`, `10-Ben/Zevk.md`, `20-Stack/*`, `50-Playbook/Yeni-Proje.md`, ilgili `40-Desenler/`.
2. **Benzer projeyi bul:** `30-Projeler/_Index.md`'den türü en yakın 1-2 projeyi aç; onların Kararlar ve Dersler bölümünü uygula.
3. **Öneri sun (kod yazmadan önce, kısa):**
   - Stack: her katman için varsayılanı öner, gerekçe olarak kanıt projeyi göster. Projeye uymayan varsayılan varsa açıkça söyle.
   - Mimari ve klasör yapısı
   - Playbook adımları (ilk 3-5 milestone)
   - Kullanıcıya sadece gerçekten belirsiz olanı sor.
4. **Onaydan sonra:** projeyi **vault dışındaki** hedef klasörde kur (vault'a kod koyma). Playbook sırasını izle.
5. **Kaydet:** `30-Projeler/<slug>/Proje.md` oluştur (durum: aktif), `_Index.md`'ye ekle, ilk kararları yaz.
6. Kullanıcı öneriden saparsa sapmanın nedenini sor ve `Kurallar.md` veya `20-Stack/`'e işle — sistem böyle öğrenir.
