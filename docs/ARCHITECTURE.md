# Mouse Dodge — Architecture & Code Overview

## Project Structure

```
LeoSweeney28.github.io/
├── index.html           # Main HTML shell
├── style.css            # Global styles
├── game.js              # Module bootstrap
├── package.json         # Dependencies (Playwright for tests)
├── README.md            # Quick start
├── docs/
│   ├── GAMEPLAY.md      # Player guide
│   ├── ARCHITECTURE.md  # This file
│   └── API.md           # Developer API reference
├── src/
│   ├── core/
│   │   ├── config.js    # Settings & constants
│   │   └── utils.js     # Math, easing, helpers
│   ├── game/
│   │   ├── app.js       # Main loop & initialization
│   │   ├── state.js     # Initial game state factory
│   │   ├── update.js    # Simulation step
│   │   ├── render.js    # Canvas drawing
│   │   ├── input.js     # Mouse/keyboard wiring
│   │   ├── ui.js        # DOM helpers
│   │   ├── factories.js # Enemy/boss/obstacle creation
│   │   └── tutorial.js  # Tutorial slide system
│   └── systems/
│       ├── rules.js     # Enemy tables, shapes, colors
│       └── scaling.js   # Difficulty progression curves
└── tests/
    └── *.spec.js        # Playwright test suite
```

## Module Map

### `core/config.js`
**Purpose**: Single source of truth for tunable game parameters

```javascript
export const settings = {
  stageDuration: 20,          // seconds per stage
  multCap: 4,                 // max score multiplier
  spawnBase: 1100,            // ms between spawns
  obstacleEnabled: true,      // toggle obstacles
  obstacleTeleTime: 900,      // ms telegraph warning
  obstacleLifeBase: 3.8,      // obstacle lifetime
  obstacleBaseInterval: 6,    // seconds between obstacle spawns
  enemyMax: 25,               // hard cap on concurrent enemies
  maxStage: 20,               // highest stage
  chaosMode: false            // all enemy types equal weight
};
```

All numerical constants are in this file for easy tweaking.

---

### `core/utils.js`
**Purpose**: Shared math and drawing utilities

**Key exports**:
- `rand(min, max)` — uniform random in range
- `lerp(from, to, t)` — linear interpolation
- `easeInOutCubic(t)` — smooth easing function
- `squareCircleHit(x1, y1, r1, x2, y2, r2)` — AABB vs circle collision
- `drawEllipse(ctx, ...)` — helper to draw rotated circles

---

### `game/state.js`
**Purpose**: Factory that creates the initial game state object

Returns a mutable state object with:
- `player` — { x, y, vx, vy, r }
- `enemies` — array of enemy objects
- `bullets` — array of projectiles from bosses/enemies
- `obstacles` — array of static/moving obstacles
- `telegraphs` — array of enemy spawn warnings
- `obstacleTelegraphs` — array of obstacle spawn warnings
- `mines` — array of mine projectiles
- `particles` — array of explosion particles
- Game runtime state (stage, elapsed, score, etc.)

All arrays are pre-allocated or empty on start.

---

### `game/app.js`
**Purpose**: Main event loop and UI glue

**Responsibilities**:
1. **Initialization**
   - Creates canvas and canvas 2D context
   - Initializes game state
   - Wires input handlers (mouse, keyboard, buttons)
   - Loads settings from config
   - Caches DOM element references

2. **Main Loop** (`loop(timestamp)`)
   - Calls `updateGame(dt)` — step simulation
   - Calls `renderGame(ctx)` — draw frame
   - Updates HUD (score, time, multiplier, stage progress)
   - Manages boss spawn telegraph animation
   - Throttles DOM updates to ~140ms

3. **Game Control**
   - `startGame()` — begins a new run
   - `endGame()` — cleanup and overlay display
   - `resetRunState()` — clears all entities
   - `setPaused(v)` — pause/unpause with auto-pause on blur

4. **Settings UI**
   - `showSettings()` — populate form, display modal
   - `hideSettings()` — close modal
   - `applySettings()` — read form values, update `settings` object

5. **Debug Helpers**
   - `spawnDebugEnemy(type, count)` — manual spawn for testing
   - `setDebugSandboxMode(v)` — freeze enemy spawning
   - `startBossFight(force)` — jump to boss
   - Test hooks via `window.__TEST_API__`

