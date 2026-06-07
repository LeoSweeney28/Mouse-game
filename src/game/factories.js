/**
 * Creates the boss enemy.
 * @param {Object} param0
 * @param {number} param0.stage - Current stage (positive integer)
 * @param {number} param0.width - Game width
 * @param {number} param0.height - Game height
 * @param {number} param0.speedMultiplier - Global speed multiplier
 * @param {Function} param0.rand - Random number generator
 * @param {Function} param0.bossColor - Function returning boss color per stage
 * @param {number} [param0.spawnX] - Optional X spawn position
 * @param {number} [param0.spawnY] - Optional Y spawn position
 * @returns {Object} Boss entity
 * @throws {Error} If required arguments are missing or invalid
 */
export function createBoss({ stage, width, height, speedMultiplier, rand, bossColor, spawnX, spawnY }) {
    if (typeof stage !== 'number' || typeof width !== 'number' || typeof height !== 'number' || typeof rand !== 'function' || typeof bossColor !== 'function') {
        throw new Error('Invalid arguments for createBoss');
    }

    const sizeBoost = stage * 6;
    const speedBoost = stage * 24;
    const r = 36 + sizeBoost;

    const x = typeof spawnX === 'number' ? spawnX : rand(120, Math.max(121, width - 120));
    const y = typeof spawnY === 'number' ? spawnY : rand(120, Math.max(121, height - 120));

    // Boss abilities (simple deterministic state; actual firing is in update.js)
    const abilitySeed = rand(0, Math.PI * 2);

    // Boss stage length: increase with stage.
    // Keep it bounded so it doesn't get too long on very high stages.
    const baseBossDuration = 10;
    const duration = Math.max(10, Math.min(18, baseBossDuration + (stage - 1) * 1.1));

    return {
        x,
        y,
        dx: Math.cos(rand(0, Math.PI * 2)),
        dy: Math.sin(rand(0, Math.PI * 2)),
        r,
        speed: (260 + speedBoost) * (0.95 + stage * 0.03) * speedMultiplier,
        color: bossColor(stage),
        life: 0,
        duration,

        // movement
        retargetTimer: 0.25,
        jitter: rand(0, Math.PI * 2),
        stageValue: stage,

        // abilities
        abilitySeed,
        phaseIndex: 0,
        abilityCooldown: 0,

        // Shared PU pulse (generic telegraph)
        pulseActive: false,
        pulseTimer: 0,
        // lead time before an ability actually fires (seconds)
        pulseLeadTime: Math.max(0.10, 0.22 - (stage - 1) * 0.01),

        // radial burst
        burstTimer: 0.6,
        burstInterval: Math.max(0.9, 2.25 - stage * 0.08),
        burstCount: 10 + Math.floor(stage / 2),

        // aimed shots
        aimedTimer: 0.35,
        aimedInterval: Math.max(0.55, 1.55 - stage * 0.04),
        aimedSalvos: 1 + Math.floor(stage / 4),

        // reposition dash
        dashTimer: Math.max(1.2, 2.2 - stage * 0.05),
        dashDuration: 0,
        dashSpeedMul: 2.2,

        // shield window (purely visual / pacing; still prevents extra movement jitter)
        shieldTimer: 0,
        shieldActive: false,

        // minion summon (spawns regular enemies nearby)
        summonTimer: Math.max(1.6, 3.1 - stage * 0.08),
        summonCooldown: 0,
        // homing orb volley
        orbTimer: Math.max(0.8, 1.6 - stage * 0.04),
        orbInterval: Math.max(2.5, 4.0 - stage * 0.07),
        orbCount: 3 + Math.floor(stage / 3),
        // enrage
        enraged: false,
    };
}



/**
 * Base enemy factory.
 * @param {Object} param0
 * @param {string} param0.type - Enemy type identifier
 * @param {string} param0.reason - Reason for creation (e.g., 'spawn')
 * @param {number} param0.x - X position
 * @param {number} param0.y - Y position
 * @param {number} param0.dx - X velocity component
 * @param {number} param0.dy - Y velocity component
 * @param {number} param0.stage - Current stage
 * @param {number} param0.speedMultiplier - Speed multiplier
 * @param {number} param0.elapsed - Elapsed time
 * @param {Function} param0.rand - Random generator
 * @param {Function} param0.randomEnemySize - Size selector
 * @param {Function} param0.chooseEnemyShape - Shape selector
 * @returns {Object} Enemy object
 * @throws {Error} If required arguments are missing or invalid
 */
