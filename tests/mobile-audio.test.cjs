// Production inline game code against controllable Web Audio test doubles.
// These checks cover activation/state races, not physical iPhone audio output.
const assert = require('node:assert/strict');
const { makeHarness } = require('./harness.cjs');

function audioFixture(options = {}) {
  const instances = [];
  let gesture = false, constructorFailures = options.constructorFailures || 0;
  const parameter = () => ({
    value: 0,
    setValueAtTime(value) { this.value = value; },
    exponentialRampToValueAtTime(value) { this.value = value; },
    setTargetAtTime(value) { this.value = value; },
    cancelScheduledValues() {}
  });
  class AudioFixture {
    constructor() {
      if (constructorFailures-- > 0) throw new Error('Audio device unavailable');
      this.state = options.state || 'suspended';
      this.sampleRate = 48000;
      this.currentTime = 10;
      this.destination = {};
      this.resumeMode = options.resumeMode || 'resolve';
      this.resumeCalls = [];
      this.suspendCalls = 0;
      this.nodes = [];
      this.pending = [];
      this.listeners = [];
      instances.push(this);
    }
    addEventListener(type, listener) {
      if (type === 'statechange') this.listeners.push(listener);
    }
    changeState(state) {
      this.state = state;
      this.listeners.forEach(listener => listener());
    }
    resume() {
      this.resumeCalls.push({ gesture });
      if (this.resumeMode === 'throw') throw new Error('Audio route unavailable');
      if (this.resumeMode === 'reject') return Promise.reject(new Error('Activation required'));
      if (this.resumeMode === 'pending') return new Promise((resolve, reject) => this.pending.push({ resolve, reject }));
      this.changeState('running');
      return Promise.resolve();
    }
    completeResume() {
      this.changeState('running');
      this.pending.splice(0).forEach(({ resolve }) => resolve());
    }
    suspend() {
      this.suspendCalls++;
      this.changeState('suspended');
      return Promise.resolve();
    }
    createBuffer(channels, length, sampleRate) {
      return { channels, length, sampleRate, getChannelData: () => new Float32Array(length) };
    }
    makeNode(type) {
      const node = {
        type, started: false, disconnected: false, stopped: false, onended: null,
        frequency: parameter(), gain: parameter(), Q: parameter(),
        connect() {},
        disconnect() { this.disconnected = true; },
        start() { this.started = true; this.gestureAtStart = gesture; },
        stop(when) { if (when === 0) this.stopped = true; },
        finish() { this.onended?.(); }
      };
      this.nodes.push(node);
      return node;
    }
    createBufferSource() { return this.makeNode('buffer'); }
    createOscillator() { return this.makeNode('oscillator'); }
    createGain() { return this.makeNode('gain'); }
    createBiquadFilter() { return this.makeNode('filter'); }
    get unlocks() { return this.nodes.filter(node => node.buffer?.length === 1); }
    get effects() { return this.nodes.filter(node => node.started && node.buffer?.length !== 1); }
    finishUnlock() { this.unlocks.filter(node => !node.stopped).forEach(node => node.finish()); }
  }
  return {
    AudioFixture, instances,
    gesture(fn) { gesture = true; try { return fn(); } finally { gesture = false; } }
  };
}

function setup(options = {}, harnessOptions = {}) {
  const fixture = audioFixture(options);
  const h = makeHarness({ audioContext: fixture.AudioFixture, ...harnessOptions });
  return { h, fixture, tap: fn => fixture.gesture(fn) };
}

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }
// Drain promise adoption across the game VM and host fixture realms.
const settle = () => new Promise(resolve => setImmediate(resolve));

test('saved mute survives START, pointer, touchend and click; only explicit sound-on enables it', () => {
  const { h, fixture, tap } = setup({}, { storage: { skiretro_sound_on: '0' } });
  tap(() => h.api.playStartAudio());
  for (const type of ['pointerdown', 'touchend', 'click']) tap(() => h.dispatch(type));
  h.api.playTone(660, 0.1);
  assert.equal(fixture.instances.length, 0);
  assert.equal(h.storage.get('skiretro_sound_on'), '0');
  tap(() => h.elements.get('btnSound').click());
  assert.equal(h.api.getAudioStatus().enabled, true);
  assert.equal(h.storage.get('skiretro_sound_on'), '1');
  assert.equal(fixture.instances.length, 1);
});