---

### `game/update.js`
**Purpose**: Core game simulation

**Single large function** `createUpdateGame()` returns an `update(dt)` function that:

1. **Player updates** (lines 34–57)
   - Snaps player to cursor position with bounds clamping
   - Applies gravity mine pull force
   - Calculates velocity from position delta
   - Updates visual smoothing (drawPlayerX/Y, angle, scale)

2. **Enemy updates** (lines 77–315)
   - Per-enemy loop, iterating backward for safe removal
   - Updates phase timers and checks phase transitions
   - Type-specific behavior:
     - `homing` — steering toward cursor with fade-out
     - `zigzag` — sine-wave oscillation
     - `orbit` — circular motion around player, breaks to straight
     - `shooter` — bullet fire with leading
     - `splitter` — splits into two fast enemies
     - `charger` — warning phase → dash
     - `dasher` — repeated dashes with direction-based steering
     - `chaser` — active pursuit with steering
     - `mine` — periodic mine drops
     - `bouncer` — wall bouncing with renormalized velocity
     - `gravityMine` — slow movement with pull effect
     - `phaser` — visibility toggle + wobble
   - Removes enemies off-screen, awards points

3. **Boss updates** (lines 336–529)
   - Boss pending state (transition to active)
   - Boss active loop:
     - Ability cooldown timers
     - **Five ability types**: burst, aimed, dash, minion summon, orb volley
     - **Enrage logic** (70% elapsed) — speed up and attack faster
     - Movement with optional dash speed multiplier
     - Wall bouncing
     - Duration check for stage advancement

4. **Chaos spawn** (lines 534–537)
   - Small random chance to spawn chaos enemy if not boss pending

5. **Collision detection** (lines 539–567)
   - Enemy collision with player hitbox
   - Boss collision with player
   - Obstacle collision (telegraph fade time, rect + circle hit)

6. **Telegraph processing** (lines 569–615)
   - Decrement telegraph timers
   - Spawn enemy/obstacle when timer reaches 0
   - Use telegraph data (position, side, etc.)

7. **Obstacle updates** (lines 633–655)
   - Motion types: static, horizontal, vertical, drift, oscillate
   - Boundary bouncing (with reflection)
   - Lifetime countdown and removal

8. **Mine explosion** (lines 658–688)
   - Mine lifetime check
   - Collision with player
   - Radial bullet pattern on explode

9. **Bullet updates** (lines 690–716)
   - Homing bullets (steer toward player with turn rate)
   - Position update
   - Lifetime check (if maxLife set)
   - Collision with player
   - Off-screen removal

10. **Stage progression** (lines 718–746)
    - Speed and spawn interval easing between stages
    - Spawn scheduling updates

---

### `game/render.js`
**Purpose**: Canvas drawing

**Function** `createRenderGame()` returns `renderGame(ctx)` that draws:

1. **Clear canvas**
2. **Draw enemies**
   - Per-type shape rendering (circle, square, triangle, diamond, hexagon, arrow, bar)
   - Color-coded by type
   - Optional debug hitbox overlay
   - Phase labels in debug mode

3. **Draw boss** (if active)
   - Large hexagon with jitter/wobble
   - Ability telegraph indicators (pulse ring, shield glow)

4. **Draw obstacles**
   - Fading as lifetime expires
   - Shape-specific rendering
   - Optional debug hitbox

5. **Draw telegraphs**
   - Enemy spawn telegraph (small circle outline)
   - Boss spawn telegraph (large expanding ring)
   - Obstacle spawn telegraph (shape outline, translucent)

6. **Draw projectiles**
   - Bullets (small circles)
   - Homing orbs (circles with slight glow)

7. **Draw player**
   - Drawn smoothly (interpolated position, angle, scale)
   - Circle or square based on cursor setting
   - Responsive size based on cursorScale setting

8. **Draw mines**
   - Small circles with pulse animation

9. **Draw particles**
   - Explosion bursts when enemies die or collisions occur
   - Fade out over lifetime

10. **Debug overlays** (if enabled)
    - Enemy type labels
    - Enemy hitbox rectangles
    - Obstacle hitbox rectangles
    - Grid/collision regions (optional)

---

