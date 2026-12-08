// Exact raster export of the game's existing mountain icon. No new artwork.
// The committed PNGs are ready to build; regeneration requires @napi-rs/canvas.
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const {createCanvas, loadImage} = require(process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES
  ? path.join(process.env.CODEX_PRIMARY_RUNTIME_NODE_MODULES, '@napi-rs/canvas')
  : '@napi-rs/canvas');
const root = path.resolve(__dirname, '..');

// Encode opaque RGB PNGs. A fully opaque RGBA image still carries an alpha
// channel, which is unsuitable for the App Store's marketing icon asset.
function opaquePNG(canvas) {
  const width = canvas.width, height = canvas.height;
  const rgba = canvas.getContext('2d').getImageData(0, 0, width, height).data;
  const raw = Buffer.alloc((width * 3 + 1) * height);
  for (let y = 0; y < height; y++) {
    let target = y * (width * 3 + 1) + 1;
    for (let x = 0; x < width; x++) {
      const source = (y * width + x) * 4;
      if (rgba[source + 3] !== 255) throw new Error('Icon must be opaque.');
      raw[target++] = rgba[source]; raw[target++] = rgba[source + 1]; raw[target++] = rgba[source + 2];
    }
  }
  const crc = data => {
    let value = 0xffffffff;
    for (const byte of data) {
      value ^= byte;
      for (let bit = 0; bit < 8; bit++) value = (value >>> 1) ^ (0xedb88320 & -(value & 1));
    }
    return (value ^ 0xffffffff) >>> 0;
  };
  const chunk = (type, data) => {
    const name = Buffer.from(type), size = Buffer.alloc(4), check = Buffer.alloc(4);
    size.writeUInt32BE(data.length); check.writeUInt32BE(crc(Buffer.concat([name, data])));
    return Buffer.concat([size, name, data, check]);
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0); header.writeUInt32BE(height, 4); header[8] = 8; header[9] = 2;
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]), chunk('IHDR', header),
    chunk('IDAT', zlib.deflateSync(raw, {level: 9})), chunk('IEND', Buffer.alloc(0))]);
}
(async () => {
  const html = fs.readFileSync(path.join(root, 'www/index.html'), 'utf8');
  const encoded = html.match(/rel="icon"[^>]+href="data:image\/svg\+xml,([^\"]+)"/)[1];
  const svg = decodeURIComponent(encoded);
  const original = await loadImage(Buffer.from(svg));
  const folder = path.join(root, 'ios/SkiRetro/Assets.xcassets/AppIcon.appiconset');
  fs.mkdirSync(folder, {recursive: true});
  fs.mkdirSync(path.join(root, 'www/icons'), {recursive: true});
  for (const pixels of [40, 58, 60, 80, 87, 120, 180, 192, 512, 1024]) {
    const canvas = createCanvas(pixels, pixels);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#008080';
    ctx.fillRect(0, 0, pixels, pixels);
    ctx.drawImage(original, 0, 0, pixels, pixels);
    const png = opaquePNG(canvas);
    if (![192, 512].includes(pixels)) fs.writeFileSync(path.join(folder, `Icon-${pixels}.png`), png);
    if ([192, 512].includes(pixels)) fs.writeFileSync(path.join(root, `www/icons/icon-${pixels}.png`), png);
  }
  const specs = [[20, 2], [20, 3], [29, 2], [29, 3], [40, 2], [40, 3], [60, 2], [60, 3]];
  const images = specs.map(([size, scale]) => ({size: `${size}x${size}`, idiom: 'iphone', filename: `Icon-${size * scale}.png`, scale: `${scale}x`}));
  images.push({size: '1024x1024', idiom: 'ios-marketing', filename: 'Icon-1024.png', scale: '1x'});
  fs.writeFileSync(path.join(folder, 'Contents.json'), JSON.stringify({images, info: {author: 'xcode', version: 1}}, null, 2) + '\n');
  console.log('Exported existing icon for iPhone and the offline web manifest.');
})().catch(e => {console.error(e); process.exitCode = 1;});
