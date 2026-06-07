
import { easeInOutCubic, lerp, rand, squareCircleHit } from '../core/utils.js';
import { waveDifficulty } from '../systems/scaling.js';

export function createUpdateGame({
  state,
  settings,
  applyEnemyPhase,
  startBossFight,
  endGame,
  endBossFight,
  clearActiveThreats,
  scheduleSpawn,
  scheduleObstacle,
  spawnEnemy,
  createTelegraphEnemy,
  randomEnemySize,
  chooseEnemyShape,
  spawnParticles,
  multiplier,
  updateDebugPanel
}) {
  return function update(dt) {
    if (state.paused) { return; }
    const sandboxActive = state.debugMode && state.debugSandboxMode;
    const playerInvulnerable = state.debugMode && state.debugInvulnerable;

    const { player, mouse } = state;
    const width = state.width;
    const height = state.height;
    const cursorScale = state.cursorScale || 1;
    const scaledR = (player.r || 12) * cursorScale;

    player.prevX = player.x;
    player.prevY = player.y;
    player.x = Math.max(scaledR, Math.min(width - scaledR, mouse.x));
    player.y = Math.max(scaledR, Math.min(height - scaledR, mouse.y));
    player.vx = (player.x - player.prevX) / Math.max(0.0001, dt);
    player.vy = (player.y - player.prevY) / Math.max(0.0001, dt);

    // Gravity mine pull: displace player toward nearby gravity mines
    for (const e of state.enemies) {
      if (e.type === 'gravityMine') {
        const dx = e.x - player.x;
        const dy = e.y - player.y;
        const dist = Math.hypot(dx, dy);
        const range = e.pullRange || 200;
        if (dist < range && dist > 5) {
          const t = 1 - dist / range;
          const force = (e.pullStrength || 400) * dt * t * 15;
          player.x += (dx / dist) * force;
          player.y += (dy / dist) * force;
        }
      }
    }
    player.x = Math.max(scaledR, Math.min(width - scaledR, player.x));
    player.y = Math.max(scaledR, Math.min(height - scaledR, player.y));

    const drawLerp = 0.90;
    state.drawPlayerX = lerp(state.drawPlayerX, player.x, drawLerp);
    state.drawPlayerY = lerp(state.drawPlayerY, player.y, drawLerp);
    const speed = Math.hypot(player.vx, player.vy);
    const targetAngle = Math.atan2(player.vy, player.vx) * 0.04;
    state.drawPlayerAngle = lerp(state.drawPlayerAngle, targetAngle, 0.12);
    const targetScale = 1 + Math.min(0.12, speed / 6000);
    state.drawPlayerScale = lerp(state.drawPlayerScale, targetScale, 0.16);

    if (sandboxActive) {
      state.bossPending = false;
      state.bossActive = false;
      state.boss = null;
      state.bossTimer = 0;
      state.bossPendingTimer = 0;
      state.bossSpawnTele = null;
    }

    if (!state.enemiesPaused) {
      for (let i = state.enemies.length - 1; i >= 0; i--) {
        const e = state.enemies[i];
        e.phaseTimer += dt;
        if (e.safeTime && e.safeTime > 0) { e.safeTime = Math.max(0, e.safeTime - dt); }
        if (e.type === 'homing' && e.phase === 1 && e.life !== null && e.life >= e.homingTime * 0.75) { applyEnemyPhase(e); }
        if (e.type === 'shooter' && e.phase === 1 && (e.shotsFired || 0) >= 2) { applyEnemyPhase(e); }
        if (e.type === 'big' && e.phase === 1 && e.phaseTimer > 2.2) { applyEnemyPhase(e); }
        if (e.type === 'charger' && e.phase === 1 && e.phaseTimer > (e.warnDuration || 0.5)) { applyEnemyPhase(e); }
        if (e.type === 'dasher' && e.phase === 1 && e.phaseTimer > (e.warnDuration || 0.5)) { applyEnemyPhase(e); }
        if (e.type === 'homing') {
          e.life = (e.life || 0) + dt;
          const homingTime = e.homingTime || 1.2;
          const fadeDur = e.homingFade || 1.2;
          const desiredX = player.x - e.x;
          const desiredY = player.y - e.y;
          const len = Math.hypot(desiredX, desiredY) || 1;
          const nx = desiredX / len;
          const ny = desiredY / len;

          if (e.life < homingTime + fadeDur) {
            let followFactor = 0;
            if (e.life < homingTime) { followFactor = 1; }
            else { followFactor = Math.max(0, 1 - (e.life - homingTime) / Math.max(0.0001, fadeDur)); }

            const baseInfluence = 1.0; // was 0.9
            const influence = Math.max(0.09, baseInfluence * followFactor);

            // Harder: bias homing toward the current cursor position more strongly as stage increases.
            // This makes enemies feel more "aimed at you" rather than just drifting toward last-known player pos.
            const cursorBias = Math.max(0, Math.min(1, cursorScale));
            const stageHoming = Math.min(1.25, 1 + (state.stage - 1) * 0.035);
            const cursorPressure = Math.max(0, Math.min(1, cursorBias * stageHoming));

            // Slightly higher steering cap so late corrections still hit the cursor more reliably.
            const turn = Math.min(dt * (e.turnRate || 0.9) * influence * (0.80 + cursorPressure * 0.30), 0.78);

            e.dx += (nx - e.dx) * turn;
            e.dy += (ny - e.dy) * turn;
            const nlen = Math.hypot(e.dx, e.dy) || 1;
            e.dx /= nlen;
            e.dy /= nlen;
          } else {
            if (e.homingActive !== false) { e.homingActive = false; e.type = 'straight'; e.color = '#ef4444'; }
          }

          e.x += e.dx * e.speed * dt;
          e.y += e.dy * e.speed * dt;
        } else if (e.type === 'zigzag') { 

          const perpX = -e.dy;
          const perpY = e.dx;
          e.phase += e.freq * dt;
          const stageBoost = 1 + Math.min(1, (state.stage - 1) * 0.08);
          const ampMultiplier = (e.amp || 28) / 12;
          e.x += e.dx * e.speed * dt + perpX * Math.sin(e.phase) * ampMultiplier * stageBoost;
          e.y += e.dy * e.speed * dt + perpY * Math.sin(e.phase) * ampMultiplier * stageBoost;
        } else if (e.type === 'orbit') {
          e.life = (e.life || 0) + dt;
          const dxToPlayer = player.x - e.x;
          const dyToPlayer = player.y - e.y;
          const distance = Math.hypot(dxToPlayer, dyToPlayer) || 1;
          const targetRadius = e.orbitRadius || 88;
          const radiusError = distance - targetRadius;
          const toPlayerNx = dxToPlayer / distance;
          const toPlayerNy = dyToPlayer / distance;
          e.orbitAngle += (e.orbitSpeed || 2.8) * dt;
          const tangentX = -toPlayerNy;
          const tangentY = toPlayerNx;
          const orbitPull = Math.max(-1, Math.min(1, radiusError / Math.max(18, targetRadius * 0.7)));
          const orbitStrength = Math.max(0.55, 1 - (e.life / Math.max(0.001, e.orbitTime || 2.4)));
          e.dx = (tangentX * 0.82 + toPlayerNx * orbitPull * 0.35) * orbitStrength;
          e.dy = (tangentY * 0.82 + toPlayerNy * orbitPull * 0.35) * orbitStrength;
          const nlen = Math.hypot(e.dx, e.dy) || 1;
          e.dx /= nlen;
          e.dy /= nlen;
          const moveSpeed = (e.speed || 100) * (1.05 + orbitStrength * 0.2);
          e.x += e.dx * moveSpeed * dt;
          e.y += e.dy * moveSpeed * dt;
          if (e.life >= (e.orbitTime || 2.4)) {
            e.type = 'straight';
            e.color = '#ef4444';
            e.speed = Math.max(e.speed || 0, e.orbitBreakSpeed || (e.speed * 1.12));
          }
        } else if (e.type === 'shooter') {
          e.x += e.dx * e.speed * dt;
          e.y += e.dy * e.speed * dt;
          e.shootTimer -= dt;
          if (e.shootTimer <= 0) {
            const bx = e.x;
            const by = e.y;
            const leadTime = 0.18 + state.stage * 0.03;
            const targetX = player.x + player.vx * leadTime;
            const targetY = player.y + player.vy * leadTime;
            const vx = targetX - bx;
            const vy = targetY - by;
            const speed = 220 + Math.random() * 60 + state.stage * 12;
            const burst = 1 + Math.floor(state.stage / 3);
            const spread = 0.14 + Math.min(0.5, state.stage * 0.02);
            for (let bi = 0; bi < burst; bi++) {
              const ang = Math.atan2(vy, vx) + (bi - (burst - 1) / 2) * spread;
              state.bullets.push({ x: bx, y: by, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed, r: 4, color: '#ffd972' });
            }
            e.shotsFired = (e.shotsFired || 0) + burst;
            e.shootTimer = e.shootInterval + rand(-0.2, 0.2);
          }
        } else if (e.type === 'splitter') {
          e.life = (e.life || 0) + dt;
          e.x += e.dx * e.speed * dt;
          e.y += e.dy * e.speed * dt;
          if (e.life > 1.0) {
            const count = 2;
            for (let s = 0; s < count; s++) {
              const ang = Math.atan2(e.dy, e.dx) + (s === 0 ? 0.6 : -0.6) + rand(-0.2, 0.2);
              const sp = e.speed * (1.1 + Math.random() * 0.4);
              state.enemies.push({ x: e.x, y: e.y, dx: Math.cos(ang), dy: Math.sin(ang), r: Math.max(5, e.r * 0.6), color: '#ff7aa2', type: 'fast', speed: sp });
            }
            spawnParticles(e.x, e.y, 10, '#ff7aa2');
            state.enemies.splice(i, 1);
            continue;
          }
        } else if (e.type === 'charger') {
          e.life = (e.life || 0) + dt;
          if (e.warnTimer > 0) {
            e.warnTimer -= dt;
            e.x += e.dx * (e.speed * 0.12) * dt;
            e.y += e.dy * (e.speed * 0.12) * dt;
          } else {
            e.x += (e.chargeDx || e.dx) * e.dashSpeed * dt;
            e.y += (e.chargeDy || e.dy) * e.dashSpeed * dt;
            if (e.phase === 2 && e.phaseTimer > 1.2) {
              e.phase = 3;
              e.color = '#34d399';
              e.dashSpeed *= 1.12;
            }
          }
        } else if (e.type === 'dasher') {
          e.life = (e.life || 0) + dt;
          if (e.warnTimer > 0) {
            e.warnTimer -= dt;
            e.x += e.dx * (e.speed * 0.12) * dt;
            e.y += e.dy * (e.speed * 0.12) * dt;
          } else {
            if (!e.dashing) {
              e.dashing = true;
              e.dashTime = 0;
              e.dashDuration = Math.max(0.16, 0.22 + Math.random() * 0.12);
              e.dashSpeed = e.dashSpeed || e.speed * (2.5 + state.stage * 0.35);
            }
            e.x += (e.dx || 0) * e.dashSpeed * dt;
            e.y += (e.dy || 0) * e.dashSpeed * dt;
            if (e.dashing) {
              e.dashTime += dt;
              if (e.dashTime >= e.dashDuration) {
                e.dashing = false;
                e.dashTime = 0;
                e.speed *= 0.78;
                e.warnTimer = 0.6 + Math.random() * 0.4;
              }
            }
          }
        } else if (e.type === 'chaser') {
          e.chaseTimer = (e.chaseTimer || 0) + dt;
          if (e.chaseTrail) {
            e.chaseTrail.push({ x: e.x, y: e.y });
            if (e.chaseTrail.length > (e.chaseTrailMax || 16)) {
              e.chaseTrail.shift();
            }
          }
          if (e.chaseTimer < (e.chaseTime || 3.5)) {
            const desiredX = player.x - e.x;
            const desiredY = player.y - e.y;
            const len = Math.hypot(desiredX, desiredY) || 1;
            const nx = desiredX / len;
            const ny = desiredY / len;
            const turn = Math.min(dt * (e.chaseTurnRate || 1.2), 0.6);
            e.dx += (nx - e.dx) * turn;
            e.dy += (ny - e.dy) * turn;
            const nlen = Math.hypot(e.dx, e.dy) || 1;
            e.dx /= nlen;
            e.dy /= nlen;
            e.x += e.dx * e.speed * dt;
            e.y += e.dy * e.speed * dt;
          } else {
            e.type = 'straight';
            e.color = '#ef4444';
            e.x += e.dx * e.speed * dt;
            e.y += e.dy * e.speed * dt;
          }
        } else if (e.type === 'mine') {
          e.mineTimer = (e.mineTimer || 0) - dt;
          if (e.mineTimer <= 0) {
            state.mines.push({
              x: e.x,
              y: e.y,
              r: 8,
              life: 0,
              maxLife: 3 + state.stage * 0.3,
              color: '#a855f7'
            });
            e.mineTimer = e.mineInterval;
          }
          e.x += e.dx * e.speed * dt;
          e.y += e.dy * e.speed * dt;
        } else if (e.type === 'bouncer') {
          e.x += e.dx * e.speed * dt;
          e.y += e.dy * e.speed * dt;
          e.bounceCount = (e.bounceCount || 0);
          const margin = e.r + 4;
          let bounced = false;
          if (e.x < margin) { e.x = margin; e.dx = Math.abs(e.dx); e.bounceCount++; bounced = true; }
          if (e.x > state.width - margin) { e.x = state.width - margin; e.dx = -Math.abs(e.dx); e.bounceCount++; bounced = true; }
          if (e.y < margin) { e.y = margin; e.dy = Math.abs(e.dy); e.bounceCount++; bounced = true; }
          if (e.y > state.height - margin) { e.y = state.height - margin; e.dy = -Math.abs(e.dy); e.bounceCount++; bounced = true; }
          if (bounced) { const bl = Math.hypot(e.dx, e.dy) || 1; e.dx /= bl; e.dy /= bl; }
        } else if (e.type === 'gravityMine') {
          e.x += e.dx * e.speed * dt;
          e.y += e.dy * e.speed * dt;
        } else {
          e.x += e.dx * e.speed * dt;
          e.y += e.dy * e.speed * dt;
        }
        if (e.type === 'phaser') {
          e.wobTimer = (e.wobTimer || 0) + dt;
          if (e.visible) {
            if (e.phaseTimer >= (e.visibleDuration || 0.9)) { e.visible = false; e.phaseTimer = 0; }
          } else {
            if (e.phaseTimer >= (e.invisibleDuration || 1.0)) { e.visible = true; e.phaseTimer = 0; }
          }
          const wob = Math.sin(e.wobTimer * 3.57 + e.phaseTimer * 6) * (e.r * 0.04);
          e.x += Math.cos(e.wobTimer * 1.3) * wob * dt * 60;
          e.y += Math.sin(e.wobTimer * 1.1) * wob * dt * 60;
        }
        if (e.x < -120 || e.x > width + 120 || e.y < -120 || e.y > height + 120) {
          spawnParticles(e.x, e.y, Math.max(6, Math.floor(e.r / 2)), e.color);
          state.enemies.splice(i, 1);
          state.survivedCount += 1;
          const basePoints = Math.max(1, Math.floor(Math.pow(1.05, state.survivedCount)));
          const points = Math.floor(basePoints * multiplier());
          state.score += points;
        }
      }
    }


    // If enemies are paused, skip boss progression and spawn scheduling as well
    if (!state.enemiesPaused) {

      if (!sandboxActive && state.bossPending && !state.bossActive) {
        state.bossPendingTimer -= dt;
        // keep telegraph duration in sync if present
        if (state.bossSpawnTele && typeof state.bossSpawnTele.dur === 'number') {
          state.bossSpawnTele.dur = Math.max(0, state.bossPendingTimer);
        }
        if (state.enemies.length === 0) {
          startBossFight();
        } else if (state.bossPendingTimer <= 0) {
          clearActiveThreats();
          startBossFight();
        }
      }

      if (!sandboxActive && state.bossActive && state.boss) {
        state.boss.life += dt;
        state.bossTimer -= dt;
        if (state.bossTimer <= 0) {
          endBossFight();
        } else {
          state.boss.retargetTimer -= dt;
          state.boss.jitter += dt * 7;
          if (state.boss.retargetTimer <= 0) {
            state.boss.retargetTimer = rand(0.15, 0.45);
            const aimPlayer = Math.random() < Math.min(0.7, 0.45 + (state.boss.stageValue || state.stage) * 0.025);
            const baseAngle = aimPlayer ? Math.atan2(player.y - state.boss.y, player.x - state.boss.x) : rand(0, Math.PI * 2);
            const spread = rand(-1.15, 1.15);
            const angle = baseAngle + spread;
            state.boss.dx = Math.cos(angle);
            state.boss.dy = Math.sin(angle);
            const len = Math.hypot(state.boss.dx, state.boss.dy) || 1;
            state.boss.dx /= len;
            state.boss.dy /= len;
            state.boss.speed = (260 + state.boss.stageValue * 24) * (0.92 + state.boss.stageValue * 0.025) * state.speedMultiplier;
          }
          const b = state.boss;
          const bossStage = b.stageValue || state.stage;

          // Shared PU pulse telegraph: turns on briefly just before any boss ability fires.
          // (Generic, single pulse indicator regardless of which ability.)


          if (b.pulseActive) {
            b.pulseTimer -= dt;
            if (b.pulseTimer <= 0) {
              b.pulseActive = false;
              b.pulseTimer = 0;
            }
          }
          // --- boss abilities ---


          // Shield window (reduces jitter & makes movement feel more intentional)
          if (b.shieldTimer > 0) {
            b.shieldTimer = Math.max(0, b.shieldTimer - dt);
            if (!b.shieldActive) { b.shieldActive = true; }
          } else if (b.shieldActive) {
            b.shieldActive = false;
          }

          // Burst ability: radial projectile pattern
          b.burstTimer -= dt;
          if (b.burstTimer <= 0) {
            const burstCount = b.burstCount || (10 + Math.floor(bossStage / 2));
            const speed = 190 + bossStage * 10;
            const baseAng = (b.abilitySeed || 0) + (Math.random() * 0.45 - 0.225);
            const spread = Math.PI * 2;
            for (let bi = 0; bi < burstCount; bi++) {
              const t01 = burstCount <= 1 ? 0 : bi / (burstCount - 1);
              const ang = baseAng + t01 * spread;
              state.bullets.push({
                x: b.x,
                y: b.y,
                vx: Math.cos(ang) * speed,
                vy: Math.sin(ang) * speed,
                r: 4.25,
                color: '#ffd972'
              });
            }
            b.burstTimer = b.burstInterval;
          }

          // Aimed shots: multiple salvos toward cursor/player velocity
          b.aimedTimer -= dt;
          if (b.aimedTimer <= 0) {
            const salvos = b.aimedSalvos || (1 + Math.floor(bossStage / 4));
            const leadTime = 0.18 + bossStage * 0.02;
            const targetX = player.x + player.vx * leadTime;
            const targetY = player.y + player.vy * leadTime;
            const vxTo = targetX - b.x;
            const vyTo = targetY - b.y;
            const len = Math.hypot(vxTo, vyTo) || 1;
            const nx = vxTo / len;
            const ny = vyTo / len;
            const baseAng = Math.atan2(ny, nx);
            const speed = 240 + bossStage * 12;
            for (let s = 0; s < salvos; s++) {
              const spread = 0.18 + bossStage * 0.01;
              const ang = baseAng + (s - (salvos - 1) / 2) * (spread);
              state.bullets.push({
                x: b.x,
                y: b.y,
                vx: Math.cos(ang) * speed,
                vy: Math.sin(ang) * speed,
                r: 4.0,
                color: '#fde68a'
              });
            }
            b.aimedTimer = b.aimedInterval;
          }

          // Reposition dash: burst of speed in a new direction
          b.dashTimer -= dt;
          if (b.dashTimer <= 0 && b.shieldActive !== true) {
            const ang = rand(0, Math.PI * 2);
            b.dx = Math.cos(ang);
            b.dy = Math.sin(ang);
            const len = Math.hypot(b.dx, b.dy) || 1;
            b.dx /= len;
            b.dy /= len;
            b.dashDuration = 0.22 + Math.max(0, bossStage * 0.008);
            b.dashTimer = Math.max(0.95, b.dashTimer + (Math.max(1.2, 2.2 - bossStage * 0.05) * 1.0));
          }

          const dashMul = b.dashDuration > 0 ? b.dashSpeedMul : 1;
          if (b.dashDuration > 0) {
            b.dashDuration = Math.max(0, b.dashDuration - dt);
          }

          // Minion summon: spawn a couple of regular enemies near the boss
          b.summonTimer -= dt;
          if (b.summonTimer <= 0) {
            const count = 2 + Math.floor(bossStage / 4);
            for (let si = 0; si < count; si++) {
              const ang = rand(0, Math.PI * 2);
              const dist = 34 + rand(0, 26) + bossStage * 1.2;
              const mx = Math.max(0 + 10, Math.min(state.width - 10, b.x + Math.cos(ang) * dist));
              const my = Math.max(0 + 10, Math.min(state.height - 10, b.y + Math.sin(ang) * dist));
              const type = si % 2 === 0 ? 'fast' : 'zigzag';
              state.enemies.push({
                x: mx,
                y: my,
                dx: Math.cos(ang),
                dy: Math.sin(ang),
                r: 10 + bossStage * 0.7,
                color: si % 2 === 0 ? '#fb7185' : '#f43f5e',
                type,
                speed: (95 + bossStage * 7) * state.speedMultiplier,
                life: 0,
                shape: type === 'zigzag' ? (Math.random() < 0.5 ? 'square' : 'diamond') : 'triangle',
                hp: 1,
                reason: 'boss_summon',
                phase: Math.random() * Math.PI * 2,
                phaseTimer: 0,
                safeTime: 0.45,
                amp: 22 + bossStage * 2,
                freq: 5 + Math.min(6, bossStage * 0.25),
              });
            }
            b.summonTimer = b.summonTimer + Math.max(2.0, 3.1 - bossStage * 0.05);
          }

          // Homing orb volley: slow tracking orbs
          b.orbTimer -= dt;
          if (b.orbTimer <= 0) {
            const orbCount = b.orbCount || (3 + Math.floor(bossStage / 3));
            const orbSpeed = 80 + bossStage * 6;
            const baseAng = (b.abilitySeed || 0) + Math.random() * Math.PI * 2;
            for (let oi = 0; oi < orbCount; oi++) {
              const ang = baseAng + (Math.PI * 2 / orbCount) * oi;
              state.bullets.push({
                x: b.x,
                y: b.y,
                vx: Math.cos(ang) * orbSpeed,
                vy: Math.sin(ang) * orbSpeed,
                r: 6,
                color: '#fbbf24',
                homing: true,
                homingTimer: 0,
                homingDuration: 1.2 + bossStage * 0.05,
                turnRate: 0.8 + bossStage * 0.04,
              });
            }
            b.orbTimer = b.orbInterval;
          }

          // Enrage when 70% of boss time has elapsed (30% remaining)
          if (!b.enraged && state.boss.life >= state.boss.duration * 0.7) {
            b.enraged = true;
            b.speed *= 1.35;
            b.dashSpeedMul *= 1.25;
            b.burstInterval = Math.max(0.5, b.burstInterval * 0.72);
            b.aimedInterval = Math.max(0.3, b.aimedInterval * 0.72);
          }

          // movement with optional dash speed multiplier
          b.jitter += dt * (b.shieldActive ? 3.2 : 7);
          b.x += b.dx * b.speed * dt * dashMul;
          b.y += b.dy * b.speed * dt * dashMul;
          const margin = b.r + 12;
          if (b.x < margin) { b.x = margin; b.dx = Math.abs(b.dx); }
          if (b.x > state.width - margin) { b.x = state.width - margin; b.dx = -Math.abs(b.dx); }
          if (b.y < margin) { b.y = margin; b.dy = Math.abs(b.dy); }
          if (b.y > state.height - margin) { b.y = state.height - margin; b.dy = -Math.abs(b.dy); }

          if (state.boss.life >= state.boss.duration) {
            endBossFight();
          }
        }
      }
    }

    const profile = waveDifficulty(state.stage, settings.maxStage, state.difficulty);

    if (!state.enemiesPaused && !sandboxActive && !state.bossPending && !state.bossActive && state.stage >= 2 && Math.random() < profile.chaosChance && state.enemies.length < 42) {
      spawnEnemy('chaos');
      if (state.stage >= 3 && Math.random() < profile.extraSpawnChance * 0.55) { spawnEnemy('chaos'); }
    }

    for (const e of state.enemies) {
      if (e.safeTime && e.safeTime > 0) { continue; }
      if (e.type === 'phaser' && !e.visible) { continue; }
      if (squareCircleHit(player.x, player.y, scaledR, e.x, e.y, e.r - 2)) {
        spawnParticles(player.x, player.y, 28, '#fff');
        if (!playerInvulnerable) { endGame(); }
      }
    }

    if (state.bossActive && state.boss && squareCircleHit(player.x, player.y, scaledR, state.boss.x, state.boss.y, state.boss.r - 2)) {
      spawnParticles(player.x, player.y, 34, '#fff');
      if (!playerInvulnerable) { endGame(); }
    }

    for (const o of state.obstacles) {
      const teleSec = (settings.obstacleTeleTime || 360) / 1000;
      const fadeDur = Math.max(0.6, teleSec);
      const maxLife = o.maxLife || Math.max(1, settings.obstacleLifeBase || 1.6);
      const timeSinceSpawn = Math.max(0, maxLife - o.life);
      if (timeSinceSpawn < fadeDur) { continue; }
      const halfW = (o.w || o.r * 2) * 0.5;
      const halfH = (o.h || o.r * 2) * 0.5;
      const rectHit = Math.abs(player.x - o.x) < halfW + scaledR && Math.abs(player.y - o.y) < halfH + scaledR;
      const circleHit = squareCircleHit(player.x, player.y, scaledR, o.x, o.y, (o.r || 16) - 2);
      if (rectHit || circleHit) {
        spawnParticles(player.x, player.y, 28, '#fff');
        if (!playerInvulnerable) { endGame(); }
      }
    }

    for (let i = state.telegraphs.length - 1; i >= 0; i--) {
      const t = state.telegraphs[i];
      t.t -= dt * 1000;
      t.alpha = Math.max(0.12, t.t / 1000);
      if (t.t <= 0) {
        const enemy = createTelegraphEnemy({
          tele: t,
          stage: state.stage,
          difficulty: state.difficulty,
          elapsed: state.elapsed,
          speedMultiplier: state.speedMultiplier,
          width: state.width,
          height: state.height,
          mouse: state.mouse,
          player,
          rand,
          randomEnemySize,
          chooseEnemyShape
        });
        if (enemy && typeof enemy === 'object' && state.enemies.length < (settings.enemyMax || 80)) { state.enemies.push(enemy); }
        state.telegraphs.splice(i, 1);
      }
    }

    for (let i = state.obstacleTelegraphs.length - 1; i >= 0; i--) {
      const t = state.obstacleTelegraphs[i];
      t.t -= dt * 1000;
      if (t.t <= 0) {
        const life = (settings.obstacleLifeBase || 1.6) + Math.random() * 1.2 + (state.stage - 1) * 0.25;
        state.obstacles.push({
          x: t.x,
          y: t.y,
          life,
          maxLife: life,
          color: t.color || '#ff6b6b',
          shape: t.shape,
          w: t.w,
          h: t.h,
          r: Math.max(t.w, t.h) * 0.5,
          motion: t.motion,
          vx: (t.motion === 'static' ? 0 : (t.vx || 0)),
          vy: (t.motion === 'static' ? 0 : (t.vy || 0)),
          phase: t.phase || 0,
          bounds: t.bounds || 24
        });
        state.obstacleTelegraphs.splice(i, 1);
      }
    }

    if (!sandboxActive && !state.bossPending && !state.bossActive) {
      state.elapsed += dt;
      if (state.elapsed >= state.nextStageTime) {
        // schedule boss pending with telegraphed spawn point and max-stage-scaled warning
        const warnTime = profile.bossWarningTime;
        state.bossPending = true;
        state.bossPendingTimer = warnTime;
        const margin = 120;
        const bx = Math.max(margin, Math.min(state.width - margin, Math.floor(rand(margin, state.width - margin))));
        const by = Math.max(margin, Math.min(state.height - margin, Math.floor(rand(margin, state.height - margin))));
        const br = Math.max(120, Math.min(360, Math.round(Math.min(state.width, state.height) * 0.18)));
        state.bossSpawnTele = { x: bx, y: by, r: br, dur: warnTime, durTotal: warnTime };
      }
    }

    for (let i = state.obstacles.length - 1; i >= 0; i--) {
      const o = state.obstacles[i];
      if (o.motion === 'horizontal') {
        o.x += o.vx * dt;
        if (o.x < o.bounds || o.x > state.width - o.bounds) { o.vx *= -1; }
      } else if (o.motion === 'vertical') {
        o.y += o.vy * dt;
        if (o.y < o.bounds || o.y > state.height - o.bounds) { o.vy *= -1; }
      } else if (o.motion === 'drift') {
        o.x += o.vx * dt;
        o.y += o.vy * dt;
        if (o.x < o.bounds || o.x > state.width - o.bounds) { o.vx *= -1; }
        if (o.y < o.bounds || o.y > state.height - o.bounds) { o.vy *= -1; }
      } else if (o.motion === 'oscillate') {
        o.phase += dt * 4;
        o.x += o.vx * dt;
        o.y += o.vy * dt + Math.sin(o.phase) * 14 * dt;
        if (o.x < o.bounds || o.x > state.width - o.bounds) { o.vx *= -1; }
        if (o.y < o.bounds || o.y > state.height - o.bounds) { o.vy *= -1; }
      }
      o.life -= dt;
      if (o.life <= 0) { state.obstacles.splice(i, 1); }
    }

    // Mines: update life, check player collision, explode with radial bullets
    for (let i = state.mines.length - 1; i >= 0; i--) {
      const m = state.mines[i];
      m.life += dt;
      let exploded = false;
      if (m.life >= m.maxLife) {
        exploded = true;
      } else if (squareCircleHit(player.x, player.y, scaledR, m.x, m.y, m.r)) {
        spawnParticles(m.x, m.y, 18, '#a855f7');
        if (!playerInvulnerable) { endGame(); }
        exploded = true;
      }
      if (exploded) {
        spawnParticles(m.x, m.y, 30, '#a855f7');
        const count = 5 + Math.floor(state.stage / 2);
        const speed = 100 + state.stage * 8;
        for (let bi = 0; bi < count; bi++) {
          const ang = (Math.PI * 2 / count) * bi + Math.random() * 0.15;
          state.bullets.push({
            x: m.x,
            y: m.y,
            vx: Math.cos(ang) * speed,
            vy: Math.sin(ang) * speed,
            r: 3,
            color: '#a855f7',
            life: 0,
            maxLife: 1.2 + state.stage * 0.18,
          });
        }
        state.mines.splice(i, 1);
      }
    }

    for (let i = state.bullets.length - 1; i >= 0; i--) {
      const b = state.bullets[i];
      if (b.homing) {
        b.homingTimer = (b.homingTimer || 0) + dt;
        if (b.homingTimer < (b.homingDuration || 2)) {
          const dx = player.x - b.x;
          const dy = player.y - b.y;
          const len = Math.hypot(dx, dy) || 1;
          const nx = dx / len;
          const ny = dy / len;
          const turn = Math.min(dt * (b.turnRate || 1), 0.5);
          b.vx += (nx * (80 + state.stage * 6) - b.vx) * turn;
          b.vy += (ny * (80 + state.stage * 6) - b.vy) * turn;
        }
      }
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.maxLife) {
        b.life = (b.life || 0) + dt;
        if (b.life >= b.maxLife) { state.bullets.splice(i, 1); continue; }
      }
      if (squareCircleHit(player.x, player.y, scaledR, b.x, b.y, b.r)) {
        spawnParticles(player.x, player.y, 12, '#fff');
        if (!playerInvulnerable) { endGame(); }
      }
      if (b.x < -40 || b.x > state.width + 40 || b.y < -40 || b.y > state.height + 40) { state.bullets.splice(i, 1); }
    }

    if (state.stageEase && state.stageEase.active) {
      const t = Math.max(0, Math.min(1, (state.elapsed - state.stageEase.startElapsed) / state.stageEase.duration));
      const eT = easeInOutCubic(t);
      state.speedMultiplier = lerp(state.stageEase.fromSpeed, state.stageEase.toSpeed, eT);
      state.spawnInterval = lerp(state.stageEase.fromSpawn, state.stageEase.toSpawn, eT);
      if (t >= 1) { state.stageEase.active = false; state.stageEase = null; }
    } else if (!sandboxActive) {
      state.speedMultiplier += dt * profile.passiveSpeedGrowth;
    }

    if (!state.enemiesPaused && !sandboxActive && !state.bossPending && !state.bossActive) {
      state.lastSpawn += dt * 1000;
      if (state.lastSpawn > state.spawnInterval) {
        state.lastSpawn = 0;
        scheduleSpawn('spawn');
        if (state.stage >= 3 && Math.random() < profile.extraSpawnChance) { scheduleSpawn('spawn'); }
      }
    }
    if (!state.enemiesPaused && !sandboxActive && !state.bossPending && !state.bossActive) {
      state.lastObstacleSpawn += dt;
      const obstacleTarget = Math.max(1.7, settings.obstacleBaseInterval * Math.max(0.45, profile.obstacleIntervalScale));
      if (settings.obstacleEnabled && state.lastObstacleSpawn > obstacleTarget) {
        state.lastObstacleSpawn = 0;
        scheduleObstacle();
        if (state.stage >= 4 && Math.random() < profile.extraSpawnChance * 0.65) { scheduleObstacle(); }
      }
    }
    const spawnDecay = profile.spawnDecayPerSec;
    if (!state.enemiesPaused && !sandboxActive && !state.bossPending && !state.bossActive) { state.spawnInterval = Math.max(220, state.spawnInterval - dt * spawnDecay); }

    updateDebugPanel();
  };
}