test('START resumes and starts the unlock buffer in the same gesture and confirms audio once', async () => {
  const { h, fixture, tap } = setup({ resumeMode: 'pending' });
  assert.equal(tap(() => h.api.playStartAudio()), true);
  const ac = fixture.instances[0];
  assert.equal(ac.resumeCalls.length, 1);
  assert.equal(ac.resumeCalls[0].gesture, true);
  assert.equal(ac.unlocks[0].gestureAtStart, true);
  assert.equal(h.api.getAudioStatus().unlocked, false, 'scheduling silence does not prove playback');
  assert.equal(ac.effects.length, 0);
  ac.completeResume();
  await settle();
  assert.equal(ac.effects.length, 1, 'one start confirmation, even when statechange and promise both resolve');
  assert.equal(h.api.getAudioStatus().unlocked, false);
  ac.finishUnlock();
  assert.equal(h.api.getAudioStatus().unlocked, true);
  assert.equal(ac.effects.length, 1);
  tap(() => h.dispatch('click'));
  assert.equal(fixture.instances.length, 1);
  assert.equal(ac.unlocks.length, 1, 'already-unlocked context is reused');
});

test('blocked gameplay effects and bar music neither retry resume nor queue a later sound burst', () => {
  const { h, fixture } = setup();
  const ac = h.api.ensureAudio(false);
  for (let n = 0; n < 25; n++) {
    h.api.playTone(330, 0.1);
    h.api.playFilteredNoise(0.055);
    h.api.playMusicStep('alpine', n, 1);
  }
  assert.equal(ac.resumeCalls.length, 0);
  assert.equal(ac.nodes.length, 0);
  assert.equal(fixture.instances.length, 1);
  ac.changeState('running');
  assert.equal(ac.effects.length, 0);
  h.api.playTone(330, 0.1);
  assert.equal(ac.effects.length, 1, 'only a new gameplay event is played');
});

test('rejected resume is contained and a later click can successfully retry', async () => {
  const { h, fixture, tap } = setup({ resumeMode: 'reject' });
  tap(() => h.api.playStartAudio());
  const ac = fixture.instances[0];
  await settle();
  assert.equal(h.api.getAudioStatus().unlocked, false);
  assert.equal(ac.unlocks[0].disconnected, true);
  assert.equal(ac.effects.length, 0);
  h.api.playTone(330, 0.1);
  assert.equal(ac.resumeCalls.length, 1);
  ac.resumeMode = 'resolve';
  tap(() => h.dispatch('click'));
  await settle();
  ac.finishUnlock();
  assert.equal(h.api.getAudioStatus().unlocked, true);
  assert.equal(ac.resumeCalls.length, 2);
  assert.equal(ac.effects.length, 1);
});

test('touchend retries an early pointer resume even while its promise is still pending', async () => {
  const { h, fixture, tap } = setup({ resumeMode: 'pending' });
  tap(() => h.dispatch('pointerdown'));
  const ac = fixture.instances[0], firstUnlock = ac.unlocks[0];
  ac.resumeMode = 'resolve';
  tap(() => h.dispatch('touchend'));
  await settle();
  ac.finishUnlock();
  assert.equal(ac.resumeCalls.length, 2);
  assert.equal(firstUnlock.stopped, true);
  assert.equal(h.api.getAudioStatus().unlocked, true);
  assert.equal(ac.effects.length, 0, 'plain recovery does not add a UI sound');
  ac.pending.splice(0).forEach(({ reject }) => reject(new Error('Earlier pointer was not activation')));
  await settle();
  assert.equal(h.api.getAudioStatus().unlocked, true, 'stale resume rejection cannot revoke a successful tap');
});

test('interruption stops existing effects and the next gesture restores the same context', async () => {
  const { h, fixture, tap } = setup();
  tap(() => h.api.ensureAudio(true));
  const ac = fixture.instances[0];
  ac.finishUnlock();
  h.api.playTone(330, 0.4);
  h.api.playFilteredNoise(0.28);
  const previous = ac.effects.slice();
  ac.changeState('interrupted');
  previous.forEach(node => assert.ok(node.stopped && node.disconnected));
  assert.equal(h.api.getAudioStatus().unlocked, false);
  h.api.playTone(440, 0.1);
  assert.equal(ac.effects.length, previous.length);
  assert.equal(ac.resumeCalls.length, 1);
  tap(() => h.dispatch('click'));
  await settle();
  ac.finishUnlock();
  assert.equal(ac.state, 'running');
  assert.equal(fixture.instances.length, 1);
  assert.equal(h.api.getAudioStatus().unlocked, true);
  h.api.playTone(440, 0.1);
  assert.equal(ac.effects.length, previous.length + 1);
});

