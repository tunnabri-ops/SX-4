# SX-4

**Sound effects from plain words, rendered in code.** Ask for a "soft success
chime" or a "coin pickup" and SX-4 synthesises the WAV on the spot — no audio
files in the repo, no model download, no API key, no dependencies. Built for
coding agents that cannot hear what they ship, and for the people who work
with them.

Inspired by [Leonxlnx/earshot](https://github.com/Leonxlnx/earshot). SX-4 is an
original, much smaller take on the same idea: a hand-written catalogue of
procedural designs instead of a large recorded-sound library.

## Quick start

Requires Node.js 18 or newer. There is nothing to install.

```bash
git clone https://github.com/tunnabri-ops/SX-4.git
cd SX-4

node src/cli.js list
node src/cli.js search "soft success chime"
node src/cli.js render "coin pickup" -o coin.wav
node src/cli.js render ui-success --seed 3 --pitch 1.2 -o saved.wav
node src/cli.js info "doorbell ding dong"
node src/cli.js kit examples/kit.json --out my-kit
node src/cli.js serve            # studio at http://localhost:4174
```

## What is inside

- **35 designs in 5 categories** — `ui` (click, tap, toggle, success, error,
  notify, pop, swipe...), `game` (coin, jump, laser, explosion, power-up,
  sparkle...), `foley` (knock, doorbell, typing, shutter, splash, heartbeat,
  alarm...), `ambience` (rain, wind, thunder beds) and `chip` (retro
  arpeggios, sweeps, game over). Every design is data: a small stack of tone,
  noise and note-sequence layers.
- **Plain-words search** with synonyms, so "money", "photo" and "wrong answer"
  find the coin, the shutter and the error buzz. Gibberish returns no match
  instead of a confident guess.
- **Deterministic rendering.** Same design + same seed = identical samples on
  every machine. Change `--seed` for a new take of noise-based sounds,
  `--pitch` to transpose, `--stretch` to lengthen, `--gain` for level.
  Layered designs are peak-normalised so they never clip.
- **Measurements an agent can reason about.** `info` and `analyze` report
  duration, peak, RMS, crest factor, zero-crossing rate, spectral centroid
  and dominant frequency (radix-2 FFT over the loudest window).
- **Kit builder.** Describe a named set in JSON (see `examples/kit.json`) and
  get one WAV per sound plus a `manifest.json` with measurements.
- **Studio.** `serve` opens a local page with search, category filter,
  seed/pitch controls, in-browser playback, waveform drawing and WAV
  download.
- **MCP server.** `node src/cli.js mcp` speaks newline-delimited JSON-RPC over
  stdio with four tools — `list_sounds`, `search_sounds`, `render_sound`,
  `sound_info` — so a coding agent can request a sound in words, write the
  file, and read back what it measures like. See `SKILL.md` for agent usage.

Output is 16-bit PCM mono WAV at 44.1 kHz, which every browser, game engine
and editor accepts.

## Tests

```bash
npm test   # 20 tests: catalogue, synthesis, WAV round-trip, matching,
           # CLI render/kit, MCP handshake, studio API
```

## Honest limits

- These are **synthesised** sounds. UI, game and chip effects sound right;
  foley and ambience are convincing sketches, not recordings. If you need a
  real doorbell, record a real doorbell.
- The catalogue is 35 designs, not hundreds. Adding one is a few lines of
  layer data in `src/catalog.js`.
- Search is keyword and synonym matching, not semantic understanding. It
  covers the words in the tags plus a small synonym table.
- Mono WAV only, and `analyze` reads 16-bit PCM WAV only.
- The studio was verified through its HTTP API (catalogue, WAV render, info);
  it has not been visually checked in a real browser yet.

## License

MIT — see `LICENSE`. Sounds you render with SX-4 are yours to use anywhere.
