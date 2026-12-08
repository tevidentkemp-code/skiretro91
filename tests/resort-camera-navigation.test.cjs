'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {makeHarness} = require('./harness.cjs');

// Execute the shipped renderer/navigation in the full game VM. Canvas drawing
// is recorded only where a projection/visibility assertion needs evidence.
function resort(options = {}) {
  const h = makeHarness({width:390, height:650, ...options});
  h.api.resetGame(true, 'resort');
  Object.assign(h.api.state, {speed:0, stopped:false, mode:'playing'});
  return h;
}
function settle(h, milliseconds = 1800, hz = 60) {
  for (let i=0; i<Math.ceil(milliseconds / 1000 * hz); i++) {
    h.advance(1000 / hz); h.api.resortRenderCamera();
  }
}
function recordCanvas(h) {
  let t={sx:1,sy:1,x:0,y:0}, stack=[];
  const images=[],texts=[];
  h.ctx.save=()=>stack.push({...t});
  h.ctx.restore=()=>{t=stack.pop() || {sx:1,sy:1,x:0,y:0};};
  h.ctx.setTransform=(sx,b,c,sy,x,y)=>{t={sx,sy,x,y};};
  h.ctx.scale=(sx,sy)=>{t.sx*=sx;t.sy*=sy;};
  h.ctx.translate=(x,y)=>{t.x+=x*t.sx;t.y+=y*t.sy;};
  // Tests track axis-aligned anchors; rotated decorative art is irrelevant.
  h.ctx.rotate=()=>{};
  h.ctx.drawImage=(spr,x,y)=>images.push({spr,x:(x+spr.width/2)*t.sx+t.x,y:(y+spr.height)*t.sy+t.y});
  h.ctx.fillText=(text,x,y)=>texts.push({text,x:x*t.sx+t.x,y:y*t.sy+t.y});
  return {images,texts,depth:()=>stack.length};
}

test('Resort zoom opens smoothly with speed and keeps the skier anchored',()=>{
  const h=resort(), a=h.api, s=a.state;
  const slow=a.resortRenderCamera();
  assert.ok(slow.zoom>1.1 && slow.zoom<1.2);
  const before=JSON.stringify(s), dimensions=[a.viewW,a.viewH];
  a.resortRenderCamera(); assert.equal(JSON.stringify(s),before);
  s.speed=600;
  h.advance(1000/60);
  const next=a.resortRenderCamera();
  assert.ok(next.zoom<slow.zoom && next.zoom>1, 'one frame eases instead of snapping');
  settle(h);
  const fast=a.resortRenderCamera();
  assert.ok(fast.zoom>=0.9 && fast.zoom<0.91);
  assert.ok(fast.width>slow.width && fast.height>slow.height);
  const player=a.projectResortWorldPoint(s.worldX,s.worldY,fast);
  assert.ok(Math.abs(player.x-a.viewW/2)<1e-9);
  assert.ok(Math.abs(player.y-a.viewH*0.32)<1e-9);
  assert.deepEqual([a.viewW,a.viewH],dimensions,'simulation viewport is unchanged');
});

test('camera easing agrees at 60 Hz and 120 Hz and freezes while paused',()=>{
  const values=[];
  for(const hz of [60,120]) {
    const h=resort();h.api.resortRenderCamera();h.api.state.speed=600;
    settle(h,1000,hz);values.push(h.api.resortRenderCamera().zoom);
    h.api.setGamePaused(true);h.api.state.speed=0;
    assert.equal(h.api.isGamePaused(),true);
    h.advance(30000);assert.equal(h.api.resortRenderCamera().zoom,values[values.length-1]);
  }
  assert.ok(Math.abs(values[0]-values[1])<1e-12);
});

test('reduced motion has a stable camera and switching mode clears Resort zoom',()=>{
  const reduced=resort({reducedMotion:true});
  reduced.api.state.speed=600;settle(reduced);
  assert.equal(reduced.api.resortRenderCamera().zoom,1);
  const h=resort();h.api.resortRenderCamera();
  for(const mode of ['free','slalom']) {
    h.api.resetGame(true,mode);
    const s=h.api.state,c=h.api.resortRenderCamera();
    assert.equal(c.zoom,1);assert.equal(c.width,h.api.viewW);assert.equal(c.height,h.api.viewH);
    assert.equal(c.x,Math.round(s.worldX-h.api.viewW/2));
    assert.equal(c.y,Math.round(s.worldY-h.api.viewH*0.32));
  }
});