function createBaseEnemy({ type, reason, x, y, dx, dy, stage, speedMultiplier, elapsed, rand, randomEnemySize, chooseEnemyShape }) {
    if (typeof type !== 'string' || typeof x !== 'number' || typeof y !== 'number' || typeof dx !== 'number' || typeof dy !== 'number' || typeof stage !== 'number' || typeof rand !== 'function') {
        throw new Error('Invalid arguments for createBaseEnemy');
    }
    const stageBoost = Math.min(1, (stage - 1) * 0.14 + elapsed / 90);
    const baseSpeed = rand(70, 140) * speedMultiplier;
    const size = randomEnemySize(type, stage, rand);
    const enemy = { x, y, dx, dy, r: size, color: '#ef4444', type, speed: baseSpeed, shape: chooseEnemyShape(type, stage), hp: 1, reason, phase: 1, phaseTimer: 0 };
    enemy.safeTime = 0.45;
    enemy.speed *= 1 + stageBoost * 0.35;
    if (type === 'straight') { enemy.color = '#ef4444'; }
    if (type === 'fast') { enemy.speed *= 1.6; enemy.r = Math.max(6, size * 0.75); enemy.color = '#fb7185'; enemy.shape = 'triangle'; }
    if (type === 'big') { enemy.speed *= 0.6; enemy.r = Math.max(22, size * 1.6); enemy.color = '#f97316'; enemy.shape = 'hex'; }
    if (type === 'zigzag') {
        enemy.amp = rand(20, 58) + stage * 3;
        enemy.phase = rand(0, Math.PI * 2);
        enemy.freq = rand(4, 8);
        enemy.color = '#f43f5e';
    }
    if (type === 'orbit') {
        enemy.orbitTime = Math.max(1.2, 2.2 + Math.random() * 1.1 - stageBoost * 0.45);
        enemy.orbitRadius = rand(64, 110) + stage * 2;
        enemy.orbitAngle = Math.atan2(dy, dx);
        enemy.orbitSpeed = rand(2.2, 3.2) * (1 + stageBoost * 0.35);
        enemy.orbitBreakSpeed = enemy.speed * 1.15;
        enemy.color = '#34d399';
        enemy.shape = 'circle';
    }
    if (type === 'homing') { enemy.turnRate = rand(0.86, 1.28) * (1 + stageBoost * 0.65); enemy.homingTime = Math.max(0.38, 1.0 + Math.random() * 0.7 - stageBoost * 0.55); enemy.homingFade = Math.max(0.4, 1.2 - stageBoost * 0.5); enemy.color = '#ef4444'; }
    if (type === 'shooter') { enemy.shootTimer = rand(0.6, 1.4); enemy.shootInterval = Math.max(0.32, 1.0 - stageBoost * 0.5); enemy.shotsFired = 0; enemy.color = '#7c3aed'; enemy.shape = 'diamond'; }
    if (type === 'charger') {
        const dlen = Math.hypot(dx, dy) || 1;
        enemy.chargeDx = dx / dlen;
        enemy.chargeDy = dy / dlen;
        enemy.r += 6;
        enemy.warnTimer = Math.max(0.9, 1.1 + Math.random() * 0.6 + stage * 0.04);
        enemy.warnDuration = Math.max(0.6, enemy.warnTimer * 0.95);
        enemy.dashSpeed = enemy.speed * Math.max(1.8, (2.2 + stage * 0.28));
        enemy.chargeLen = rand(200, 320) + stage * 14;
        enemy.chargeTargetX = x + enemy.chargeDx * enemy.chargeLen;
        enemy.chargeTargetY = y + enemy.chargeDy * enemy.chargeLen;
        enemy.color = '#22d3ee';
        enemy.shape = 'hex';
    }
    if (type === 'splitter') { enemy.phase = 1; enemy.phaseTimer = 0; enemy.color = '#ff7aa2'; }
    if (type === 'dasher') {
        enemy.warnTimer = 0.6 + Math.random() * 0.8;
        enemy.warnDuration = Math.max(0.18, enemy.warnTimer * Math.max(0.38, 1 - (stage - 1) * 0.10));
        enemy.dashSpeed = enemy.speed * (2.5 + stage * 0.35);
        enemy.dashing = false;
        enemy.dashTime = 0;
        enemy.dashDuration = 0;
        enemy.color = '#06b6d4';
    }
    if (type === 'chaser') {
        enemy.speed *= 1.5;
        enemy.chaseTime = Math.min(8.0, 3.5 + stageBoost * 2.5);
        enemy.chaseTimer = 0;
        enemy.chaseLead = 28 + stage * 5;
        enemy.chaseTurnRate = rand(2.0, 3.5) * (1 + stageBoost * 1.0);
        enemy.chaseTrail = [];
        enemy.chaseTrailMax = 16;
        enemy.color = '#f97316';
    }
    if (type === 'mine') {
        enemy.mineTimer = rand(0.5, 1.2);
        enemy.mineInterval = Math.max(1.0, 2.0 - stageBoost * 0.3);
        enemy.color = '#a855f7';
        enemy.shape = 'diamond';
    }
    if (type === 'bouncer') {
        enemy.speed *= 1.3;
        enemy.color = '#38bdf8';
        enemy.shape = 'square';
        enemy.bounceCount = 0;
    }
    if (type === 'gravityMine') {
        enemy.speed *= 0.25;
        enemy.pullRange = 140 + stage * 6;
        enemy.pullStrength = 800 + stage * 40;
        enemy.color = '#ec4899';
        enemy.shape = 'circle';
    }
    if (type === 'phaser') {
        enemy.visible = false;
        enemy.phaseTimer = 0;
        enemy.visibleDuration = 0.9 + Math.random() * 0.6;
        enemy.invisibleDuration = 0.9 + Math.random() * 0.9;
        enemy.color = '#9f7aea';
        enemy.shape = 'circle';
    }
    return enemy;
}

