const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const worker = fs.readFileSync(require('node:path').join(__dirname,'../www/sw.js'),'utf8');
function makeWorker(scope='/skiretro91/', offline=false, status=200) {
  const handlers={}, writes=[], removed=[], waits=[];
  let answered;
  const location=new URL(`https://example.test${scope}sw.js`);
  const sandbox={URL,Promise,self:{location,addEventListener(type,fn){handlers[type]=fn;}},
    caches:{open:async key=>({addAll:async()=>{},put:async(url)=>writes.push({key,url})}),match:async key=>({offline:key}),keys:async()=>['skiretro91-classic-tilt-3',`skiretro91:${scope}:old`,'skiretro91:/skiretro91/:resort-ux-1','skiretro91:/other/:current'],delete:async key=>removed.push(key)},
    fetch:async()=>{if(offline)throw new Error('offline');return {ok:status===200,status,clone(){return {ok:true};}};}};
  vm.runInNewContext(worker,sandbox);
  const request=async path=>{answered=undefined; const event={request:{url:`https://example.test${path}`,method:'GET',mode:'navigate'},respondWith(p){answered=p;},waitUntil(p){waits.push(p);}};handlers.fetch(event);const response=await answered;await Promise.all(waits);return response;};
  return {request,writes,removed,async activate(){handlers.activate({waitUntil(p){waits.push(p);}});await Promise.all(waits);}};
}
test('offline cache stores only the game navigation, never the QA page',async()=>{
  const w=makeWorker(); assert.equal(await w.request('/skiretro91/qa/portrait.html'),undefined); assert.equal(w.writes.length,0);
  await w.request('/skiretro91/index.html?v=current'); assert.equal(w.writes.length,1); assert.equal(w.writes[0].url,'https://example.test/skiretro91/index.html');
});
test('offline launch returns the cached game while other documents keep their own behavior',async()=>{
  const w=makeWorker('/skiretro91/',true); assert.equal((await w.request('/skiretro91/')).offline,'https://example.test/skiretro91/index.html');
  assert.equal(await w.request('/skiretro91/qa/portrait.html'),undefined);
});
test('candidate worker activation cannot remove the primary game cache',async()=>{
  const w=makeWorker('/skiretro91/qa/resort-candidate/'); await w.activate();
  assert.deepEqual(w.removed,['skiretro91:/skiretro91/qa/resort-candidate/:old']);
});
test('primary activation removes superseded legacy caches and retains unrelated scope',async()=>{
  const w=makeWorker(); await w.activate();
  assert.ok(w.removed.includes('skiretro91-classic-tilt-3')); assert.ok(w.removed.includes('skiretro91:/skiretro91/:old'));
  assert.ok(!w.removed.includes('skiretro91:/other/:current')); assert.ok(!w.removed.includes('skiretro91:/skiretro91/:resort-ux-1'));
});

test('temporary server failure keeps the already cached game playable',async()=>{
  const w=makeWorker('/skiretro91/',false,503);
  assert.equal((await w.request('/skiretro91/')).offline,'https://example.test/skiretro91/index.html');
  assert.equal(w.writes.length,0);
});
