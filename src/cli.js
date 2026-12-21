#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { DESIGNS, byId, categories, durationOf } = require('./catalog');
const { render, analyze } = require('./synth');
const { encodeWav, decodeWav } = require('./wav');
const { search, best } = require('./match');

function parseArgs(argv) {
  const out = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) { out[a.slice(2)] = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : true; }
    else if (a === '-o') out.out = argv[++i];
    else out._.push(a);
  }
  return out;
}
function resolveDesign(text) {
  return byId(text) || best(text);
}
function renderOptions(args) {
  return {
    seed: args.seed ? Number(args.seed) : 1,
    pitch: args.pitch ? Number(args.pitch) : 1,
    gain: args.gain ? Number(args.gain) : 1,
    stretch: args.stretch ? Number(args.stretch) : 1,
  };
}
const HELP = `SX-4 — sound effects from plain words, rendered in code. No audio files, no model.

Usage:
  sx4 list [--cat ui|game|foley|ambience|chip]
  sx4 search "soft success chime"
  sx4 render <id-or-words> [-o out.wav] [--seed 7] [--pitch 1.2] [--stretch 1.5] [--gain 0.8]
  sx4 info <id-or-words>            render in memory and print measurements
  sx4 analyze <file.wav>            measure an existing 16-bit WAV
  sx4 kit <kit.json> [--out dir]    render a named set + manifest.json
  sx4 serve [--port 4174]           local studio with previews and downloads
  sx4 mcp                           MCP stdio server for coding agents

Examples:
  sx4 render "coin pickup" -o coin.wav
  sx4 render ui-success --seed 3 -o saved.wav
  sx4 search "doorbell ding dong"`;

function main(argv) {
  const args = parseArgs(argv);
  const cmd = args._[0];
  if (!cmd || cmd === 'help' || args.help) { console.log(HELP); return 0; }

  if (cmd === 'list') {
    const rows = DESIGNS.filter(d => !args.cat || d.cat === args.cat);
    for (const d of rows) {
      console.log(`${d.id.padEnd(18)} ${d.cat.padEnd(9)} ${durationOf(d).toFixed(2)}s  ${d.name} — ${d.desc}`);
    }
    console.log(`\n${rows.length} designs in ${categories().length} categories.`);
    return 0;
  }
  if (cmd === 'search') {
    const q = args._.slice(1).join(' ');
    if (!q) { console.error('usage: sx4 search "words"'); return 1; }
    const hits = search(q, Number(args.limit) || 5);
    if (!hits.length) { console.log('No match. Try words like: success, coin, doorbell, rain, laser.'); return 0; }
    for (const h of hits) console.log(`${h.design.id.padEnd(18)} score ${h.score}  ${h.design.name} — ${h.design.desc}`);
    return 0;
  }
  if (cmd === 'render' || cmd === 'info') {
    const q = args._.slice(1).join(' ');
    if (!q) { console.error(`usage: sx4 ${cmd} <id-or-words>`); return 1; }
    const design = resolveDesign(q);
    if (!design) { console.error(`No design matches "${q}". Run: sx4 list`); return 1; }
    const opts = renderOptions(args);
    const { samples, sampleRate } = render(design, opts);
    const stats = analyze(samples, sampleRate);
    if (cmd === 'info') {
      console.log(JSON.stringify({ id: design.id, name: design.name, category: design.cat,
        description: design.desc, seed: opts.seed, pitch: opts.pitch, ...stats }, null, 2));
      return 0;
    }
    const outFile = args.out || `${design.id}.wav`;
    fs.writeFileSync(outFile, encodeWav(samples, sampleRate));
    console.log(`${design.id} (${design.name}) -> ${outFile}  ${stats.durationSec}s  peak ${stats.peak}  dominant ${stats.dominantHz} Hz`);
    return 0;
  }
  if (cmd === 'analyze') {
    const file = args._[1];
    if (!file) { console.error('usage: sx4 analyze <file.wav>'); return 1; }
    const { samples, sampleRate, channels } = decodeWav(fs.readFileSync(file));
    console.log(JSON.stringify({ file, sampleRate, channels, ...analyze(samples, sampleRate) }, null, 2));
    return 0;
  }
  if (cmd === 'kit') {
    const file = args._[1];
    if (!file) { console.error('usage: sx4 kit <kit.json> [--out dir]'); return 1; }
    const spec = JSON.parse(fs.readFileSync(file, 'utf8'));
    const outDir = args.out || spec.out || 'sx4-kit';
    fs.mkdirSync(outDir, { recursive: true });
    const manifest = { name: spec.name || path.basename(file, '.json'), sounds: [] };
    for (const entry of spec.sounds || []) {
      const design = resolveDesign(entry.sound || entry.id || '');
      if (!design) { console.error(`kit: no design matches "${entry.sound}"`); return 1; }
      const name = (entry.name || design.id).replace(/[^a-z0-9-_]/gi, '-');
      const opts = { seed: entry.seed || 1, pitch: entry.pitch || 1,
        gain: entry.gain == null ? 1 : entry.gain, stretch: entry.stretch || 1 };
      const { samples, sampleRate } = render(design, opts);
      fs.writeFileSync(path.join(outDir, `${name}.wav`), encodeWav(samples, sampleRate));
      manifest.sounds.push({ name, file: `${name}.wav`, design: design.id, ...opts, ...analyze(samples, sampleRate) });
      console.log(`${name}.wav  (${design.id})`);
    }
    fs.writeFileSync(path.join(outDir, 'manifest.json'), JSON.stringify(manifest, null, 2));
    console.log(`manifest.json written to ${outDir} (${manifest.sounds.length} sounds)`);
    return 0;
  }
  if (cmd === 'serve') { require('./serve').serve(Number(args.port) || 4174); return 0; }
  if (cmd === 'mcp') { require('./mcp').run(); return 0; }
  console.error(`Unknown command "${cmd}".\n\n${HELP}`);
  return 1;
}
if (require.main === module) process.exitCode = main(process.argv.slice(2));
module.exports = { main, parseArgs, resolveDesign };
