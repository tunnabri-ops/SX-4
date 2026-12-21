'use strict';
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn, execFileSync } = require('node:child_process');
const { DESIGNS, byId, categories } = require('../src/catalog');
const { render, analyze } = require('../src/synth');
const { encodeWav, decodeWav } = require('../src/wav');
const { search, best } = require('../src/match');
const { callTool, TOOLS } = require('../src/mcp');
const { createServer } = require('../src/serve');

let passed = 0;
function test(name, fn) {
  return Promise.resolve().then(fn).then(() => { passed++; console.log(`ok ${passed} - ${name}`); });
}
(async () => {
  await test('catalog has 30+ designs with unique ids', () => {
    assert.ok(DESIGNS.length >= 30);
    assert.strictEqual(new Set(DESIGNS.map(d => d.id)).size, DESIGNS.length);
  });
  await test('five categories present', () => assert.strictEqual(categories().length, 5));
  await test('every design renders audible, unclipped samples', () => {
    for (const d of DESIGNS) {
      const { samples, sampleRate } = render(d);
      const s = analyze(samples, sampleRate);
      assert.ok(s.durationSec > 0.02 && s.durationSec < 5, d.id);
      assert.ok(s.peak > 0.05 && s.peak <= 1, `${d.id} peak ${s.peak}`);
      assert.ok(s.rms > 0.001, d.id);
    }
  });
  await test('rendering is deterministic for a seed', () => {
    const a = render(byId('amb-rain'), { seed: 7 }).samples;
    const b = render(byId('amb-rain'), { seed: 7 }).samples;
    assert.deepStrictEqual([...a.slice(0, 200)], [...b.slice(0, 200)]);
  });
  await test('a different seed changes noise-based sounds', () => {
    const a = render(byId('foley-typing'), { seed: 1 }).samples;
    const b = render(byId('foley-typing'), { seed: 2 }).samples;
    assert.notDeepStrictEqual([...a.slice(0, 500)], [...b.slice(0, 500)]);
  });
  await test('pitch raises the dominant frequency', () => {
    const low = analyze(render(byId('ui-notify'), { pitch: 0.5 }).samples, 44100);
    const high = analyze(render(byId('ui-notify'), { pitch: 2 }).samples, 44100);
    assert.ok(high.dominantHz > low.dominantHz * 2.5, `${low.dominantHz} -> ${high.dominantHz}`);
  });
  await test('stretch lengthens the render', () => {
    const a = render(byId('ui-success')).duration;
    const b = render(byId('ui-success'), { stretch: 2 }).duration;
    assert.ok(b > a * 1.8);
  });
  await test('WAV encode/decode round-trips', () => {
    const { samples, sampleRate } = render(byId('game-coin'));
    const back = decodeWav(encodeWav(samples, sampleRate));
    assert.strictEqual(back.sampleRate, 44100);
    assert.strictEqual(back.samples.length, samples.length);
    assert.ok(Math.abs(back.samples[100] - samples[100]) < 0.001);
  });
  await test('decode rejects non-WAV input', () =>
    assert.throws(() => decodeWav(Buffer.from('not audio at all........'))));
  await test('plain words find the success chime', () =>
    assert.strictEqual(best('soft success chime for a saved form').id, 'ui-success'));
  await test('plain words find coin, doorbell, rain, laser', () => {
    assert.strictEqual(best('coin pickup reward').id, 'game-coin');
    assert.strictEqual(best('doorbell ding dong').id, 'foley-doorbell');
    assert.strictEqual(best('rain background loop').id, 'amb-rain');
    assert.strictEqual(best('laser shoot pew').id, 'game-laser');
  });
  await test('synonyms work: money, photo, wrong', () => {
    assert.ok(search('money').some(h => h.design.id === 'game-coin'));
    assert.ok(search('photo').some(h => h.design.id === 'foley-shutter'));
    assert.ok(search('wrong answer').some(h => h.design.id === 'ui-error'));
  });
  await test('gibberish finds nothing instead of guessing', () =>
    assert.strictEqual(best('zxqw vbnm'), null));
  await test('analyze reports sane measurements for a tone', () => {
    const s = analyze(render(byId('ui-notify')).samples, 44100);
    assert.ok(s.dominantHz > 1000 && s.dominantHz < 2000);
    assert.ok(s.spectralCentroidHz > 0 && s.crestDb > 0);
  });
  await test('CLI renders a WAV from plain words', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sx4-'));
    const out = path.join(dir, 'coin.wav');
    execFileSync('node', ['src/cli.js', 'render', 'coin pickup', '-o', out], { cwd: path.join(__dirname, '..') });
    const { samples } = decodeWav(fs.readFileSync(out));
    assert.ok(samples.length > 1000);
  });
  await test('CLI kit renders a set plus manifest', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sx4kit-'));
    execFileSync('node', ['src/cli.js', 'kit', 'examples/kit.json', '--out', dir],
      { cwd: path.join(__dirname, '..') });
    const manifest = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8'));
    assert.strictEqual(manifest.sounds.length, 6);
    for (const s of manifest.sounds) assert.ok(fs.existsSync(path.join(dir, s.file)));
  });
  await test('MCP tools list and search', () => {
    assert.strictEqual(TOOLS.length, 4);
    assert.ok(callTool('search_sounds', { query: 'success chime' })[0].id === 'ui-success');
    assert.ok(callTool('list_sounds', { category: 'ui' }).every(d => d.category === 'ui'));
  });
  await test('MCP render_sound writes a file and returns measurements', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sx4mcp-'));
    const out = path.join(dir, 'pop.wav');
    const r = callTool('render_sound', { sound: 'pop', path: out });
    assert.strictEqual(r.id, 'ui-pop');
    assert.ok(fs.statSync(out).size > 1000 && r.peak > 0);
  });
  await test('MCP stdio handshake answers initialize and tools/list', async () => {
    const proc = spawn('node', ['src/cli.js', 'mcp'], { cwd: path.join(__dirname, '..') });
    let buf = '';
    proc.stdout.on('data', d => { buf += d; });
    proc.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: {} }) + '\n');
    proc.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list' }) + '\n');
    await new Promise(r => setTimeout(r, 600));
    proc.kill();
    const lines = buf.trim().split('\n').map(l => JSON.parse(l));
    assert.strictEqual(lines[0].result.serverInfo.name, 'sx-4');
    assert.strictEqual(lines[1].result.tools.length, 4);
  });
  await test('studio server serves catalog, WAV and info', async () => {
    const server = createServer();
    await new Promise(r => server.listen(0, r));
    const base = `http://127.0.0.1:${server.address().port}`;
    try {
      const catalog = await (await fetch(`${base}/api/catalog?q=coin`)).json();
      assert.strictEqual(catalog[0].id, 'game-coin');
      const wav = Buffer.from(await (await fetch(`${base}/api/render?id=ui-pop`)).arrayBuffer());
      assert.strictEqual(wav.toString('ascii', 0, 4), 'RIFF');
      const info = await (await fetch(`${base}/api/info?id=ui-pop`)).json();
      assert.ok(info.peak > 0 && info.durationSec > 0);
      const home = await (await fetch(`${base}/`)).text();
      assert.ok(home.includes('SX-4'));
      const missing = await fetch(`${base}/api/render?id=nope`);
      assert.strictEqual(missing.status, 404);
    } finally { server.close(); }
  });
  console.log(`\n${passed}/${passed} tests passed`);
})().catch(err => { console.error(err); process.exit(1); });
