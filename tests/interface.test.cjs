// Regression checks execute the complete game with browser facilities replaced by test doubles.
// They validate application logic and event routing, not browser rendering or native event synthesis.
const assert = require('node:assert/strict');
const {makeHarness} = require('./harness.cjs');
let passed = 0;
const failures = [];
function test(name, fn) {
  try { fn(); passed++; console.log(`PASS ${name}`); }
  catch (error) { failures.push(name); console.error(`FAIL ${name}: ${error.stack}`); }
}
function resort(id = 'kaprun', options = {}) {
  const h = makeHarness(options);
  h.api.selectedResort = id;
  h.api.resetGame(true, 'resort');
  return h;
}
function visible(h) { return !h.elements.get('overlayPanel').classList.contains('hidden'); }
function snapshot(s) {
  return JSON.stringify({mode:s.mode,time:s.time,clock:s.resortTimeMins,x:s.worldX,y:s.worldY,
    energy:s.energy,warmth:s.warmth,happy:s.happiness,timer:s.gta && s.gta.timer,
    bar:s.barActivity && s.barActivity.timer,walk:s.venueWalk && s.venueWalk.timer,
    tunnel:s.tunnelRide && s.tunnelRide.timer,queue:s.queueAnim && s.queueAnim.timer,
    unload:s.liftUnload && s.liftUnload.timer,battle:s.battle && s.battle.phaseTimer});
}
function prepareActivity(h, mode) {
  const a=h.api, s=a.state, zone=s.foodZones[0];
  if (mode === 'playing') return;
  if (mode === 'eating') a.showFoodOverlay(zone);
  else if (mode === 'venue_hub') a.showFoodPromptOverlay(zone);
  else if (mode === 'venue_shop') a.showVenueShopOverlay(zone);
  else if (mode === 'venue_walk') a.startVenueWalk(zone,zone.x,zone.y,'venue_hub',{duration:2});
  else if (mode === 'bar_activity') { s.mode=mode; s.barActivity={kind:'dance',zone,timer:0,x:zone.x,y:zone.y}; a.updateHud(); }
  else if (mode === 'lookout_walk') a.enterLookoutWalk(s.lookouts[0]);
  else if (mode === 'tunnel_ride') { const t=s.tunnels[0]; a.startTunnelTraverse(t,t.a,t.b,true); }
  else if (mode === 'driving_basher') a.enterBasherRide(s.pistebashers[0]);
  else if (mode === 'lift_queue' || mode === 'lifting' || mode === 'lift_unload') {
    a.showLiftPromptOverlay(s.boardZones[0]); h.elements.get('btnYesLift').click();
    if (mode !== 'lift_queue') {
      for(let i=0;i<50 && s.mode==='lift_queue';i++)a.update(0.05);
    }
    if (mode === 'lift_unload') {
      s.worldY=s.liftRide.targetY;
      a.update(1/60);
    }
  } else if (mode === 'battle') a.startPatrolBattle();
  assert.equal(s.mode,mode,`fixture enters ${mode}`);
}

