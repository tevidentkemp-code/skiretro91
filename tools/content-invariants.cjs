const crypto = require('node:crypto');
const hash = value => crypto.createHash('sha256').update(value).digest('hex');

// The selected declarations are content tables, numeric tuning and sprite data.
// This scanner stops at the first top-level semicolon, respecting strings/comments.
function declaration(source, name) {
  const match = new RegExp(`^  const ${name} = `, 'm').exec(source);
  if (!match) throw new Error(`Missing original content declaration ${name}`);
  const start = match.index;
  let depth = 0, quote = '', comment = '', escaped = false;
  for (let i = start; i < source.length; i++) {
    const c = source[i], next = source[i + 1];
    if (comment === '//') { if (c === '\n') comment = ''; continue; }
    if (comment === '/*') { if (c === '*' && next === '/') {comment = ''; i++;} continue; }
    if (quote) {
      if (escaped) escaped = false;
      else if (c === '\\') escaped = true;
      else if (c === quote) quote = '';
      continue;
    }
    if (c === '/' && (next === '/' || next === '*')) {comment = c + next; i++; continue;}
    if (c === '"' || c === "'" || c === '`') {quote = c; continue;}
    if ('([{'.includes(c)) depth++;
    if (')]}'.includes(c)) depth--;
    if (c === ';' && depth === 0) return source.slice(start, i + 1);
  }
  throw new Error(`Unterminated content declaration ${name}`);
}

function contentSnapshot(source) {
  const names = [...source.matchAll(/^  const (SPR_[A-Z0-9_]+|[A-Z_]+) = /gm)]
    .map(match => match[1]).filter(name =>
      /^(SPR_|RESORT_|VAL_THORENS_|ZELL_|EXPANDED_AREA_|LIFT_NAMES_|NPC_SKIER_ROWS_|NPC_SKIER_SETS|NPC_PEOPLE_SPRS|TOURIST_SPRITE_SETS|SPEC_CHEER_SETS)/.test(name) ||
      ['PALETTE', 'BAR_MUSIC_TRACKS', 'ANGLE_PROFILES', 'SKI_GEAR_COSTS', 'BACKPACK_CAPACITY',
       'BACKPACK_ITEMS', 'BATTLE_GEAR_COSTS', 'BATTLE_MOVE_CATALOG', 'ALPINE_BEASTS', 'SLALOM_HALF_W',
       'YETI_TRIGGER_M', 'PX_PER_METER', 'SINGLE_PEAK_TOP_RIDGE', 'KITZSTEINHORN_TOP_RIDGE'].includes(name));
  return Object.fromEntries(names.map(name => [name, hash(declaration(source, name))]));
}
module.exports = {hash, declaration, contentSnapshot};