### `game/factories.js`
**Purpose**: Create game entities (enemies, boss, obstacles)

**Key exports**:

#### `createBoss()`
- Single boss object with all ability timers and state
- Properties: position, speed, radius, color, all 6 ability configs, enrage flag

#### `createSpawnEnemy()`
- Called when scheduling regular enemy spawns (from edge of screen)
- Determines enemy type based on difficulty
- **Chaos mode**: Equal 1-in-15 chance of all types
- Applies aim bias toward cursor
- Calls `createBaseEnemy()` to finish setup

#### `createTelegraphEnemy()`
- Called when telegraph timer expires
- Spawns enemy near telegraph position
- May mutate type based on stage (shooter, splitter, dasher, phaser, charger)

#### `createDebugEnemy()`
- Manual spawn for testing (F3 debug panel)
- Spawns at center, pointed away from player

#### `createBaseEnemy()`
- Common setup for all enemy types
- Type-specific properties:
  - `straight` — default
  - `fast` — speed 1.6×, smaller radius
  - `big` — speed 0.6×, larger radius
  - `zigzag` — amplitude, frequency, phase
  - `homing` — turnRate, homingTime, homingFade
  - `orbit` — orbitRadius, orbitSpeed, orbitTime, orbitAngle
  - `shooter` — shootTimer, shootInterval
  - `charger` — chargeDx, chargeDy, dashSpeed, warnTimer
  - `splitter` — phase 1 (will split)
  - `dasher` — warnTimer, dashSpeed, dashing flag
  - `chaser` — chaseTime, chaseTurnRate, chaseTrail array
  - `mine` — mineTimer, mineInterval
  - `bouncer` — bounceCount
  - `gravityMine` — pullRange, pullStrength
  - `phaser` — visible, visibleDuration, invisibleDuration, wobTimer

#### `createObstacleTelegraph()`
- Telegraph warning before obstacle spawns
- Determines shape, motion type, color
- Avoids spawning too close to player (mouseSpawnSafePadding)
- Falls back to corner positions if random placement fails 12 times

#### `chooseSpawnType()`
- Selects enemy type based on difficulty and stage
- **Chaos mode**: Uniform random from all types
- **Normal progression**: Difficulty-scaled curves (easy/normal/hard)
- Uses stage and time boost to unlock harder types
- Never returns impossible type combinations

---

### `game/input.js`
**Purpose**: Wire input handlers

**Handles**:
- Mouse move (updates `state.mouse.x/y`)
- Mouse click / touch (starts game, pauses)
- Keyboard:
  - `F3` — toggle debug panel
  - `B` — toggle debug sandbox
  - Number keys `1`–`0` — spawn enemy types
  - (Shift held) — spawn 5× instead of 1
- UI buttons:
  - Start, restart, return to menu
  - Settings show/hide
  - Difficulty selection
  - Tutorial navigation

---

### `game/ui.js`
**Purpose**: DOM helpers

**Exports**:
- `createDebugPanel()` — build debug controls DOM
- `updateDebugPanel()` — update debug info text
- `setDebugChromeVisible()` — show/hide debug overlay
- `showRoundBanner()` — flash stage number overlay
- `drawDebugEnemyHitbox()` — render enemy collision boxes
- `drawDebugObstacleHitbox()` — render obstacle collision boxes

---

### `game/tutorial.js`
**Purpose**: Tutorial slide system

**Features**:
- 5 tutorial slides with images and narration
- Play/pause animation
- Previous/next navigation
- Smooth transitions between slides

---

### `systems/rules.js`
**Purpose**: Game design tables and helpers

**Key tables**:
- `randomEnemySize(type, stage, rand)` — size distribution per type
- `chooseEnemyShape(type, stage)` — shape assignment per type
- `chooseObstacleShape()` — random obstacle shape (38/34/16/12%)
- `chooseObstacleMotion()` — random motion type (unlocks by stage)
- `chooseObstacleColor()` — color palette by shape and stage
- `applyEnemyPhase()` — phase transition effects (homing → faster, shooter → faster, etc.)
- `bossColor(stage)` — boss color ramp (orange → pink → red at stage 5+)

All these can be tuned without touching game logic.

---

### `systems/scaling.js`
**Purpose**: Difficulty progression curves

