'use strict';
// Minimal MCP stdio server (newline-delimited JSON-RPC), zero dependencies.
// Lets a coding agent that cannot hear ask for a sound in words, render it,
// and get back measurements it can reason about.
const fs = require('node:fs');
const { DESIGNS, byId } = require('./catalog');
const { render, analyze } = require('./synth');
const { encodeWav } = require('./wav');
const { search, best } = require('./match');

const TOOLS = [
  { name: 'list_sounds', description: 'List every sound design with id, category and description.',
    inputSchema: { type: 'object', properties: { category: { type: 'string' } } } },
  { name: 'search_sounds', description: 'Find designs matching plain words, e.g. "soft success chime".',
    inputSchema: { type: 'object', properties: { query: { type: 'string' } }, required: ['query'] } },
  { name: 'render_sound', description: 'Render a design (id or plain words) to a WAV file path. Returns measurements.',
    inputSchema: { type: 'object', properties: {
      sound: { type: 'string' }, path: { type: 'string' },
      seed: { type: 'number' }, pitch: { type: 'number' } }, required: ['sound', 'path'] } },
  { name: 'sound_info', description: 'Render in memory and return duration, peak, RMS and dominant frequency.',
    inputSchema: { type: 'object', properties: {
      sound: { type: 'string' }, seed: { type: 'number' }, pitch: { type: 'number' } },
      required: ['sound'] } },
];
function callTool(name, args = {}) {
  if (name === 'list_sounds') {
    return DESIGNS.filter(d => !args.category || d.cat === args.category)
      .map(d => ({ id: d.id, name: d.name, category: d.cat, description: d.desc, tags: d.tags }));
  }
  if (name === 'search_sounds') {
    return search(args.query || '', 5).map(h =>
      ({ id: h.design.id, name: h.design.name, score: h.score, description: h.design.desc }));
  }
  if (name === 'render_sound' || name === 'sound_info') {
    const design = byId(args.sound) || best(args.sound || '');
    if (!design) throw new Error(`no design matches "${args.sound}"`);
    const { samples, sampleRate } = render(design,
      { seed: args.seed || 1, pitch: args.pitch || 1 });
    const stats = analyze(samples, sampleRate);
    if (name === 'sound_info') return { id: design.id, name: design.name, ...stats };
    fs.writeFileSync(args.path, encodeWav(samples, sampleRate));
    return { id: design.id, name: design.name, path: args.path, ...stats };
  }
  throw new Error(`unknown tool ${name}`);
}
function handle(msg) {
  if (msg.method === 'initialize') {
    return { protocolVersion: '2024-11-05', capabilities: { tools: {} },
      serverInfo: { name: 'sx-4', version: '1.0.0' } };
  }
  if (msg.method === 'tools/list') return { tools: TOOLS };
  if (msg.method === 'tools/call') {
    const result = callTool(msg.params.name, msg.params.arguments);
    return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] };
  }
  if (msg.method === 'ping') return {};
  throw new Error(`unknown method ${msg.method}`);
}
function run() {
  let buffer = '';
  process.stdin.setEncoding('utf8');
  process.stdin.on('data', chunk => {
    buffer += chunk;
    let idx;
    while ((idx = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, idx).trim();
      buffer = buffer.slice(idx + 1);
      if (!line) continue;
      let msg;
      try { msg = JSON.parse(line); } catch { continue; }
      if (msg.id == null) continue; // notification
      try {
        process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id: msg.id, result: handle(msg) }) + '\n');
      } catch (err) {
        process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id: msg.id,
          error: { code: -32000, message: String(err.message || err) } }) + '\n');
      }
    }
  });
}
module.exports = { run, handle, callTool, TOOLS };
