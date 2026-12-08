// Executes the actual motion-event JavaScript embedded in GameHost.swift.
// Native lifecycle/configuration checks below are source checks, not Swift execution.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const {test} = require('node:test');
const root = path.resolve(__dirname, '..');
const host = fs.readFileSync(path.join(root, 'ios/SkiRetro/GameHost.swift'), 'utf8');
const plist = fs.readFileSync(path.join(root, 'ios/SkiRetro/Info.plist'), 'utf8');
function embedded(name) {
  const match = host.match(new RegExp('private static let ' + name + ' = """\\n([\\s\\S]*?)\\n\\s*"""'));
  assert.ok(match, 'Actual native event script must exist: ' + name);
  return match[1];
}
function dispatch(script, args) {
  const events = [];
  const context = vm.createContext({
    ...args,
    Date: {now: () => 100000},
    document: {dispatchEvent: event => { events.push(event); return true; }},
    CustomEvent: class { constructor(type, options) { this.type = type; this.detail = options.detail; } }
  });
  vm.runInContext('(() => {\n' + script + '\n})()', context);
  return JSON.parse(JSON.stringify(events));
}

test('native motion event preserves downward gravity and all four screen-angle fixtures', () => {
  const s = Math.sin(Math.PI / 9), c = Math.cos(Math.PI / 9);
  const fixtures = [
    [0, s, -c], [90, -c, -s], [180, -s, c], [270, c, s]
  ];
  for (const [screenAngle, x, y] of fixtures) {
    const sample = {source: 'native', gravity: {x, y, z: 0}, timestamp: 123.456, sentAt: 100000, screenAngle};
    const events = dispatch(embedded('motionEventScript'), {sample});
    assert.deepEqual(events, [{type: 'skiretro:motion', detail: sample}]);
    const angle = screenAngle * Math.PI / 180;
    const rightBank = events[0].detail.gravity.x * Math.cos(angle) - events[0].detail.gravity.y * Math.sin(angle);
    assert.ok(Math.abs(rightBank - s) < 1e-12, '20-degree right bank must remain right in every orientation');
  }
});

test('native event dispatch drops delayed, future-dated or missing-age samples', () => {
  for (const sentAt of [99000, 100001, undefined, NaN]) {
    const sample = {source: 'native', gravity: {x: 1, y: 0, z: 0}, timestamp: 10, screenAngle: 0, sentAt};
    assert.deepEqual(dispatch(embedded('motionEventScript'), {sample}), []);
  }
  const sample = {source: 'native', gravity: {x: 0, y: -1, z: 0}, timestamp: 10, screenAngle: 0, sentAt: 99500};
  assert.equal(dispatch(embedded('motionEventScript'), {sample}).length, 1);
});

test('native status event explicitly reports starts, stops and unavailable/error fallback', () => {
  for (const status of ['started', 'stopped', 'unavailable', 'error']) {
    assert.deepEqual(dispatch(embedded('motionStatusScript'), {status}), [
      {type: 'skiretro:motionstatus', detail: {status}}
    ]);
  }
});

test('motion values cross the native bridge as data rather than executable interpolation', () => {
  const status = "'); throw new Error('injected'); //";
  assert.deepEqual(dispatch(embedded('motionStatusScript'), {status})[0].detail, {status});
  assert.match(host, /callAsyncJavaScript\(Self\.motionEventScript, arguments: \["sample": sample\]/);
  assert.match(host, /callAsyncJavaScript\(Self\.motionStatusScript, arguments: \["status": status\]/);
});

test('native configuration enables portrait without removing either landscape orientation', () => {
  const orientations = plist.match(/<key>UISupportedInterfaceOrientations<\/key><array>([\s\S]*?)<\/array>/)[1];
  assert.deepEqual([...orientations.matchAll(/<string>([^<]+)<\/string>/g)].map(x => x[1]), [
    'UIInterfaceOrientationPortrait', 'UIInterfaceOrientationLandscapeLeft', 'UIInterfaceOrientationLandscapeRight'
  ]);
  assert.match(plist, /<key>NSMotionUsageDescription<\/key><string>[^<]+steer[^<]+<\/string>/);
  assert.match(host, /bridgeVersion:2,motion:true/);
});

test('native source keeps motion opt-in, stops before lifecycle guard and limits queued samples', () => {
  const setActive = host.slice(host.indexOf('func setActive('), host.indexOf('private func sendMotionStatus'));
  assert.ok(setActive.indexOf('if !isActive { stopMotion() }') < setActive.indexOf('guard ready'));
  assert.equal((host.match(/startDeviceMotionUpdates\(/g) || []).length, 1);
  assert.match(host, /case "motionStart":\s*startMotion\(\)/);
  assert.match(host, /case "motionStop":\s*stopMotion\(\)/);
  assert.match(host, /guard ready, active else/);
  assert.match(host, /guard !motionJavaScriptInFlight else \{ return \}/);
  assert.match(host, /session == self\.motionSession else \{ return \}/);
  assert.match(host, /now - data\.timestamp < 0\.5/);
  assert.match(host, /now - lastMotionReceivedAt > 3/);
  assert.match(host, /func loadGame\(\) \{\s*stopMotion\(notify: false\)/);
});

test('native UIKit angle mapping matches WebKit rather than UIDeviceOrientation names', () => {
  const mapping = host.slice(host.indexOf('private func motionScreenAngle()'), host.indexOf('private func endBackgroundTask'));
  assert.match(mapping, /case \.landscapeLeft: return 270/);
  assert.match(mapping, /case \.landscapeRight: return 90/);
  assert.match(mapping, /case \.portraitUpsideDown: return 180/);
  assert.match(mapping, /default: return 0/);
});
