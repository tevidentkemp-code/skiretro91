// Portrait layout logic checks. DOM/canvas facilities are test doubles; real Safari
// rendering and touch reach still require visual/device verification.
const assert = require('node:assert/strict');
const {makeHarness} = require('./harness.cjs');
let passed = 0;
const failures = [];
function test(name, fn) {
  try { fn(); passed++; console.log(`PASS ${name}`); }
  catch (error) { failures.push(name); console.error(`FAIL ${name}: ${error.stack}`); }
}
for (const [width, height] of [[320,340],[375,450],[390,550],[391,651],[430,660]]) {
  test(`portrait sprites keep their proportions at ${width}×${height}`, () => {
    const h = makeHarness({width, height, dpr:3});
    assert.equal(h.api.viewW, 240, 'retain the original narrow-screen world width');
    const scaleX = width / h.api.viewW;
    const scaleY = height / h.api.viewH;
    assert.ok(Math.abs(scaleX / scaleY - 1) < 0.005, 'no asymmetric squeeze of skier or collision targets');
    const corner = h.api.worldToHdPoint(h.api.viewW, h.api.viewH);
    assert.ok(Math.abs(corner.x - width) < 1e-9);
    assert.ok(Math.abs(corner.y - height) < 1e-9);
    assert.equal(h.elements.get('gameCanvas').width, h.api.viewW);
    assert.equal(h.elements.get('gameCanvas').height, h.api.viewH);
  });
}
for (const [width,height] of [[780,300],[948,601],[1280,900]]) {
  test(`existing large-screen resolution remains unchanged at ${width}×${height}`, () => {
    const h=makeHarness({width,height});
    assert.equal(h.api.viewW,Math.floor(width/2));
    assert.equal(h.api.viewH,Math.max(180,Math.floor(height/2)));
  });
}
test('portrait reflow keeps the same run, position, heading and held controls', () => {
  const dimensions={width:390,height:550};
  const h=makeHarness(dimensions);
  h.api.resetGame(true,'free');
  const s=h.api.state;
  s.worldX=47;s.worldY=200;s.angle=-2;s.speed=140;h.api.keys.left=true;
  const before=JSON.stringify(s);
  dimensions.width=844;dimensions.height=300;
  h.dispatch('resize');
  assert.equal(h.api.state,s);assert.equal(JSON.stringify(s),before);assert.equal(h.api.keys.left,true);
  dimensions.width=390;dimensions.height=550;
  h.dispatch('resize');
  assert.equal(h.api.state,s);assert.equal(JSON.stringify(s),before);assert.equal(h.api.keys.left,true);
});
test('a transient zero-size viewport never corrupts canvas dimensions', () => {
  const h=makeHarness({width:375,height:500}), canvas=h.elements.get('gameCanvas');
  const before=[h.api.viewW,h.api.viewH,canvas.width,canvas.height];
  Object.defineProperty(canvas,'parentElement',{get(){return {getBoundingClientRect(){return {width:0,height:0};}};}});
  h.api.resizeCanvas();
  assert.deepEqual([h.api.viewW,h.api.viewH,canvas.width,canvas.height],before);
});
test('portrait Pack + stats expands access without restarting or pausing play', () => {
  const h=makeHarness({width:375,height:480});h.api.resetGame(true,'resort');
  const s=h.api.state;const before=JSON.stringify(s);const button=h.elements.get('btnHudDetails');
  assert.equal(button.tagName,'BUTTON');assert.equal(button.getAttribute('aria-controls'),'hudDetailRows');
  assert.equal(button.getAttribute('aria-expanded'),'false');
  button.click();
  assert.ok(h.document.body.classList.contains('hud-expanded'));
  assert.equal(button.getAttribute('aria-expanded'),'true');
  assert.equal(h.api.state,s);assert.equal(JSON.stringify(s),before);assert.equal(h.api.isGamePaused(),false);
  assert.ok(h.elements.get('backpackDock'));assert.ok(h.elements.get('hudRowMoney'));assert.ok(h.elements.get('hudWarmthWrap'));
  button.click();
  assert.equal(button.getAttribute('aria-expanded'),'false');assert.equal(h.document.body.classList.contains('hud-expanded'),false);
});
test('portrait launch has no orientation gate and retains every steering/action button', () => {
  const h=makeHarness({width:320,height:430});
  assert.equal(h.elements.get('rotatePrompt'),undefined);
  assert.equal(h.elements.get('btnDismissRotate'),undefined);
  for(const id of ['tLeft','tRight','tUp','tDown','tPlow','tJump','btnPause','btnMap','btnSettings','btnTilt','btnTiltCentre']) {
    assert.equal(h.elements.get(id)?.tagName,'BUTTON',`${id} remains an accessible button`);
  }
  assert.match(h.elements.get('overlayBody').innerHTML,/play upright/);
  assert.doesNotMatch(h.elements.get('overlayBody').innerHTML,/play sideways/);
});
console.log(JSON.stringify({suite:'portrait',passed,failed:failures.length,failures,
  limits:'Node VM checks only; no Safari layout, sensor, physical-device or native rendering claim.'}));
process.exitCode=failures.length?1:0;
