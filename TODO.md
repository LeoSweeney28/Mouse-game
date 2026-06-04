# TODO

- [x] Refactor `src/game/update.js` by caching common values per-frame and removing a few repeated lookups (no gameplay changes).
- [ ] Refactor `src/game/update.js` by extracting helpers for: player, enemies, boss, obstacles, telegraphs, bullets, collisions, spawning.
- [ ] Reduce per-frame overhead in `src/game/update.js` further (cache more values, reduce repeated math).
- [ ] Keep behavior identical (no tuning/constant changes), just structure + micro-optimizations.
- [x] Ensure formatting/lint compliance.
- [ ] Run test suite to confirm no regressions (Playwright). 


