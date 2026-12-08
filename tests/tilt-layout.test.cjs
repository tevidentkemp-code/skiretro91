'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {makeHarness,SOURCE}=require('./harness.cjs');
async function ready() {
  const h=makeHarness({width:390,height:650});
  h.sandbox.window.isSecureContext=true;
  h.sandbox.window.screen={orientation:{angle:0}};
  h.sandbox.window.DeviceOrientationEvent={requestPermission:()=>Promise.resolve('granted')};
  await h.api.enableTiltSteering();
  for(let i=0;i<16;i++){h.advance(40);h.dispatch('deviceorientation',{beta:0,gamma:0});}
  assert.equal(h.api.tiltState().status,'ready');
  return h;
}
function layout(h) { return h.document.body.classList.contains('tilt-action-layout'); }
test('tilt action CSS retains four controls without a forced landscape gate',()=>{
  const source=fs.readFileSync(SOURCE,'utf8');
  assert.doesNotMatch(source, /grid-template-columns: repeat\(5, minmax\(0, 1fr\)\)/);
  assert.doesNotMatch(source, /id="btnHudDetails"|id="rotatePrompt"/);
  assert.match(source, /body\.tilt-action-layout #tJump \{ grid-area: 3 \/ 1;/);
  assert.match(source, /body\.tilt-action-layout #tUp \{ grid-area: 1 \/ 2;/);
  assert.match(source, /body\.tilt-action-layout #tPlow \{ grid-area: 2 \/ 2;/);
  assert.match(source, /body\.tilt-action-layout #tDown \{ grid-area: 3 \/ 2;/);
  assert.match(source, /body\.tilt-action-layout #tLeft,\s*body\.tilt-action-layout #tRight \{ display: none; \}/);
});
test('calibrated tilt skiing uses only four actions and restores manual controls on disable',async()=>{
  const h=await ready();assert.equal(layout(h),false);
  h.api.resetGame(true,'free');h.api.updateHud();
  assert.equal(layout(h),true);assert.equal(h.elements.get('tJump').textContent,'JUMP');
  for(const [id,key] of [['tJump','jump'],['tUp','up'],['tPlow','plow'],['tDown','tuck']]){
    const b=h.elements.get(id);b.emit('pointerdown',{pointerId:1,pointerType:'touch'});
    assert.equal(h.api.keys[key],true,id);b.emit('pointerup',{pointerId:1,pointerType:'touch'});assert.equal(h.api.keys[key],false,id);
  }
  for(const [id,key] of [['tLeft','left'],['tRight','right']]){
    h.elements.get(id).emit('pointerdown',{pointerId:2,pointerType:'touch'});assert.equal(h.api.keys[key],false);
  }
  h.elements.get('gameCanvas').emit('pointerdown',{pointerId:3,pointerType:'touch',clientX:5,clientY:100});
  assert.equal(h.api.keys.left,false);
  h.api.disableTiltSteering();assert.equal(layout(h),false);assert.equal(h.elements.get('tJump').textContent,'HOP');
  h.elements.get('tRight').emit('pointerdown',{pointerId:4,pointerType:'touch'});assert.equal(h.api.keys.right,true);
});
test('walking and Basher retain directional controls; returning to ski restores tilt layout',async()=>{
  const h=await ready();h.api.resetGame(true,'resort');h.api.updateHud();assert.ok(layout(h));
  for(const mode of ['lookout_walk','driving_basher','lifting','settings']){
    h.api.state.mode=mode;h.api.syncTiltActionLayout();assert.equal(layout(h),false,mode);
  }
  h.api.state.mode='playing';h.api.syncTiltActionLayout();assert.ok(layout(h));
});
test('motion loss returns manual controls and clears held actions',async()=>{
  const h=await ready();h.api.resetGame(true,'free');h.api.updateHud();
  h.elements.get('tPlow').emit('pointerdown',{pointerId:1,pointerType:'touch'});assert.ok(h.api.keys.plow);
  h.advance(800);h.api.tiltWatchdog();assert.equal(layout(h),false);assert.equal(h.api.keys.plow,false);
  assert.ok(h.api.isGamePaused());h.api.setGamePaused(false);
  h.elements.get('tLeft').emit('pointerdown',{pointerId:2,pointerType:'touch'});assert.ok(h.api.keys.left);
});
