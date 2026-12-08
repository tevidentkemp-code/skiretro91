const fs = require('node:fs');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const files = fs.readdirSync(__dirname).filter(name => name.endsWith('.test.cjs')).sort();
if (!files.length) throw new Error('No regression tests found.');
let failed = 0;
for (const name of files) {
  console.log(`\n--- ${name} ---`);
  const result = spawnSync(process.execPath, [path.join(__dirname, name)], {stdio: 'inherit', env: process.env});
  if (result.status !== 0) failed++;
}
console.log(`\n${files.length - failed}/${files.length} regression files passed. Browser, Xcode and physical-device checks are separate.`);
process.exitCode = failed ? 1 : 0;
