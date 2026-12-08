'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { makeHarness } = require('./harness.cjs');

// Deterministic, isolated slope fixtures run the production functions. Rendering/audio are
// supplied by the shared harness; these checks do not claim browser-device coverage.
function emptySlope(mode = 'free') {
  const h = makeHarness();
  const g = h.api;
  g.resetGame(true, mode);
  const s = g.state;
  for (const key of Object.keys(s)) if (Array.isArray(s[key])) s[key] = [];
  Object.assign(s, {
    mode: 'playing', worldX: mode === 'slalom' ? 0 : g.pisteCenterX(1000), worldY: 1000,
    speed: 385, angle: 0, stopped: false, jumpZ: 0, jumpVz: 0,
    crashTimer: 0, invulnTimer: 0, styleScore: 100,
    nextSpawnY: Infinity, nextHubY: Infinity, nextFeatureY: Infinity,
    nextPowderY: Infinity, nextDipY: Infinity, npcSpawnTimer: Infinity,
    dog: null, skidoo: null, resortDogTimer: Infinity, resortSkidooTimer: Infinity,
    skiGear: { waxLvl: 0, edgesLvl: 0, shellLvl: 0, packLvl: 0 },
  });
  return h;
}
function obstacle(s, offsetX = 0) {
  const o = { type: 'tree_sm', x: s.worldX + offsetX, y: s.worldY + 6,
    hitR: 6, tall: true, spr: { width: 12, height: 15 } };
  s.obstacles = [o];
  return o;
}
function frames(g, hz, seconds = 1) {
  g.loop(1000);
  for (let i = 1; i <= hz * seconds; i++) g.loop(1000 + i * 1000 / hz);
}
function boosted(s) {
  s.skiGear.waxLvl = 3;
  s.speedBoostTimer = 10;
  s.speed = 605;
}

test('generated lifts in every resort unload without collision and retain the one-time completion reward', () => {
  const h = makeHarness();
  const g = h.api;
  const coveredStyles = new Set();
  let arrivals = 0;
  for (const id of Object.keys(g.RESORT_CONFIGS)) {
    g.selectedResort = id;
    g.resetGame(true, 'resort');
    const s = g.state;
    const lifts = s.lifts;
    for (const l of lifts) {
      coveredStyles.add(l.style);
      Object.assign(s, { styleScore: 100, mode: 'lifting', stopped: false, speed: 0,
        liftRide: { lift: l, targetY: l.yStart + 35, targetX: l.xTop + (l.unloadDx || 55) },
        activeLift: l, worldY: l.yStart + 41, invulnTimer: 0, crashTimer: 0,
        jumpZ: 0, jumpVz: 0, energy: 100, happiness: 85, resortTimeMins: 480,
      });
      s.worldX = g.liftXAtY(l, s.worldY) - 9;
      const beforeLifts = s.liftsRidden;
      g.update(0.02);
      assert.equal(s.mode, 'lift_unload', `${id}/${l.name}: enters unload`);
      for (let i = 0; i < 90 && s.mode === 'lift_unload'; i++) {
        g.update(1 / 60);
        assert.equal(s.crashTimer, 0, `${id}/${l.name}: no automated crash`);
      }
      assert.equal(s.mode, 'playing');
      assert.equal(s.styleScore, 175, `${id}/${l.name}: retains +75 completion reward`);
      assert.equal(s.liftsRidden, beforeLifts + 1);
      assert.ok(s.energy > 99, `${id}/${l.name}: no -4.5 crash penalty`);
      arrivals++;
    }
  }
  assert.ok(arrivals >= 13);
  assert.ok(coveredStyles.size >= 5);
  console.log(`Lift coverage: ${arrivals} generated arrivals across ${Object.keys(g.RESORT_CONFIGS).length} resorts and ${coveredStyles.size} styles.`);
});

