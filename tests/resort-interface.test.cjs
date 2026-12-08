// Resort pause navigation executes production functions. Layout checks below exercise
// CSS-pixel lane arithmetic; actual Safari geometry still requires a browser/device.
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { makeHarness } = require('./harness.cjs');

function resort(id = 'val_thorens') {
  const h = makeHarness({ width: 390, height: 664 });
  h.api.selectedResort = id;
  h.api.resetGame(true, 'resort');
  return h;
}

function activity(h, mode) {
  const a = h.api, s = a.state, zone = s.foodZones[0];
  if (mode === 'playing') return;
  if (mode === 'venue_hub') a.showFoodPromptOverlay(zone);
  else if (mode === 'venue_shop') a.showVenueShopOverlay(zone);
  else if (mode === 'eating') a.showFoodOverlay(zone);
  else if (mode === 'battle') a.startPatrolBattle();
  else if (mode === 'lookout_walk') a.enterLookoutWalk(s.lookouts[0]);
  else if (mode === 'driving_basher') a.enterBasherRide(s.pistebashers[0]);
  else if (mode === 'bar_activity') {
    s.mode = mode; s.barActivity = { kind: 'dance', zone, timer: 0, x: zone.x, y: zone.y }; a.updateHud();
  } else if (mode === 'lifting') {
    a.showLiftPromptOverlay(s.boardZones[0]); h.elements.get('btnYesLift').click();
    for (let n = 0; n < 50 && s.mode === 'lift_queue'; n++) a.update(.05);
  }
  assert.equal(s.mode, mode);
}

function clockSnapshot(s) {
  return JSON.stringify({ time: s.time, clock: s.resortTimeMins, x: s.worldX, y: s.worldY,
    speed: s.speed, energy: s.energy, warmth: s.warmth, happy: s.happiness,
    mission: s.gta.timer, lift: s.liftRide, bar: s.barActivity?.timer, battle: s.battle?.phaseTimer });
}

const details = [
  ['btnPauseMap', 'piste_map', 'btnCloseFullMap'],
  ['btnPauseJobs', 'missions', 'btnCloseMissions'],
  ['btnPausePassport', 'passport', 'btnClosePassport'],
  ['btnPauseSettings', 'settings', 'btnCloseSettings']
];

for (const mode of ['playing', 'venue_hub', 'venue_shop', 'eating', 'battle', 'lookout_walk', 'driving_basher', 'bar_activity', 'lifting']) {
  test(`Resort pause details preserve ${mode}, timers and live activity controls`, () => {
    const h = resort('kaprun'); activity(h, mode);
    const before = clockSnapshot(h.api.state);
    const originalNodes = [...h.elements.get('overlayBody').children];
    const originalTitle = h.elements.get('overlayTitle').textContent;
    const wasHidden = h.elements.get('overlayPanel').classList.contains('hidden');
    h.elements.get('btnPause').click();
    assert.equal(h.api.isGamePaused(), true);
    for (const [open, detailMode, close] of details) {
      h.elements.get(open).click();
      assert.equal(h.api.state.mode, detailMode);
      assert.equal(h.api.isGamePaused(), true);
      assert.equal(h.api.isResortPauseSubview(), true);
      assert.equal(h.elements.get('pauseCurtain').classList.contains('hidden'), true);
      for (let n = 0; n < 60; n++) h.api.update(1 / 60);
      assert.equal(clockSnapshot(h.api.state), before);
      h.elements.get(close).click();
      assert.equal(h.api.state.mode, mode);
      assert.equal(h.api.isGamePaused(), true);
      assert.equal(h.api.isResortPauseSubview(), false);
      assert.equal(h.elements.get('pauseCurtain').classList.contains('hidden'), false);
      assert.equal(h.elements.get('overlayTitle').textContent, originalTitle);
      assert.equal(h.elements.get('overlayPanel').classList.contains('hidden'), wasHidden);
      assert.deepEqual(h.elements.get('overlayBody').children, originalNodes);
      for (const node of originalNodes) {
        if (node.id) assert.equal(h.elements.get(node.id), node, 'restored element retains identity and event handlers');
      }
    }
    h.elements.get('btnResumeGame').click();
    assert.equal(h.api.isGamePaused(), false);
    assert.equal(h.api.state.mode, mode);
    assert.equal(clockSnapshot(h.api.state), before);
  });
}

