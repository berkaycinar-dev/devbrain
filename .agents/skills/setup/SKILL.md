---
name: setup
description: "devbrain'i yeni bir kullanıcıya göre kurar. 2-3 soruyla kullanıcıyı tanır, GitHub profil linkini ister, oradaki repoları inceleyip Profil, Çalışma Tarzı, Zevk, Stack, Desen ve Playbook dosyalarını kanıtla oluşturur. Tetik - ilk oturum (Profil boş), \"beynimi kur\", \"kurulum\", \"profilimi baştan oluştur\"."
---
<!-- devbrain:skill-stub -->
# setup

Bu skill'in tek kaynağı `.claude/skills/setup/SKILL.md`. Önce o dosyayı oku ve adımlarını uygula; oradaki göreli yollar vault köküne göredir.
Claude Code'a özgü adımlar (hook, arka plan ajanı, SendMessage, `.claude/settings.local.json` erişimi) için vault kökündeki `AGENTS.md` → "Claude Code dışındaki istemciler" bölümünü uygula.

Bu dosya `node scripts/adapters.mjs` ile üretilir; elle düzenleme, kaynağı düzenleyip script'i çalıştır.