test('occupied-lift exemption preserves ordinary pylon collisions and other lifts', () => {
  const h = makeHarness(); const g = h.api;
  g.resetGame(true, 'resort'); const s = g.state;
  const [occupied, other] = s.lifts;
  Object.assign(s, { mode: 'lift_unload', liftUnload: { lift: occupied },
    worldX: other.xTop, worldY: other.yStart + 4, jumpZ: 0, invulnTimer: 0, crashTimer: 0 });
  g.updateLiftsAndBuildings(0);
  assert.equal(s.crashTimer, 0.75, 'an unrelated lift is not made noncolliding');
  Object.assign(s, { mode: 'playing', worldX: occupied.towers[1].x,
    worldY: occupied.towers[1].y, crashTimer: 0, invulnTimer: 0 });
  g.updateLiftsAndBuildings(0);
  assert.equal(s.crashTimer, 0.75, 'normal skier still hits a pylon');
});

for (const speed of ['normal', 'boosted']) {
  test(`${speed}: collision and motion outcomes match at 20/30/60/120 Hz`, () => {
    const results = [];
    for (const hz of [20, 30, 60, 120]) {
      const h = emptySlope(); const g = h.api; const s = g.state;
      if (speed === 'boosted') boosted(s);
      obstacle(s);
      frames(g, hz);
      assert.equal(s.styleScore, 85, `${hz} Hz: one hit, no close-call reward`);
      assert.equal(s.recentCrashCount, 1);
      results.push([s.worldX, s.worldY, s.speed, s.time, s.styleScore]);
    }
    for (const result of results.slice(1)) {
      result.forEach((value, i) => assert.ok(Math.abs(value - results[0][i]) < 1e-8));
    }
  });

  test(`${speed}: direct large steps cannot skip a solid obstacle`, () => {
    for (const hz of [20, 30, 60, 120]) {
      const h = emptySlope(); const g = h.api; const s = g.state;
      if (speed === 'boosted') boosted(s);
      obstacle(s);
      g.update(1 / hz);
      assert.equal(s.crashTimer, 0.75, `${hz} Hz direct update catches crossing`);
      assert.equal(s.styleScore, 85);
    }
  });
}

test('genuine near misses retain one close-call reward across display rates', () => {
  const scores = [];
  for (const hz of [20, 30, 60, 120]) {
    const h = emptySlope(); const g = h.api; const s = g.state;
    const o = obstacle(s, 14);
    frames(g, hz, 0.5);
    assert.equal(s.crashTimer, 0);
    assert.equal(o.nearMissed, true);
    assert.equal(s.styleScore, 158);
    scores.push(s.styleScore);
  }
  assert.equal(new Set(scores).size, 1);
});

test('a tree remains visible and collidable on a second contact after recovery', () => {
  const h = makeHarness(); const g = h.api;
  g.resetGame(true, 'resort'); const s = g.state;
  const o = s.obstacles.find(o => o.type.startsWith('tree') && o.y > 3000 && o.y < 8000 &&
    o.x > g.resortBoundsAtY(o.y).minX + 20 && o.x < g.resortBoundsAtY(o.y).maxX - 20);
  Object.assign(s, { worldX: o.x, worldY: o.y, speed: 0, stopped: true,
    jumpZ: 0, jumpVz: 0, invulnTimer: 0, crashTimer: 0, styleScore: 100 });
  g.update(0);
  assert.equal(s.crashTimer, 0.75); assert.equal(s.styleScore, 85);
  // Move away while recovering, rather than deliberately remaining inside the collider.
  s.worldX = o.x + 35;
  for (let i = 0; i < 60; i++) g.update(0.05);
  assert.equal(s.crashTimer, 0); assert.ok(s.invulnTimer <= 0);
  Object.assign(s, { worldX: o.x, worldY: o.y, speed: 0, stopped: true });
  g.update(0);
  assert.equal(s.crashTimer, 0.75); assert.equal(s.styleScore, 70);
  assert.ok(s.obstacles.includes(o));
  let spriteDraws = 0;
  h.ctx.drawImage = (img) => { if (img === o.spr) spriteDraws++; };
  g.render();
  assert.ok(spriteDraws > 0, 'the solid tree remains rendered');
});

