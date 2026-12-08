const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const root = path.resolve(__dirname, '..');

test('a candidate cannot claim submission readiness without external evidence', async () => {
  const {checkRelease} = await import('../tools/release-gate.mjs');
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'skiretro-unverified-test-'));
  try {
    for (const folder of ['www', 'ios', 'release']) fs.mkdirSync(path.join(temp, folder));
    fs.writeFileSync(path.join(temp, 'www/index.html'), '<p>unverified fixture</p>');
    fs.writeFileSync(path.join(temp, 'release/release-config.json'), '{}');
    fs.writeFileSync(path.join(temp, 'release/device-verification.json'), '{}');
    const result = checkRelease(temp);
    assert.equal(result.readyForSubmission, false);
    for (const key of ['nativeBuild', 'physicalIPhone', 'testFlight']) assert.ok(result.outstanding.some(x => x.startsWith(key)));
  } finally { fs.rmSync(temp, {recursive: true, force: true}); }
});

test('release gate rejects deleted required checks, stale native inputs and changed archive bytes', async () => {
  const {checkRelease} = await import('../tools/release-gate.mjs');
  const {fingerprint} = await import('../tools/build-fingerprint.mjs');
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'skiretro-gate-test-'));
  try {
    for (const folder of ['www', 'ios', 'release', 'evidence']) fs.mkdirSync(path.join(temp, folder));
    fs.writeFileSync(path.join(temp, 'www/index.html'), '<p>gate fixture</p>');
    fs.writeFileSync(path.join(temp, 'ios/Game.swift'), '// gate fixture only');
    fs.writeFileSync(path.join(temp, 'evidence/check.txt'), 'Fixture for testing gate mechanics; not actual device evidence.');
    fs.writeFileSync(path.join(temp, 'evidence/app.ipa'), 'Fixture, not a native binary.');
    fs.writeFileSync(path.join(temp, 'evidence/screen.png'), 'Fixture, not a screenshot.');
    const config = {bundleIdentifier: 'org.test.ski', appleDeveloperTeamId: 'TESTONLY', copyrightOwner: 'Test fixture',
      supportURL: 'https://developer.apple.com/support/', privacyPolicyURL: 'https://www.apple.com/legal/privacy/',
      rightsConfirmed: true, monetisation: 'free', territories: ['GB'], ageRatingQuestionnaireReviewed: true,
      appPrivacyAnswersReviewed: true, screenshotsCapturedFromFinalBuild: true,
      screenshots: ['evidence/screen.png'], appleSDKRequirementCheckedOnSubmissionDate: true};
    const sha = file => crypto.createHash('sha256').update(fs.readFileSync(path.join(temp, file))).digest('hex');
    const verification = {testedGameSHA256: sha('www/index.html'), testedBuildInputsSHA256: fingerprint(temp).buildInputsSHA256,
      nativeArchivePath: 'evidence/app.ipa', nativeArchiveSHA256: sha('evidence/app.ipa')};
    const keys = ['nativeBuild', 'physicalIPhone', 'renderingAndTouch', 'audioAndInterruptions', 'performanceAndBattery', 'saveAndUpgrade', 'testFlight'];
    for (const key of keys) verification[key] = {status: 'passed', evidence: 'evidence/check.txt'};
    const save = () => {
      fs.writeFileSync(path.join(temp, 'release/release-config.json'), JSON.stringify(config));
      fs.writeFileSync(path.join(temp, 'release/device-verification.json'), JSON.stringify(verification));
    };
    save();
    assert.equal(checkRelease(temp).readyForSubmission, true, 'gate mechanics accept a fully populated isolated fixture');
    delete verification.physicalIPhone;
    save();
    assert.equal(checkRelease(temp).readyForSubmission, false, 'deleting a required check cannot bypass it');
    verification.physicalIPhone = {status: 'passed', evidence: 'evidence/check.txt'};
    save();
    fs.appendFileSync(path.join(temp, 'ios/Game.swift'), '\n// changed source');
    assert.ok(checkRelease(temp).outstanding.some(x => x.includes('native source')));
    verification.testedBuildInputsSHA256 = fingerprint(temp).buildInputsSHA256;
    save();
    fs.appendFileSync(path.join(temp, 'evidence/app.ipa'), 'changed');
    assert.ok(checkRelease(temp).outstanding.some(x => x.includes('native archive differs')));
  } finally { fs.rmSync(temp, {recursive: true, force: true}); }
});