const ALL_ENEMY_TYPES = [
    'straight', 'fast', 'big', 'zigzag', 'homing', 'orbit',
    'shooter', 'charger', 'splitter', 'dasher', 'chaser',
    'mine', 'bouncer', 'gravityMine', 'phaser'
];

function chooseSpawnType({ difficulty, stage, stageBoost, roll, chaosMode }) {
    if (chaosMode) {
        return ALL_ENEMY_TYPES[Math.floor(roll * ALL_ENEMY_TYPES.length)];
    }
    let type = 'straight';
    // Bias toward non-homing patterns so most enemies just fly off initially.
    // (Homing type triggers steering behavior in `src/game/update.js`.)
    if (difficulty === 'easy') {
        // More phaser on easy so players actually learn the pattern.
        if (roll < 0.06 + stageBoost * 0.05) { type = 'homing'; }
        else if (roll < 0.20 + stageBoost * 0.08) { type = 'zigzag'; }
        else if (roll < 0.34 + stageBoost * 0.06) { type = 'phaser'; }
        else if (stage >= 4 && roll > 0.87) { type = 'orbit'; }
        else if (stage >= 3 && roll > 0.94) { type = 'fast'; }
    } else if (difficulty === 'normal') {
        // Give phaser a consistent slice of spawns on normal.
        if (roll < 0.14 + stageBoost * 0.10) { type = 'homing'; }
        else if (roll < 0.32 + stageBoost * 0.08) { type = 'zigzag'; }
        else if (roll < 0.52 + stageBoost * 0.10) { type = 'phaser'; }
        else if (roll < 0.58 + stageBoost * 0.12) { type = 'fast'; }
        else if (stage >= 4 && roll > 0.78) { type = 'orbit'; }
        else if (stage >= 4 && roll > 0.90) { type = 'shooter'; }
        else if (stage >= 3 && roll > 0.82) { type = 'charger'; }
        else if (stage >= 2 && roll > 0.88) { type = 'chaser'; }
        else if (stage >= 4 && roll > 0.96) { type = 'mine'; }
        else if (stage >= 3 && roll > 0.95) { type = 'bouncer'; }
        else if (stage >= 3 && roll > 0.97) { type = 'gravityMine'; }
    } else {
        // Hard: keep phaser present but not too dominant; many enemies are still non-homing.
        if (roll < 0.20 + stageBoost * 0.12) { type = 'homing'; }
        else if (roll < 0.44 + stageBoost * 0.08) { type = 'zigzag'; }
        else if (roll < 0.56 + stageBoost * 0.07) { type = 'phaser'; }
        else if (roll < 0.70 + stageBoost * 0.10) { type = 'fast'; }
        else if (roll < 0.82 + stageBoost * 0.06) { type = 'big'; }
        else if (stage >= 3 && roll > 0.70) { type = 'orbit'; }
        else if (stage >= 3 && roll > 0.82) { type = 'shooter'; }
        else if (stage >= 2 && roll > 0.72) { type = 'charger'; }
        else if (stage >= 2 && roll > 0.84) { type = 'chaser'; }
        else if (stage >= 3 && roll > 0.92) { type = 'mine'; }
        else if (stage >= 2 && roll > 0.91) { type = 'bouncer'; }
        else if (stage >= 2 && roll > 0.94) { type = 'gravityMine'; }
    }
    return type;
}

/**
 * Creates a spawned enemy.
 * @param {Object} param0
 * @param {string} [param0.reason='spawn'] - Reason for spawn
 * @param {number} param0.stage - Current stage
 * @param {string} param0.difficulty - Difficulty level
 * @param {number} param0.elapsed - Elapsed time
 * @param {number} param0.speedMultiplier - Speed multiplier
 * @param {number} param0.width - Game width
 * @param {number} param0.height - Game height
 * @param {Object} param0.mouse - Mouse coordinates {x, y}
 * @param {Function} param0.rand - Random generator
 * @param {Function} param0.randomEnemySize - Size selector
 * @param {Function} param0.chooseEnemyShape - Shape selector
 * @returns {Object} Enemy entity
 * @throws {Error} If required arguments are missing or invalid
 */
