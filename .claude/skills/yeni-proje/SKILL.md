---
name: yeni-proje
description: Yeni bir projeyi kullanıcının verdiği klasörde, onun geçmişinden öğrenilmiş stack, mimari ve playbook ile başlatır ve beyne bağlar. Tetik - "şurada yeni bir klasör kur", "<yol>'da yeni proje başlat", "yeni proje başlatalım", "şu fikri projeye dönüştür", "bunu benim tarzımda kur".
---

# Yeni proje

<!-- VAULT_ROOT -->
Vault kökü: bu dosyanın üç üst klasörü (`.claude/skills/yeni-proje/SKILL.md`). Aşağıdaki yollar bu köke göredir.

Model: beyin klasörü kontrol merkezidir. Kod **yalnızca proje klasöründe** yaşar; beyinde `Proje.md` (yol, kararlar, kurallar, dersler) tutulur. Proje klasörü vault'un içinde olamaz.

Profil boşsa (`10-Ben/Profil.md` içinde `durum: bos`) önce `kurulum`'u öner; yine de devam etmek isterse genel iyi pratiklerle ilerle ve kararları kaydet.

## 1. Hedef klasör
- Kullanıcı yolu verdiyse onu kullan. Göreli ya da kısa verdiyse ("masaüstünde X") mutlak yola çevir ve tek satırla teyit et.
- Yol vermediyse sor. Tahmin etme.
- Klasör varsa ve boş değilse dur, içeriği göster, ne yapılacağını sor. Asla üzerine yazma.
- Slug: klasör adından küçük harf, tireli.

## 2. Oku
`10-Ben/Kurallar.md`, `10-Ben/Calisma-Tarzi.md`, `10-Ben/Zevk.md`, `20-Stack/*`, `50-Playbook/Yeni-Proje.md`, ilgili `40-Desenler/`. `30-Projeler/_Index.md`'den türü en yakın 1-2 projeyi aç; Kararlar ve Dersler bölümlerini uygula.

## 3. Öneri (kod yazmadan, kısa)
- Stack: her katman için varsayılan + kanıt proje. Projeye uymayan varsayılanı açıkça söyle.
- Klasör yapısı ve ilk 3-5 milestone (playbook sırasıyla).
- Yalnızca gerçekten belirsiz olanı sor.

## 4. Onaydan sonra kur
1. Klasörü oluştur, `git init -b main`.
2. Beyne kaydet: `Sablonlar/Proje.md`'den `30-Projeler/<slug>/Proje.md` (durum: aktif, `yol: <mutlak yol>`, ilk kararlar), `_Index.md`'ye satır.
3. Bağla: `node scripts/proje.mjs bagla <slug> <yol>` → klasör Claude'un erişim listesine girer (`.claude/settings.local.json`). Kesin olarak bir sonraki oturumdan geçerlidir; bu oturumda izin sorulursa kullanıcı onaylar.
4. İskeleti playbook sırasıyla kur: iskelet → lint/format/test → ilk özellik. İki dilli README (Kurallar). İlk commit kullanıcının commit stiliyle.
5. Kurulum komutlarını (`npm create`, `npm install`) proje klasöründe çalıştır; komutlarda mutlak yol ya da `git -C <yol>` kullan.

## 5. Sonra
- Kullanıcı öneriden saparsa nedenini sor; `Kurallar.md` veya `20-Stack/`'e işle.
- Oturum kapanışında `beyin` skill'inin kapanış adımları (kartta proje slug'ı).
