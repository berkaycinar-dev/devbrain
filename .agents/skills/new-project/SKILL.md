---
name: new-project
description: "Yeni bir projeyi kullanıcının verdiği klasörde, onun geçmişinden öğrenilmiş stack, mimari ve playbook ile başlatır ve beyne bağlar. Tetik - \"şurada yeni bir klasör kur\", \"<yol>'da yeni proje başlat\", \"yeni proje başlatalım\", \"şu fikri projeye dönüştür\", \"bunu benim tarzımda kur\"; kendiliğinden - başka bir projenin oturumunda bile yeni bir repo ya da ayrı proje klasörü açıldığında (yalnızca kayıt adımları: 4.2, 4.3 ve 5)."
---
<!-- devbrain:skill-stub -->
# new-project

Bu skill'in tek kaynağı `.claude/skills/new-project/SKILL.md`. Önce o dosyayı oku ve adımlarını uygula; oradaki göreli yollar vault köküne göredir.
Claude Code'a özgü adımlar (hook, arka plan ajanı, SendMessage, `.claude/settings.local.json` erişimi) için vault kökündeki `AGENTS.md` → "Claude Code dışındaki istemciler" bölümünü uygula.

Bu dosya `node scripts/adapters.mjs` ile üretilir; elle düzenleme, kaynağı düzenleyip script'i çalıştır.
