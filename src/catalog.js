'use strict';
// Sound designs as data. Each design is a small stack of layers rendered by
// synth.js. A layer is a tone (oscillator with a pitch glide), a noise burst
// (filtered), or a sequence of short notes.
const tone = (f0, f1, dur, gain, wave = 'sine', t0 = 0) =>
  ({ type: 'tone', f0, f1, dur, gain, wave, t0 });
const noise = (dur, gain, cutoff, t0 = 0, q = 0.2) =>
  ({ type: 'noise', dur, gain, cutoff, t0, q });
const seq = (notes, step, gain, wave = 'sine', t0 = 0) =>
  ({ type: 'seq', notes, step, gain, wave, t0, dur: step * notes.length + 0.25 });

const DESIGNS = [
  // Interface
  { id: 'ui-click', name: 'UI Click', cat: 'ui', tags: ['click', 'button', 'tap', 'press', 'mouse'],
    desc: 'Short dry click for buttons and list rows.', layers: [noise(0.03, 0.5, 6000), tone(1800, 900, 0.04, 0.25, 'triangle')] },
  { id: 'ui-tap', name: 'Soft Tap', cat: 'ui', tags: ['tap', 'soft', 'touch', 'gentle', 'button'],
    desc: 'Rounded soft tap for touch targets.', layers: [tone(620, 380, 0.09, 0.5, 'sine')] },
  { id: 'ui-toggle-on', name: 'Toggle On', cat: 'ui', tags: ['toggle', 'switch', 'on', 'enable', 'check'],
    desc: 'Two-step rising tick when a switch turns on.', layers: [seq([660, 990], 0.07, 0.4, 'triangle')] },
  { id: 'ui-toggle-off', name: 'Toggle Off', cat: 'ui', tags: ['toggle', 'switch', 'off', 'disable', 'uncheck'],
    desc: 'Two-step falling tick when a switch turns off.', layers: [seq([880, 560], 0.07, 0.4, 'triangle')] },
  { id: 'ui-select', name: 'Select Blip', cat: 'ui', tags: ['select', 'pick', 'choose', 'highlight', 'menu'],
    desc: 'Bright single blip for selection changes.', layers: [tone(1046, 1318, 0.11, 0.4, 'sine'), tone(2093, 2637, 0.08, 0.12, 'sine')] },
  { id: 'ui-success', name: 'Success Chime', cat: 'ui', tags: ['success', 'done', 'complete', 'confirm', 'chime', 'positive', 'saved'],
    desc: 'Warm three-note major chime for completed actions.', layers: [seq([523.25, 659.25, 783.99], 0.11, 0.42, 'sine'), tone(1046.5, 1046.5, 0.5, 0.16, 'sine', 0.22)] },
  { id: 'ui-error', name: 'Error Buzz', cat: 'ui', tags: ['error', 'fail', 'wrong', 'invalid', 'buzz', 'negative', 'denied'],
    desc: 'Low double buzz for errors and invalid input.', layers: [tone(160, 140, 0.16, 0.45, 'square'), tone(150, 130, 0.2, 0.45, 'square', 0.2)] },
  { id: 'ui-notify', name: 'Notification Ping', cat: 'ui', tags: ['notification', 'ping', 'alert', 'message', 'ding', 'bell'],
    desc: 'Clean two-tone ping that cuts through without nagging.', layers: [tone(1318, 1318, 0.35, 0.4), tone(1760, 1760, 0.3, 0.28, 'sine', 0.12)] },
  { id: 'ui-message-sent', name: 'Message Sent', cat: 'ui', tags: ['message', 'sent', 'send', 'whoosh', 'chat', 'swoosh'],
    desc: 'Quick upward swoosh for a sent message.', layers: [noise(0.22, 0.35, 2400), tone(700, 1500, 0.2, 0.18, 'sine')] },
  { id: 'ui-pop', name: 'Pop', cat: 'ui', tags: ['pop', 'bubble', 'open', 'appear', 'balloon'],
    desc: 'Round pop for things appearing on screen.', layers: [tone(300, 900, 0.09, 0.6, 'sine')] },
  { id: 'ui-swipe', name: 'Swipe', cat: 'ui', tags: ['swipe', 'slide', 'scroll', 'page', 'whoosh', 'transition'],
    desc: 'Airy swipe for page and card transitions.', layers: [noise(0.3, 0.4, 1600, 0, 0.6)] },
  { id: 'ui-tick', name: 'Tick', cat: 'ui', tags: ['tick', 'clock', 'timer', 'countdown', 'metronome'],
    desc: 'Single clock tick for timers and counters.', layers: [noise(0.02, 0.6, 5000), tone(2000, 1600, 0.03, 0.2, 'square')] },
  // Game
  { id: 'game-coin', name: 'Coin Pickup', cat: 'game', tags: ['coin', 'pickup', 'collect', 'gold', 'reward', 'points'],
    desc: 'Classic two-tone coin pickup.', layers: [seq([987.77, 1318.5], 0.08, 0.42, 'square')] },
  { id: 'game-jump', name: 'Jump', cat: 'game', tags: ['jump', 'hop', 'bounce', 'platform', 'leap'],
    desc: 'Springy upward chirp for jumping.', layers: [tone(280, 880, 0.22, 0.45, 'square')] },
  { id: 'game-laser', name: 'Laser Shot', cat: 'game', tags: ['laser', 'shoot', 'pew', 'blaster', 'zap', 'gun'],
    desc: 'Falling square-wave laser zap.', layers: [tone(1600, 180, 0.28, 0.4, 'sawtooth')] },
  { id: 'game-explosion', name: 'Explosion', cat: 'game', tags: ['explosion', 'boom', 'blast', 'bomb', 'impact'],
    desc: 'Deep noise boom with a low thump underneath.', layers: [noise(0.9, 0.8, 500), tone(110, 38, 0.8, 0.7, 'sine')] },
  { id: 'game-powerup', name: 'Power Up', cat: 'game', tags: ['powerup', 'level', 'upgrade', 'bonus', 'rise', 'win'],
    desc: 'Rising arpeggio for power-ups and level gains.', layers: [seq([392, 523.25, 659.25, 783.99, 1046.5], 0.09, 0.4, 'triangle')] },
  { id: 'game-hurt', name: 'Hurt', cat: 'game', tags: ['hurt', 'damage', 'hit', 'pain', 'lose', 'health'],
    desc: 'Short descending grunt for taking damage.', layers: [tone(420, 140, 0.25, 0.5, 'sawtooth'), noise(0.15, 0.25, 900)] },
  { id: 'game-sparkle', name: 'Sparkle', cat: 'game', tags: ['sparkle', 'magic', 'stars', 'glitter', 'twinkle', 'fairy'],
    desc: 'Random-feeling high twinkles for magic moments.', layers: [seq([1567, 2093, 2637, 3135, 2637], 0.07, 0.3, 'sine')] },
  { id: 'game-bounce', name: 'Bounce', cat: 'game', tags: ['bounce', 'ball', 'boing', 'spring', 'rubber'],
    desc: 'Elastic boing with a wobbling pitch.', layers: [tone(180, 520, 0.3, 0.5, 'sine')] },
  // Foley
  { id: 'foley-knock', name: 'Door Knock', cat: 'foley', tags: ['knock', 'door', 'wood', 'tap', 'visitor'],
    desc: 'Three hollow wooden knocks.', layers: [tone(190, 120, 0.09, 0.7, 'sine'), tone(185, 118, 0.09, 0.65, 'sine', 0.22), tone(195, 122, 0.1, 0.7, 'sine', 0.44), noise(0.04, 0.3, 1200), noise(0.04, 0.28, 1200, 0.22), noise(0.04, 0.3, 1200, 0.44)] },
  { id: 'foley-doorbell', name: 'Doorbell', cat: 'foley', tags: ['doorbell', 'bell', 'ding', 'dong', 'ring'],
    desc: 'Two-tone ding-dong doorbell.', layers: [tone(659.25, 659.25, 0.6, 0.45), tone(523.25, 523.25, 0.8, 0.45, 'sine', 0.45)] },
  { id: 'foley-typing', name: 'Keyboard Typing', cat: 'foley', tags: ['typing', 'keyboard', 'keys', 'type', 'computer'],
    desc: 'A short burst of mechanical key clicks; the seed changes the rhythm.', layers: [{ type: 'keys', count: 9, dur: 1.1, gain: 0.5, t0: 0 }] },
  { id: 'foley-shutter', name: 'Camera Shutter', cat: 'foley', tags: ['camera', 'shutter', 'photo', 'snap', 'picture'],
    desc: 'Two-part mechanical shutter clack.', layers: [noise(0.03, 0.7, 7000), noise(0.05, 0.6, 4500, 0.09), tone(2400, 1400, 0.04, 0.2, 'square', 0.09)] },
  { id: 'foley-splash', name: 'Water Splash', cat: 'foley', tags: ['splash', 'water', 'drop', 'plop', 'liquid'],
    desc: 'Plop and spray of a small splash.', layers: [tone(700, 220, 0.18, 0.45, 'sine'), noise(0.45, 0.4, 2800, 0.05, 0.4)] },
  { id: 'foley-thud', name: 'Thud', cat: 'foley', tags: ['thud', 'drop', 'heavy', 'land', 'fall', 'box'],
    desc: 'Dull heavy thud of something landing.', layers: [tone(95, 48, 0.35, 0.8, 'sine'), noise(0.12, 0.35, 400)] },
  { id: 'foley-heartbeat', name: 'Heartbeat', cat: 'foley', tags: ['heartbeat', 'heart', 'pulse', 'medical', 'life'],
    desc: 'Two soft lub-dub beats.', layers: [tone(62, 50, 0.14, 0.85, 'sine'), tone(58, 48, 0.12, 0.6, 'sine', 0.24), tone(62, 50, 0.14, 0.85, 'sine', 0.95), tone(58, 48, 0.12, 0.6, 'sine', 1.19)] },
  { id: 'foley-alarm', name: 'Alarm', cat: 'foley', tags: ['alarm', 'siren', 'warning', 'alert', 'emergency'],
    desc: 'Alternating two-tone warning alarm.', layers: [seq([880, 659.25, 880, 659.25, 880, 659.25], 0.22, 0.4, 'square')] },
  // Ambience
  { id: 'amb-rain', name: 'Rain Bed', cat: 'ambience', tags: ['rain', 'storm', 'weather', 'water', 'loop', 'background'],
    desc: 'Steady filtered-noise rain bed; loop it for ambience.', layers: [{ type: 'bed', dur: 3, gain: 0.4, cutoff: 1800, t0: 0 }] },
  { id: 'amb-wind', name: 'Wind Bed', cat: 'ambience', tags: ['wind', 'air', 'breeze', 'gust', 'loop', 'background'],
    desc: 'Slowly swelling wind bed; the seed moves the gusts.', layers: [{ type: 'bed', dur: 3, gain: 0.45, cutoff: 600, swell: true, t0: 0 }] },
  { id: 'amb-thunder', name: 'Thunder Roll', cat: 'ambience', tags: ['thunder', 'storm', 'rumble', 'lightning', 'sky'],
    desc: 'Low rolling thunder after a distant crack.', layers: [noise(0.15, 0.5, 3000), { type: 'bed', dur: 2.2, gain: 0.65, cutoff: 220, swell: true, t0: 0.1 }, tone(55, 36, 2, 0.5, 'sine', 0.1)] },
  // Chip / retro
  { id: 'chip-arp', name: 'Chip Arpeggio', cat: 'chip', tags: ['chip', 'retro', '8bit', 'arp', 'arpeggio', 'menu'],
    desc: 'Fast square-wave arpeggio for retro menus.', layers: [seq([440, 554.37, 659.25, 880, 659.25, 554.37], 0.07, 0.32, 'square')] },
  { id: 'chip-gameover', name: 'Game Over', cat: 'chip', tags: ['gameover', 'lose', 'fail', 'retro', '8bit', 'end'],
    desc: 'Descending four-note game-over sting.', layers: [seq([392, 369.99, 349.23, 311.13], 0.24, 0.4, 'triangle')] },
  { id: 'chip-sweep-up', name: 'Sweep Up', cat: 'chip', tags: ['sweep', 'rise', 'riser', 'build', 'transition', 'whoosh'],
    desc: 'Pitch sweep rising into a transition.', layers: [tone(180, 2400, 0.7, 0.35, 'sawtooth'), noise(0.7, 0.2, 3500, 0, 0.5)] },
  { id: 'chip-sweep-down', name: 'Sweep Down', cat: 'chip', tags: ['sweep', 'fall', 'drop', 'down', 'transition', 'fail'],
    desc: 'Pitch sweep falling away, for drops and exits.', layers: [tone(2200, 160, 0.7, 0.35, 'sawtooth'), noise(0.7, 0.2, 3000, 0, 0.5)] },
];

function durationOf(design) {
  return Math.max(...design.layers.map(l => (l.t0 || 0) + l.dur));
}
function byId(id) { return DESIGNS.find(d => d.id === id) || null; }
function categories() { return [...new Set(DESIGNS.map(d => d.cat))]; }
module.exports = { DESIGNS, byId, categories, durationOf };
