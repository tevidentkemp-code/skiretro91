import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';

export function fingerprint(root) {
  const files = [];
  const visit = folder => {
    for (const item of fs.readdirSync(path.join(root, folder), {withFileTypes: true})) {
      if (['xcuserdata', '.DS_Store'].includes(item.name)) continue;
      const relative = `${folder}/${item.name}`;
      if (item.isDirectory()) visit(relative);
      else if (item.isFile() && !relative.endsWith('.md') && !relative.endsWith('ExportOptions.example.plist')) files.push(relative);
    }
  };
  visit('www');
  visit('ios');
  files.sort();
  const contents = files.map(file => ({file, sha256: crypto.createHash('sha256').update(fs.readFileSync(path.join(root, file))).digest('hex')}));
  const buildInputsSHA256 = crypto.createHash('sha256').update(JSON.stringify(contents)).digest('hex');
  return {buildInputsSHA256, files: contents};
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  console.log(JSON.stringify(fingerprint(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')), null, 2));
}