test('launch ramps retain existing one-shot activation semantics', () => {
  const h = emptySlope(); const g = h.api; const s = g.state;
  const o = { type: 'ramp', ramp: true, x: s.worldX, y: s.worldY + 6,
    hitR: 7, spr: { width: 12, height: 10 } };
  s.obstacles = [o];
  g.update(1 / 60);
  assert.equal(o.hitDone, true); assert.ok(s.jumpVz > 0);
  Object.assign(s, { worldX: o.x, worldY: o.y, stopped: true, speed: 0, jumpZ: 0, jumpVz: 0 });
  g.update(0);
  assert.equal(s.jumpVz, 0, 'this repair does not redesign reusable terrain features');
});

test('moving NPC crossing is detected even when both sampled endpoints are outside', () => {
  const h = emptySlope(); const g = h.api; const s = g.state;
  Object.assign(s, { worldX: 0, worldY: 1000, collisionStartX: 0,
    collisionStartY: 1000, collisionStartZ: 0, stopped: true, speed: 0 });
  const n = { kind: 'person', x: -20, y: 1000, homeX: 0, vx: 2000, walkPhase: 0, crashTimer: 0 };
  s.npcs = [n];
  g.updateNpcs(0.02);
  assert.equal(n.x, 20);
  assert.equal(s.crashTimer, 0.75); assert.equal(n.crashTimer, 1.4);
  assert.equal(s.styleScore, 85);
});

test('airborne clearance and invulnerability still protect the skier', () => {
  for (const airborne of [true, false]) {
    const h = emptySlope(); const g = h.api; const s = g.state;
    Object.assign(s, { worldX: 0, worldY: 1000, collisionStartX: 0,
      collisionStartY: 1000, collisionStartZ: airborne ? 20 : 0,
      jumpZ: airborne ? 20 : 0, invulnTimer: airborne ? 0 : 1, stopped: true });
    s.npcs = [{ kind: 'person', x: -1, y: 1000, homeX: 0, vx: 100, walkPhase: 0, crashTimer: 0 }];
    g.updateNpcs(0.02);
    assert.equal(s.crashTimer, 0);
    assert.equal(s.styleScore, airborne ? 145 : 100);
  }
});

test('diagonal near misses do not produce swept-box false positives', () => {
  const h = emptySlope(); const g = h.api; const s = g.state;
  Object.assign(s, { collisionStartX: -20, collisionStartY: 0, collisionStartZ: 0,
    worldX: 0, worldY: 20 });
  assert.equal(g.sweptPlayerContact(0, 0, 5, 5), null);
});

test('slalom gates use the skier position at the crossing plane', () => {
  for (const shouldPass of [true, false]) {
    const h = emptySlope('slalom'); const g = h.api; const s = g.state;
    Object.assign(s, { worldX: 0, worldY: 1000, angle: 2, speed: 140 });
    s.slalomGates = [{ y: 1001, innerX: -60, outerX: -80, color: 'blue',
      minX: shouldPass ? -20 : 9, maxX: shouldPass ? -5 : 30, checked: false }];
    g.update(0.05);
    assert.ok(s.worldX > 4, 'fixture ends after crossing the narrow gate boundary');
    assert.equal(s.slalomCleared, shouldPass ? 1 : 0);
    assert.equal(s.slalomMissed, shouldPass ? 0 : 1);
    assert.equal(s.slalomPenalty, shouldPass ? 0 : 2);
    assert.equal(s.styleScore, shouldPass ? 150 : 100);
  }
});

test('dog and Ski-Doo cooldowns advance once per simulation step in both modes', () => {
  for (const mode of ['free', 'resort']) {
    const h = mode === 'resort' ? makeHarness() : emptySlope(); const g = h.api;
    if (mode === 'resort') g.resetGame(true, mode);
    const s = g.state;
    Object.assign(s, { stopped: true, dog: null, skidoo: null, resortDogTimer: 30, resortSkidooTimer: 30 });
    g.update(0.05);
    assert.ok(Math.abs(s.resortDogTimer - 29.95) < 1e-9, mode);
    assert.ok(Math.abs(s.resortSkidooTimer - 29.95) < 1e-9, mode);
  }
});

