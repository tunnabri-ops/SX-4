'use strict';
// 16-bit PCM mono WAV encode/decode, no dependencies.
function encodeWav(samples, sampleRate) {
  const buf = Buffer.alloc(44 + samples.length * 2);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + samples.length * 2, 4);
  buf.write('WAVE', 8); buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(sampleRate, 24); buf.writeUInt32LE(sampleRate * 2, 28);
  buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34);
  buf.write('data', 36); buf.writeUInt32LE(samples.length * 2, 40);
  for (let i = 0; i < samples.length; i++) {
    buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, samples[i])) * 32767), 44 + i * 2);
  }
  return buf;
}
function decodeWav(buf) {
  if (buf.length < 44 || buf.toString('ascii', 0, 4) !== 'RIFF') throw new Error('not a WAV file');
  const channels = buf.readUInt16LE(22);
  const sampleRate = buf.readUInt32LE(24);
  const bits = buf.readUInt16LE(34);
  if (bits !== 16) throw new Error('only 16-bit PCM WAV is supported');
  let offset = 36;
  while (offset + 8 <= buf.length && buf.toString('ascii', offset, offset + 4) !== 'data') {
    offset += 8 + buf.readUInt32LE(offset + 4);
  }
  const bytes = buf.readUInt32LE(offset + 4);
  const frames = Math.floor(bytes / (2 * channels));
  const samples = new Float32Array(frames);
  for (let i = 0; i < frames; i++) {
    let v = 0;
    for (let c = 0; c < channels; c++) v += buf.readInt16LE(offset + 8 + (i * channels + c) * 2);
    samples[i] = v / channels / 32768;
  }
  return { samples, sampleRate, channels };
}
module.exports = { encodeWav, decodeWav };
