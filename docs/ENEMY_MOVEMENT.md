# Enemy movement & spawn targeting docs

This document explains how enemies are spawned, how their initial direction is chosen, and how movement patterns update each frame.

## 1) Initial direction: cursor vs player

### Where cursor targeting happens (initial aim)
Enemy initial `(dx, dy)` is computed in **`src/game/factories.js`** using the current **mouse/cursor** position.

- `createSpawnEnemy(...)`
  - Uses:
    - `aimX = reason === 'spawn' ? mouse.x - x : x - mouse.x`
    - `aimY = reason === 'spawn' ? mouse.y - y : y - mouse.y`
  - Then nudges initial direction toward that aim vector.

- `createTelegraphEnemy(...)`
  - Uses:
    - `aimX = x - mouse.x`
    - `aimY = y - mouse.y`
  - Then nudges initial direction toward that aim vector.

**Implication:**
Some enemies can look like they are “aimed at your cursor” immediately after spawning, even if their later behavior changes.

### Where player targeting happens (homing steering)
The **homing steering** logic is in **`src/game/update.js`**:

- When `e.type === 'homing'`, the code computes:
  - `desiredX = player.x - e.x`
  - `desiredY = player.y - e.y`
  - Normalizes to `(nx, ny)` and steers `e.dx/e.dy` toward `(nx, ny)`.

**Implication:**
Homing enemies steer toward the **player position**, not the mouse, but they may start with a cursor-biased direction.

## 2) Movement patterns by `e.type`

All movement happens inside the main enemy loop in **`src/game/update.js`**.

### `straight`
- Moves with constant direction:
  - `e.x += e.dx * e.speed * dt`
  - `e.y += e.dy * e.speed * dt`

### `homing`
- Steers toward the player for `homingTime`, with steering fade over `homingFade`.

Recent behavior change (drift/off-screen mitigation):
- Even while steering fades, the code keeps a small “soft target” influence so direction doesn’t collapse and enemies are less likely to drift off-screen.

### `zigzag`
- Uses perpendicular oscillation:
  - `e.x/y` includes a `sin(e.phase)` term using `perpX/perpY`.

### `orbit`
- Uses tangent movement + radial pull toward a target orbit radius around the player.

### `shooter`
- Moves with constant direction while periodically spawning bullets.

### `splitter`
- Moves briefly, then after `e.life > 1.0` splits into two `fast` enemies.

### `charger`
- Has a warn timer phase.
- Then uses dash/chase direction `chargeDx/chargeDy` with `dashSpeed`.

### `dasher`
- Warn then dash for `dashDuration`.

### `phaser`
- Toggles `visible` and adds wobble offsets.

## 3) Off-screen cleanup / scoring

Enemies are removed (and scored) when they leave a loose bounds rectangle:

- In `src/game/update.js`:
  - If `e.x < -120 || e.x > state.width + 120 || e.y < -120 || e.y > state.height + 120`, the enemy is removed and `state.score` increases.

## 4) What to tune for “cursor lock-on feel”

If you want enemies to stop looking like they are cursor-aimed at spawn time:

1. Remove/disable mouse-based direction bias in:
   - `createSpawnEnemy(...)`
   - `createTelegraphEnemy(...)`
2. Ensure enemies rely on update-time logic:
   - Homing toward player
   - Or “always-steer” behavior for other enemy types

## 5) What was fixed previously

- `src/game/update.js`: reduced homing drift/off-screen behavior by keeping a small steering influence during the homing steering fade window.

## 6) Known behavior expectations

- Non-homing types (`zigzag`, `orbit`, `shooter`, `charger`, `splitter`, etc.) are not guaranteed to track the player; they follow their own pattern parameters.

- Even homing enemies can still have cursor-biased direction initially if their spawn factory uses `mouse.x/mouse.y`.

