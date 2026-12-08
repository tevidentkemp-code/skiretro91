'use strict';
// Production-script tests with synthetic sensor events. This is not a physical iPhone.
const test = require('node:test');
const assert = require('node:assert/strict');
const {makeHarness} = require('./harness.cjs');

function device(options={}) {
  const h = makeHarness(options);
  h.sandbox.window.isSecureContext = true;
  h.sandbox.window.screen = {orientation:{angle:0}};
  h.sandbox.window.DeviceOrientationEvent = {requestPermission:()=>Promise.resolve('granted')};
  return h;
}
function sample(h, beta=0, gamma=0, milliseconds=40) {
  h.advance(milliseconds);
  h.dispatch('deviceorientation',{beta,gamma});
}
function hold(h, beta=0, gamma=0, count=16) { for(let i=0;i<count;i++)sample(h,beta,gamma); }
async function ready(h=device(), beta=0, gamma=0) {
  await h.api.enableTiltSteering();hold(h,beta,gamma);
  assert.equal(h.api.tiltState().status,'ready');
  return h;
}
function slope(h) {
  const g=h.api;g.resetGame(true,'free');const s=g.state;
  for(const key of Object.keys(s))if(Array.isArray(s[key]))s[key]=[];
  Object.assign(s,{mode:'playing',worldX:g.pisteCenterX(1000),worldY:1000,
    speed:160,angle:0,stopped:false,jumpZ:0,jumpVz:0,crashTimer:0,invulnTimer:0,
    nextSpawnY:Infinity,nextHubY:Infinity,nextFeatureY:Infinity,nextPowderY:Infinity,
    nextDipY:Infinity,npcSpawnTimer:Infinity,dog:null,skidoo:null,
    resortDogTimer:Infinity,resortSkidooTimer:Infinity});
  return s;
}
function ski(h, beta, gamma, seconds=0.8, hz=60) {
  for(let i=0;i<seconds*hz;i++){
    sample(h,beta,gamma,1000/hz);h.api.update(1/hz);
  }
}

