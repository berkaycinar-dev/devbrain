---
name: new-project
description: Yeni bir projeyi kullanıcının verdiği klasörde, onun geçmişinden öğrenilmiş stack, mimari ve playbook ile başlatır ve beyne bağlar. Tetik - "şurada yeni bir klasör kur", "<yol>'da yeni proje başlat", "yeni proje başlatalım", "şu fikri projeye dönüştür", "bunu benim tarzımda kur"; kendiliğinden - başka bir projenin oturumunda bile yeni bir repo ya da ayrı proje klasörü açıldığında (yalnızca kayıt adımları: 4.2, 4.3 ve 5).
---

# Yeni proje

<!-- VAULT_ROOT -->
Vault kökü: bu dosyanın üç üst klasörü (`.claude/skills/new-project/SKILL.md`). Aşağıdaki yollar bu köke göredir.

Model: beyin klasörü kontrol merkezidir. Kod **yalnızca proje klasöründe** yaşar; beyinde `Project.md` (yol, kararlar, kurallar, dersler) tutulur. Proje klasörü vault'un içinde olamaz.

Profil boşsa (`10-Me/Profile.md` içinde `durum: bos`) önce `setup`'u öner; yine de devam etmek isterse genel iyi pratiklerle ilerle ve kararları kaydet.

## 1. Hedef klasör
- Kullanıcı yolu verdiyse onu kullan. Göreli ya da kısa verdiyse ("masaüstünde X") mutlak yola çevir ve tek satırla teyit et.
- Yol vermediyse sor. Tahmin etme.
- Klasör varsa ve boş değilse dur, içeriği göster, ne yapılacağını sor. Asla üzerine yazma.
- Slug: klasör adından küçük harf, tireli.

## 2. Oku
`10-Me/Rules.md`, `10-Me/Workflow.md`, `10-Me/Taste.md`, `20-Stack/*`, `50-Playbook/New-Project.md`, ilgili `40-Patterns/`. `30-Projects/_Index.md`'den türü en yakın 1-2 projeyi aç; Kararlar ve Dersler bölümlerini uygula.

## 3. Öneri (kod yazmadan, kısa)
- Stack: her katman için varsayılan + kanıt proje. Projeye uymayan varsayılanı açıkça söyle.
- Klasör yapısı ve ilk 3-5 milestone (playbook sırasıyla).
- Yalnızca gerçekten belirsiz olanı sor.

## 4. Onaydan sonra kur
1. Klasörü oluştur, `git init -b main`.
2. Beyne kaydet: `Templates/Project.md`'den `30-Projects/<slug>/Project.md` (durum: aktif, `yol: <mutlak yol>`, ilk kararlar), `_Index.md`'ye satır.
3. Bağla: `node scripts/project.mjs bagla <slug> <yol>` → klasör Claude'un erişim listesine girer (`.claude/settings.local.json`). Kesin olarak bir sonraki oturumdan geçerlidir; bu oturumda izin sorulursa kullanıcı onaylar.
4. İskeleti playbook sırasıyla kur: iskelet → lint/format/test → ilk özellik. README dili ve biçimi kullanıcının Kurallar'ına ve Çalışma Tarzı'na göre. İlk commit kullanıcının commit stiliyle.
5. Kurulum komutlarını (`npm create`, `npm install`) proje klasöründe çalıştır; komutlarda mutlak yol ya da `git -C <yol>` kullan.

## 5. Sonra
- Proje public olduysa kullanıcının `Rules.md`'sindeki public proje adımlarını (ör. portfolyoya ekleme) aynı oturumda uygula.
- Kullanıcı öneriden saparsa nedenini sor; `Rules.md` veya `20-Stack/`'e işle.
- Oturum kapanışında `brain` skill'inin kapanış adımları (kartta proje slug'ı).
