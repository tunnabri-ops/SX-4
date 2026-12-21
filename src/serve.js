'use strict';
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { DESIGNS, byId, durationOf } = require('./catalog');
const { render, analyze } = require('./synth');
const { encodeWav } = require('./wav');
const { search } = require('./match');

function createServer() {
  const studio = fs.readFileSync(path.join(__dirname, '..', 'studio', 'index.html'), 'utf8');
  return http.createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost');
    const json = (code, obj) => {
      res.writeHead(code, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(obj));
    };
    if (url.pathname === '/' || url.pathname === '/index.html') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      return res.end(studio);
    }
    if (url.pathname === '/api/catalog') {
      const q = url.searchParams.get('q');
      const rows = q ? search(q, 12).map(h => h.design) : DESIGNS;
      return json(200, rows.map(d => ({ id: d.id, name: d.name, cat: d.cat,
        tags: d.tags, desc: d.desc, duration: +durationOf(d).toFixed(2) })));
    }
    if (url.pathname === '/api/render') {
      const design = byId(url.searchParams.get('id') || '');
      if (!design) return json(404, { error: 'unknown id' });
      const { samples, sampleRate } = render(design, {
        seed: Number(url.searchParams.get('seed')) || 1,
        pitch: Number(url.searchParams.get('pitch')) || 1,
      });
      res.writeHead(200, { 'Content-Type': 'audio/wav',
        'Content-Disposition': `inline; filename="${design.id}.wav"` });
      return res.end(encodeWav(samples, sampleRate));
    }
    if (url.pathname === '/api/info') {
      const design = byId(url.searchParams.get('id') || '');
      if (!design) return json(404, { error: 'unknown id' });
      const { samples, sampleRate } = render(design, {
        seed: Number(url.searchParams.get('seed')) || 1,
        pitch: Number(url.searchParams.get('pitch')) || 1,
      });
      return json(200, { id: design.id, ...analyze(samples, sampleRate) });
    }
    return json(404, { error: 'not found' });
  });
}
function serve(port) {
  const server = createServer();
  server.listen(port, () => console.log(`SX-4 studio at http://localhost:${port}`));
  return server;
}
module.exports = { createServer, serve };