test('a resume completing after background cannot unmute the app or play START feedback', async () => {
  const { h, fixture, tap } = setup({ resumeMode: 'pending' });
  tap(() => h.api.playStartAudio());
  const ac = fixture.instances[0];
  h.api.handleAppLifecycle(false);
  ac.completeResume();
  await settle();
  assert.equal(ac.state, 'suspended');
  assert.equal(ac.effects.length, 0);
  h.api.handleAppLifecycle(true);
  assert.equal(ac.state, 'suspended', 'foregrounding is not an audio gesture');
});

test('pause stops in-flight effects and foreground waits for explicit Resume', async () => {
  const { h, fixture, tap } = setup();
  h.api.selectedGameMode = 'resort';
  h.api.resetGame(true, 'resort');
  h.api.state.mode = 'playing';
  tap(() => h.api.ensureAudio(true));
  const ac = fixture.instances[0];
  ac.finishUnlock();
  h.api.playTone(440, 0.4);
  const effect = ac.effects.at(-1);
  h.api.handleAppLifecycle(false);
  assert.equal(ac.state, 'suspended');
  assert.equal(effect.stopped, true);
  assert.equal(h.api.isGamePaused(), true);
  h.api.handleAppLifecycle(true);
  tap(() => h.dispatch('click'));
  assert.equal(ac.state, 'suspended');
  tap(() => h.elements.get('btnResumeGame').click());
  await settle();
  assert.equal(ac.state, 'running');
  assert.equal(h.api.isGamePaused(), false);
  assert.equal(ac.effects.length, 1, 'old effects are not replayed by Resume');
});

test('muting stops current effects immediately and a late resume remains muted', async () => {
  const { h, fixture, tap } = setup();
  tap(() => h.api.ensureAudio(true));
  const ac = fixture.instances[0];
  ac.finishUnlock();
  h.api.playTone(440, 0.4);
  const effect = ac.effects[0];
  tap(() => h.api.setSoundEnabled(false));
  assert.equal(effect.stopped, true);
  assert.equal(effect.disconnected, true);
  assert.equal(ac.state, 'suspended');
  ac.changeState('running');
  await settle();
  assert.equal(ac.state, 'suspended');
  tap(() => h.dispatch('click'));
  assert.equal(ac.state, 'suspended');
  assert.equal(h.storage.get('skiretro_sound_on'), '0');
});

test('rapid Pause and Resume requests audio resume even before suspend has changed the context state', async () => {
  const { h, fixture, tap } = setup();
  h.api.resetGame(true, 'resort');
  h.api.state.mode = 'playing';
  tap(() => h.api.ensureAudio(true));
  const ac = fixture.instances[0];
  ac.finishUnlock();
  let finishSuspend;
  ac.suspend = () => new Promise(resolve => { finishSuspend = resolve; });
  h.api.setGamePaused(true);
  assert.equal(ac.state, 'running', 'suspend is asynchronous');
  tap(() => h.api.setGamePaused(false));
  assert.equal(ac.resumeCalls.length, 2, 'Resume is enqueued after the outstanding suspend');
  assert.equal(ac.resumeCalls[1].gesture, true);
  finishSuspend();
  await settle();
});

test('closed contexts are recreated only on a gesture and stale callbacks cannot affect the replacement', async () => {
  const { h, fixture, tap } = setup({ resumeMode: 'pending' });
  tap(() => h.api.ensureAudio(true));
  const first = fixture.instances[0], oldEnded = first.unlocks[0].onended;
  first.changeState('closed');
  assert.equal(h.api.ensureAudio(false), null);
  assert.equal(fixture.instances.length, 1);
  tap(() => h.dispatch('click'));
  const second = fixture.instances[1];
  second.completeResume();
  await settle();
  second.finishUnlock();
  oldEnded();
  first.pending.splice(0).forEach(({ reject }) => reject(new Error('Old context closed')));
  await settle();
  assert.equal(fixture.instances.length, 2);
  assert.equal(h.api.getAudioStatus().unlocked, true);
  assert.equal(second.state, 'running');
});

