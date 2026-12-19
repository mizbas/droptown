# スキン効果・レア度・ダブりLv — design

**Why:** gacha skins were looks only; the user wanted skins to matter, with rarity rates and duplicates that raise a skill multiplier up to a cap.

**Approaches considered:** (1) effects offline only, (2) tiny effects everywhere, (3) an online room rule "スキン効果" (default off). The user picked 3, so online battles between friends stay fair unless the room opts in.

**Decided:**
- Rarity: ★1 (いちご・ミント・レモン・ドーナツ・スイカ) 60%, ★2 (ほし・ハート・しましま) 30%, ★3 (にじ・ゴールド) 10%. Roll the ★, then a skin of that ★ uniformly.
- Duplicates level a skin up, Lv1→Lv5. A spin that hits a Lv5 skin refunds 30 coins.
- One effect per skin. The boost is ★1 +2%/Lv, ★2 +2.5%/Lv, ★3 +3%/Lv. Trophy skins are not in the gacha and are always Lv5 at ★3 strength.
- Effects: speed, vacuum gauge gain, dash/magnet/big/shield duration, lid wearing off faster, swallow (tip) speed, starting size, coins after a match.
- Where effects apply:
  - Stage and offline battle: always, on the player's hole only (CPUs get none).
  - Online: only when the room's rule is on. Clients send their skin's level in `hello` and the host applies effects (host-authoritative). A client gets the coin bonus only when the rule is on.
- Old saves: owned skins load at Lv1, trophies at Lv5.