test('area travel and a new run discard any previous-frame sweep origin', () => {
  const h = makeHarness(); const g = h.api;
  g.resetGame(true, 'resort');
  const previous = { x: g.state.worldX, y: g.state.worldY };
  g.state.collisionStartX = previous.x;
  g.state.collisionStartY = previous.y;
  g.state.collisionStartZ = 0;
  g.loadResortArea('orelle');
  const s = g.state;
  const destination = { x: s.worldX, y: s.worldY };
  s.lifts.push({ kind: 'chair', xTop: 5000, xBot: 5000, yStart: 100, yEnd: 1000,
    dxPerY: 0, phase: 0, speed: 0, carrierSpacing: 100, name: 'Between-area probe',
    towers: [{ x: (previous.x + destination.x) / 2, y: (previous.y + destination.y) / 2 }] });
  s.invulnTimer = 0;
  g.update(0);
  assert.equal(s.collisionStartX, destination.x);
  assert.equal(s.collisionStartY, destination.y);
  assert.equal(s.crashTimer, 0, 'travel does not sweep through the previous area');
  g.state.collisionStartX = 99999;
  g.state.collisionStartY = 99999;
  g.resetGame(true, 'resort');
  const fresh = g.state;
  g.update(0);
  assert.equal(fresh.collisionStartX, fresh.worldX);
  assert.equal(fresh.collisionStartY, fresh.worldY);
  assert.equal(fresh.crashTimer, 0);
});

test('lift arrival relocation is not swept against an unrelated tower between its endpoints', () => {
  const h = makeHarness(); const g = h.api;
  g.resetGame(true, 'resort'); const s = g.state; const l = s.lifts[0];
  s.lifts.push({ kind: 'chair', xTop: 5000, xBot: 5000, yStart: 100, yEnd: 1000,
    dxPerY: 0, phase: 0, speed: 0, carrierSpacing: 100, name: 'Arrival discontinuity probe',
    towers: [{ x: l.xTop, y: l.yStart + 20 }] });
  Object.assign(s, { mode: 'lifting', liftRide: { lift: l, targetY: l.yStart + 35,
    targetX: l.xTop + (l.unloadDx || 55) }, worldX: g.liftXAtY(l, l.yStart + 41) - 9,
    worldY: l.yStart + 41, crashTimer: 0, invulnTimer: 0, jumpZ: 0, styleScore: 100 });
  g.update(0.02);
  assert.equal(s.mode, 'lift_unload'); assert.equal(s.worldY, l.yStart + 4);
  g.update(1 / 60);
  assert.equal(s.crashTimer, 0);
  assert.equal(s.styleScore, 100);
  assert.equal(s.collisionStartY, l.yStart + 4, 'new substep starts at relocated summit position');
});

test('the generated Kaprun tunnel crosses without collisions or stale area segments', () => {
  const h = makeHarness(); const g = h.api;
  g.selectedResort = 'kaprun'; g.resetGame(true, 'resort');
  const s = g.state; const tunnel = s.tunnels[0];
  assert.ok(tunnel);
  Object.assign(s, { worldX: tunnel.a.x, worldY: tunnel.a.y, invulnTimer: 0, crashTimer: 0 });
  g.startTunnelTraverse(tunnel, tunnel.a, tunnel.b, true);
  for (let i = 0; i < 200 && s.mode === 'tunnel_ride'; i++) {
    g.update(1 / 60);
    assert.equal(s.crashTimer, 0, 'scripted crossing stays collision-free');
  }
  assert.equal(s.mode, 'playing');
  assert.equal(s.worldX, tunnel.b.exitX); assert.equal(s.worldY, tunnel.b.exitY);
});
