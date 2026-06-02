// Simple test script for factory functions
const { createBoss, createSpawnEnemy, createDebugEnemy } = require('../src/game/factories');

function dummyRand(min, max) {
  return min + Math.random() * (max - min);
}
function bossColor(stage) { return '#ff0000'; }
function randomEnemySize(type, stage, rand) { return 10 + stage; }
function chooseEnemyShape(type, stage) { return 'circle'; }

try {
  const boss = createBoss({ stage: 1, width: 800, height: 600, speedMultiplier: 1, rand: dummyRand, bossColor, spawnX: 100, spawnY: 100 });
  console.log('Boss created', boss);
} catch (e) { console.error('Boss error', e); }

try {
  const spawn = createSpawnEnemy({ stage: 2, difficulty: 'normal', elapsed: 30, speedMultiplier: 1, width: 800, height: 600, mouse: {x:400, y:300}, rand: dummyRand, randomEnemySize, chooseEnemyShape });
  console.log('Spawn enemy', spawn);
} catch (e) { console.error('Spawn error', e); }

try {
  const debug = createDebugEnemy({ type: 'fast', stage: 3, elapsed: 50, speedMultiplier: 1, width: 800, height: 600, player: {x:400, y:300}, rand: dummyRand, randomEnemySize, chooseEnemyShape });
  console.log('Debug enemy', debug);
} catch (e) { console.error('Debug error', e); }