export function createSpawnEnemy({
    reason = 'spawn',
    stage,
    difficulty,
    elapsed,
    speedMultiplier,
    width,
    height,
    mouse,
    rand,
    randomEnemySize,
    chooseEnemyShape,
    chaosMode = false
}) {
    if (typeof stage !== 'number' || typeof difficulty !== 'string' || typeof rand !== 'function') {
        throw new Error('Invalid arguments for createSpawnEnemy');
    }
    const side = Math.floor(rand(0, 4));
    const spawnSize = rand(8, 30);
    let x, y, dx, dy;
    if (side === 0) { x = -spawnSize; y = rand(0, height); dx = rand(0.2, 1); dy = rand(-0.5, 0.5); }
    else if (side === 1) { x = width + spawnSize; y = rand(0, height); dx = rand(-1, -0.2); dy = rand(-0.5, 0.5); }
    else if (side === 2) { x = rand(0, width); y = -spawnSize; dx = rand(-0.5, 0.5); dy = rand(0.2, 1); }
    else { x = rand(0, width); y = height + spawnSize; dx = rand(-0.5, 0.5); dy = rand(-1, -0.2); }

    // Aim bias: pull initial direction toward the player/cursor but clamp it so the enemy
    // actually enters the arena instead of immediately flying back out of bounds.
    const aimX = reason === 'spawn' ? mouse.x - x : x - mouse.x;
    const aimY = reason === 'spawn' ? mouse.y - y : y - mouse.y;

    // Step 1: get a normalized "target" direction.
    const aimLen = Math.hypot(aimX, aimY) || 1;
    const taX = aimX / aimLen;
    const taY = aimY / aimLen;

    // Step 2: blend current side direction with target direction.
    dx = dx + (taX - dx) * 0.22;
    dy = dy + (taY - dy) * 0.22;

    // Step 3: clamp spawn direction cone relative to spawn->player line.
    // Desired: direction should stay within +/-45 degrees of the vector from spawn point toward the player.
    // This prevents enemies from cutting sideways and immediately leaving bounds.
    const spawnToPlayerX = reason === 'spawn' ? (mouse.x - x) : (x - mouse.x);
    const spawnToPlayerY = reason === 'spawn' ? (mouse.y - y) : (y - mouse.y);
    const spLen = Math.hypot(spawnToPlayerX, spawnToPlayerY) || 1;
    const spNx = spawnToPlayerX / spLen;
    const spNy = spawnToPlayerY / spLen;

    // Remove any outward-flat behavior relative to bounds as a second guard.
    const minInward = 0.55;
    const maxSideOutward = 0.98;
    if (side === 0) { // left -> must go right
        dx = Math.max(dx, minInward);
        dx = Math.min(dx, maxSideOutward);
    } else if (side === 1) { // right -> must go left
        dx = Math.min(dx, -minInward);
        dx = Math.max(dx, -maxSideOutward);
    } else if (side === 2) { // top -> must go down
        dy = Math.max(dy, minInward);
        dy = Math.min(dy, maxSideOutward);
    } else { // bottom -> must go up
        dy = Math.min(dy, -minInward);
        dy = Math.max(dy, -maxSideOutward);
    }

    // Now enforce cone clamp, but tighten it as stage increases.
    // Let dir = (dx,dy) normalized; keep it so dot(dir, spawnDir) >= cos(maxAngle).
    const curLen = Math.hypot(dx, dy) || 1;
    const dirX = dx / curLen;
    const dirY = dy / curLen;
    const dot = dirX * spNx + dirY * spNy;

    // Wider angles early; tighter later. (stage-1)/10 is a simple heuristic.
    const tighten01 = Math.max(0, Math.min(1, (stage - 1) / 10));

    // Allow some random spread even when tightening.
    const coneChance = 0.35 + 0.35 * tighten01; // 0.55..0.90
    if (Math.random() < coneChance) {
        // More balanced: tighter than before overall (shrinks the cone).
        // ~60° -> ~28° as stage increases.
        const maxAngle = (60 - 32 * tighten01) * (Math.PI / 180);
        const minDot = Math.cos(maxAngle);


        if (dot < minDot) {
            // Lerp dir toward spawn->player direction and renormalize until within cone.
            const t = (minDot - dot) / Math.max(0.0001, 1 - dot);
            const clampedX = dirX + (spNx - dirX) * Math.min(1, t);
            const clampedY = dirY + (spNy - dirY) * Math.min(1, t);
            const clLen = Math.hypot(clampedX, clampedY) || 1;
            dx = clampedX / clLen;
            dy = clampedY / clLen;
        } else {
            dx = dirX;
            dy = dirY;
        }
    } else {
        // Keep direction as-is (more random spread across the screen)
        dx = dirX;
        dy = dirY;
    }






    const stageBoost = Math.min(1, (stage - 1) * 0.14 + elapsed / 90);
    const type = chooseSpawnType({ difficulty, stage, stageBoost, roll: Math.random(), chaosMode });
    return createBaseEnemy({ type, reason, x, y, dx, dy, stage, speedMultiplier, elapsed, rand, randomEnemySize, chooseEnemyShape });
}

/**
 * Creates a debug enemy for testing.
 * @param {Object} param0
 * @param {string} [param0.type='straight'] - Enemy type
 * @param {number} param0.stage - Current stage
 * @param {number} param0.elapsed - Elapsed time
 * @param {number} param0.speedMultiplier - Speed multiplier
 * @param {number} param0.width - Game width
 * @param {number} param0.height - Game height
 * @param {Object} param0.player - Player object with position
 * @param {Function} param0.rand - Random generator
 * @param {Function} param0.randomEnemySize - Size selector
 * @param {Function} param0.chooseEnemyShape - Shape selector
 * @returns {Object} Debug enemy entity
 * @throws {Error} If required arguments are missing or invalid
 */
