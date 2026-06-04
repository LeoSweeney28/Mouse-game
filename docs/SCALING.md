# Wave/scaling docs

This document explains how stage scaling is computed.

## 1) Where scaling lives
All stage/tuning math is in:
- `src/systems/scaling.js`

## 2) What gets computed
### `stageProgress(stage, maxStage)`
Returns a normalized progress value `p` in `[0, 1]`.

### `waveDifficulty(stage, maxStage, difficulty)`
Returns a profile object used by the game loop.

It computes:
- `progress` : normalized `p`
- `spawnDecayPerSec` : how fast spawn interval tightens over time
- `passiveSpeedGrowth` : how quickly player speed multiplier grows
- `chaosChance` : chance to spawn extra chaos enemies
- `extraSpawnChance` : additional chance to spawn more
- `obstacleIntervalScale` : obstacle scheduling tightness factor
- `bossWarningTime` : how long the boss warning telegraph lasts

## 3) Difficulty multipliers
`difficulty` supports:
- `easy`
- `normal`
- `hard`

The multipliers scale spawn, speed, boss timing, and chaos chance.

## 4) Output contract
The game expects the same property names.
If you change scaling values, keep the same object shape.