test('Escape and the floating Menu button return from details without resuming', () => {
  const h = resort(); h.api.setGamePaused(true);
  for (const close of ['escape', 'button']) {
    h.elements.get('btnPauseSettings').click();
    if (close === 'escape') h.dispatch('keydown', { code: 'Escape' });
    else h.elements.get('btnPause').click();
    assert.equal(h.api.isGamePaused(), true);
    assert.equal(h.api.state.mode, 'playing');
    assert.equal(h.api.isResortPauseSubview(), false);
  }
  h.dispatch('keydown', { code: 'Escape' });
  assert.equal(h.api.isGamePaused(), false);
});

test('submenu keyboard traversal wraps within that dialog, and does not steer', () => {
  const h = resort(); h.api.setGamePaused(true); h.elements.get('btnPauseSettings').click();
  const controls = h.api.dialogFocusables();
  controls[controls.length - 1].focus();
  const event = h.dispatch('keydown', { code: 'Tab', target: h.document.activeElement });
  assert.equal(event.defaultPrevented, true);
  assert.equal(h.document.activeElement, controls[0]);
  h.dispatch('keydown', { code: 'ArrowRight' });
  assert.equal(h.api.keys.right, false);
  const enter = h.dispatch('keydown', { code: 'Enter', target: h.document.activeElement });
  assert.equal(enter.defaultPrevented, undefined, 'native button activation stays available');
});

test('job preview is readable while paused, and accepting returns to Pause with clock frozen', () => {
  const h = resort(); h.api.setGamePaused(true);
  h.elements.get('btnPauseJobs').click();
  const job = h.elements.get('overlayBody').querySelector('.btn-accept-job');
  assert.ok(job && !job.disabled);
  job.click();
  assert.equal(h.api.state.mode, 'mission_brief');
  assert.ok(h.elements.get('missionTypeText').textContent.length > 0);
  h.elements.get('btnMissionContinue').click();
  assert.ok(h.api.state.gta.activeMission);
  assert.equal(h.api.state.mode, 'playing');
  assert.equal(h.api.isGamePaused(), true);
  assert.equal(h.api.isResortPauseSubview(), false);
  const timer = h.api.state.gta.timer;
  for (let i = 0; i < 120; i++) h.api.update(1 / 60);
  assert.equal(h.api.state.gta.timer, timer);
});

test('Jobs cannot replace an active lift or venue activity from the pause menu', () => {
  const h = resort(); activity(h, 'lifting');
  h.api.setGamePaused(true); h.elements.get('btnPauseJobs').click();
  const jobs = h.elements.get('overlayBody').querySelectorAll('.btn-accept-job');
  assert.ok(jobs.length > 0);
  assert.ok(jobs.every(button => button.disabled));
  h.elements.get('btnCloseMissions').click();
  assert.equal(h.api.state.mode, 'lifting');
  assert.equal(h.api.isGamePaused(), true);
});

test('a paused mission preview can be dismissed without accepting or leaving a hidden dialog', () => {
  const h = resort(); h.api.setGamePaused(true); h.elements.get('btnPauseJobs').click();
  h.elements.get('overlayBody').querySelector('.btn-accept-job').click();
  h.dispatch('keydown', { code: 'Escape' });
  assert.equal(h.api.state.gta.activeMission, null);
  assert.equal(h.api.state.mode, 'playing');
  assert.equal(h.api.isGamePaused(), true);
  assert.equal(h.api.isResortPauseSubview(), false);
  assert.equal(h.elements.get('pauseCurtain').classList.contains('hidden'), false);
});

test('backpack remains usable from Pause without advancing time', () => {
  const h = resort();
  const id = Object.keys(h.api.BACKPACK_ITEMS).find(key => h.api.BACKPACK_ITEMS[key].energy > 0);
  h.api.state.backpack = [id]; h.api.state.energy = 20;
  const before = h.api.state.resortTimeMins;
  h.api.setGamePaused(true);
  const item = h.elements.get('resortPausePack').querySelector('.pause-pack-item');
  assert.equal(item.disabled, false); item.click();
  assert.equal(h.api.state.backpack.length, 0);
  assert.ok(h.api.state.energy > 20);
  assert.equal(h.api.state.resortTimeMins, before);
  assert.equal(h.api.isGamePaused(), true);
});

