'use strict';
// Plain-words matching: "soft success chime for a saved form" should find
// ui-success without the caller knowing any ids. Token overlap against
// name/tags/description, with a small synonym table and category hints.
const { DESIGNS } = require('./catalog');
const SYNONYMS = {
  done: ['success', 'complete'], finished: ['success', 'complete'], saved: ['success'],
  ok: ['success', 'confirm'], good: ['success', 'positive'], bad: ['error', 'negative'],
  wrong: ['error', 'invalid'], failed: ['error', 'fail'], failure: ['error', 'fail'],
  button: ['click', 'tap', 'ui'], press: ['click', 'tap'], pressed: ['click'],
  photo: ['camera', 'shutter', 'picture'], picture: ['camera', 'shutter'],
  money: ['coin', 'gold'], reward: ['coin', 'powerup'], win: ['powerup', 'success'],
  lose: ['gameover', 'hurt'], lost: ['gameover'], shoot: ['laser'], gun: ['laser'],
  boom: ['explosion'], blast: ['explosion'], rain: ['rain'], storm: ['thunder', 'rain'],
  message: ['message', 'notify'], text: ['message', 'typing'], chat: ['message'],
  bell: ['doorbell', 'notify'], ring: ['doorbell', 'alarm'], warning: ['alarm', 'error'],
  magic: ['sparkle'], stars: ['sparkle'], heart: ['heartbeat'],
  soft: ['tap', 'gentle'], gentle: ['tap', 'soft'], loud: ['alarm', 'explosion'],
  retro: ['chip', '8bit'], arcade: ['chip', 'game'], background: ['ambience', 'loop', 'bed'],
  loop: ['ambience', 'bed'], ambient: ['ambience', 'bed'],
};
const STOP = new Set(['a', 'an', 'the', 'for', 'of', 'to', 'me', 'make', 'sound', 'effect',
  'sfx', 'please', 'with', 'and', 'in', 'on', 'my', 'app', 'game', 'ui', 'short', 'little']);
function tokens(text) {
  return String(text).toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/)
    .filter(w => w && !STOP.has(w));
}
function search(query, limit = 5) {
  const words = tokens(query);
  const expanded = new Set(words);
  for (const w of words) for (const s of SYNONYMS[w] || []) expanded.add(s);
  const scored = DESIGNS.map(d => {
    let score = 0;
    const nameWords = tokens(d.name);
    for (const w of expanded) {
      if (d.tags.includes(w)) score += words.includes(w) ? 3 : 2;
      if (nameWords.includes(w)) score += 3;
      if (d.cat === w) score += 2;
      if (d.id.split('-').includes(w)) score += 3;
      if (tokens(d.desc).includes(w)) score += 1;
    }
    const direct = words.filter(w => d.tags.includes(w) || nameWords.includes(w)).length;
    if (direct > 1) score += (direct - 1) * 6; // several of the caller's own words agreeing wins
    if (String(query).toLowerCase().includes(d.id)) score += 10;
    return { design: d, score };
  }).filter(r => r.score > 0).sort((a, b) => b.score - a.score || a.design.id.localeCompare(b.design.id));
  return scored.slice(0, limit);
}
function best(query) {
  const r = search(query, 1);
  return r.length ? r[0].design : null;
}
module.exports = { search, best, tokens };