test('world art and HD labels share zoom while the mood HUD stays fixed',()=>{
  const h=resort(), a=h.api,s=a.state,r=recordCanvas(h);
  const sprite={width:20,height:24};
  s.buildings=[{x:s.worldX+40,y:s.worldY+90,spr:sprite,label:'ANCHOR_TEST'}];
  a.render();
  const spriteDraw=r.images.find(v=>v.spr===sprite),label=r.texts.find(v=>v.text==='ANCHOR_TEST');
  assert.ok(spriteDraw && label,'both the world building and its label are drawn');
  assert.ok(Math.abs(label.x-spriteDraw.x*390/a.viewW)<1e-9,'HD label stays attached to its sprite');
  const moodBefore=r.texts.find(v=>String(v.text).includes('MOOD:'));
  assert.ok(moodBefore);s.speed=600;settle(h);r.texts.length=0;a.render();
  const moodAfter=r.texts.find(v=>String(v.text).includes('MOOD:'));
  assert.equal(moodAfter.x,moodBefore.x);assert.equal(moodAfter.y,moodBefore.y);
  assert.equal(r.depth(),0,'every render transform is restored');
});

test('zoomed-out bounds still draw terrain in the extra visible strip',()=>{
  const h=resort({width:1280,height:900}),a=h.api,s=a.state;
  s.speed=600;
  const camera=a.resortRenderCamera(),sprite={width:12,height:15};
  // Beyond the original width plus its 60px culling margin, but visible after zoom.
  const x=camera.x+camera.width-3;
  s.obstacles=[{type:'tree_sm',x,y:s.worldY+50,spr:sprite,hitR:5,tall:true}];
  const r=recordCanvas(h);a.render();
  const draw=r.images.find(v=>v.spr===sprite);
  assert.ok(draw,'extra visible terrain is not culled using the unzoomed bounds');
  assert.ok(draw.x>0 && draw.x<a.viewW);
});

function basherTapFixture(speed) {
  const h=resort(),a=h.api,s=a.state;
  Object.assign(s,{worldX:0,worldY:1000,speed,stopped:false,crashTimer:0});
  const pb=s.pistebashers[0];
  Object.assign(pb,{x:50,y:1030});s.pistebashers=[pb];s.nearbyBasher=pb;
  a.render();const camera=a.resortRenderCamera();
  const tap=(worldX,worldY=pb.y-18)=>{
    const p=a.projectResortWorldPoint(worldX,worldY,camera);
    h.elements.get('gameCanvas').emit('click',{clientX:p.x*390/a.viewW,clientY:p.y*650/a.viewH});
  };
  return {h,a,s,pb,camera,tap};
}

for(const speed of [0,600])for(const offset of [-53,53])test(`basher edge tap matches the visible world at speed ${speed}, offset ${offset}`,()=>{
  const {s,pb,tap}=basherTapFixture(speed);
  tap(pb.x+offset);
  assert.equal(s.mode,'driving_basher','both edges retain their original world-space hit region');
});

test('zoomed-out basher taps outside the original hit region do not board',()=>{
  const {s,pb,tap}=basherTapFixture(600);
  tap(pb.x+61);
  assert.equal(s.mode,'playing','zoom must not enlarge the physical interaction region');
});

test('tap inversion uses the last drawn camera and ignores paused or hidden game taps',()=>{
  const {h,a,s,pb,camera,tap}=basherTapFixture(0);
  const screen=a.projectResortWorldPoint(pb.x+53,pb.y-18,camera);
  s.speed=600;h.advance(1000);a.resortRenderCamera();
  const recovered=a.canvasPointToWorld(screen.x,screen.y);
  assert.ok(Math.abs(recovered.x-(pb.x+53))<1e-9);
  assert.ok(Math.abs(recovered.y-(pb.y-18))<1e-9);
  a.setGamePaused(true);tap(pb.x);
  assert.equal(s.mode,'playing');assert.equal(a.isGamePaused(),true);
  a.setGamePaused(false);h.document.hidden=true;tap(pb.x);
  assert.equal(s.mode,'playing');
});

test('snow guidance follows the active direct goal and updates without stale paths',()=>{
  const h=resort(),s=h.api.state;
  s.worldX=0;s.worldY=1000;s.waypoint={x:100,y:1300,label:'Job target',kind:'mission'};
  const leg=h.api.resortGuidanceLeg();
  assert.equal(leg.kind,'goal');assert.equal(leg.to.x,100);assert.equal(leg.to.y,1300);
  s.waypoint.x=200;s.waypoint.y=1500;
  assert.equal(h.api.resortGuidanceLeg().to.x,200);
  s.waypoint=null;assert.equal(h.api.resortGuidanceLeg(),null);
});

