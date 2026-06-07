# Mouse Dodge — Gameplay Guide

## Overview

**Mouse Dodge** is a fast-paced 2D dodge-and-survive game. You control a player character (circle or square) with your mouse cursor and must avoid enemies, obstacles, and boss attacks while surviving as long as possible.

## Core Mechanics

### Movement
- Your **mouse position controls your player directly**
- No acceleration or inertia — your player snaps to your cursor
- Cursor can be toggled between **circle** and **square** shapes before starting
- Cursor size can be reduced with the **"Smaller cursor"** option (-10% scaling)
- Max scaling range: 0.5× to 2.0× (adjustable in Settings)

### Survival
- **Avoid all enemies** — touching any enemy ends your game
- **Avoid obstacles** — moving platforms that appear and disappear
- **Avoid boss attacks** — when you reach a stage threshold, a boss spawns
- **Survive stages** — each stage lasts a set duration (default 20 seconds)

### Progression
- Game starts at **Stage 1**
- Each stage you survive advances you to the next
- Each stage is increasingly difficult:
  - Enemy types become more varied and dangerous
  - Enemy spawn rate increases
  - Boss attacks become more aggressive
  - Obstacles move faster and more unpredictably
- **Max stage: 20** (configurable)

## Scoring

- **Base points** per enemy that escapes screen: `1.05^survivedCount`
- **Multiplier** compounds over time:
  - Time factor: `1.002^elapsed` (very gentle growth)
  - Survival factor: `1 + (survivedCount × 0.0015)`
- **Multiplier cap**: 4.0× (configurable in Settings)
- **Best score** is saved to browser localStorage

## Difficulty Modes

Choose before starting the game:

### Easy
- Slower enemy spawn rate (base 1000ms interval)
- Slower overall game speed (0.9×)
- More `phaser` enemies (unpredictable visibility)
- Simpler enemy mix early on
- Boss warning time: 6.5 seconds

### Normal (Default)
- Medium enemy spawn rate (base 850ms interval)
- Standard game speed (1.05×)
- Balanced enemy variety
- Boss warning time: 8.0 seconds

### Hard
- Faster enemy spawn rate (base 700ms interval)
- Faster game speed (1.12×)
- More aggressive enemy types
- Boss warning time: 9.5 seconds

## Enemy Types

### Straight
- **Behavior**: Flies in a straight line from spawn edge
- **Color**: Red
- **Shape**: Circle
- **Danger**: Low — predictable path

### Fast
- **Behavior**: Flies straight but **1.6× faster** than straight enemies
- **Color**: Pink
- **Shape**: Triangle
- **Danger**: Medium — speed makes dodging tight

### Big
- **Behavior**: Moves slowly but large hitbox, becomes even bigger over time
- **Color**: Orange
- **Shape**: Hexagon
- **Danger**: Medium — size makes them hard to squeeze past

### Zigzag
- **Behavior**: Moves forward with sine-wave oscillation perpendicular to direction
- **Amplitude** scales with stage
- **Color**: Hot pink
- **Shape**: Square or diamond
- **Danger**: Medium-High — unpredictable lateral movement

### Homing
- **Behavior**: Follows your cursor initially, then fades out and goes straight
- **Homing time**: ~0.4–1.7 seconds depending on stage
- **Fade time**: ~0.4–1.2 seconds after homing stops
- **Color**: Red (phase 1) → Pink (phase 2)
- **Shape**: Circle or triangle
- **Danger**: High — actively tracks your position

### Orbit
- **Behavior**: Circles your position at a fixed radius, then breaks loose and flies straight
- **Orbit time**: ~1.2–3.3 seconds
- **Color**: Green
- **Shape**: Circle
- **Danger**: Medium — predictable if you understand radius

### Shooter
- **Behavior**: Flies straight while periodically firing projectiles toward your cursor
- **Projectiles**: 1–2 bullets per shot, spread pattern
- **Shot interval**: ~0.3–1.0 seconds
- **Color**: Purple (phase 1) → Purple (phase 2)
- **Shape**: Diamond
- **Danger**: High — indirect fire is hard to predict

