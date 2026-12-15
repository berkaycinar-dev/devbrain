@AGENTS.md

# Claude Code eki

Çekirdek talimat yukarıdaki `AGENTS.md`'dir (istemciden bağımsız). Bu bölüm yalnızca Claude Code'a özgü mekanizmaları anlatır; `AGENTS.md` → "Claude Code dışındaki istemciler" bölümü burada geçerli değildir.

## Hook'lar

- **SessionStart** `scripts/context.mjs` özetini bağlama ekler (`node scripts/context.mjs` elle çalıştırmaya gerek yok).
- **Hafıza borcu:** iş yapılmış (dosya yazan araç, ajan, git commit ya da Checkpoint güncellemesi) ve 5+ mesajlık bir oturum kart yazılmadan biterse sonraki oturum başında "HAFIZA BORCU" çıkar. Saf sohbet ve araştırma borç sayılmaz.
- **ACİL:** Hook "ACİL" derse (kullanım limiti ≥%90; kullanıcı mesajında ve araç çağrısından sonra, ajanlarda da) önce checkpoint'i güncelle, uzun yeni iş başlatma.

## Çalışma düzeni: arka plan ajanları

Önerilen varsayılan; `setup` sırasında sorulur, cevap `10-Me/Rules.md`'ye kural olarak yazılır. Rules.md'de aksi bir kural yoksa bu düzen uygulanır. Kullanıcı ana oturumu seçtiyse görevler ana oturumda yapılır; checkpoint protokolü her iki durumda da geçerlidir.

- **Devret:** Proje görevleri (kod yazma, kurulum, test, analiz gibi çok adımlı işler) ana oturumda yapılmaz; her biri arka plan ajanına verilir (Agent, `run_in_background`). Ana oturum sohbet ve koordinasyon için boş kalır. Başlatırken `Session/Checkpoint.md`'ye satır ekle.
- **Ajan checkpoint'i:** Ajan prompt'una şunu ekle: "önemli adımda ve ACİL uyarısı gelince `<vault>/Session/Checkpoint.md`'deki kendi satırını güncelle (tek satır, en fazla 300 karakter)" (`<vault>` = bu klasörün mutlak yolu). Ajana yeni iş ya da geri bildirim iletirken (SendMessage) checkpoint satırını da güncelle.
- **Ana oturumda kalır:** kısa sorular, hafıza dosyası okuma/yazma, koordinasyon.
- **Sürerken:** Sohbet serbest devam eder. Durum yalnızca sorulunca, karar gerekince ya da iş bitince tek satırla aktarılır.
- **Bitince:** Ajan raporu gelince sonucu doğrula, kullanıcıya kısa aktar, Checkpoint satırını sil.
