---
name: brain-audit
description: "Beyinde yazılı olanın hâlâ doğru olup olmadığını denetler (açık konular, oturum kartları, kurallar, proje kayıtları); salt okunur, onaysız yazmaz. Tetik - yalnızca kullanıcı açıkça \"beyni denetle\", \"hafızayı kontrol et\", \"açık konular güncel mi\", \"brain audit\" dediğinde. Oturum başında, hook uyarısıyla ya da kendiliğinden başlatma."
---
<!-- devbrain:skill-stub -->
# brain-audit

Bu skill'in tek kaynağı `.claude/skills/brain-audit/SKILL.md`. Önce o dosyayı oku ve adımlarını uygula; oradaki göreli yollar vault köküne göredir.
Claude Code'a özgü adımlar (hook, arka plan ajanı, SendMessage, `.claude/settings.local.json` erişimi) için vault kökündeki `AGENTS.md` → "Claude Code dışındaki istemciler" bölümünü uygula.

Bu dosya `node scripts/adapters.mjs` ile üretilir; elle düzenleme, kaynağı düzenleyip script'i çalıştır.
