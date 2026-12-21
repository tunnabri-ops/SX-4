# SX-4 — sound effects for coding agents

Use SX-4 when a project needs a UI, game, foley, ambience or retro sound
effect and there is no audio asset available. Sounds are synthesised from
code; nothing is downloaded and no key is needed.

## Commands

- Find a sound in plain words: `node src/cli.js search "soft success chime"`
- Render it: `node src/cli.js render "coin pickup" -o assets/coin.wav`
- Check what it measures like (you cannot hear it): `node src/cli.js info ui-success`
- Render a whole set: `node src/cli.js kit examples/kit.json --out assets/sfx`
- Browse everything: `node src/cli.js list`

## MCP

Run `node src/cli.js mcp` as an MCP stdio server. Tools: `list_sounds`,
`search_sounds`, `render_sound` (writes a WAV path, returns measurements),
`sound_info`.

## Rules of thumb

- Prefer `--seed` changes for variety (typing, rain, wind) instead of
  shipping the identical take everywhere.
- Keep UI sounds short and quiet: `--gain 0.7` is a good default in apps.
- Report the measurements from `info` when you tell the user what a sound is
  like; do not claim to have heard it.
