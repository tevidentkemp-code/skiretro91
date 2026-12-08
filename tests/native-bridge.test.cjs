// Executes the actual JavaScript embedded in the native Swift host against the game VM.
// This verifies the bridge contract; it does not compile Swift or exercise iOS file I/O.
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const {makeHarness} = require('./harness.cjs');
const host = fs.readFileSync(root + '/ios/SkiRetro/GameHost.swift', 'utf8');
const scripts = [...host.matchAll(/let script = """\n([\s\S]*?)\n\s*"""/g)].map(match => match[1]);
assert.equal(scripts.length, 2);
const lifecycle = scripts.find(script => script.includes("skiretro:lifecycle"));
const restoration = scripts.find(script => script.includes('assessNativeBackup'));
assert.ok(lifecycle && restoration);
const checks = [];
function check(name, run) { run(); checks.push(name); console.log('PASS ' + name); }
function restore(h, backup, backupInvalid = false) {
  h.sandbox.backup = backup; h.sandbox.backupInvalid = backupInvalid;
  return vm.runInContext('(() => {\n' + restoration + '\n})()', h.sandbox);
}
function nativeLifecycle(h, active) {
  h.sandbox.CustomEvent = class CustomEvent {
    constructor(type, options) { this.type = type; this.detail = options.detail; }
  };
  h.document.dispatchEvent = event => { h.dispatch('doc:' + event.type, event); return true; };
  return vm.runInContext(lifecycle.replaceAll('\\(flag)', String(active)), h.sandbox);
}
function saved() {
  const h = makeHarness(); h.api.selectedResort = 'val_thorens'; h.api.resetGame(true, 'resort');
  h.api.creditAlpineCoins(85); h.api.flushSessionCheckpoint('native-test-fixture');
  return {text:h.api.exportSavedProgress({flush:false}), storage:Object.fromEntries(h.storage)};
}
const source = saved();

check('native suspend captures one graph/revision and returns the exact prepared snapshot', () => {
  const h = makeHarness({storage:source.storage}); assert.equal(h.api.resumeSavedGame(), true);
  const before = h.api.persistenceStatus().revision, writes = [];
  const setItem = h.sandbox.localStorage.setItem;
  h.sandbox.localStorage.setItem = (key, value) => { writes.push(key); setItem(key, value); };
  const text = nativeLifecycle(h, false);
  assert.equal(h.api.persistenceStatus().revision, before + 1);
  assert.equal(JSON.parse(text).revision, before + 1);
  assert.equal(writes.filter(key => key === 'skiretro_save_v2').length, 1);
  assert.equal(text, h.api.exportSavedProgress({flush:false}));
  assert.equal(h.api.isGamePaused(), true);
  const clock = h.api.state.resortTimeMins; h.api.update(0.5);
  assert.equal(h.api.state.resortTimeMins, clock);
  assert.equal(nativeLifecycle(h, true), null);
  assert.equal(h.api.persistenceStatus().revision, before + 1);
  assert.equal(h.api.isGamePaused(), true);
});

check('corrupt recovery uses freshly validated primary, with no write before quarantine', () => {
  const h = makeHarness({storage:source.storage});
  const changed = JSON.parse(source.text); changed.revision += 5; changed.passport.alpineBank = 777;
  const primary = JSON.stringify(changed); h.storage.set('skiretro_save_v2', primary);
  const beforeWrites = h.counts.writes;
  const result = restore(h, '{broken native');
  assert.equal(result.ok, false); assert.equal(result.quarantineBackup, true);
  assert.equal(h.counts.writes, beforeWrites);
  assert.equal(h.storage.get('skiretro_save_v2'), primary);
  assert.equal(h.api.loadPassport().alpineBank, 777);
  assert.equal(h.api.exportSavedProgress({flush:false}), primary);
  // Native permits this call only after the raw recovery file has been preserved.
  assert.equal(h.api.flushSessionCheckpoint('native-ready'), true);
  assert.equal(JSON.parse(h.storage.get('skiretro_save_v2')).passport.alpineBank, 777);
});

check('invalid native UTF-8 decision permits quarantine only with a verified primary', () => {
  const h = makeHarness({storage:source.storage});
  assert.equal(restore(h, null, true).quarantineBackup, true);
  assert.equal(restore(makeHarness(), null, true).quarantineBackup, false);
});

check('unsupported future envelope and checkpoint schemas remain protected', () => {
  for (const kind of ['envelope', 'checkpoint']) {
    const h = makeHarness({storage:source.storage});
    const future = JSON.parse(source.text);
    if (kind === 'envelope') future.version = 3; else future.checkpoint.schema = 2;
    const beforeWrites = h.counts.writes, primary = h.storage.get('skiretro_save_v2');
    const result = restore(h, JSON.stringify(future));
    assert.equal(result.ok, false); assert.equal(result.unsupported, true);
    assert.notEqual(result.quarantineBackup, true);
    assert.equal(h.counts.writes, beforeWrites);
    assert.equal(h.storage.get('skiretro_save_v2'), primary);
  }
});

check('corrupt, missing or unreadable primary cannot authorise quarantine', () => {
  const h = makeHarness({storage:source.storage}); h.storage.set('skiretro_save_v2', '{bad primary');
  assert.equal(restore(h, '{bad native').quarantineBackup, false);
  assert.equal(restore(makeHarness(), '{bad native').quarantineBackup, false);
  const denied = makeHarness({storageReadError:true});
  assert.equal(restore(denied, '{bad native').quarantineBackup, false);
});

check('an active session cannot be replaced through the corrupt-backup path', () => {
  const h = makeHarness({storage:source.storage}); assert.equal(h.api.resumeSavedGame(), true);
  assert.equal(restore(h, '{bad native').quarantineBackup, false);
});

check('valid native backup imports and equal snapshots keep the current primary', () => {
  const h = makeHarness();
  assert.equal(restore(h, source.text).ok, true);
  assert.equal(h.api.loadPassport().alpineBank, JSON.parse(source.text).passport.alpineBank);
  const before = h.counts.writes;
  assert.equal(restore(h, source.text).reason, 'Current save is newer or equal');
  assert.equal(h.counts.writes, before);
});

check('first launch requires the bridge but does not create an unsolicited snapshot', () => {
  const h = makeHarness(), before = h.counts.writes;
  assert.equal(restore(h, null).ok, true); assert.equal(h.counts.writes, before);
  delete h.sandbox.window.SkiRetroPersistence.assessNativeBackup;
  assert.throws(() => restore(h, null), /did not initialise/);
  assert.equal(h.counts.writes, before);
});

console.log('\n' + checks.length + ' native JavaScript bridge checks passed. Swift and iOS filesystem execution were not performed.');
