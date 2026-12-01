---
name: kurulum
description: İkinci beyni yeni bir kullanıcıya göre kurar; kullanıcıyı tanır, bilgisayarındaki geçmiş projeleri bulur, seçtiklerini analiz eder ve Profil, Çalışma Tarzı, Zevk, Stack, Desen ve Playbook dosyalarını kanıtla oluşturur. Tetik - ilk oturum (Profil boş), "beynimi kur", "kurulum", "profilimi baştan oluştur".
---

# Kurulum

<!-- VAULT_ROOT -->
Vault kökü: bu dosyanın üç üst klasörü (`.claude/skills/kurulum/SKILL.md`).

Hedef: kullanıcı hakkında **hiçbir şey varsaymadan**, onun projelerinden ve cevaplarından bir profil çıkarmak. Kısa tut; kullanıcıyı formla boğma.

## 1. Hazırlık
`node scripts/init.mjs` çalıştır (eksik başlangıç dosyalarını oluşturur, var olana dokunmaz).

## 2. Tanış (en fazla 4 soru, tek mesajda)
1. Nasıl hitap edeyim, ne iş yapıyorsun / hangi seviyedesin?
2. Şu an neye doğru ilerliyorsun (ör. full-stack olmak, ürün çıkarmak, iş bulmak)?
3. Projelerin genelde nerede duruyor? (klasör yolları; bilmiyorsa "sen tara" diyebilir)
4. Analize dahil etmek istemediğin bir şey var mı?

Cevapları `10-Ben/Profil.md` → `## Kim` bölümüne `(beyan)` olarak yaz.

## 3. Projeleri bul
Kullanıcının verdiği yollarda, yol verilmediyse onun izniyle ev dizinindeki yaygın yerlerde (Masaüstü, Belgeler, `projects`, `dev`, `code`, `source/repos`, `IdeaProjects` vb.) **en fazla 3 seviye** derinlikte proje işaretlerini ara: `.git`, `package.json`, `pyproject.toml`, `requirements.txt`, `*.csproj`/`*.sln`, `pom.xml`, `build.gradle`, `go.mod`, `Cargo.toml`, `composer.json`, `index.html`.
- `node_modules`, `.venv`, `vendor`, oyun, sistem ve indirme klasörlerini atla.
- Dosya içeriğini bu aşamada okuma; sadece listele.

Kullanıcıya tablo göster: ad · yol · tahmini tür/stack · commit sayısı · son tarih · kullanıcının commit payı (`git shortlog -sn`). Sorular:
- Hangilerini analiz edeyim? (öneri: son 1-2 yılın, kendi yazdığı, en büyük projeleri)
- Ekip projesi ya da başkasından alınmış olan var mı?

## 4. Analiz et
Seçilen her proje için `proje-analiz` skill'inin 1-3. adımlarını uygula (her biri için `30-Projeler/<slug>/Proje.md` + index satırı). Profil sentezini her projeden sonra değil, **hepsi bitince bir kez** yap.

## 5. Sentezle
Tüm `Proje.md` dosyalarını birlikte okuyup doldur:
- `20-Stack/*.md` — her konu için seçim, durum (2+ proje = varsayılan), neden, kanıt
- `10-Ben/Calisma-Tarzi.md` — planlama, git akışı, test, dokümantasyon, deploy, AI kullanımı
- `10-Ben/Zevk.md` — tasarım dili, kod estetiği, ürün yaklaşımı
- `40-Desenler/` — 2+ projede tekrar eden ya da bilinçli tasarlanmış çözümler (`Sablonlar/Desen.md`) + `_Index.md`
- `50-Playbook/Yeni-Proje.md` — git geçmişlerindeki sıraya bakarak kullanıcının tipik proje akışı
- `60-Dersler/Dersler.md` — yeniden yazılan, geri alınan, yarım kalan şeylerden dersler
- `10-Ben/Profil.md` — "Tek paragrafta düşünme biçimi" ve kanıtlı güçlü yönler

## 6. Doğrula
Kullanıcıya **kısa** bir özet sun (en fazla 10 madde: "senin hakkında şunları çıkardım") ve en önemli 3-5 `(çıkarım?)` maddesini soru olarak sor. Cevapları `(beyan)` olarak işle, yanlışları düzelt. En son `10-Ben/Profil.md` içindeki `durum: bos` satırını kaldır.

## 7. Bitir
Kullanıcıya şunları söyle:
- Başka proje klasörlerinde de kullanmak için `node scripts/global-kur.mjs` (isteğe bağlı)
- Yeni proje için "yeni proje başlatalım"; sonradan proje eklemek için "şu projeyi analiz et"
