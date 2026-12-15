// Tek ayar kaynağı: hook'lar, script'ler ve testler sınırları buradan okur.
// Dokümanlar (AGENTS.md, skill'ler, README) bu değerlere atıf yapar; değiştirirsen onları da güncelle.

// ── Oturum kartları (Session/Last-Session.md) ─────────────────
export const CARDS_KEEP = 5; // bu kadar kart kalır, eskiler 90-Archive/Sessions.md'ye (scripts/cards.mjs arsivle)
export const CARD_MAX_CHARS = 1000; // kart başına üst sınır (başlık dahil)

// ── Kurallar (10-Me/Rules.md) ─────────────────────────────────
export const RULE_MAX_CHARS = 300; // satır bundan uzunsa ayrıntı Rules-Detail.md'ye taşınmalı ve (ayrıntı: …) bırakılmalı
export const RULE_TEXT_MAX_CHARS = 200; // "— neden:" ve ayrıntı bağlantısı hariç kural metni

// ── Checkpoint (Session/Checkpoint.md) ────────────────────────
export const CHECKPOINT_LINE_MAX = 300; // satır başına; ayrıntı Project.md'ye ya da ajan raporuna

// ── Açık konular (Session/Open-Topics.md) ─────────────────────
export const TOPIC_STALE_DAYS = 7;
// Satır sonunda isteğe bağlı durum etiketi: "… — sonraki: <adım> [durum]". Etiket yoksa "bekliyor".
//   bekliyor        eyleme açık; eskirse denetim işaretler
//   yanit           kullanıcıdan ya da dışarıdan yanıt bekleniyor; eskirse denetim işaretler
//   hatirlatma-yok  kullanıcı kendisi açacak; oturum başında gösterilmez, eskimiş sayılmaz
export const TOPIC_STATUSES = ["bekliyor", "yanit", "hatirlatma-yok"];

// ── Hafıza borcu (SessionEnd) ─────────────────────────────────
export const DEBT_MIN_PROMPTS = 5; // daha kısa oturum kart gerektirmez
// Bu araçlardan biri kullanıldıysa oturumda iş yapılmış sayılır (saf sohbet/araştırma borç değildir).
export const DEBT_WORK_TOOLS = ["Edit", "Write", "MultiEdit", "NotebookEdit", "Agent", "Task"];

// ── Oturum başı bağlamı (scripts/context.mjs) ─────────────────
// Toplam UTF-8 byte bütçesi. Claude Code büyük hook çıktısını dosyaya atıp modele yalnız başını
// gösterebiliyor; bütçe bunun altında kalmak için.
export const CONTEXT_BUDGET_BYTES = 5500;
// Bölüm başına ilk tur üst sınırları (byte). Artan bütçe ikinci turda öncelik sırasıyla dağıtılır.
export const CONTEXT_CAPS = {
  checkpoint: 2200,
  debt: 500,
  rules: 2200,
  profile: 400,
  projects: 600,
  lastCard: 600,
  topics: 800,
};
// Satır kırpma kademeleri (karakter): önce satırlar kısaltılır, sığmazsa sondan satır düşer.
export const CONTEXT_LINE_LEVELS = {
  rules: [160, 120, 90, 70],
  topics: [100, 80],
  lastCard: [300, 200],
  projects: [200],
};