test('uphill objectives guide to lift boarding and tunnel entry, never the transport link',()=>{
  const h=resort(),s=h.api.state;
  s.worldX=0;s.worldY=1000;s.tunnels=[];
  s.lifts=[{xBot:100,yEnd:1500,xTop:50,yStart:100,name:'Test lift'}];
  s.waypoint={x:80,y:150,label:'Summit job'};
  let leg=h.api.resortGuidanceLeg();
  assert.equal(leg.kind,'lift');assert.equal(leg.to.x,100);assert.equal(leg.to.y,1500);
  s.lifts=[];s.tunnels=[{a:{x:0,y:1100},b:{x:0,y:100},name:'Test tunnel'}];
  // The production per-frame cache is reset by render; replacing the waypoint also invalidates it.
  s.waypoint={x:80,y:150,label:'Summit job'};
  leg=h.api.resortGuidanceLeg();
  assert.equal(leg.kind,'tunnel');assert.equal(leg.to.y,1100);
  s.tunnels=[];s.waypoint={x:80,y:-1000,label:'Unreachable summit'};
  assert.equal(h.api.resortGuidanceLeg(),null);
});

test('snow dots are bounded, subdued, and suppressed during transport or other modes',()=>{
  const h=resort(),s=h.api.state;
  s.waypoint={x:s.worldX+50000,y:s.worldY+50000,label:'Distant target'};
  let dots=[];h.ctx.arc=(...args)=>dots.push(args);
  h.api.drawResortSnowGuidance(h.api.resortRenderCamera());
  assert.ok(dots.length>5 && dots.length<=100);
  assert.match(h.ctx.fillStyle,/0\.36/);
  for(const mode of ['lifting','tunnel_ride','title']) {
    dots=[];s.mode=mode;h.api.drawResortSnowGuidance(h.api.resortRenderCamera());assert.equal(dots.length,0);
  }
  s.mode='playing';s.gameMode='free';dots=[];
  h.api.drawResortSnowGuidance(h.api.resortRenderCamera());assert.equal(dots.length,0);
});

test('compact local map keeps equal axes and a spaced four-marker phone budget',()=>{
  const h=resort(),s=h.api.state;
  s.worldX=0;s.worldY=5000;
  s.waypoint={x:200,y:9000,label:'Mission',kind:'mission'};
  s.lifts=Array.from({length:20},(_,i)=>({xBot:-650+i*65,yEnd:5100+i*5,xTop:0,yStart:0,name:`Lift ${i}`}));
  s.foodZones=Array.from({length:20},(_,i)=>({x:-600+i*60,y:5250,kind:i%2?'bar':'food'}));
  const scene=h.api.compactResortRadarScene(112,112);
  assert.equal(scene.scaleX,scene.scaleY);
  assert.ok(scene.markers.length<=4);assert.ok(scene.targetMarker.offscreen);
  assert.ok(scene.markers.some(m=>m.role==='target'));
  for(const m of scene.markers) {
    assert.ok(m.x>=scene.bounds.left && m.x<=scene.bounds.right);
    assert.ok(m.y>=scene.bounds.top && m.y<=scene.bounds.bottom);
  }
  for(let i=0;i<scene.markers.length;i++)for(let j=i+1;j<scene.markers.length;j++) {
    const a=scene.markers[i],b=scene.markers[j];
    assert.ok(Math.hypot(a.x-b.x,a.y-b.y)>=14,'facility icons do not pile up');
  }
});

test('active jobs hide spare job phones and small radar matches its CSS backing size',()=>{
  const h=resort({dpr:3}),s=h.api.state;
  s.gta.activeMission={id:'fixture'};
  s.payphones=[{x:s.worldX+400,y:s.worldY+200}];
  assert.ok(!h.api.compactResortRadarScene(104,104).markers.some(m=>m.role==='job'));
  h.elements.get('miniMapWrap').clientWidth=104;h.elements.get('miniMapWrap').clientHeight=104;
  h.api.renderMiniMapHD();
  assert.equal(h.elements.get('miniMapCanvas').width,312);
  assert.equal(h.elements.get('miniMapCanvas').height,312);
});

test('detailed full map retains its complete legend rather than the compact renderer',()=>{
  const h=resort(),texts=[];h.ctx.fillText=(t)=>texts.push(String(t));
  h.api.drawResortMapToCtx(h.ctx,360,540,true);
  assert.ok(texts.some(t=>t.includes('PISTE & LIFT NETWORK')));
  assert.ok(texts.some(t=>t.includes('Lift Start') && t.includes('Lookout')));
  assert.ok(!texts.includes('NEARBY'));
});

test('all 13 Resort worlds render at slow and fast zoom without mutating gameplay state',()=>{
  const h=resort(),a=h.api;
  let count=0;
  for(const id of Object.keys(a.RESORT_CONFIGS)) {
    a.selectedResort=id;a.resetGame(true,'resort');
    const s=a.state;
    // Existing button-lift renderer creates its rider visuals on first draw.
    a.render();
    for(const speed of [0,600]) {
      s.speed=speed;s.stopped=false;
      settle(h);
      const before=JSON.stringify(s);
      a.render();assert.ok(JSON.stringify(s)===before,`${id} render is presentation only after existing lift visual initialization`);
      const scene=a.compactResortRadarScene(112,112);
      assert.ok(scene.markers.length<=4);
    }
    count++;
  }
  assert.equal(count,13);
});