### Charger
- **Behavior**: Warns with a slow approach, then **dashes at high speed** in direction of your cursor
- **Warning time**: ~0.9–1.7 seconds before charge
- **Dash speed**: 2.5–3.2× normal speed
- **Color**: Cyan (normal) → Cyan (phase 2)
- **Shape**: Hexagon
- **Danger**: Very High — sudden acceleration and high speed

### Splitter
- **Behavior**: Moves forward, splits into 2 smaller fast enemies after 1 second
- **Color**: Hot pink
- **Shape**: N/A (splits before rendering)
- **Danger**: Medium — one enemy becomes two

### Dasher
- **Behavior**: Similar to charger but dashes in its current direction (not toward cursor)
- **Warning time**: ~0.6–1.4 seconds
- **Dash speed**: 2.5–3.2× normal speed
- **Dashes twice** before slowing and warning again
- **Color**: Cyan
- **Shape**: Arrow
- **Danger**: High — less predictable because it doesn't aim at you

### Chaser
- **Behavior**: Actively pursues your cursor with steering
- **Chase time**: ~3.5–5.5 seconds before giving up
- **Turn rate**: Increases with stage
- **Leaves a visual trail** of previous positions
- **Color**: Orange
- **Danger**: High — actively hunts you

### Mine
- **Behavior**: Flies straight, periodically drops invisible mines
- **Mine interval**: ~1.0–1.7 seconds
- **Mines**: Explode after 3–4 seconds, firing bullets radially
- **Color**: Purple
- **Shape**: Diamond
- **Danger**: Medium-High — indirect damage via mines

### Bouncer
- **Behavior**: Bounces off arena walls
- **Speed boost**: 1.3× normal
- **Bounces**: Unpredictable ricochet patterns
- **Color**: Light blue
- **Shape**: Square
- **Danger**: Medium — chaotic movement

### Gravity Mine
- **Behavior**: Flies slowly while pulling the player toward it (range: 140–260 pixels depending on stage)
- **Pull strength**: Increases significantly with stage
- **Color**: Pink
- **Shape**: Circle
- **Danger**: Medium — applies persistent force toward enemy

### Phaser
- **Behavior**: Alternates between visible and invisible
- **Visible duration**: ~0.9–1.5 seconds
- **Invisible duration**: ~0.9–1.8 seconds
- **Wobbles** while moving (subtle circular motion)
- **Can only hit you while visible**
- **Color**: Purple
- **Shape**: Circle
- **Danger**: Medium — unpredictable collision windows

## Boss Fights

### Boss Spawn
- Triggered when you survive a stage's duration
- Boss appears at a random location with a visual telegraph (expanding ring)
- **Warning time**: 6.5–9.5 seconds depending on difficulty
- **Telegraph**: Expanding cyan ring at spawn location
- All active enemies are cleared before boss spawns

### Boss Attacks

#### Burst (Radial Pattern)
- Fires projectiles in a radial pattern (circle around boss)
- **Count**: 10 + stage/2 bullets
- **Interval**: Decreases with stage (0.9–2.25 seconds)
- **Speed**: 190 + stage×10

#### Aimed Shots (Targeted Salvos)
- Fires multiple shots aimed at your current position + velocity prediction
- **Salvos**: 1 + stage/4
- **Interval**: 0.55–1.55 seconds
- **Speed**: 240 + stage×12
- **Lead time**: 0.18 + stage×0.02 seconds

#### Dash Reposition
- Boss suddenly accelerates in a random direction
- **Duration**: ~0.22 seconds
- **Speed multiplier**: 2.2×
- **Interval**: 0.95–2.2 seconds
- **Cannot dash while shielding**

#### Shield (Pacing Window)
- Boss temporarily reduces jitter and movement erraticism
- Purely visual/pacing — still deals damage
- Makes movements more predictable