test('zero saved effect volume remains truly silent and START does not overwrite it', () => {
  const { h, fixture, tap } = setup({}, { storage: { skiretro_sfx_vol: '0' } });
  tap(() => h.api.playStartAudio());
  const ac = fixture.instances[0];
  ac.finishUnlock();
  h.api.playTone(440, 0.1);
  h.api.playFilteredNoise(0.1);
  assert.equal(ac.effects.length, 0);
  assert.equal(h.api.getAudioStatus().sfxVolume, 0);
  assert.equal(h.storage.get('skiretro_sfx_vol'), '0');
});

test('expired START feedback is dropped after a delayed unlock', async () => {
  const { h, fixture, tap } = setup({ resumeMode: 'pending' });
  tap(() => h.api.playStartAudio());
  h.advance(1500);
  const ac = fixture.instances[0];
  ac.completeResume();
  await settle();
  ac.finishUnlock();
  assert.equal(ac.effects.length, 0);
});

test('unsupported APIs, construction errors and synchronous resume failures do not break the game', async () => {
  const unsupported = makeHarness();
  assert.equal(unsupported.api.playStartAudio(), false);
  assert.equal(unsupported.api.getAudioStatus().available, false);
  const { h, fixture, tap } = setup({ constructorFailures: 1, resumeMode: 'throw' });
  assert.equal(tap(() => h.api.playStartAudio()), false);
  assert.doesNotThrow(() => tap(() => h.api.playStartAudio()));
  await settle();
  assert.equal(fixture.instances.length, 1);
  assert.equal(h.api.getAudioStatus().unlocked, false);
  fixture.instances[0].resumeMode = 'resolve';
  tap(() => h.dispatch('click'));
  await settle();
  fixture.instances[0].finishUnlock();
  assert.equal(h.api.getAudioStatus().unlocked, true);
});

test('untrusted synthetic input does not opt the player into audio', () => {
  const { h, fixture } = setup();
  h.dispatch('click', { isTrusted: false });
  h.dispatch('touchend', { isTrusted: false });
  assert.equal(fixture.instances.length, 0);
});

test('Settings exposes an honest status and Test Sound activates one short tone in the gesture', async () => {
  const { h, fixture, tap } = setup();
  h.api.showSettingsOverlay();
  const button = h.elements.get('btnSetTestSound'), status = h.elements.get('setAudioStatus');
  assert.ok(button.isConnected);
  assert.match(status.textContent, /Tap Test Sound/);
  tap(() => button.click());
  const ac = fixture.instances[0];
  await settle();
  assert.equal(ac.resumeCalls[0].gesture, true);
  assert.equal(ac.unlocks[0].gestureAtStart, true);
  assert.equal(ac.effects.length, 1);
  assert.match(status.textContent, /Test tone sent/);
  assert.doesNotMatch(status.textContent, /heard|working|verified/i);
  ac.effects[0].finish();
  assert.equal(ac.effects[0].disconnected, true);
});

test('paused Settings preview never resumes simulation, gameplay effects or bar music', async () => {
  const { h, fixture, tap } = setup();
  h.api.resetGame(true, 'resort');
  h.api.state.mode = 'playing';
  h.api.state.worldY = 1234;
  h.api.setGamePaused(true);
  h.api.showSettingsOverlay();
  const state = h.api.state, before = { y: state.worldY, time: state.time, clock: state.resortTimeMins };
  tap(() => h.elements.get('btnSetTestSound').click());
  const ac = fixture.instances[0];
  await settle();
  assert.equal(ac.effects.length, 1);
  assert.equal(h.api.isGamePaused(), true);
  h.api.playTone(330, 0.4);
  h.api.playFilteredNoise(0.3);
  h.api.playMusicStep('alpine', 0, 1);
  h.api.update(0.5);
  assert.equal(ac.effects.length, 1, 'the preview grants no gameplay audio allowance');
  assert.equal(h.api.state, state);
  assert.deepEqual({ y: state.worldY, time: state.time, clock: state.resortTimeMins }, before);
  ac.effects[0].finish();
  await settle();
  assert.equal(ac.state, 'suspended', 'the context returns to pause after the tone');
  assert.equal(h.api.isGamePaused(), true);
  assert.match(h.elements.get('setAudioStatus').textContent, /Test tone sent/);
});

