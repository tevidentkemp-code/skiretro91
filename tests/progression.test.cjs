const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {makeHarness} = require('./harness.cjs');
const checks=[];
function check(name, run){run(); checks.push(name); console.log('PASS '+name);}
function roundTrip(h){assert.equal(h.api.flushSessionCheckpoint('test'),true);const next=makeHarness({storage:Object.fromEntries(h.storage),seed:9876});assert.equal(next.api.resumeSavedGame(),true);return next;}
function begin(area='val_thorens'){const h=makeHarness();h.api.selectedResort=area;h.api.resetGame(true,'resort');return h;}

check('Track Target keeps checkpoint, timer, heat and current mission identity',()=>{
  const h=begin(),a=h.api;a.startGtaMission('vt_02',{skipBrief:true});a.state.gta.stepIdx=1;a.state.gta.timer=37;a.state.gta.heat=2;
  const g=a.state.gta;a.showMissionsOverlay();h.elements.get('overlayBody').querySelectorAll('.btn-accept-job').find(b=>b.getAttribute('data-mid')==='vt_02').click();
  assert.equal(a.state.gta,g);assert.equal(g.stepIdx,1);assert.equal(g.timer,37);assert.equal(g.heat,2);assert.notEqual(a.state.mode,'mission_brief');
});
check('Tourist identities and distinct counts survive cross-resort travel',()=>{
  const h=begin(),a=h.api;a.startGtaMission('vt_05',{skipBrief:true});
  for(const id of [0,1]){const e=a.state.missionEntities.find(e=>e.kind==='tourist'&&e.id===id);a.state.worldX=e.x;a.state.worldY=e.y;a.updateMission(.016);}
  assert.equal(a.state.gta.herdedCount,2);a.loadResortArea('orelle');a.loadResortArea('val_thorens');
  assert.equal(a.state.gta.herdedCount,2);assert.deepEqual(Array.from(a.state.missionEntities.filter(e=>e.kind==='tourist'),e=>e.gathered),[true,true,false,false]);
  for(const id of [0,1]){const e=a.state.missionEntities.find(e=>e.kind==='tourist'&&e.id===id);a.state.worldX=e.x;a.state.worldY=e.y;a.updateMission(.016);}
  assert.equal(a.state.gta.herdedCount,2);
});
check('Groom and party-gate identities retain completed markers across travel',()=>{
  for(const [mission,type,flag,counter]of [['vt_06','groom_mark','done','groomCount'],['vt_14','party_gate','cleared','gatesCleared']]){
    const h=begin(),a=h.api;a.startGtaMission(mission,{skipBrief:true});if(type==='party_gate'){a.state.gta.stepIdx=1;a.hydrateMissionWorldForArea('val_thorens');}
    const es=a.state.missionEntities.filter(e=>e.kind===type);es[0][flag]=true;es[1][flag]=true;a.state.gta[counter]=2;
    a.loadResortArea('orelle');a.loadResortArea('val_thorens');assert.equal(a.state.gta[counter],2);assert.equal(a.state.missionEntities.filter(e=>e.kind===type&&e[flag]).length,2);
  }
});
check('Full reset clears persistent and active equipment, pack, stamps and checkpoint',()=>{
  const h=begin(),a=h.api,p=a.loadPassport();p.alpineBank=500;p.backpack=['choco_bar','hand_warmers'];p.skiGear.waxLvl=3;p.visitedAreas.orelle=true;a.savePassport(p);a.resetGame(true,'resort');a.state.visitedAreas.orelle=true;
  a.flushSessionCheckpoint();const oldBackup=a.exportSavedProgress();a.showSettingsOverlay();h.elements.get('btnResetPassport').click();h.elements.get('btnResetPassport').click();
  assert.equal(a.state.mode,'title');assert.equal(a.state.skiGear.waxLvl,0);assert.equal(a.state.backpack.length,0);assert.deepEqual(Object.keys(a.loadPassport().visitedAreas),[]);assert.equal(a.persistenceStatus().hasCheckpoint,false);assert.equal(a.loadPassport().alpineBank,120);
  assert.equal(a.importSavedProgress(oldBackup,{onlyIfNewer:true}).ok,false);
  const fresh=makeHarness({storage:Object.fromEntries(h.storage)});assert.equal(fresh.api.state.skiGear.waxLvl,0);assert.equal(fresh.api.persistenceStatus().hasCheckpoint,false);
});
check('Denied storage boots; rejected purchases spend nothing and do not apply upgrades',()=>{
  assert.equal(makeHarness({storageReadError:true}).api.state.mode,'title');
  const h=makeHarness({storageWriteError:true,storage:{skiretro_passport_v1:JSON.stringify({alpineBank:500})}}),a=h.api;a.resetGame(true,'resort');
  for(const buy of [()=>a.buySkiGearTrack('wax'),()=>a.buyBattleGearTrack('attack'),()=>a.buyBattleMoveUnlock('edge_carve'),()=>a.buyBackpackItem('choco_bar')])assert.equal(buy().ok,false);
  assert.equal(a.loadPassport().alpineBank,500);assert.equal(a.state.skiGear.waxLvl,0);assert.equal(a.state.backpack.length,0);assert.equal(a.persistenceStatus().durable,false);assert.match(h.elements.get('saveStatus').textContent,/Save unavailable/);
  a.creditAlpineCoins(50);assert.equal(a.loadPassport().alpineBank,550);a.flushSessionCheckpoint();assert.equal(a.loadPassport().alpineBank,550);
});
check('Invalid legacy numbers and structural fields normalise to finite safe defaults',()=>{
  const h=makeHarness({storage:{skiretro_passport_v1:JSON.stringify({alpineBank:'oops',skiGear:{waxLvl:'oops'},visitedAreas:'wrong',backpack:['bad','choco_bar'],battleGear:{unlockedMoves:['bad']}}),skiretro_best:'oops',skiretro_sfx_vol:'oops'}}),p=h.api.loadPassport();
  assert.equal(p.alpineBank,120);assert.equal(p.skiGear.waxLvl,0);assert.deepEqual(Object.keys(p.visitedAreas),[]);assert.deepEqual(Array.from(p.backpack),['choco_bar']);assert.deepEqual(Array.from(p.battleGear.unlockedMoves),['pole_jab','snowspray']);
});
check('Passport reads are cached outside the frame loop',()=>{
  const h=begin(),a=h.api,reads=h.counts.reads;for(let i=0;i<300;i++){a.update(1/60);a.updateHud();}assert.equal(h.counts.reads,reads);
});
check('All 13 resort worlds survive new-process save/reload with their generated geometry',()=>{
  for(const area of Object.keys(makeHarness().api.RESORT_CONFIGS)){
    const h=begin(area),a=h.api;a.state.worldX=123;a.state.worldY=4321;a.state.resortTimeMins=703;a.state.styleScore=88;
    const original={obstacles:a.state.obstacles.length,lifts:a.state.lifts.length,trail:a.state.resortTrails[0].name,firstX:a.state.obstacles[0].x};
    const b=roundTrip(h).api;assert.equal(b.state.resortId,area);assert.equal(b.state.worldX,123);assert.equal(b.state.worldY,4321);assert.equal(b.state.resortTimeMins,703);assert.equal(b.state.styleScore,88);assert.equal(b.state.obstacles.length,original.obstacles);assert.equal(b.state.lifts.length,original.lifts);assert.equal(b.state.resortTrails[0].name,original.trail);assert.equal(b.state.obstacles[0].x,original.firstX);b.update(.016);b.render();
  }
});
check('Free Roam and Slalom save their actual generated world, not a replacement seed',()=>{
  for(const mode of ['free','slalom']){const h=makeHarness(),a=h.api;a.resetGame(true,mode);if(mode==='slalom')a.startSlalomCountdown();const gates=JSON.stringify(a.state.slalomGates),obstacles=a.state.obstacles.length;const next=roundTrip(h),b=next.api;assert.equal(b.state.gameMode,mode);assert.equal(JSON.stringify(b.state.slalomGates),gates);assert.equal(b.state.obstacles.length,obstacles);assert.match(next.elements.get('windowTitleText').textContent,mode==='slalom'?/World Cup Slalom/:/Free Roam/);assert.match(next.elements.get('statusRight').textContent,mode==='slalom'?/World Cup Slalom/:/Free Roam/);b.update(.016);b.render();}
});
check('Lift queue and lift ride keep identity links after relaunch',()=>{
  const h=begin(),a=h.api;const bz=a.state.boardZones[0];a.state.worldX=bz.x;a.state.worldY=bz.y;a.showLiftPromptOverlay(bz);h.elements.get('btnYesLift').click();
  let resumed=roundTrip(h),b=resumed.api;assert.equal(b.state.mode,'lift_queue');assert.equal(b.state.queueAnim.bz,b.state.boardZones[0]);assert.ok(b.state.lifts.includes(b.state.queueAnim.bz.lift));
  for(let i=0;i<48;i++)b.update(.05);assert.equal(b.state.mode,'lifting');resumed=roundTrip(resumed);b=resumed.api;assert.equal(b.state.mode,'lifting');assert.ok(b.state.lifts.includes(b.state.liftRide.lift));b.update(.016);b.render();
});
check('Snowcat ride and battle retain dynamic actor references and progress',()=>{
  const h=begin(),a=h.api,pb=a.state.pistebashers[0];a.enterBasherRide(pb);const b=roundTrip(h).api;assert.equal(b.state.mode,'driving_basher');assert.ok(b.state.pistebashers.includes(b.state.basherRide.pb));b.update(.016);b.render();
  const q=begin(),c=q.api;c.startPowderBattle();c.state.battle.enemyHp-=7;c.state.battle.playerHp-=3;const oldHp=c.state.battle.enemyHp;const d=roundTrip(q).api;assert.equal(d.state.mode,'battle');assert.equal(d.state.battle.enemyHp,oldHp);d.update(.016);d.render();
});
check('Mission briefing recovery preserves accepted mission progress and motion',()=>{
  const h=begin(),a=h.api;a.startGtaMission('vt_02',{skipBrief:true});a.state.speed=180;a.state.stopped=false;a.state.gta.timer=42;a.advanceMissionStep();
  const b=roundTrip(h).api;assert.equal(b.state.mode,'playing');assert.equal(b.state.gta.stepIdx,1);assert.equal(b.state.gta.timer,42);assert.equal(b.state.speed,180);
});
check('Food recovery keeps paid effects and meal limits at a safe venue exit',()=>{
  const h=begin(),a=h.api;const p=a.loadPassport();p.alpineBank=500;a.savePassport(p);const zone=a.state.foodZones[0];a.state.energy=20;a.showFoodOverlay(zone);
  const item=zone.menu.find(m=>m.kind==='food');h.elements.get(item.id).click();const money=a.loadPassport().alpineBank,energy=a.state.energy;assert.ok(money<500);
  const b=roundTrip(h).api;assert.equal(b.state.mode,'playing');assert.equal(b.state.energy,energy);assert.equal(b.loadPassport().alpineBank,money);assert.equal(b.state.mealsEaten,1);assert.equal(b.state.energyCap,88);assert.ok(b.state.foodZones.includes(b.state.mustExitFoodZone));
});
check('Menu checkpoint and relaunch retain unfinished-day telemetry',()=>{
  const h=begin(),a=h.api;a.keys.tuck=true;for(let i=0;i<300;i++)a.update(1/60);const vert=a.state.resortVertM;h.elements.get('btnMenu').click();assert.equal(a.state.mode,'title');assert.equal(a.loadPassport().careerVertM,Math.round(vert));assert.ok(h.elements.get('btnContinueSaved'));const next=makeHarness({storage:Object.fromEntries(h.storage)});assert.equal(next.api.resumeSavedGame(),true);assert.equal(next.api.state.resortVertM,vert);
});
check('Native backup imports only valid newer saves and preserves current data on rejection',()=>{
  const h=begin(),a=h.api;a.creditAlpineCoins(123);a.flushSessionCheckpoint();const text=a.exportSavedProgress();const q=makeHarness(),b=q.api;assert.equal(b.importSavedProgress(text,{onlyIfNewer:true}).ok,true);assert.equal(b.loadPassport().alpineBank,243);assert.equal(b.importSavedProgress(text,{onlyIfNewer:true}).ok,false);
  const bad=JSON.parse(text);bad.revision+=10;bad.checkpoint.graph.root={$ref:99999999};assert.equal(b.importSavedProgress(JSON.stringify(bad),{onlyIfNewer:true}).ok,false);assert.equal(b.loadPassport().alpineBank,243);
});
check('Bad current bundle recovers the previous valid atomic save',()=>{
  const h=begin(),a=h.api;a.flushSessionCheckpoint();a.creditAlpineCoins(20);a.flushSessionCheckpoint();const data=Object.fromEntries(h.storage);data.skiretro_save_v2='{bad';const q=makeHarness({storage:data});assert.equal(q.api.resumeSavedGame(),true);assert.equal(q.api.loadPassport().alpineBank,120);
});
check('Native export retains the newest coherent data when browser writes fail',()=>{
  const h=begin(),a=h.api;a.flushSessionCheckpoint();const old=JSON.parse(a.exportSavedProgress());
  h.sandbox.localStorage.setItem=()=>{throw Error('Quota exceeded');};
  const messages=[];h.sandbox.window.webkit={messageHandlers:{skiretroNative:{postMessage:m=>messages.push(m)}}};
  a.creditAlpineCoins(66);const exported=JSON.parse(a.exportSavedProgress());assert.equal(exported.passport.alpineBank,186);assert.ok(exported.revision>old.revision);assert.equal(a.persistenceStatus().durable,false);
  const posted=JSON.parse(messages.filter(m=>m.type==='saveBackup').at(-1).payload);assert.equal(posted.passport.alpineBank,exported.passport.alpineBank);
  const beforeMessages=messages.length;assert.equal(a.buySkiGearTrack('wax').ok,false);assert.equal(a.loadPassport().alpineBank,186);assert.equal(messages.length,beforeMessages);assert.equal(a.state.skiGear.waxLvl,0);
});
check('Venue walks, bar activities, tunnels and lookouts retain activity identity',()=>{
  const h=begin(),a=h.api,zone=a.state.foodZones[0],points=a.venuePoints(zone);a.startVenueWalk(zone,points.dance.x,points.dance.y,'bar_activity',{activityKind:'dance'});
  let next=roundTrip(h),b=next.api;assert.equal(b.state.mode,'venue_walk');assert.ok(b.state.foodZones.includes(b.state.venueWalk.zone));
  for(let i=0;i<50&&b.state.mode==='venue_walk';i++)b.update(.05);assert.equal(b.state.mode,'bar_activity');next=roundTrip(next);b=next.api;assert.ok(b.state.foodZones.includes(b.state.barActivity.zone));b.update(.016);b.render();
  const k=begin('kaprun'),c=k.api,tun=c.state.tunnels[0];c.startTunnelTraverse(tun,tun.a,tun.b,true);const d=roundTrip(k).api;assert.equal(d.state.mode,'tunnel_ride');assert.ok(d.state.tunnels.includes(d.state.tunnelRide.tunnel));d.update(.016);d.render();
  const l=begin('kaprun'),e=l.api;e.enterLookoutWalk(e.state.lookouts[0]);const f=roundTrip(l).api;assert.equal(f.state.mode,'lookout_walk');assert.ok(f.state.lookouts.includes(f.state.lookoutWalk.lookout));f.update(.016);f.render();
});
check('Completed mission and end-of-day reload do not pay rewards again',()=>{
  const h=begin(),a=h.api;a.startGtaMission('vt_02',{skipBrief:true});a.completeCurrentMission();const bank=a.loadPassport().alpineBank;const b=roundTrip(h).api;assert.equal(b.loadPassport().alpineBank,bank);assert.equal(b.state.gta.activeMission,null);assert.equal(b.loadPassport().missionsCompleted.vt_02,true);
  const q=begin(),c=q.api;c.state.mode='day_end';c.state.styleScore=200;c.showDayEndOverlay();const total=c.loadPassport().alpineBank,days=c.loadPassport().daysCompleted;const d=roundTrip(q).api;assert.equal(d.loadPassport().alpineBank,total);assert.equal(d.loadPassport().daysCompleted,days);
});
check('A future schema is protected from autosave, export and older backup import until explicit reset',()=>{
  const original=begin();original.api.flushSessionCheckpoint();const old=original.api.exportSavedProgress();const future=JSON.parse(old);future.version=3;future.revision+=9;future.passport.alpineBank=991;const text=JSON.stringify(future);
  const h=makeHarness({storage:{skiretro_save_v2:text,skiretro_save_v2_backup:old}}),a=h.api;assert.equal(a.loadPassport().alpineBank,991);a.resetGame(true,'resort');assert.equal(a.flushSessionCheckpoint(),false);assert.equal(h.storage.get('skiretro_save_v2'),text);assert.equal(a.exportSavedProgress(),text);assert.equal(a.importSavedProgress(old,{onlyIfNewer:true}).ok,false);assert.match(a.persistenceStatus().error,/protected/);
  assert.equal(a.resetSavedProgress(),true);assert.equal(a.loadPassport().alpineBank,120);assert.equal(a.persistenceStatus().hasCheckpoint,false);assert.equal(JSON.parse(h.storage.get('skiretro_save_v2')).revision,future.revision+1);
});
check('A parse-valid broken graph recovers a matching prior passport/run and retains damaged bytes',()=>{
  const h=begin(),a=h.api;a.flushSessionCheckpoint();a.creditAlpineCoins(20);a.flushSessionCheckpoint();const data=Object.fromEntries(h.storage),bad=JSON.parse(data.skiretro_save_v2);bad.checkpoint.graph.root={$ref:99999999};const badText=JSON.stringify(bad);data.skiretro_save_v2=badText;
  const q=makeHarness({storage:data}),b=q.api;assert.equal(b.resumeSavedGame(),true);assert.equal(b.loadPassport().alpineBank,120);assert.equal(q.storage.get('skiretro_save_v2_recovery'),badText);assert.match(b.persistenceStatus().recovery,/previous complete save/);b.flushSessionCheckpoint();assert.ok(JSON.parse(q.storage.get('skiretro_save_v2')).revision>bad.revision);assert.match(q.elements.get('saveStatus').textContent,/damaged latest save/);
});
check('Native recovery assessment requires a fully valid fresh primary and protects future formats',()=>{
  const h=begin(),a=h.api;a.flushSessionCheckpoint();h.elements.get('btnMenu').click();const prepared=a.exportSavedProgress({flush:false}),revision=a.persistenceStatus().revision;assert.equal(a.exportSavedProgress({flush:false}),prepared);assert.equal(a.persistenceStatus().revision,revision);
  assert.equal(a.assessNativeBackup('{bad').canRecoverFromPrimary,true);assert.equal(a.assessNativeBackup('{bad').primaryLoaded,true);assert.equal(a.assessNativeBackup(null,{backupInvalid:true}).canRecoverFromPrimary,true);
  const future=JSON.parse(prepared);future.version=3;const unsupported=a.assessNativeBackup(JSON.stringify(future));assert.equal(unsupported.classification,'unsupported');assert.equal(unsupported.canRecoverFromPrimary,false);
  const broken=JSON.parse(prepared);broken.checkpoint.graph.root={$ref:9999999};h.storage.set('skiretro_save_v2',JSON.stringify(broken));assert.equal(a.assessNativeBackup('{bad').primaryValid,false);assert.equal(a.assessNativeBackup('{bad').canRecoverFromPrimary,false);
  assert.equal(makeHarness().api.assessNativeBackup('{bad').canRecoverFromPrimary,false);
});
console.log(`\n${checks.length} progression/save regression groups passed.`);