#### Minion Summon
- Spawns 2–4 regular enemies near boss
- **Types**: Fast, zigzag
- **Interval**: 2.0–3.1 seconds
- **Spawned enemies have reduced hitbox** for 0.45 seconds

#### Homing Orb Volley
- Fires slow-moving homing projectiles
- **Count**: 3 + stage/3
- **Speed**: 80 + stage×6
- **Homing duration**: 1.2 + stage×0.05 seconds
- **Turn rate**: 0.8 + stage×0.04 per second
- **Interval**: 2.5–4.0 seconds

### Boss Enrage
- Triggers when boss has 30% of its duration **remaining** (70% elapsed)
- **Effects**:
  - Boss moves 35% faster
  - Dash multiplier increases 25% more
  - Burst and aimed attack intervals drop 28%
- Makes the boss significantly more dangerous in the final stretch

### Boss Duration
- **Base**: 10 seconds
- **Scales** with stage: `max(10, min(18, 10 + (stage-1) × 1.1))`
- Defeat boss by surviving its duration

## Obstacles

Static and moving obstacles that appear periodically throughout gameplay.

### Shapes
- **Horizontal rectangle** (38% chance)
- **Vertical rectangle** (34% chance)
- **Square** (16% chance)
- **Bar** (12% chance)

### Motion Types
- **Static** — doesn't move
- **Horizontal** — bounces side-to-side
- **Vertical** — bounces up-and-down
- **Drift** — moves diagonally, bounces off walls
- **Oscillate** — drifts while wobbling up-and-down
- Motion type unlocks at higher stages

### Colors
- Varies by shape and stage
- Palettes:
  - Horizontal: Green, cyan, purple
  - Vertical: Cyan, orange, pink
  - Square: Yellow, blue, green
  - Bar: Purple, cyan, orange

### Spawn Behavior
- Telegraph appears 0.7–0.9 seconds before obstacle spawns
- Telegraphs are **translucent warning outlines**
- Once spawned, obstacles last 1.6–4.0 seconds before disappearing
- Spawn interval increases from 6 to ~9 seconds as you progress

## Chaos Mode

**Setting**: Toggle in Settings panel

When enabled:
- **All 15 enemy types** spawn with **equal probability** from **Stage 1**
- Bypasses normal difficulty progression
- Creates unpredictable, chaotic enemy variety
- Great for practice or chaotic fun!

## Tips for Survival

### General
1. **Keep moving** — stand still and you'll be surrounded
2. **Stay near the center** — edges limit your escape routes
3. **Anticipate spawns** — enemies often target your current cursor position
4. **Watch the edges** — telegraphs on the edge indicate incoming enemies

### Enemy-Specific
- **Homing**: Move away from edges early; they stop homing after 1–2 seconds
- **Charger**: Watch for the charging enemies' warning phase and move perpendicular
- **Chaser**: Change direction suddenly to break their pursuit
- **Orbit**: Move away from their orbit radius before they break loose
- **Zigzag**: Predict the wave amplitude and move past their oscillation
- **Phaser**: Be extra careful when they're invisible; plan your path in advance
- **Gravity Mine**: Move opposite the pull direction immediately

### Boss
- **Stay mobile** — all boss attacks are slower than you
- **Use the full arena** — boss follows you slowly
- **Predict aimed shots** — they lead your position, so move erratically
- **Watch for enrage** — when health gets low (30% remaining), attacks speed up dramatically
- **Use minions to your advantage** — minions have reduced hitbox for 0.45 seconds after spawn

## Settings

Customize gameplay with these adjustable settings:

- **Stage Duration** (5–120 seconds, default 20s)
- **Multiplier Cap** (1–10×, default 4×)
- **Base Spawn Interval** (200–3000ms, default 1100ms)
- **Cursor Scale** (0.5–2.0×, default 0.9×)
- **Chaos Mode** (off/on) — all enemy types spawn equally

---

**Last updated**: June 2026