export function createDebugEnemy({
    type = 'straight',
    stage,
    elapsed,
    speedMultiplier,
    width,
    height,
    player,
    rand,
    randomEnemySize,
    chooseEnemyShape
}) {
    const x = Math.max(0, Math.min(width, width * 0.5));
    const y = Math.max(0, Math.min(height, height * 0.5));
    // Sandbox/debug spawns should not start pre-aimed at the player.
    const vx = player.x - x;
    const vy = player.y - y;
    const vlen = Math.hypot(vx, vy) || 1;
    const dx = -vx / vlen;
    const dy = -vy / vlen;

    if (typeof stage !== 'number' || typeof elapsed !== 'number' || typeof rand !== 'function' || typeof player !== 'object') {
        throw new Error('Invalid arguments for createDebugEnemy');
    }
    const stageBoost = Math.min(1, (stage - 1) * 0.14 + elapsed / 90);
    const enemy = createBaseEnemy({ type, reason: 'debug', x, y, dx, dy, stage, speedMultiplier, elapsed, rand, randomEnemySize, chooseEnemyShape });
    if (type === 'dasher') { enemy.warnTimer = 0.6 + Math.random() * 0.8; enemy.warnDuration = Math.max(0.18, enemy.warnTimer * Math.max(0.38, 1 - (stage - 1) * 0.10)); enemy.dashSpeed = enemy.speed * (2.5 + stage * 0.35); enemy.color = '#06b6d4'; }
    if (type === 'zigzag') {
        enemy.amp = rand(20, 58) + stage * 3;
        enemy.phase = rand(0, Math.PI * 2);
        enemy.freq = rand(4, 8);
        enemy.color = '#f43f5e';
    }
    if (type === 'orbit') {
        enemy.orbitTime = Math.max(1.2, 2.2 + Math.random() * 1.1 - stageBoost * 0.45);
        enemy.orbitRadius = rand(64, 110) + stage * 2;
        enemy.orbitAngle = Math.atan2(dy, dx);
        enemy.orbitSpeed = rand(2.2, 3.2) * (1 + stageBoost * 0.35);
        enemy.orbitBreakSpeed = enemy.speed * 1.15;
        enemy.color = '#34d399';
        enemy.shape = 'circle';
    }
    if (type === 'homing') { enemy.turnRate = rand(0.86, 1.28) * (1 + stageBoost * 0.65); enemy.homingTime = Math.max(0.38, 1.0 + Math.random() * 0.7 - stageBoost * 0.55); enemy.homingFade = Math.max(0.4, 1.2 - stageBoost * 0.5); enemy.color = '#ef4444'; }
    if (type === 'shooter') { enemy.shootTimer = rand(0.6, 1.4); enemy.shootInterval = Math.max(0.32, 1.0 - stageBoost * 0.5); enemy.shotsFired = 0; enemy.color = '#7c3aed'; enemy.shape = 'diamond'; }
    if (type === 'big') { enemy.speed *= 0.6; enemy.r = Math.max(22, enemy.r * 1.6); enemy.color = '#f97316'; enemy.shape = 'hex'; }
    if (type === 'fast') { enemy.speed *= 1.6; enemy.r = Math.max(6, enemy.r * 0.75); enemy.color = '#fb7185'; enemy.shape = 'triangle'; }
    if (type === 'charger') {
        const leadX = player.x + player.vx * (0.2 + stage * 0.04);
        const leadY = player.y + player.vy * (0.2 + stage * 0.04);
        const tx = leadX - x;
        const ty = leadY - y;
        const tlen = Math.hypot(tx, ty) || 1;
        enemy.chargeDx = tx / tlen;
        enemy.chargeDy = ty / tlen;
        enemy.r = Math.max(enemy.r, enemy.r + 6);
        enemy.warnTimer = Math.max(0.9, 1.1 + Math.random() * 0.6 + stage * 0.04);
        enemy.warnDuration = Math.max(0.6, enemy.warnTimer * 0.95);
        enemy.dashSpeed = enemy.speed * Math.max(1.8, (2.2 + stage * 0.28));
        enemy.chargeLen = rand(200, 320) + stage * 14;
        enemy.chargeTargetX = x + enemy.chargeDx * enemy.chargeLen;
        enemy.chargeTargetY = y + enemy.chargeDy * enemy.chargeLen;
        enemy.color = '#22d3ee';
        enemy.shape = 'hex';
    }
    if (type === 'splitter') { enemy.phase = 1; enemy.phaseTimer = 0; enemy.color = '#ff7aa2'; }
    if (type === 'phaser') {
        enemy.visible = false;
        enemy.phaseTimer = 0;
        enemy.visibleDuration = 0.9 + Math.random() * 0.6;
        enemy.invisibleDuration = 0.9 + Math.random() * 0.9;
        enemy.color = '#9f7aea';
        enemy.shape = 'circle';
    }
    if (type === 'chaser') {
        enemy.speed *= 1.5;
        enemy.chaseTime = Math.min(8.0, 3.5 + stageBoost * 2.5);
        enemy.chaseTimer = 0;
        enemy.chaseLead = 28 + stage * 5;
        enemy.chaseTurnRate = rand(2.0, 3.5) * (1 + stageBoost * 1.0);
        enemy.chaseTrail = [];
        enemy.chaseTrailMax = 16;
        enemy.color = '#f97316';
    }
    if (type === 'mine') {
        enemy.mineTimer = rand(0.5, 1.2);
        enemy.mineInterval = Math.max(1.0, 2.0 - stageBoost * 0.3);
        enemy.color = '#a855f7';
        enemy.shape = 'diamond';
    }
    if (type === 'bouncer') {
        enemy.speed *= 1.3;
        enemy.color = '#38bdf8';
        enemy.shape = 'square';
        enemy.bounceCount = 0;
    }
    if (type === 'gravityMine') {
        enemy.speed *= 0.25;
        enemy.pullRange = 140 + stage * 6;
        enemy.pullStrength = 800 + stage * 40;
        enemy.color = '#ec4899';
        enemy.shape = 'circle';
    }
    return enemy;
}

