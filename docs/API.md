# Mouse Dodge — Developer API Reference

## Quick Reference

### State Object
```javascript
state = {
  // Entities
  player: { x, y, prevX, prevY, vx, vy, r, shape },
  enemies: [],
  boss: { /* boss object */ },
  bullets: [],
  mines: [],
  obstacles: [],
  telegraphs: [],
  obstacleTelegraphs: [],
  particles: [],
  
  // Game state
  stage: 1,
  difficulty: 'normal', // 'easy', 'normal', 'hard'
  score: 0,
  survivedCount: 0, // enemies cleared
  elapsed: 0, // seconds in current run
  running: false,
  paused: false,
  
  // Boss state
  bossActive: false,
  bossPending: false,
  boss: null,
  bossTimer: 0,
  bossPendingTimer: 0,
  bossSpawnTele: null,
  
  // Progression
  nextStageTime: 20,
  speedMultiplier: 1,
  spawnInterval: 1100, // ms
  lastSpawn: 0,
  
  // Rendering
  drawPlayerX, drawPlayerY, drawPlayerAngle, drawPlayerScale,
  
  // UI
  cursorShape: 'square', // or 'circle'
  cursorScale: 0.9,
  mouse: { x: 0, y: 0 },
  
  // Debug
  debugMode: false,
  debugSandboxMode: false,
  debugInvulnerable: false,
  debugPathLines: false,
}
```

---

## Entity Types

### Player
```javascript
{
  x, y,              // current position
  prevX, prevY,      // position last frame
  vx, vy,            // velocity
  r,                 // radius
  shape: 'circle',   // or 'square'
}
```

### Enemy (Base)
```javascript
{
  x, y,              // position
  dx, dy,            // direction (usually normalized)
  r,                 // radius
  speed,             // units per second
  type,              // 'straight', 'homing', etc.
  color,             // hex string
  shape,             // 'circle', 'square', 'triangle', etc.
  phase,             // integer phase (1, 2, 3)
  phaseTimer,        // time in current phase
  hp,                // health (usually 1)
  safeTime,          // invulnerability after spawn
  reason,            // 'spawn', 'telegraph', 'boss_summon', etc.
  life,              // lifetime (some types only)
  wobTimer,          // wobble accumulator (phaser)
  
  // Type-specific
  // homing: turnRate, homingTime, homingFade, homingActive
  // zigzag: amp (amplitude), phase, freq (frequency)
  // orbit: orbitRadius, orbitSpeed, orbitAngle, orbitTime, orbitBreakSpeed
  // shooter: shootTimer, shootInterval, shotsFired
  // charger: chargeDx, chargeDy, dashSpeed, warnTimer, warnDuration, chargeLen
  // dasher: warnTimer, warnDuration, dashSpeed, dashing, dashTime, dashDuration
  // chaser: chaseTimer, chaseTime, chaseTurnRate, chaseLead, chaseTrail[]
  // mine: mineTimer, mineInterval
  // bouncer: bounceCount
  // gravityMine: pullRange, pullStrength
  // phaser: visible, visibleDuration, invisibleDuration
}
```

### Boss
```javascript
{
  x, y,              // position
  dx, dy,            // direction
  r,                 // radius
  speed,             // base movement speed
  color,             // hex
  
  // Lifecycle
  life,              // elapsed seconds in fight
  duration,          // total duration of fight
  enraged,           // boolean, true when 70% done
  
  // Movement
  retargetTimer,     // cooldown for direction change
  jitter,            // accumulated wobble
  
  // Abilities (all have: Timer, Interval, optional Count/Salvos)
  burstTimer, burstInterval, burstCount,
  aimedTimer, aimedInterval, aimedSalvos,
  dashTimer, dashDuration, dashSpeedMul,
  shieldTimer, shieldActive,
  summonTimer, summonCooldown,
  orbTimer, orbInterval, orbCount,
  
  // Visuals
  pulseActive, pulseTimer, pulseLeadTime,
  abilitySeed,
  stageValue,        // stage boss spawned at
}
```

### Bullet
```javascript
{
  x, y,              // position
  vx, vy,            // velocity
  r,                 // radius
  color,             // hex
  
  // Optional
  homing: false,     // is homing projectile
  homingTimer: 0,    // elapsed homing time
  homingDuration: 1.2, // total homing duration
  turnRate: 0.8,     // steering rate (radians/sec)
  life: 0,           // elapsed lifetime
  maxLife: 2.0,      // total lifetime (null = infinite)
}
```