test('Resort-only full viewport class is removed for Modes, Free Roam and Slalom', () => {
  const h = resort(); assert.equal(h.document.body.classList.contains('resort-session'), true);
  h.api.setGamePaused(true); h.elements.get('btnPauseModes').click();
  assert.equal(h.api.state.mode, 'title');
  assert.equal(h.api.isGamePaused(), false);
  assert.equal(h.document.body.classList.contains('resort-session'), false);
  for (const mode of ['free', 'slalom']) {
    h.api.resetGame(true, mode);
    assert.equal(h.document.body.classList.contains('resort-session'), false);
    h.api.setGamePaused(true);
    assert.equal(h.elements.get('btnPause').textContent, 'Resume');
    h.elements.get('btnResumeGame').click();
    assert.equal(h.api.isGamePaused(), false);
  }
});

test('New resort day leaves Pause cleanly and keeps the selected resort', () => {
  const h = resort('kaprun'); h.api.state.resortTimeMins = 630;
  h.api.setGamePaused(true); h.elements.get('btnPauseNewRun').click();
  assert.equal(h.api.isGamePaused(), false);
  assert.equal(h.api.state.gameMode, 'resort');
  assert.equal(h.api.state.resortId, 'kaprun');
  assert.equal(h.api.state.resortTimeMins, 480);
  assert.equal(h.api.state.mode, 'playing');
});

test('sound, radar and tilt remain discoverable and use the established controls', () => {
  const h = resort(); h.api.setGamePaused(true);
  h.elements.get('btnPauseSound').click();
  assert.equal(h.storage.get('skiretro_sound_on'), '0');
  h.elements.get('btnPauseSound').click();
  assert.equal(h.storage.get('skiretro_sound_on'), '1');
  h.elements.get('btnPauseRadar').click();
  assert.equal(h.storage.get('skiretro_radar_view'), 'overview');
  h.elements.get('btnPauseRadar').click();
  assert.equal(h.storage.get('skiretro_radar_view'), 'radar');
  assert.ok(h.elements.get('btnPauseTilt').events.click.length);
  assert.ok(h.elements.get('btnPauseCentre').events.click.length);
  assert.equal(h.api.isGamePaused(), true);
});

test('HUD cards and contextual actions stay above both manual and tilt thumb lanes', () => {
  const h = resort();
  for (const [width, height] of [[320, 430], [320, 568], [375, 667], [390, 664], [430, 932]]) {
    for (const tilt of [false, true]) for (const activityHeight of [0, 44, 64]) for (const hasAlert of [false, true]) {
      const lane = h.api.resortHudLayout(width, height, { touchControls: true, tilt, activityHeight, safeBottom: 34, hasAlert });
      assert.ok(lane.alertY + 10 < lane.controlsTop, `${width}×${height}: alert clears controls`);
      assert.ok(lane.moodY + 14 < lane.controlsTop, `${width}×${height}: mood clears controls`);
      if (activityHeight) assert.ok(lane.alertY + 10 < lane.controlsTop - activityHeight);
      assert.ok(lane.compassY > 0);
      assert.ok(lane.maxWidth <= width - 24);
    }
  }
});

test('short phone HUD prioritises urgent condition and contextual action without stacking into the map', () => {
  const h = resort();
  const options = { touchControls: true, tilt: true, activityHeight: 64, safeBottom: 34, hasAlert: true, hasWaypoint: true };
  const normal = h.api.resortHudLayout(320, 430, options);
  assert.equal(normal.showMood, false, 'healthy mood remains in Pause');
  assert.equal(normal.showAlert, true);
  assert.equal(normal.showCompass, false, 'the world route and radar retain guidance while the action is visible');
  assert.ok(normal.alertY - 10 > 47 + 80, 'alert clears a compact map below a 47px safe top inset');
  const urgent = h.api.resortHudLayout(320, 430, { ...options, moodUrgent: true });
  assert.equal(urgent.showMood, true);
  assert.equal(urgent.showAlert, false, 'condition advice takes priority over discovery toast');
  assert.equal(urgent.showCompass, false);
  assert.ok(urgent.moodY - (11 * 1.04 + 3) > 47 + 80, 'urgent pulse and ring clear the compact map');
  assert.ok(urgent.moodY + (11 * 1.04 + 3) < urgent.controlsTop - 10 - 64);
  const travelling = h.api.resortHudLayout(320, 430, { ...options, activityHeight: 0 });
  assert.equal(travelling.showCompass, true, 'direction returns when contextual action leaves');
  const tall = h.api.resortHudLayout(390, 664, options);
  assert.equal(tall.showMood, true);
  assert.equal(tall.showCompass, true);
  assert.equal(tall.showAlert, true);
});