for(const [angle,beta,gamma] of [[0,0,20],[90,20,0],[180,0,-20],[270,-20,0]]) {
  test(`screen angle ${angle}: right bank remains right, left remains left`,()=>{
    const h=device();
    const right=h.api.tiltBankFromGravity(h.api.tiltGravityFromOrientation(beta,gamma),angle);
    const left=h.api.tiltBankFromGravity(h.api.tiltGravityFromOrientation(-beta,-gamma),angle);
    assert.ok(Math.abs(right-20)<1e-9);assert.ok(Math.abs(left+20)<1e-9);
  });
}
test('upright-phone Euler representations give the same steering signal',()=>{
  const h=device();
  const a=h.api.tiltBankFromGravity(h.api.tiltGravityFromOrientation(70,90),0);
  const b=h.api.tiltBankFromGravity(h.api.tiltGravityFromOrientation(110,-90),0);
  assert.ok(Math.abs(a-20)<1e-9);assert.ok(Math.abs(a-b)<1e-9);
  assert.ok(Math.abs(h.api.tiltBankFromGravity(h.api.tiltGravityFromOrientation(90,45),0))<1e-9);
});
test('null, nonfinite, out-of-range and zero-gravity samples are rejected',()=>{
  const h=device();
  for(const [b,g] of [[null,0],[0,null],[NaN,0],[0,Infinity],[181,0],[0,91]])assert.equal(h.api.tiltGravityFromOrientation(b,g),null);
  for(const v of [null,{x:0,y:0,z:0},{x:NaN,y:1,z:0},{x:Infinity,y:0,z:0},{x:8,y:0,z:0}])assert.equal(h.api.tiltBankFromGravity(v),null);
});
test('permission is requested synchronously by a real game button; no data means no steering',async()=>{
  const h=device();let requests=0;
  h.sandbox.window.DeviceOrientationEvent.requestPermission=()=>{requests++;return Promise.resolve('granted');};
  h.elements.get('btnTilt').click();assert.equal(requests,1);
  assert.equal(h.api.tiltState().requesting,true);
  await new Promise(setImmediate);
  assert.equal(h.api.tiltState().status,'calibrating');assert.equal(h.api.tiltSteeringTarget(),null);
  assert.equal(h.elements.get('btnTilt').getAttribute('aria-pressed'),'true');
});
test('calibration uses a comfortable neutral, rejects jitter, and levels to zero',async()=>{
  const h=device();await h.api.enableTiltSteering();
  for(let i=0;i<18;i++)sample(h,0,i%2?14:-14);
  assert.equal(h.api.tiltState().status,'calibrating');
  hold(h,40,10);const neutral=h.api.tiltState().neutral;
  assert.ok(neutral>7&&neutral<8);assert.equal(h.api.tiltState().status,'ready');
  hold(h,40,10);assert.equal(h.api.tiltState().target,0);
});
test('left, right and return-to-centre use original discrete carve levels',async()=>{
  const h=await ready();slope(h);
  ski(h,0,28);assert.equal(h.api.state.angle,3);
  ski(h,0,0);assert.equal(h.api.state.angle,0);
  ski(h,0,-28);assert.equal(h.api.state.angle,-3);
});
test('dead zone and hysteresis prevent small hand tremors changing direction',async()=>{
  const h=await ready();
  for(let i=0;i<40;i++)sample(h,0,i%2?3:-3);
  assert.equal(h.api.tiltState().target,0);
  hold(h,0,6);assert.equal(h.api.tiltState().target,1);
  hold(h,0,3);assert.equal(h.api.tiltState().target,1);
  hold(h,0,0);assert.equal(h.api.tiltState().target,0);
});
test('sensitivity is bounded, adjusts turns, and survives a new launch',async()=>{
  const h=await ready();hold(h,0,15);assert.equal(h.api.tiltState().target,2);
  h.api.setTiltSensitivity(160);assert.equal(h.api.tiltState().target,3);
  h.api.setTiltSensitivity(1);assert.equal(h.api.tiltState().sensitivity,60);
  h.api.setTiltSensitivity(1000);assert.equal(h.api.tiltState().sensitivity,160);
  const next=makeHarness({storage:Object.fromEntries(h.storage)});
  assert.equal(next.api.tiltState().sensitivity,160);
  assert.equal(next.api.tiltState().enabled,false,'permission and enabled state are not assumed on reload');
});
test('keyboard overrides tilt; hidden manual turn buttons stay inactive until tilt is off',async()=>{
  const h=await ready();slope(h);hold(h,0,28);
  h.api.keys.left=true;h.api.keys.leftJustPressed=true;
  assert.equal(h.api.tiltSteeringTarget(),null);ski(h,0,28);
  assert.equal(h.api.state.angle,-3);assert.equal(h.api.keys.left,true);
  h.api.keys.left=false;h.elements.get('tLeft').emit('pointerdown',{pointerId:7,pointerType:'touch'});
  ski(h,0,28);assert.equal(h.api.keys.left,false);assert.equal(h.api.state.angle,3);
  h.elements.get('tLeft').emit('pointerup',{pointerId:7,pointerType:'touch'});
  h.api.disableTiltSteering();
  h.elements.get('tLeft').emit('pointerdown',{pointerId:8,pointerType:'touch'});
  ski(h,0,28);assert.equal(h.api.keys.left,true);assert.equal(h.api.state.angle,-3);
  h.elements.get('tLeft').emit('pointerup',{pointerId:8,pointerType:'touch'});
});
test('stopped stepping, Brake, Plow, Tuck and Jump keep their original input path',async()=>{
  const h=await ready();const s=slope(h);hold(h,0,28);
  s.stopped=true;s.speed=0;s.angle=0;
  assert.equal(h.api.tiltSteeringTarget(),null);h.api.update(1/60);assert.equal(s.angle,0);
  const x=s.worldX;h.api.keys.rightJustPressed=true;h.api.update(1/60);assert.ok(s.worldX>x);
  h.api.keys.tuck=true;h.api.update(1/60);assert.equal(s.stopped,false);h.api.keys.tuck=false;
  h.api.keys.up=true;ski(h,0,28);assert.equal(s.stopped,true);h.api.keys.up=false;
  s.stopped=false;s.speed=180;s.angle=0;h.api.keys.plow=true;ski(h,0,28,0.5);assert.ok(Math.abs(s.angle)<=1);
  h.api.keys.plow=false;h.api.keys.jumpJustPressed=true;h.api.update(1/60);assert.ok(s.jumpZ>0||s.jumpVz>0);
});
test('gear and intoxication steering delay is retained for tilt',async()=>{
  const h=await ready();const s=slope(h);hold(h,0,28);s.intoxication=100;s.steerCooldown=0;
  h.api.update(1/60);assert.equal(s.angle,1);assert.ok(s.steerCooldown>0.32);
  h.api.update(1/60);assert.equal(s.angle,1);
});
test('tilt never supplies controls in menus, lifts, walking, vehicles or pause',async()=>{
  const h=await ready();slope(h);hold(h,0,28);
  for(const mode of ['title','settings','passport','missions','piste_map','lifting','lookout_walk','driving_basher','battle','eaten']){
    h.api.state.mode=mode;assert.equal(h.api.tiltSteeringTarget(),null,mode);
  }
  h.api.state.mode='playing';h.api.setGamePaused(true);assert.equal(h.api.tiltSteeringTarget(),null);
  assert.ok(Object.values(h.api.keys).every(value=>value===false));
});
test('denied permission while skiing is visible on the pause curtain and retains touch fallback',async()=>{
  const h=device();slope(h);h.sandbox.window.DeviceOrientationEvent.requestPermission=()=>Promise.resolve('denied');
  assert.equal(await h.api.enableTiltSteering(),false);
  assert.equal(h.api.tiltState().enabled,false);assert.ok(h.api.isGamePaused());
  assert.match(h.elements.get('pauseReason').textContent,/not allowed/);
  assert.ok(h.document.body.classList.contains('tilt-touch-fallback'));
  h.api.setGamePaused(false);h.elements.get('tLeft').emit('pointerdown',{pointerId:2});h.api.update(1/60);
  assert.equal(h.api.state.angle,-1);
  assert.equal(h.elements.get('tiltNotice').hidden,true,'acknowledged fallback message does not cover the slope');
  h.api.showSettingsOverlay();assert.match(h.elements.get('setTiltStatus').textContent,/not allowed/);
  assert.equal(h.elements.get('tiltNotice').hidden,true);
});
test('a rejected permission promise gives a usable fallback',async()=>{
  const h=device();h.sandbox.window.DeviceOrientationEvent.requestPermission=()=>Promise.reject(new Error('NotAllowedError'));
  assert.equal(await h.api.enableTiltSteering(),false);assert.equal(h.api.tiltState().status,'denied');
});
test('unavailable and insecure browsers never request sensor permission',async()=>{
  const h=device();let calls=0;h.sandbox.window.DeviceOrientationEvent.requestPermission=()=>{calls++;return Promise.resolve('granted');};
  h.sandbox.window.isSecureContext=false;assert.equal(await h.api.enableTiltSteering(),false);assert.equal(calls,0);
  h.sandbox.window.isSecureContext=true;delete h.sandbox.window.DeviceOrientationEvent;
  assert.equal(await h.api.enableTiltSteering(),false);assert.equal(h.api.tiltState().status,'unavailable');
});
test('granted permission without sensor samples times out without turning',async()=>{
  const h=device();await h.api.enableTiltSteering();h.advance(3600);h.runTimers();
  assert.equal(h.api.tiltState().enabled,false);assert.equal(h.api.tiltState().status,'unavailable');
  assert.equal((h.listeners.get('deviceorientation')||[]).length,0);
});
test('invalid readings cannot keep an old turn alive',async()=>{
  const h=await ready();slope(h);hold(h,0,28);assert.equal(h.api.tiltSteeringTarget(),3);
  h.advance(800);h.dispatch('deviceorientation',{beta:null,gamma:null});
  assert.equal(h.api.tiltSteeringTarget(),null);h.api.tiltWatchdog();
  assert.equal(h.api.tiltState().enabled,false);assert.ok(h.api.isGamePaused());
});
test('unstable calibration ends with retry guidance instead of an infinite wait',async()=>{
  const h=device();await h.api.enableTiltSteering();
  for(let i=0;i<260;i++){sample(h,0,i%2?20:-20);h.api.tiltWatchdog();}
  assert.equal(h.api.tiltState().enabled,false);assert.match(h.api.tiltState().message,/steady centre/);
});
test('cancel, touch-mode change and page hide invalidate delayed grants',async()=>{
  for(const action of ['cancel','touch','hidden']){
    const h=device();let resolve;
    h.sandbox.window.DeviceOrientationEvent.requestPermission=()=>new Promise(r=>resolve=r);
    const permission=h.api.enableTiltSteering();
    if(action==='cancel')h.api.disableTiltSteering();
    if(action==='touch'){h.api.showSettingsOverlay();h.elements.get('overlayBody').querySelectorAll('.set-touch-opt')[0].click();}
    if(action==='hidden'){h.document.hidden=true;h.dispatch('doc:visibilitychange');}
    resolve('granted');assert.equal(await permission,false);assert.equal(h.api.tiltState().enabled,false,action);
  }
});
test('Safari permission-sheet blur does not discard a later grant',async()=>{
  const h=device();let resolve;h.sandbox.window.DeviceOrientationEvent.requestPermission=()=>new Promise(r=>resolve=r);
  const permission=h.api.enableTiltSteering();h.dispatch('blur');resolve('granted');await permission;
  assert.equal(h.api.tiltState().enabled,true);assert.equal(h.api.tiltState().running,false);
  h.dispatch('focus');hold(h);assert.equal(h.api.tiltState().status,'ready');
});
test('backgrounding stops listeners, clears old input and recalibrates on return',async()=>{
  const h=await ready();slope(h);hold(h,0,28);
  h.document.hidden=true;h.dispatch('doc:visibilitychange');
  assert.equal(h.api.tiltState().running,false);assert.equal((h.listeners.get('deviceorientation')||[]).length,0);
  h.document.hidden=false;h.dispatch('doc:visibilitychange');
  assert.equal(h.api.tiltState().status,'calibrating');assert.ok(h.api.isGamePaused());
  hold(h);assert.equal(h.api.tiltState().status,'ready');assert.equal(h.api.tiltState().target,0);
  assert.ok(h.api.isGamePaused(),'foreground never silently resumes a run');
});
test('screen rotation pauses and centres the new axis before steering',async()=>{
  const h=await ready();slope(h);hold(h,0,28);
  h.sandbox.window.screen.orientation.angle=90;sample(h,0,0);
  assert.ok(h.api.isGamePaused());assert.equal(h.api.tiltState().status,'calibrating');
  hold(h,0,0);h.api.setGamePaused(false);hold(h,28,0);
  assert.equal(h.api.tiltSteeringTarget(),3);
});
test('Centre button recalibrates without moving the skier or overwriting a save',async()=>{
  const h=await ready();const s=slope(h);const before=[s.worldX,s.worldY,s.angle,s.speed];
  h.elements.get('btnTiltCentre').click();
  assert.ok(h.api.isGamePaused());assert.equal(h.api.tiltState().status,'calibrating');
  hold(h,25,8);assert.equal(h.api.tiltState().status,'ready');
  assert.deepEqual([s.worldX,s.worldY,s.angle,s.speed],before);
});
test('repeated enable/disable has one listener and off mode preserves original steering',async()=>{
  const h=device();
  for(let i=0;i<4;i++){
    await ready(h);assert.equal((h.listeners.get('deviceorientation')||[]).length,1);
    h.api.disableTiltSteering();assert.equal((h.listeners.get('deviceorientation')||[]).length,0);
  }
  const s=slope(h);s.angle=2;hold(h,0,-35);h.api.update(1/60);assert.equal(s.angle,2);
  h.api.keys.left=true;h.api.update(1/60);assert.equal(s.angle,1);
});
test('native bridge supplies the same bank, stays opt-in, and stops on background',async()=>{
  const h=device(),messages=[];
  h.sandbox.window.SkiRetroNativeEnvironment={platform:'iOS',motion:true,bridgeVersion:2};
  h.sandbox.window.webkit={messageHandlers:{skiretroNative:{postMessage:m=>messages.push(m)}}};
  delete h.sandbox.window.DeviceOrientationEvent;
  assert.equal(messages.length,0);await h.api.enableTiltSteering();assert.equal(messages[0].type,'motionStart');
  for(let i=0;i<16;i++){h.advance(40);h.dispatch('doc:skiretro:motion',{detail:{gravity:{x:0,y:-1,z:0},screenAngle:0}});}
  assert.equal(h.api.tiltState().status,'ready');
  for(let i=0;i<16;i++){h.advance(40);h.dispatch('doc:skiretro:motion',{detail:{gravity:{x:0.5,y:-Math.sqrt(0.75),z:0},screenAngle:0}});}
  assert.equal(h.api.tiltState().target,3);
  h.api.handleAppLifecycle(false);assert.ok(messages.some(m=>m.type==='motionStop'));
  assert.equal(h.api.tiltState().running,false);
});
test('native error disables steering with an accessible retry message',async()=>{
  const h=device();h.sandbox.window.SkiRetroNativeEnvironment={motion:true};
  h.sandbox.window.webkit={messageHandlers:{skiretroNative:{postMessage(){}}}};
  await h.api.enableTiltSteering();h.dispatch('doc:skiretro:motionstatus',{detail:{status:'error'}});
  assert.equal(h.api.tiltState().enabled,false);assert.match(h.api.tiltState().message,/turn buttons/);
});