### Obstacle
```javascript
{
  x, y,              // position
  w, h,              // dimensions
  r,                 // approximate radius
  color,             // hex
  shape,             // 'rect-h', 'rect-v', 'square', 'bar'
  motion,            // 'static', 'horizontal', 'vertical', 'drift', 'oscillate'
  vx, vy,            // velocity
  phase,             // phase for oscillate
  life,              // remaining lifetime
  maxLife,           // total lifetime
  bounds,            // bounce margin
}
```

### Telegraph
```javascript
{
  // Enemy telegraph
  x, y,              // position
  side,              // 0=left, 1=right, 2=top, 3=bottom
  t,                 // remaining time (milliseconds)
  alpha,             // opacity for rendering
  reason: 'telegraph',
  
  // Obstacle telegraph (same position/time but includes shape/motion)
  shape,             // 'rect-h', 'rect-v', 'square', 'bar'
  motion,            // 'static', 'horizontal', etc.
  w, h,              // dimensions
  vx, vy,            // velocity
  phase,             // for oscillate
  color,             // hex
}
```

### Particle
```javascript
{
  x, y,              // position
  vx, vy,            // velocity
  r,                 // radius
  color,             // hex
  life,              // elapsed time
  maxLife,           // total lifetime
}
```

---

## Core Functions (Exports)

### `src/core/config.js`
```javascript
export const settings = { /* default config */ }
export const DEFAULTS = { /* constants */ }
```

### `src/core/utils.js`
```javascript
export function rand(min, max)           // uniform random
export function lerp(from, to, t)        // linear interpolation
export function easeInOutCubic(t)        // easing function (0-1 → eased)
export function squareCircleHit(x1, y1, r1, x2, y2, r2) // collision test
export function drawEllipse(ctx, ...)    // canvas helper
```

### `src/game/state.js`
```javascript
export function createGameState({ settings, bestScore })
// Returns mutable state object with all entities and game vars
```

### `src/game/update.js`
```javascript
export function createUpdateGame({ state, settings, ... })
// Returns update(dt) function that steps simulation
```

### `src/game/render.js`
```javascript
export function createRenderGame({ state, settings, ... })
// Returns renderGame(ctx) function that draws frame
```

### `src/game/factories.js`
```javascript
export function createBoss({ stage, width, height, speedMultiplier, rand, bossColor, spawnX, spawnY })
// Returns boss object

export function createSpawnEnemy({ reason, stage, difficulty, elapsed, speedMultiplier, width, height, mouse, rand, randomEnemySize, chooseEnemyShape, chaosMode })
// Returns enemy object spawned from edge

export function createTelegraphEnemy({ tele, stage, difficulty, elapsed, speedMultiplier, width, height, mouse, rand, randomEnemySize, chooseEnemyShape })
// Returns enemy object spawned from telegraph

export function createDebugEnemy({ type, stage, elapsed, speedMultiplier, width, height, player, rand, randomEnemySize, chooseEnemyShape })
// Returns enemy object for debug spawn

export function createObstacleTelegraph({ stage, width, height, mouse, player, rand, settings, chooseObstacleShape, chooseObstacleMotion, chooseObstacleColor, randomObstacleTone })
// Returns telegraph object for obstacle
```

### `src/systems/rules.js`
```javascript
export function randomEnemySize(type, stageValue, rand)
// Returns random radius for enemy type at stage

export function chooseEnemyShape(type, stageValue, roll)
// Returns shape string ('circle', 'square', etc.)

export function chooseObstacleShape()
// Returns obstacle shape ('rect-h', 'rect-v', 'square', 'bar')

export function chooseObstacleMotion(shape, stageValue)
// Returns motion type ('static', 'horizontal', etc.)

export function chooseObstacleColor(shape, roundValue)
// Returns hex color string

export function randomObstacleTone(shape, stage, chooseObstacleColorFn)
// Returns hex color with randomization

export function applyEnemyPhase(enemy)
// Mutates enemy to apply phase transition effects

export function bossColor(stageValue)
// Returns hex color for boss at stage

export function enemyDebugText(enemy, roundValFn)
// Returns formatted debug string for display
```

### `src/systems/scaling.js`
```javascript
export function waveDifficulty(stage, maxStage, difficulty)
// Returns profile object with difficulty curves

export function spawnInitial(spawnBase)
// Returns initial spawn interval

export function spawnTarget(spawnBase, stage)
// Returns target spawn interval at stage

export function speedTargetMultiplier(currentSpeed, stage)
// Returns target speed multiplier at stage
```

---

## Test Hooks (Console)

Available when `window.__TEST_API__` is defined:

