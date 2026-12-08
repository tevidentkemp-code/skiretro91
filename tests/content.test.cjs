const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {makeHarness, SOURCE} = require('./harness.cjs');
const {hash, contentSnapshot} = require('../tools/content-invariants.cjs');
const root = path.resolve(__dirname, '..');
const baseline = fs.readFileSync(path.join(root, 'baseline/RetroSki91.original.html'), 'utf8');
const source = fs.readFileSync(SOURCE, 'utf8');
const expected = JSON.parse(fs.readFileSync(path.join(root, 'docs/CONTENT_BASELINE.json'), 'utf8'));

test('the preserved original matches the uploaded SHA-256', () => {
  assert.equal(hash(baseline), 'e6f990591602d56bc6a97657ef18bc04a97f3f8b7af59bf807bd86438579772f');
});

test('original maps, missions, music, sprite definitions, equipment costs and numeric tuning remain unchanged', () => {
  assert.deepEqual(contentSnapshot(source), expected.declarations);
});

for (const choice of ['free', 'slalom', 'val_thorens', 'orelle', 'les_menuires', 'st_anton', 'st_christoph', 'lech',
  'steamboat_springs', 'morningside', 'howelsen', 'zell_am_see', 'schuttdorf', 'viehhofen', 'kaprun']) {
  test(`${choice}: generated world updates and renders without invalid player state`, () => {
    const h = makeHarness({seed: 13579});
    const api = h.api;
    if (['free', 'slalom'].includes(choice)) api.resetGame(true, choice);
    else {
      assert.ok(api.RESORT_CONFIGS[choice], `Missing resort ${choice}`);
      api.selectedResort = choice;
      api.resetGame(true, 'resort');
    }
    const s = api.state;
    for (let step = 0; step < 360; step++) {
      api.update(1 / 60);
      if (step % 60 === 0) api.render();
      assert.ok(Number.isFinite(s.worldX) && Number.isFinite(s.worldY) && Number.isFinite(s.speed));
    }
    assert.equal(api.state, s);
    assert.ok(s.obstacles.length > 0, 'world must retain terrain');
  });
}
