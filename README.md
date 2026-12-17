# Block Blast Puzzle
Tier 1 English 8x8 block puzzle. Package com.tanvir.blockblast, repo: block-blast-puzzle.
## TODO before first APK
1. Create Unity Ads dashboard project "Block Blast Puzzle" (Android, not child-directed),
   placements BP_Banner_Android / BP_Rewarded_Android / BP_Interstitial_Android (Active).
2. Paste Game ID into src/ads.js GAME_ID (currently 'TODO_NEW' — ads init safely skipped,
   Adsterra banner fallback only until then). NEVER reuse another app's Game ID.
3. Create dedicated Adsterra placement later (currently Sheru/Turbo key as fallback).
## Build route (Turbo pattern)
GitHub repo -> upload block-blast-src.zip -> Unpack workflow -> Build & Release workflow
(version input) -> APK. Signing: KEYSTORE_HEX secret (same keystore as Turbo) — set in repo secrets.
Publish gating: Tanvir tests APK and says OK before APKPure.
