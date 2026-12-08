import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {fingerprint} from './build-fingerprint.mjs';

export function checkRelease(root) {
const config = JSON.parse(fs.readFileSync(path.join(root, 'release/release-config.json'), 'utf8'));
const verification = JSON.parse(fs.readFileSync(path.join(root, 'release/device-verification.json'), 'utf8'));
const hash = crypto.createHash('sha256').update(fs.readFileSync(path.join(root, 'www/index.html'))).digest('hex');
const build = fingerprint(root);
const outstanding = [];
for (const key of ['bundleIdentifier', 'appleDeveloperTeamId', 'copyrightOwner']) {
  if (typeof config[key] !== 'string' || !config[key].trim()) outstanding.push(`Complete ${key}.`);
}
if (typeof config.bundleIdentifier !== 'string' || config.bundleIdentifier.startsWith('com.example.')) outstanding.push('Use a registered production bundle identifier.');
for (const key of ['supportURL', 'privacyPolicyURL']) {
  try {
    const url = new URL(config[key]);
    if (url.protocol !== 'https:' || /(^|\.)(example\.(com|org)|localhost|invalid|test|example)$/.test(url.hostname) ||
        /^\d+(\.\d+){3}$/.test(url.hostname)) throw new Error();
  } catch { outstanding.push(`Provide and verify the public HTTPS ${key}.`); }
}
for (const key of ['rightsConfirmed', 'ageRatingQuestionnaireReviewed', 'appPrivacyAnswersReviewed',
  'screenshotsCapturedFromFinalBuild', 'appleSDKRequirementCheckedOnSubmissionDate']) {
  if (config[key] !== true) outstanding.push(`Complete ${key}.`);
}
if (!['free', 'paid'].includes(config.monetisation)) outstanding.push('Choose free or paid for this build; ads and purchases require a separately reviewed implementation.');
if (!Array.isArray(config.territories) || !config.territories.length) outstanding.push('Choose release territories.');
const evidenceExists = relative => {
  if (typeof relative !== 'string' || !relative.trim()) return false;
  const resolved = path.resolve(root, relative);
  return resolved.startsWith(root + path.sep) && fs.existsSync(resolved) && fs.statSync(resolved).isFile();
};
if (!Array.isArray(config.screenshots) || !config.screenshots.length || !config.screenshots.every(evidenceExists)) {
  outstanding.push('Add final-build App Store screenshots and their relative paths.');
}
if (verification.testedGameSHA256 !== hash) outstanding.push('Device verification must match the exact current game SHA-256.');
if (verification.testedBuildInputsSHA256 !== build.buildInputsSHA256) outstanding.push('Device verification must match all current native source, project, game and asset inputs.');
if (!evidenceExists(verification.nativeArchivePath)) outstanding.push('Record the tested exported native archive/IPA and its SHA-256.');
else {
  const archiveHash = crypto.createHash('sha256').update(fs.readFileSync(path.resolve(root, verification.nativeArchivePath))).digest('hex');
  if (archiveHash !== verification.nativeArchiveSHA256) outstanding.push('The native archive differs from the tested SHA-256.');
}
const required = ['nativeBuild', 'physicalIPhone', 'renderingAndTouch', 'audioAndInterruptions',
  'performanceAndBattery', 'saveAndUpgrade', 'testFlight'];
for (const name of required) {
  const entry = verification[name];
  if (!entry || typeof entry !== 'object' || entry.status !== 'passed' || !evidenceExists(entry.evidence)) {
    outstanding.push(`${name}: ${entry?.detail || 'Required verification and evidence are missing.'}`);
  }
}
return {readyForSubmission: outstanding.length === 0, gameSHA256: hash, buildInputsSHA256: build.buildInputsSHA256, outstanding};
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const result = checkRelease(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'));
  console.log(JSON.stringify(result, null, 2));
  process.exitCode = result.readyForSubmission ? 0 : 2;
}
