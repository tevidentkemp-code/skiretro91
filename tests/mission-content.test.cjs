const {makeHarness}=require('./harness.cjs');
const h=makeHarness();const a=h.api;
const mapData={};
for(const area of Object.keys(a.RESORT_CONFIGS)){
  a.selectedResort=area;a.resetGame(true,'resort');
  mapData[area]={venues:a.state.foodZones.map(z=>z.name),lifts:a.state.lifts.map(l=>l.name),trails:a.state.resortTrails.map(t=>t.name),portals:a.state.travelZones.map(t=>t.targetAreaId)};
}
const issues=[], types={}, missions=[];
for(const prefix of ['vt','zell'])for(let i=1;i<=20;i++)missions.push(a.findMissionById(`${prefix}_${String(i).padStart(2,'0')}`));
for(const m of missions){
  if(!m){issues.push({kind:'missingMission'});continue;}
  for(let i=0;i<m.steps.length;i++){
    const s=m.steps[i];types[s.type]=(types[s.type]||0)+1;
    const scope={mission:m.id,step:i+1,type:s.type,area:s.area};
    if(s.area&&!mapData[s.area]){issues.push({...scope,kind:'unknownArea'});continue;}
    const md=mapData[s.area];if(!md)continue;
    for(const field of ['venue','destVenue'])if(s[field]&&!md.venues.includes(s[field]))issues.push({...scope,kind:'missingVenue',field,value:s[field]});
    for(const name of s.bars||[])if(!md.venues.includes(name))issues.push({...scope,kind:'missingBar',value:name});
    if(s.liftMatch&&!md.lifts.some(v=>v.includes(s.liftMatch)))issues.push({...scope,kind:'missingLift',value:s.liftMatch});
    if(s.trailMatch&&!md.trails.some(v=>v.includes(s.trailMatch)))issues.push({...scope,kind:'missingTrail',value:s.trailMatch});
    // Check all explicit mission coordinate pairs against the real resort boundary helper.
    a.state.resortId=s.area;
    const points=[];
    for(const prefix of ['','dest','start','spawn','target']){
      const x=s[prefix?prefix+'X':'x'],y=s[prefix?prefix+'Y':'y'];
      if(Number.isFinite(x)&&Number.isFinite(y))points.push({name:prefix||'point',x,y});
    }
    for(const [ix,t]of(s.tourists||[]).entries())points.push({name:'tourist'+ix,...t});
    for(const [ix,p]of(s.pts||[]).entries())points.push({name:'groom'+ix,x:p[0],y:p[1]});
    for(const p of points){const bounds=a.resortBoundsAtY(p.y);if(p.x<bounds.minX||p.x>bounds.maxX)issues.push({...scope,kind:'outOfBoundsPoint',point:p,bounds});}
  }
}
// Every referenced travel destination must exist; report network components.
for(const [id,md]of Object.entries(mapData))for(const to of md.portals)if(!mapData[to])issues.push({kind:'unknownTravelDestination',from:id,to});
const components=[];const visited=new Set();
for(const id of Object.keys(mapData))if(!visited.has(id)){
  const queue=[id],component=[];visited.add(id);
  while(queue.length){const cur=queue.shift();component.push(cur);for(const to of mapData[cur].portals)if(!visited.has(to)){visited.add(to);queue.push(to);}}
  components.push(component);
}
require('node:assert/strict').equal(issues.length, 0, JSON.stringify(issues));
require('node:assert/strict').equal(missions.length, 40);
require('node:assert/strict').equal(Object.values(types).reduce((x,y)=>x+y,0), 76);
console.log(JSON.stringify({missions:missions.length,steps:Object.values(types).reduce((x,y)=>x+y,0),types,issues,travelComponents:components,mapCounts:Object.fromEntries(Object.entries(mapData).map(([id,md])=>[id,{venues:md.venues.length,lifts:md.lifts.length,trails:md.trails.length,portals:md.portals.length}]))},null,2));