for(const [open,close] of [['showSettingsOverlay','btnCloseSettings'],['showMissionsOverlay','btnCloseMissions']]) {
  for(const how of ['button','toggle','escape']) test(`title restored after ${open}/${how}`,()=>{
    const h=makeHarness();h.api.showTitleOverlay();h.api[open]();
    if(how==='button')h.elements.get(close).click();
    else if(how==='toggle')h.api[open]();
    else h.dispatch('keydown',{code:'Escape',target:h.document.activeElement});
    assert.equal(h.api.state.mode,'title');assert.ok(visible(h));
    assert.match(h.elements.get('overlayTitle').textContent,/Choose Mode/);
  });
}
test('resort selector is restored after Passport',()=>{
  const h=makeHarness();h.api.selectedGameMode='resort';h.api.showResortSelectOverlay();
  h.api.showPassportOverlay();h.elements.get('btnClosePassport').click();
  assert.equal(h.api.state.mode,'title');assert.ok(visible(h));
  assert.match(h.elements.get('overlayTitle').textContent,/Resort Select/);
});
for(const mode of ['finished','day_end','eaten'])for(const how of ['button','toggle','escape']) {
  test(`${mode} result restored after Passport/${how}`,()=>{
    const h=makeHarness();h.api.resetGame(true,mode==='finished'?'slalom':mode==='day_end'?'resort':'free');
    h.api.state.mode=mode;
    if(mode==='finished')h.api.showSlalomFinishOverlay();
    if(mode==='day_end')h.api.showDayEndOverlay();
    if(mode==='eaten')h.api.showGameOverOverlay(0);
    const title=h.elements.get('overlayTitle').textContent;
    const before=h.api.loadPassport();
    h.api.showPassportOverlay();
    if(how==='button')h.elements.get('btnClosePassport').click();
    else if(how==='toggle')h.api.showPassportOverlay();
    else h.dispatch('keydown',{code:'Escape',target:h.document.activeElement});
    assert.equal(h.api.state.mode,mode);assert.ok(visible(h));
    assert.equal(h.elements.get('overlayTitle').textContent,title);
    const after=h.api.loadPassport();
    assert.equal(after.alpineBank,before.alpineBank);assert.equal(after.totalRuns,before.totalRuns);
    assert.equal(after.daysCompleted,before.daysCompleted);
  });
}
for(const kind of ['lookout','basher'])test(`one contextual activation enters ${kind} once`,()=>{
  const h=resort(),s=h.api.state;
  if(kind==='lookout')s.nearbyLookout=s.lookouts[0];else s.nearbyBasher=s.pistebashers[0];
  const button=h.elements.get('btnStopActivity');
  button.emit('pointerdown',{pointerId:1,pointerType:'touch'});
  assert.equal(s.mode,'playing');
  button.emit('click');assert.equal(s.mode,kind==='lookout'?'lookout_walk':'driving_basher');
  button.emit('click');assert.equal(s.mode,'playing');
});
test('overlapping prompts use the same Basher target as keyboard',()=>{
  const h=resort(),s=h.api.state;s.nearbyLookout=s.lookouts[0];s.nearbyBasher=s.pistebashers[0];
  h.api.updateHud();assert.equal(h.api.currentInteractionTarget(),'nearbyBasher');
  assert.match(h.elements.get('btnStopActivity').textContent,/PISTE BASHER/);
  h.dispatch('keydown',{code:'Enter'});assert.equal(s.mode,'driving_basher');
});
for(const [width,height] of [[390,650],[780,300],[948,600],[391,301]])test(`HD coordinates align at ${width}x${height}`,()=>{
  const h=makeHarness({width,height,dpr:3});
  const p=h.api.worldToHdPoint(h.api.viewW/2,h.api.viewH/2);
  assert.ok(Math.abs(p.x-width/2)<1e-9);assert.ok(Math.abs(p.y-height/2)<1e-9);
  const edge=h.api.worldToHdPoint(h.api.viewW,h.api.viewH);
  assert.ok(Math.abs(edge.x-width)<1e-9);assert.ok(Math.abs(edge.y-height)<1e-9);
});
test('native Settings slider arrows and button Space remain uncancelled',()=>{
  const h=makeHarness();h.api.showSettingsOverlay();const slider=h.elements.get('rngSfxVol');
  h.document.activeElement=slider;
  assert.ok(!h.dispatch('keydown',{code:'ArrowRight',target:slider}).defaultPrevented);
  assert.equal(h.api.keys.right,false);
  assert.ok(!h.dispatch('keydown',{code:'Space',target:h.elements.get('btnCloseSettings')}).defaultPrevented);
  assert.equal(h.api.state.mode,'settings');
  assert.equal(slider.getAttribute('aria-label'),'Sound effects volume');
});
test('dialog Tab traversal wraps only at the ends, no map shortcut interception',()=>{
  const h=makeHarness();h.api.showSettingsOverlay();const controls=h.api.dialogFocusables();
  assert.ok(controls.length>=5);
  h.document.activeElement=controls[1];
  assert.ok(!h.dispatch('keydown',{code:'Tab',target:controls[1]}).defaultPrevented);
  assert.equal(h.api.state.mode,'settings');
  h.document.activeElement=controls.at(-1);
  assert.ok(h.dispatch('keydown',{code:'Tab',target:controls.at(-1)}).defaultPrevented);
  assert.equal(h.document.activeElement,controls[0]);
  assert.ok(h.dispatch('keydown',{code:'Tab',shiftKey:true,target:controls[0]}).defaultPrevented);
  assert.equal(h.document.activeElement,controls.at(-1));
});
test('mode/resort choices are semantic buttons with pressed state',()=>{
  const h=makeHarness();h.api.showTitleOverlay();let cards=h.elements.get('overlayBody').querySelectorAll('.mode-card');
  assert.equal(cards.length,3);assert.ok(cards.every(c=>c.tagName==='BUTTON'));
  cards.find(c=>c.getAttribute('data-mode')==='slalom').click();
  assert.equal(h.api.selectedGameMode,'slalom');
  assert.equal(cards.find(c=>c.getAttribute('data-mode')==='slalom').getAttribute('aria-pressed'),'true');
  h.api.showResortSelectOverlay();cards=h.elements.get('overlayBody').querySelectorAll('.mode-card');
  assert.equal(cards.length,4);assert.ok(cards.every(c=>c.tagName==='BUTTON'));
});
test('game Tab remains native; G toggles map; repeated R does not restart',()=>{
  const h=resort();const original=h.api.state;
  assert.ok(!h.dispatch('keydown',{code:'Tab',target:h.elements.get('gameCanvas')}).defaultPrevented);
  assert.equal(h.api.state.mode,'playing');
  h.dispatch('keydown',{code:'KeyG'});assert.equal(h.api.state.mode,'piste_map');
  h.dispatch('keydown',{code:'KeyG'});assert.equal(h.api.state.mode,'playing');
  h.dispatch('keydown',{code:'KeyR',repeat:true});assert.equal(h.api.state,original);
  h.dispatch('keydown',{code:'KeyR',ctrlKey:true});assert.equal(h.api.state,original);
});
test('P pauses battle consistently; 5 remains the advertised Guard action',()=>{
  const h=resort();h.api.startPatrolBattle();h.api.state.battle.phase='idle';h.api.showBattleOverlay();
  h.dispatch('keydown',{code:'KeyP',target:h.document.activeElement});
  assert.equal(h.api.state.battle.guardActive,false);assert.equal(h.api.isGamePaused(),true);
  h.dispatch('keydown',{code:'KeyP',target:h.document.activeElement});
  h.dispatch('keydown',{code:'Digit5',target:h.document.activeElement});
  assert.equal(h.api.state.battle.guardActive,true);assert.equal(h.api.isGamePaused(),false);
});
test('canvas-only mode reveals functional direction buttons inside vehicle',()=>{
  const h=resort('kaprun',{storage:{skiretro_touch:'canvas'}}),s=h.api.state;
  h.api.enterBasherRide(s.pistebashers[0]);
  assert.ok(h.document.body.classList.contains('touch-hide-buttons'));
  assert.ok(h.document.body.classList.contains('vehicle-controls'));
  assert.equal(h.elements.get('tUp').textContent,'▲ UP');
  for(const [id,key] of [['tUp','up'],['tDown','down'],['tLeft','left'],['tRight','right']]){
    const button=h.elements.get(id),x=s.worldX,y=s.worldY;
    button.emit('pointerdown',{pointerType:'touch',pointerId:4});assert.equal(h.api.keys[key],true);
    h.api.update(0.05);assert.ok(s.worldX!==x||s.worldY!==y);
    button.emit('pointerup',{pointerType:'touch',pointerId:4});assert.equal(h.api.keys[key],false);
  }
  h.api.exitBasherRide();assert.equal(h.document.body.classList.contains('vehicle-controls'),false);
});
for(const mode of ['playing','eating','venue_hub','venue_shop','venue_walk','bar_activity','lookout_walk','tunnel_ride','driving_basher','lift_queue','lifting','lift_unload','battle']) {
  test(`pause preserves ${mode} and its timers`,()=>{
    const h=resort();prepareActivity(h,mode);const s=h.api.state;
    h.api.keys.left=true;h.api.keys.jumpJustPressed=true;
    const before=snapshot(s);h.api.togglePause();assert.equal(h.api.isGamePaused(),true);
    for(let i=0;i<30;i++)h.api.update(1/60);
    assert.equal(snapshot(s),before);assert.equal(h.api.keys.left,false);assert.equal(h.api.keys.jumpJustPressed,false);
    h.api.togglePause();assert.equal(h.api.isGamePaused(),false);assert.equal(s.mode,mode);
    assert.equal(snapshot(s),before);
  });
}
test('phone/browser lifecycle waits for Resume and clears stale pointers',()=>{
  const h=resort(),button=h.elements.get('tLeft');
  button.emit('pointerdown',{pointerType:'touch',pointerId:1});assert.equal(h.api.keys.left,true);
  const before=snapshot(h.api.state);
  h.dispatch('doc:skiretro:lifecycle',{detail:{active:false}});
  assert.equal(h.api.isGamePaused(),true);assert.equal(h.api.keys.left,false);
  h.api.update(0.05);assert.equal(snapshot(h.api.state),before);
  h.elements.get('btnResumeGame').click();assert.equal(h.api.isGamePaused(),true);
  h.dispatch('doc:skiretro:lifecycle',{detail:{active:true}});
  assert.equal(h.api.isGamePaused(),true);
  h.elements.get('btnResumeGame').click();assert.equal(h.api.isGamePaused(),false);
  button.emit('pointerdown',{pointerType:'touch',pointerId:2});
  button.emit('pointerup',{pointerType:'touch',pointerId:2});assert.equal(h.api.keys.left,false);
});
test('pause suspends audio and Resume permits audio again',()=>{
  class AudioFixture {
    constructor(){this.state='running';this.destination={};}
    suspend(){this.state='suspended';return Promise.resolve();}
    resume(){this.state='running';return Promise.resolve();}
    createBuffer(){return {};}
    createBufferSource(){return {connect(){},start(){}};}
  }
  const h=resort('kaprun',{audioContext:AudioFixture});const ac=h.api.ensureAudio(false);
  h.api.handleAppLifecycle(false);assert.equal(ac.state,'suspended');
  assert.equal(h.api.ensureAudio(true),null);
  h.api.handleAppLifecycle(true);h.elements.get('btnResumeGame').click();assert.equal(ac.state,'running');
});
for(const mode of ['playing','eating','venue_hub','venue_shop','venue_walk','bar_activity','lookout_walk','tunnel_ride','driving_basher','lifting']) {
  test(`closing time ends ${mode} exactly once`,()=>{
    const h=resort();prepareActivity(h,mode);h.api.state.resortTimeMins=1019.999;
    h.api.update(0.05);assert.equal(h.api.state.mode,'day_end');assert.equal(h.api.state.resortTimeMins,1020);
    assert.ok(visible(h));const before=h.api.loadPassport();
    for(let i=0;i<4;i++)h.api.update(0.05);
    h.api.showPassportOverlay();h.api.showPassportOverlay();
    const after=h.api.loadPassport();assert.equal(after.daysCompleted,before.daysCompleted);
    assert.equal(after.totalRuns,before.totalRuns);assert.equal(after.alpineBank,before.alpineBank);
  });
}
test('travel never rewinds or reopens a closed day',()=>{
  for(const minutes of [1010,1018,1019]) {
    const h=resort('val_thorens');h.api.state.resortTimeMins=minutes;
    h.api.loadResortArea('orelle',null,'bus','Orelle',10);
    assert.equal(h.api.state.resortTimeMins,1020);assert.equal(h.api.state.mode,'day_end');
    const id=h.api.state.resortId,coins=h.api.loadPassport().alpineBank;
    h.api.loadResortArea('val_thorens',null,'bus','Val Thorens',10);
    assert.equal(h.api.state.mode,'day_end');assert.equal(h.api.state.resortId,id);
    assert.equal(h.api.loadPassport().alpineBank,coins);
  }
});
test('a hidden minimap does no drawing',()=>{
  const h=resort('val_thorens',{storage:{skiretro_map_size:'hidden'}}),before=h.counts.draws;
  h.api.renderMiniMapHD();assert.equal(h.counts.draws,before);
});
test('render consumers share a route, invalidated on player/waypoint changes',()=>{
  const h=resort('val_thorens'),s=h.api.state;
  s.worldY=10000;s.waypoint={x:0,y:2000,label:'Test'};
  const route=h.api.waypointRouteForFrame();assert.ok(route);
  assert.equal(h.api.waypointRouteForFrame(),route);
  s.worldY+=10;assert.notEqual(h.api.waypointRouteForFrame(),route);
  const moved=h.api.waypointRouteForFrame();s.waypoint.y+=50;
  assert.notEqual(h.api.waypointRouteForFrame(),moved);
});
test('selected resort start message and currency instructions use current data',()=>{
  const h=resort('kaprun');assert.match(h.elements.get('statusText').textContent,/Kaprun|Kitzsteinhorn/i);
  assert.doesNotMatch(h.elements.get('statusText').textContent,/Col de Thorens|VT24/);
  h.api.showResortSelectOverlay();assert.match(h.elements.get('overlayBody').innerHTML,/Spend <strong>Coins/);
});

console.log(JSON.stringify({suite:'interface',passed,failed:failures.length,failures,
  limits:'Node VM/browser test doubles; no native events, physical device, audio output or visual rendering validated.'}));
process.exitCode=failures.length?1:0;
