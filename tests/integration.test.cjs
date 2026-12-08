const {test} = require('node:test');
const assert = require('node:assert/strict');
const {makeHarness} = require('./harness.cjs');

test('native haptics use the bridge once, with browser fallback when unavailable', () => {
  const h = makeHarness(), native = [], browser = [];
  h.sandbox.navigator.vibrate = duration => browser.push(duration);
  h.sandbox.window.webkit = {messageHandlers: {skiretroNative: {postMessage: message => native.push(message)}}};
  h.api.hapticPulse(28);
  assert.equal(native.length, 1); assert.equal(native[0].type, 'haptic'); assert.equal(native[0].duration, 28);
  assert.equal(browser.length, 0);
  delete h.sandbox.window.webkit;
  h.api.hapticPulse(15); assert.deepEqual(browser, [15]);
  h.sandbox.window.webkit = {messageHandlers: {skiretroNative: {postMessage() {throw new Error('bridge unavailable');}}}};
  h.api.hapticPulse(12); assert.deepEqual(browser, [15, 12]);
});

test('disabled haptics stay disabled in native and browser environments', () => {
  const h = makeHarness({storage: {skiretro_haptics: '0'}}), messages = [];
  h.sandbox.navigator.vibrate = value => messages.push(value);
  h.sandbox.window.webkit = {messageHandlers: {skiretroNative: {postMessage: value => messages.push(value)}}};
  h.api.hapticPulse(40); assert.equal(messages.length, 0);
});

test('quick start can be dismissed persistently without starting or modifying a run', () => {
  const h = makeHarness();
  h.api.showTitleOverlay();
  const guide = h.document.getElementById('quickStartGuide');
  assert.ok(guide); assert.notEqual(guide.getAttribute('open'), null);
  const before = h.api.state;
  guide.open = false; guide.emit('toggle');
  assert.equal(h.storage.get('skiretro_quickstart_seen'), '1');
  assert.equal(h.api.state, before); assert.equal(before.mode, 'title');
  h.api.showTitleOverlay();
  assert.equal(h.document.getElementById('quickStartGuide').getAttribute('open'), null);
  const summary = h.document.getElementById('overlayBody').querySelectorAll('summary')[0];
  assert.ok(summary);
  const event = h.dispatch('keydown', {code: 'Space', target: summary});
  assert.ok(!event.defaultPrevented); assert.equal(h.api.state.mode, 'title');
});

test('a paused mission survives a menu save and Continue Day without restarting it', () => {
  const h = makeHarness();
  h.api.selectedResort = 'val_thorens'; h.api.resetGame(true, 'resort');
  h.api.startGtaMission('vt_02');
  const s = h.api.state;
  // End the interactive briefing at its supported checkpoint boundary.
  s.mode = 'playing'; s.gta.stepIdx = 1; s.gta.timer = 37; s.gta.heat = 2;
  h.api.setGamePaused(true);
  const clock = s.resortTimeMins;
  h.api.update(0.5); assert.equal(s.resortTimeMins, clock);
  assert.equal(h.api.flushSessionCheckpoint('paused-integration'), true);
  const restored = makeHarness({storage: Object.fromEntries(h.storage)});
  assert.equal(restored.api.resumeSavedGame(), true);
  assert.equal(restored.api.state.gta.activeMission.id, 'vt_02');
  assert.equal(restored.api.state.gta.stepIdx, 1);
  assert.equal(restored.api.state.gta.timer, 37);
  assert.equal(restored.api.state.gta.heat, 2);
  assert.equal(restored.api.state.resortTimeMins, clock);
  assert.equal(restored.api.isGamePaused(), false);
});