test('Test Sound respects mute and true zero volume and does not silently change preferences', () => {
  for (const [storage, expected] of [
    [{ skiretro_sound_on: '0' }, /Sound is off/],
    [{ skiretro_sfx_vol: '0' }, /volume is 0%/]
  ]) {
    const { h, fixture, tap } = setup({}, { storage });
    h.api.showSettingsOverlay();
    tap(() => h.elements.get('btnSetTestSound').click());
    assert.equal(fixture.instances.length, 0);
    assert.match(h.elements.get('setAudioStatus').textContent, expected);
    for (const [key, value] of Object.entries(storage)) assert.equal(h.storage.get(key), value);
  }
});

test('rejected Settings test reports a retry and a later gesture can recover', async () => {
  const { h, fixture, tap } = setup({ resumeMode: 'reject' });
  h.api.showSettingsOverlay();
  tap(() => h.elements.get('btnSetTestSound').click());
  const ac = fixture.instances[0];
  await settle();
  assert.match(h.elements.get('setAudioStatus').textContent, /did not start/);
  assert.equal(ac.effects.length, 0);
  ac.resumeMode = 'resolve';
  tap(() => h.elements.get('btnSetTestSound').click());
  await settle();
  assert.equal(ac.effects.length, 1);
  assert.match(h.elements.get('setAudioStatus').textContent, /Test tone sent/);
});

test('preview expiry, background and Settings closure each prevent a late test tone', async () => {
  for (const leave of ['timeout', 'background', 'close']) {
    const { h, fixture, tap } = setup({ resumeMode: 'pending' });
    h.api.resetGame(true, 'resort');
    h.api.state.mode = 'playing';
    h.api.setGamePaused(true);
    h.api.showSettingsOverlay();
    tap(() => h.elements.get('btnSetTestSound').click());
    const ac = fixture.instances[0];
    if (leave === 'timeout') { h.advance(1100); h.runTimers(); }
    else if (leave === 'background') h.api.handleAppLifecycle(false);
    else h.elements.get('btnCloseSettings').click();
    ac.completeResume();
    await settle();
    assert.equal(ac.effects.length, 0, leave);
    assert.equal(ac.state, 'suspended', leave);
    assert.equal(h.api.isGamePaused(), true, leave);
  }
});

test('muting, zeroing volume or backgrounding cancels an audible Settings preview immediately', async () => {
  for (const action of ['mute', 'zero', 'background']) {
    const { h, fixture, tap } = setup();
    h.api.showSettingsOverlay();
    tap(() => h.elements.get('btnSetTestSound').click());
    const ac = fixture.instances[0], tone = ac.effects[0];
    if (action === 'mute') tap(() => h.elements.get('btnSetSoundToggle').click());
    else if (action === 'zero') {
      const slider = h.elements.get('rngSfxVol'); slider.value = '0'; slider.emit('input');
    } else h.api.handleAppLifecycle(false);
    await settle();
    assert.equal(tone.stopped, true, action);
    assert.equal(tone.disconnected, true, action);
  }
});

test('stale or untrusted Test Sound controls cannot play a new preview', () => {
  const { h, fixture, tap } = setup();
  h.api.showSettingsOverlay();
  const old = h.elements.get('btnSetTestSound');
  tap(() => old.emit('click', { isTrusted: false }));
  assert.equal(fixture.instances.length, 0);
  h.elements.get('btnCloseSettings').click();
  h.api.showSettingsOverlay();
  tap(() => old.click());
  assert.equal(fixture.instances.length, 0);
  tap(() => h.elements.get('btnSetTestSound').click());
  assert.equal(fixture.instances.length, 1);
});

(async () => {
  let passed = 0, failed = 0;
  for (const { name, fn } of tests) {
    try { await fn(); passed++; console.log(`PASS ${name}`); }
    catch (error) { failed++; console.error(`FAIL ${name}\n${error.stack}`); }
  }
  console.log(JSON.stringify({ suite: 'mobile-audio', passed, failed,
    limits: 'Production game code with deterministic AudioContext test doubles; Safari permission policy, speaker output, silent mode and Bluetooth require physical iPhone verification.' }));
  if (failed) process.exitCode = 1;
})();
