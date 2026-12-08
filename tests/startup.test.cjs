const {test} = require('node:test');
const assert = require('node:assert/strict');
const {makeHarness} = require('./harness.cjs');
const screen = h => h.elements.get('overlayPanel').getAttribute('data-launch-screen');
const press = (h, id) => { const button=h.elements.get(id); assert.ok(button,id); button.click(); return button; };
const choose = (h, mode) => { const card=h.elements.get('overlayBody').querySelectorAll('.mode-card').find(el=>el.getAttribute('data-mode')===mode); assert.ok(card,mode); card.click(); };

test('boot shows an actionable arcade title without starting or saving a run',()=>{
  const h=makeHarness();
  assert.equal(screen(h),'arcade'); assert.equal(h.api.state.mode,'title');
  assert.ok(h.document.body.classList.contains('launch-menu'));
  assert.ok(h.elements.get('arcadePreview')); assert.equal(h.document.activeElement,h.elements.get('btnArcadeStart'));
  const before=h.api.state, writes=h.counts.writes;
  for(let i=1;i<20;i++){ h.api.renderArcadePreview(i*100); h.api.update(1/60); }
  assert.equal(h.api.state,before); assert.equal(h.api.state.worldY,0); assert.equal(h.counts.writes,writes);
});

test('START reaches mode choice and a queued stale START cannot reopen it during play',()=>{
  const h=makeHarness(); const start=press(h,'btnArcadeStart');
  assert.equal(screen(h),'modes'); assert.equal(h.elements.get('overlayBody').querySelectorAll('.mode-card').length,3);
  choose(h,'free'); assert.equal(screen(h),'info');
  press(h,'btnStart'); const run=h.api.state; run.worldY=734;
  start.click(); assert.equal(h.api.state,run); assert.equal(run.worldY,734);
  assert.ok(!h.document.body.classList.contains('launch-menu'));
  assert.ok(h.elements.get('overlayPanel').classList.contains('hidden'));
});

for(const mode of ['free','slalom'])test(`${mode} enters a briefing before its original game start`,()=>{
  const h=makeHarness(); press(h,'btnArcadeStart'); choose(h,mode);
  assert.equal(screen(h),'info'); assert.equal(h.api.state.mode,'title');
  const launch=press(h,'btnStart'), run=h.api.state;
  assert.equal(run.gameMode,mode); assert.equal(run.mode,mode==='slalom'?'slalom_ready':'playing');
  const y=run.worldY; launch.click(); assert.equal(h.api.state,run); assert.equal(run.worldY,y);
  if(mode==='slalom'){ press(h,'btnReadyRace'); assert.equal(run.mode,'countdown'); }
});

for(const resort of ['val_thorens','st_anton','steamboat_springs','zell_am_see','kaprun'])test(`resort selection launches ${resort} stationary with no double-tap reset`,()=>{
  const h=makeHarness(); press(h,'btnArcadeStart'); choose(h,'resort');
  assert.equal(screen(h),'resorts'); assert.equal(h.api.state.mode,'title');
  if(resort==='kaprun')press(h,'btnSelectKaprunDirect');
  else h.elements.get('overlayBody').querySelectorAll('.mode-card').find(el=>el.getAttribute('data-resort')===resort).click();
  const back=h.elements.get('btnBackModes'), settings=h.elements.get('btnLaunchSettings'), launch=press(h,'btnLaunchResort');
  const run=h.api.state; assert.equal(run.resortId,resort); assert.equal(run.mode,'playing'); assert.equal(run.stopped,true);
  run.worldY+=190; const y=run.worldY; launch.click(); back.click(); settings.click();
  assert.equal(h.api.state,run); assert.equal(run.worldY,y); assert.equal(run.mode,'playing');
  assert.ok(h.elements.get('overlayPanel').classList.contains('hidden'));
});

test('Back and Escape navigate launch steps without starting a game',()=>{
  const h=makeHarness(); press(h,'btnArcadeStart'); choose(h,'free'); press(h,'btnBackModes');
  assert.equal(screen(h),'modes');
  choose(h,'resort'); h.dispatch('keydown',{code:'Escape'}); assert.equal(screen(h),'modes');
  h.dispatch('keydown',{code:'Escape'}); assert.equal(screen(h),'arcade');
  h.dispatch('keydown',{code:'KeyR'}); assert.equal(h.api.state.mode,'title'); assert.equal(screen(h),'arcade');
  h.dispatch('keydown',{code:'Enter'}); assert.equal(screen(h),'modes');
  assert.equal(h.api.state.mode,'title');
});

test('Settings and Passport return to the exact launch step',()=>{
  const h=makeHarness();
  h.api.showSettingsOverlay(); press(h,'btnCloseSettings'); assert.equal(screen(h),'arcade');
  press(h,'btnArcadeStart'); choose(h,'slalom');
  press(h,'btnLaunchSettings'); press(h,'btnCloseSettings'); assert.equal(screen(h),'info'); assert.equal(h.api.selectedGameMode,'slalom');
  press(h,'btnBackModes'); choose(h,'resort'); press(h,'btnResortPassport'); press(h,'btnClosePassport');
  assert.equal(screen(h),'resorts'); assert.equal(h.api.state.mode,'title');
});

test('Continue restores the saved mission and time and exits the launch shell',()=>{
  const first=makeHarness(); first.api.selectedResort='val_thorens'; first.api.resetGame(true,'resort');
  first.api.startGtaMission('vt_02'); const state=first.api.state; state.mode='playing'; state.gta.stepIdx=1; state.gta.timer=37; state.resortTimeMins=547;
  assert.equal(first.api.flushSessionCheckpoint('startup-test'),true);
  const h=makeHarness({storage:Object.fromEntries(first.storage)}); const button=press(h,'btnContinueSaved'); const restored=h.api.state;
  assert.equal(restored.gta.activeMission.id,'vt_02'); assert.equal(restored.gta.timer,37); assert.equal(restored.resortTimeMins,547);
  assert.ok(!h.document.body.classList.contains('launch-menu')); button.click(); assert.equal(h.api.state,restored);
});

test('launch sound controls retain saved mute and never request motion permission',()=>{
  const h=makeHarness({storage:{skiretro_sound_on:'0'}});
  assert.equal(h.api.getAudioStatus().enabled,false);
  const sound=press(h,'btnLaunchSound'); assert.equal(h.api.getAudioStatus().enabled,true); assert.equal(sound.getAttribute('aria-pressed'),'true');
  press(h,'btnLaunchSound'); press(h,'btnArcadeStart'); assert.equal(h.api.getAudioStatus().enabled,false);
  assert.ok(!h.document.body.classList.contains('tilt-enabled'));
});

test('reduced-motion title draws one frame and then stays still',()=>{
  const h=makeHarness({reducedMotion:true}); const before=h.counts.draws;
  h.api.renderArcadePreview(1000); h.api.renderArcadePreview(2000); assert.equal(h.counts.draws,before);
  press(h,'btnArcadeStart'); const count=h.counts.draws; h.api.renderArcadePreview(3000); assert.equal(h.counts.draws,count);
});
