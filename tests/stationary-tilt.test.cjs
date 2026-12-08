'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { makeHarness } = require('./harness.cjs');

function sample(h, gamma, count = 16, ms = 40) {
  for (let i = 0; i < count; i++) {
    h.advance(ms);
    h.dispatch('deviceorientation', { beta: 0, gamma });
  }
}
function tick(h, gamma, frames = 1) {
  for (let i = 0; i < frames; i++) {
    sample(h, gamma, 1, 1000 / 60);
    h.api.update(1 / 60);
  }
}
async function stationary() {
  const h = makeHarness({ width: 390, height: 664 });
  h.sandbox.window.isSecureContext = true;
  h.sandbox.window.screen = { orientation: { angle: 0 } };
  h.sandbox.window.DeviceOrientationEvent = { requestPermission: () => Promise.resolve('granted') };
  await h.api.enableTiltSteering();
  sample(h, 0);
  assert.equal(h.api.tiltState().status, 'ready');
  h.api.selectedResort = 'val_thorens';
  h.api.resetGame(true, 'resort');
  const s = h.api.state;
  Object.assign(s, { worldX: h.api.pisteCenterX(5000), worldY: 5000, stopped: true, speed: 0,
    angle: 0, jumpZ: 0, jumpVz: 0, crashTimer: 0, invulnTimer: 0 });
  s.obstacles = []; s.npcs = []; s.pistebashers = [];
  return h;
}
test('stationary Resort tilt moves right, left and stays stopped at zero speed', async () => {
  const h = await stationary(), s = h.api.state, startX = s.worldX, startY = s.worldY, energy = s.energy;
  sample(h, 28); h.api.update(1 / 60);
  assert.equal(s.worldX, startX + 13);
  assert.equal(s.worldY, startY); assert.equal(s.speed, 0); assert.equal(s.stopped, true);
  assert.ok(s.energy < energy);
  sample(h, -28); h.api.update(1 / 60);
  assert.equal(s.worldX, startX); assert.equal(s.worldY, startY); assert.equal(s.speed, 0);
});
test('held stationary tilt repeats at bounded 200ms cadence and centre stops steps', async () => {
  const h = await stationary(), s = h.api.state, x = s.worldX;
  sample(h, 28); h.api.update(1 / 60); tick(h, 28, 11);
  assert.equal(s.worldX, x + 13);
  tick(h, 28); assert.equal(s.worldX, x + 26);
  tick(h, 28, 24); assert.equal(s.worldX, x + 52);
  sample(h, 0); const centre = s.worldX;
  tick(h, 0, 30); assert.equal(s.worldX, centre);
  assert.equal(s.speed, 0);
});
test('manual lateral step wins over opposite tilt, even after a quick key release', async () => {
  const h = await stationary(), s = h.api.state, x = s.worldX;
  sample(h, 28); h.api.keys.leftJustPressed = true; h.api.update(1 / 60);
  assert.equal(s.worldX, x - 13);
  h.api.keys.left = true; const before = s.worldX;
  tick(h, 28, 18); assert.equal(s.worldX, before);
  h.api.keys.left = false;
});
test('stationary tilt cannot move while paused or when readings expire', async () => {
  const h = await stationary(), s = h.api.state;
  sample(h, 28); h.api.setGamePaused(true); const x = s.worldX;
  tick(h, 28, 30); assert.equal(s.worldX, x);
  h.api.setGamePaused(false); h.advance(800);
  h.api.update(1 / 60); assert.equal(s.worldX, x);
  h.api.tiltWatchdog(); assert.equal(h.api.tiltState().enabled, false);
  assert.ok(h.api.isGamePaused());
});
test('BREAK/UP retains existing uphill and Tuck retains downhill start', async () => {
  const h = await stationary(), s = h.api.state, y = s.worldY;
  h.api.updateHud(); assert.equal(h.elements.get('tUp').textContent, 'BREAK/UP');
  h.api.keys.upJustPressed = true; h.api.update(1 / 60);
  assert.equal(s.worldY, y - 11); assert.equal(s.stopped, true); assert.equal(s.speed, 0);
  sample(h, 28); const x = s.worldX; h.api.keys.tuck = true; h.api.update(1 / 60);
  assert.equal(s.stopped, false); assert.ok(s.speed > 0);
  assert.ok(Math.abs(s.worldX - x) < 13);
});
test('stationary Resort side-step still obeys the existing lateral terrain limit', async () => {
  const h = await stationary(), s = h.api.state;
  const bounds = h.api.resortBoundsAtY(s.worldY);
  s.worldX = bounds.maxX - 9;
  sample(h, 28); h.api.update(1 / 60);
  assert.ok(s.worldX <= bounds.maxX - 8 + 1e-8);
  assert.equal(s.speed, 0);
});