```javascript
window.__TEST_API__.forceBoss()         // skip to boss
window.__TEST_API__.beginStageEnd()     // start stage end sequence
window.__TEST_API__.advanceStage()      // move to next stage
window.__TEST_API__.scheduleSpawn()     // queue one enemy spawn
window.__TEST_API__.scheduleObstacle()  // queue one obstacle spawn
window.__TEST_API__.triggerGameOver()   // end game
window.__TEST_API__.spawnEnemy()        // spawn one enemy now
window.__TEST_API__.spawnDebugEnemy(type, count) // spawn N debug enemies
window.__TEST_API__.returnToMainMenu()  // reset to menu
```

---

## Collision Functions

### AABB vs Circle (Square vs Circle)
```javascript
// Used for obstacles vs player, boss vs player
const hit = Math.abs(playerX - obstacleX) < halfW + playerR &&
            Math.abs(playerY - obstacleY) < halfH + playerR;
```

### Circle vs Circle
```javascript
// Used for enemy vs player
const dx = e.x - player.x;
const dy = e.y - player.y;
const dist = Math.hypot(dx, dy);
const hit = dist < (e.r + player.r);
```

---

## Event Flow

### Game Start
1. `startGame()` called
2. `resetRunState()` clears all entities
3. `state.running = true`
4. First `loop()` frame executes
5. Player can move mouse

### Enemy Spawn
1. `spawnEnemy()` or `scheduleSpawn()` called
2. If scheduling, telegraph added to `state.telegraphs`
3. Telegraph timer counts down
4. When `t <= 0`, `createTelegraphEnemy()` called
5. Enemy added to `state.enemies`
6. `safeTime = 0.45` prevents immediate collision

### Enemy Death
1. Enemy leaves screen bounds (x < -120 or y > height + 120)
2. `spawnParticles()` burst
3. Points awarded: `basePoints * multiplier()`
4. Enemy removed from array (splice backward)
5. `survivedCount` incremented

### Boss Spawn
1. `state.bossPending = true` at stage end
2. Telegraph appears and grows (expanding ring visual)
3. Enemies on screen are cleared
4. When timer reaches 0 or arena is empty, `startBossFight()` called
5. `createBoss()` returns new boss object
6. Boss enters arena and starts ability cooldowns

### Boss Enrage
1. When `state.boss.life >= state.boss.duration * 0.7`
2. `b.enraged = true`
3. Speed, dash multiplier, and ability intervals updated
4. No visual telegraph — purely mechanical

### Stage Advance
1. `state.bossActive = false` when boss duration expires
2. `advanceStage()` called
3. Stage incremented
4. Speed and spawn interval easing starts
5. New boss will spawn at next threshold

---

## Configuration Tuning

### Difficulty Curves
Edit `src/systems/scaling.js`:
- `waveDifficulty()` — adjusts spawn rate, boss warning, ability timing
- `spawnTarget()` — spawn interval by stage
- `speedTargetMultiplier()` — speed growth by stage

### Game Balance
Edit `src/core/config.js`:
- `stageDuration` — how long to survive each stage
- `enemyMax` — hard cap on concurrent enemies
- `spawnBase` — baseline spawn interval
- `obstacleEnabled` — toggle obstacles

### Enemy Behavior
Edit `src/systems/rules.js`:
- `randomEnemySize()` — size ranges per type
- `chooseEnemyShape()` — shape assignments
- `applyEnemyPhase()` — phase transition effects

### Boss Abilities
Edit `src/game/factories.js`, function `createBoss()`:
- Burst count, interval, speed
- Aimed salvos, interval, lead time
- Dash duration, cooldown
- Minion count, spawn interval
- Orb count, interval, homing duration

---

## Common Mods

### Change enemy speed globally
In `src/game/factories.js`, `createBaseEnemy()`:
```javascript
const baseSpeed = rand(70, 140) * speedMultiplier * yourMultiplier;
```

### Make homing enemies harder
In `src/systems/rules.js`, `randomEnemySize()`:
```javascript
if(type === 'homing') { 
  return rand(12, 30) + stageBoost * 1.2;  // bigger
}
```

### Disable specific enemy type
In `src/game/factories.js`, `chooseSpawnType()`:
```javascript
// Remove line or add guard:
if(type === 'phaser') { type = 'straight'; }  // convert phasers to straight
```

### Make stages longer
In `src/core/config.js`:
```javascript
stageDuration: 40,  // was 20
```

### Add more chaos enemies
In `src/systems/scaling.js`, `waveDifficulty()`:
```javascript
chaosChance: profile.chaosChance * 2.0,  // spawn more chaos
```

---

**Last updated**: June 2026