**Key exports**:
- `waveDifficulty(stage, maxStage, difficulty)` — returns profile object:
  - `chaosChance` — spawn extra chaos enemy
  - `extraSpawnChance` — spawn extra regular enemy
  - `obstacleIntervalScale` — multiplier for obstacle spawn rate
  - `bossWarningTime` — seconds before boss fight
  - `spawnDecayPerSec` — how fast spawn interval shrinks
  - `passiveSpeedGrowth` — speed multiplier growth per second

- `spawnInitial()` — initial spawn interval (ms)
- `spawnTarget()` — target spawn interval at stage N
- `speedTargetMultiplier()` — target speed multiplier at stage N

These curves determine difficulty ramp. Tuning them changes game feel significantly.

---

## Game Loop Flow

```
requestAnimationFrame(loop)
  ↓
loop(timestamp)
  ├─ Calculate dt (delta time since last frame)
  ├─ Call updateGame(dt)
  │  ├─ Update player position
  │  ├─ Update all enemies (behavior, movement, phase transitions)
  │  ├─ Update boss (abilities, enrage check)
  │  ├─ Check collisions (enemy, boss, obstacle, bullet)
  │  ├─ Process telegraphs (spawn entities when ready)
  │  ├─ Update obstacles (motion, lifetime)
  │  ├─ Update mines (explosion)
  │  ├─ Update bullets (movement, homing)
  │  └─ Update stage progression (easing, spawn interval)
  ├─ Call renderGame(ctx)
  │  ├─ Clear canvas
  │  ├─ Draw all entities
  │  └─ Draw HUD/overlays
  ├─ Update UI (score, time, boss timer, stage progress)
  └─ Return to step 1 next frame
```

---

## Key Design Patterns

### Immutable Settings
- Game settings live in `src/core/config.js`
- Changes take effect immediately (no restart needed)
- Settings persist in localStorage as `md_best` (best score only)

### Entity Pooling
- Enemies, bullets, particles are stored in arrays
- Removed by splicing backward (safe during iteration)
- No object pooling — new objects created on demand, garbage collected on removal

### Telegraph Pattern
- Entities don't spawn immediately; telegraph appears first
- Telegraph sits for 700–900ms before entity spawns
- Gives player visual warning and time to react
- Applies to both enemies and obstacles

### Phase Transitions
- Some enemies have explicit phases (homing, shooter, big, charger)
- Phase change typically triggered by condition (time, action count, etc.)
- On phase change, behavior and visuals update via `applyEnemyPhase()`

### Chaos Mode
- If `settings.chaosMode === true`, enemy type selection is uniform random
- All 15 types unlocked from stage 1
- Implemented as early return in `chooseSpawnType()`, no special logic needed in rest of codebase

---

## Performance Considerations

1. **Canvas rendering** — uses 2D canvas (not WebGL), sufficient for ~50 entities
2. **Particle limit** — capped at 300 to prevent runaway memory
3. **Enemy cap** — hard limit (default 25) prevents CPU thrashing
4. **DOM updates** — throttled to 140ms (not every frame)
5. **Array clearing** — use `.length = 0` to preserve array references
6. **No event listeners** — input wiring in `input.js` uses direct handler assignment (no event delegation overhead)

---

## Testing

**Playwright tests** in `tests/`:
- Smoke tests for game startup
- Enemy spawn verification
- Boss spawn and enrage
- Settings persistence
- Difficulty mode switching
- Debug sandbox mode

Run with `npm test` (requires Node.js and Playwright).

---

## Debugging

**Debug Panel** (F3):
- Real-time enemy count, obstacle count, spawn interval
- Enemy type breakdown
- Current stage, elapsed time, FPS
- Manual enemy spawn buttons (1–0, hold Shift for 5×)
- Clear all enemies button
- Sandbox mode toggle
- Invulnerability toggle
- Path lines toggle (draw enemy paths)

**Test Hooks** (console):
```javascript
window.__TEST_API__.forceBoss()      // jump to boss
window.__TEST_API__.advanceStage()   // next stage
window.__TEST_API__.spawnEnemy()     // spawn one
window.__TEST_API__.triggerGameOver() // end game
window.__TEST_API__.beginStageEnd()  // prep for boss
```

---

**Last updated**: June 2026