/**
 * Creates an obstacle telegraph warning.
 * @param {Object} param0
 * @param {number} param0.stage - Current stage
 * @param {number} param0.width - Game width
 * @param {number} param0.height - Game height
 * @param {Object} param0.mouse - Mouse coordinates
 * @param {Object} param0._player - Player object (optional)
 * @param {Function} param0.rand - Random generator
 * @param {Object} param0.settings - Game settings
 * @param {Function} param0.chooseObstacleShape - Shape selector
 * @param {Function} param0.chooseObstacleMotion - Motion selector
 * @param {Function} param0.chooseObstacleColor - Color selector
 * @param {Function} param0.randomObstacleTone - Tone selector
 * @returns {Object} Telegraph object for obstacle
 * @throws {Error} If required arguments are missing or invalid
 */
export function createObstacleTelegraph({
    stage,
    width,
    height,
    mouse,
    player,
    _player,
    rand,
    settings,
    chooseObstacleShape,
    chooseObstacleMotion,
    chooseObstacleColor,
    randomObstacleTone
}) {
    const _p = player || _player;
    const shape = chooseObstacleShape();
    const tele = { t: settings.obstacleTeleTime || 700, shape, reason: 'obstacle' };
    const deep = Math.max(0, stage - 1);
    const randomScale = rand(0.75, 1.55) + deep * rand(0.03, 0.08);
    const teleW = shape === 'rect-h' ? rand(90, 250) * randomScale + deep * rand(10, 24) : shape === 'bar' ? rand(200, 380) * randomScale : rand(44, 130) * randomScale;
    const teleH = shape === 'rect-v' ? rand(90, 250) * randomScale + deep * rand(10, 24) : shape === 'bar' ? rand(16, 34) * rand(0.8, 1.25) : rand(44, 130) * randomScale;
    tele.w = shape === 'rect-v' ? rand(22, 58) * rand(0.9, 1.35) : teleW;
    tele.h = teleH;
    if (shape === 'square') { tele.w = rand(48, 130) * randomScale; tele.h = tele.w; }
    const mouseSpawnSafePadding = Math.max(70, (_p && _p.r ? _p.r : 16) * 4);
    const edgePadding = 40;
    const spawnMargin = 60;
    const fallbackOffset = 80;
    let placed = false;
    for (let tries = 0; tries < 12; tries++) {
        const candidateX = Math.max(edgePadding, Math.min(width - edgePadding, rand(spawnMargin, width - spawnMargin)));
        const candidateY = Math.max(edgePadding, Math.min(height - edgePadding, rand(spawnMargin, height - spawnMargin)));
        const nearMouseX = Math.abs(candidateX - mouse.x) < (tele.w * 0.5 + mouseSpawnSafePadding);
        const nearMouseY = Math.abs(candidateY - mouse.y) < (tele.h * 0.5 + mouseSpawnSafePadding);
        if (!(nearMouseX || nearMouseY)) {
            tele.x = candidateX;
            tele.y = candidateY;
            placed = true;
            break;
        }
    }
    if (!placed) {
        const anchors = [
            { x: fallbackOffset, y: fallbackOffset },
            { x: Math.max(edgePadding, width - fallbackOffset), y: fallbackOffset },
            { x: fallbackOffset, y: Math.max(edgePadding, height - fallbackOffset) },
            { x: Math.max(edgePadding, width - fallbackOffset), y: Math.max(edgePadding, height - fallbackOffset) }
        ];
        anchors.sort((a, b) => {
            const da = Math.hypot(a.x - mouse.x, a.y - mouse.y);
            const db = Math.hypot(b.x - mouse.x, b.y - mouse.y);
            return db - da;
        });
        tele.x = anchors[0].x;
        tele.y = anchors[0].y;
    }
    tele.color = randomObstacleTone(shape, stage, chooseObstacleColor);
    tele.motion = chooseObstacleMotion(shape, stage);
    tele.vx = 0;
    tele.vy = 0;
    if (tele.motion === 'horizontal') { tele.vx = rand(80, 150) * (Math.random() < 0.5 ? -1 : 1); }
    if (tele.motion === 'vertical') { tele.vy = rand(80, 150) * (Math.random() < 0.5 ? -1 : 1); }
    if (tele.motion === 'drift') {
        const ang = rand(0, Math.PI * 2);
        const sp = rand(40, 90) + deep * 8;
        tele.vx = Math.cos(ang) * sp;
        tele.vy = Math.sin(ang) * sp;
    }
    if (tele.motion === 'oscillate') {
        tele.vx = rand(60, 110) * (Math.random() < 0.5 ? -1 : 1);
        tele.vy = rand(40, 80) * (Math.random() < 0.5 ? -1 : 1);
        tele.phase = rand(0, Math.PI * 2);
    }
    tele.bounds = 24;
    return tele;
}

/**
 * Creates a telegraph enemy based on a prior telegraph.
 * @param {Object} param0
 * @param {Object} param0.tele - Telegraph data object
 * @param {number} param0.stage - Current stage
 * @param {string} param0.difficulty - Difficulty level
 * @param {number} param0.elapsed - Elapsed time
 * @param {number} param0.speedMultiplier - Speed multiplier
 * @param {number} param0.width - Game width
 * @param {number} param0.height - Game height
 * @param {Object} param0.mouse - Mouse coordinates
 * @param {Function} param0.rand - Random generator
 * @param {Function} param0.randomEnemySize - Size selector
 * @param {Function} param0.chooseEnemyShape - Shape selector
 * @returns {Object} Enemy entity spawned from telegraph
 * @throws {Error} If required arguments are missing or invalid
 */
export function createTelegraphEnemy({
    tele,
    stage,
    difficulty,
    elapsed,
    speedMultiplier,
    width,
    height,
    mouse,
    rand,
    randomEnemySize,
    chooseEnemyShape
}) {
    const side = typeof tele.side === 'number' ? tele.side : Math.floor(rand(0, 4));
    let x, y, dx, dy;
    const spawnSize = rand(10, 30);
    if (side === 0) { x = -spawnSize; y = tele.y || rand(0, height); dx = rand(0.2, 1); dy = rand(-0.4, 0.4); }
    else if (side === 1) { x = width + spawnSize; y = tele.y || rand(0, height); dx = rand(-1, -0.2); dy = rand(-0.4, 0.4); }
    else if (side === 2) { x = tele.x || rand(0, width); y = -spawnSize; dx = rand(-0.4, 0.4); dy = rand(0.2, 1); }
    else { x = tele.x || rand(0, width); y = height + spawnSize; dx = rand(-0.4, 0.4); dy = rand(-1, -0.2); }

    const baseSpeed = rand(70, 140) * speedMultiplier;
    const aimX = mouse.x - x;
    const aimY = mouse.y - y;

    const len = Math.hypot(aimX, aimY) || 1;
    dx = dx + (aimX / len - dx) * 0.25;
    dy = dy + (aimY / len - dy) * 0.25;
    const aimLen = Math.hypot(dx, dy) || 1;
    dx /= aimLen;
    dy /= aimLen;


    const roll = Math.random();
    let type = 'straight';
    if (difficulty === 'easy') { if (roll < 0.12) { type = 'homing'; } else if (roll < 0.22) { type = 'zigzag'; } else if (stage >= 2 && roll > 0.9) { type = 'fast'; } }
    else if (difficulty === 'normal') { if (roll < 0.32) { type = 'homing'; } else if (roll < 0.48) { type = 'zigzag'; } else if (roll < 0.68) { type = 'fast'; } else if (stage >= 4 && roll > 0.78) { type = 'charger'; } else if (stage >= 3 && roll > 0.86) { type = 'shooter'; } }
    else { if (roll < 0.42) { type = 'homing'; } else if (roll < 0.58) { type = 'zigzag'; } else if (roll < 0.76) { type = 'fast'; } else if (roll < 0.86) { type = 'big'; } else if (stage >= 2 && roll > 0.78) { type = 'charger'; } else if (stage >= 2) { type = 'shooter'; } }

    const teleSize = randomEnemySize(type, stage, rand);
    const enemy = { x, y, dx, dy, r: teleSize, color: '#ef4444', type, speed: baseSpeed, life: 0, shape: chooseEnemyShape(type, stage), reason: 'telegraph' };
    enemy.safeTime = 0.45;
    const scaleFactor = 1 + (stage - 1) * 0.09 + Math.min(1, elapsed / 40) * 0.30;
    enemy.speed *= scaleFactor;
    if (stage >= 2 && Math.random() < 0.18 && type === 'straight') { type = 'shooter'; }
    else if (stage >= 2 && Math.random() < 0.12) { type = 'splitter'; }
    if (stage >= 1 && Math.random() < 0.08) { type = 'dasher'; }
    else if (stage >= 1 && Math.random() < 0.06) { type = 'phaser'; }
    else if (stage >= 3 && Math.random() < 0.10) { type = 'charger'; }

    if (type === 'homing') { enemy.turnRate = rand(0.78, 1.22) * (1 + (stage - 1) * 0.08); enemy.homingTime = Math.max(0.45, 1.0 + Math.random() * 0.9 - (stage - 1) * 0.08); enemy.homingFade = Math.max(0.4, 1.2 - (stage - 1) * 0.07); }
    if (type === 'shooter') { enemy.shootTimer = rand(0.35, 1.1); enemy.shootInterval = Math.max(0.28, 0.86 - Math.min(0.4, stage * 0.05)); enemy.color = '#7c3aed'; }
    if (type === 'dasher') { enemy.warnTimer = 0.6 + Math.random() * 0.8; enemy.warnDuration = Math.max(0.18, enemy.warnTimer * Math.max(0.38, 1 - (stage - 1) * 0.10)); enemy.dashSpeed = enemy.speed * (2.5 + stage * 0.35); enemy.color = '#06b6d4'; }
    if (type === 'zigzag') { enemy.amp = rand(20, 64) + stage * 4; enemy.phase = rand(0, Math.PI * 2); enemy.freq = rand(4, 8); enemy.shape = Math.random() < 0.5 ? 'square' : 'diamond'; enemy.color = '#f43f5e'; }
    if (type === 'fast') { enemy.speed *= 1.6; enemy.r = Math.max(6, teleSize * 0.75); enemy.color = '#fb7185'; enemy.shape = 'triangle'; }
    if (type === 'big') { enemy.speed *= 0.6; enemy.r = Math.max(22, teleSize * 1.6); enemy.color = '#f97316'; enemy.shape = 'hex'; }
    if (type === 'charger') {
        enemy.shape = 'hex';
        enemy.r = Math.max(enemy.r, teleSize + 6);
        enemy.warnTimer = Math.max(0.9, 1.1 + Math.random() * 0.6 + stage * 0.04);
        enemy.warnDuration = Math.max(0.6, enemy.warnTimer * 0.95);
        enemy.dashSpeed = enemy.speed * Math.max(1.8, (2.2 + stage * 0.28));
        enemy.chargeLen = rand(200, 320) + stage * 14;
        enemy.chargeDx = enemy.dx;
        enemy.chargeDy = enemy.dy;
        enemy.chargeTargetX = x + enemy.chargeDx * enemy.chargeLen;
        enemy.chargeTargetY = y + enemy.chargeDy * enemy.chargeLen;
        enemy.color = '#22d3ee';
    }
    if (type === 'splitter') { enemy.phase = 1; enemy.phaseTimer = 0; enemy.color = '#ff7aa2'; }
    const stageBoost = Math.min(1, (stage - 1) * 0.14 + elapsed / 90);
    if (type === 'chaser') {
        enemy.speed *= 1.5;
        enemy.chaseTime = Math.min(8.0, 3.5 + stageBoost * 2.5);
        enemy.chaseTimer = 0;
        enemy.chaseLead = 28 + stage * 5;
        enemy.chaseTurnRate = rand(2.0, 3.5) * (1 + stageBoost * 1.0);
        enemy.chaseTrail = [];
        enemy.chaseTrailMax = 16;
        enemy.color = '#f97316';
    }
    if (type === 'mine') {
        enemy.mineTimer = rand(0.5, 1.2);
        enemy.mineInterval = Math.max(1.0, 2.0 - stageBoost * 0.3);
        enemy.color = '#a855f7';
        enemy.shape = 'diamond';
    }
    if (type === 'bouncer') {
        enemy.speed *= 1.3;
        enemy.color = '#38bdf8';
        enemy.shape = 'square';
        enemy.bounceCount = 0;
    }
    if (type === 'gravityMine') {
        enemy.speed *= 0.25;
        enemy.pullRange = 140 + stage * 6;
        enemy.pullStrength = 800 + stage * 40;
        enemy.color = '#ec4899';
        enemy.shape = 'circle';
    }
    enemy.shape = chooseEnemyShape(type, stage);
    if (type === 'zigzag') { enemy.shape = Math.random() < 0.5 ? 'square' : 'diamond'; }
    if (type === 'fast') { enemy.shape = 'triangle'; }
    if (type === 'big') { enemy.shape = 'hex'; }
    if (type === 'shooter') { enemy.shape = 'diamond'; }
    if (type === 'charger') { enemy.shape = 'hex'; }
    if (type === 'mine') { enemy.shape = 'diamond'; }
    if (type === 'bouncer') { enemy.shape = 'square'; }
    if (type === 'gravityMine') { enemy.shape = 'circle'; }
    if (type === 'splitter' && !enemy.reason) { enemy.reason = 'telegraph'; }
    // Ensure the enemy object reflects any type changes made above
    enemy.type = type;
    return enemy;
}
