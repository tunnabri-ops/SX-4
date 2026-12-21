'use strict';
// Deterministic procedural synthesis: same design + same seed = same samples,
// on every machine. No audio files, no model, no network.
function rng(seed) {
  let a = (seed >>> 0) || 1;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function waveValue(wave, phase) {
  const p = phase - Math.floor(phase);
  switch (wave) {
    case 'square': return p < 0.5 ? 0.7 : -0.7;
    case 'sawtooth': return 2 * p - 1;
    case 'triangle': return p < 0.5 ? 4 * p - 1 : 3 - 4 * p;
    default: return Math.sin(2 * Math.PI * p);
  }
}
// Short attack, exponential decay: how most short effects feel.
function envelope(t, dur) {
  const attack = Math.min(0.008, dur * 0.1);
  if (t < attack) return t / attack;
  return Math.exp(-3.2 * (t - attack) / Math.max(dur - attack, 1e-6));
}
function lowpass(samples, cutoff, sampleRate) {
  const dt = 1 / sampleRate;
  const rc = 1 / (2 * Math.PI * Math.max(cutoff, 20));
  const alpha = dt / (rc + dt);
  let y = 0;
  for (let i = 0; i < samples.length; i++) { y += alpha * (samples[i] - y); samples[i] = y; }
  return samples;
}

function render(design, opts = {}) {
  const sampleRate = opts.sampleRate || 44100;
  const seed = opts.seed == null ? 1 : opts.seed;
  const pitch = opts.pitch || 1;          // frequency multiplier
  const gain = opts.gain == null ? 1 : opts.gain;
  const stretch = opts.stretch || 1;      // duration multiplier
  const rand = rng(seed * 2654435761 + design.id.length * 97);
  const totalDur = Math.max(...design.layers.map(l => (l.t0 || 0) + l.dur)) * stretch + 0.05;
  const out = new Float32Array(Math.ceil(totalDur * sampleRate));

  const addTone = (f0, f1, t0, dur, g, wave) => {
    const start = Math.floor(t0 * stretch * sampleRate);
    const n = Math.floor(dur * stretch * sampleRate);
    let phase = 0;
    for (let i = 0; i < n && start + i < out.length; i++) {
      const t = i / sampleRate / stretch;
      const f = (f0 + (f1 - f0) * (i / Math.max(n, 1))) * pitch;
      phase += f / sampleRate;
      out[start + i] += waveValue(wave, phase) * g * envelope(t, dur);
    }
  };
  const addNoise = (t0, dur, g, cutoff, swell) => {
    const start = Math.floor(t0 * stretch * sampleRate);
    const n = Math.floor(dur * stretch * sampleRate);
    const buf = new Float32Array(n);
    let last = 0;
    for (let i = 0; i < n; i++) { // slightly pink noise reads less harsh
      const white = rand() * 2 - 1;
      last = 0.72 * last + 0.28 * white;
      buf[i] = last * 2.2;
    }
    lowpass(buf, cutoff * pitch, sampleRate);
    for (let i = 0; i < n && start + i < out.length; i++) {
      const t = i / sampleRate / stretch;
      const env = swell
        ? Math.sin(Math.PI * Math.min(t / dur, 1)) ** 1.5
        : envelope(t, dur);
      out[start + i] += buf[i] * g * env;
    }
  };

  for (const layer of design.layers) {
    if (layer.type === 'tone') {
      addTone(layer.f0, layer.f1, layer.t0 || 0, layer.dur, layer.gain, layer.wave);
    } else if (layer.type === 'noise') {
      addNoise(layer.t0 || 0, layer.dur, layer.gain, layer.cutoff, false);
    } else if (layer.type === 'bed') {
      addNoise(layer.t0 || 0, layer.dur, layer.gain, layer.cutoff, !!layer.swell);
    } else if (layer.type === 'seq') {
      layer.notes.forEach((f, i) =>
        addTone(f, f, (layer.t0 || 0) + i * layer.step, layer.step + 0.3, layer.gain, layer.wave));
    } else if (layer.type === 'keys') {
      let t = layer.t0 || 0;
      for (let i = 0; i < layer.count; i++) {
        addNoise(t, 0.035, layer.gain * (0.7 + rand() * 0.5), 3800 + rand() * 2200, false);
        addTone(1500 + rand() * 900, 900, t, 0.03, 0.12, 'square');
        t += layer.dur / layer.count * (0.55 + rand() * 0.9);
      }
    }
  }
  // Gentle peak normalisation so layered designs never clip, then gain.
  let peak = 0;
  for (const v of out) peak = Math.max(peak, Math.abs(v));
  const scale = (peak > 0.92 ? 0.92 / peak : 1) * gain;
  for (let i = 0; i < out.length; i++) out[i] = Math.max(-1, Math.min(1, out[i] * scale));
  return { samples: out, sampleRate, duration: out.length / sampleRate };
}

function analyze(samples, sampleRate) {
  let peak = 0, sumSq = 0, crossings = 0;
  for (let i = 0; i < samples.length; i++) {
    peak = Math.max(peak, Math.abs(samples[i]));
    sumSq += samples[i] * samples[i];
    if (i > 0 && (samples[i - 1] < 0) !== (samples[i] < 0)) crossings++;
  }
  const rms = Math.sqrt(sumSq / Math.max(samples.length, 1));
  // Spectral centroid from a radix-2 FFT over the loudest window.
  const size = 2048;
  let bestStart = 0, bestEnergy = -1;
  for (let s = 0; s + size <= samples.length; s += size) {
    let e = 0; for (let i = 0; i < size; i += 16) e += samples[s + i] ** 2;
    if (e > bestEnergy) { bestEnergy = e; bestStart = s; }
  }
  const re = new Float64Array(size), im = new Float64Array(size);
  for (let i = 0; i < size && bestStart + i < samples.length; i++) {
    re[i] = samples[bestStart + i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / size));
  }
  for (let i = 1, j = 0; i < size; i++) {
    let bit = size >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let len = 2; len <= size; len <<= 1) {
    const ang = -2 * Math.PI / len;
    for (let i = 0; i < size; i += len) {
      for (let k = 0; k < len / 2; k++) {
        const wr = Math.cos(ang * k), wi = Math.sin(ang * k);
        const ur = re[i + k], ui = im[i + k];
        const vr = re[i + k + len / 2] * wr - im[i + k + len / 2] * wi;
        const vi = re[i + k + len / 2] * wi + im[i + k + len / 2] * wr;
        re[i + k] = ur + vr; im[i + k] = ui + vi;
        re[i + k + len / 2] = ur - vr; im[i + k + len / 2] = ui - vi;
      }
    }
  }
  let weighted = 0, total = 0, domBin = 1, domMag = 0;
  for (let b = 1; b < size / 2; b++) {
    const mag = Math.hypot(re[b], im[b]);
    weighted += mag * b; total += mag;
    if (mag > domMag) { domMag = mag; domBin = b; }
  }
  const binHz = sampleRate / size;
  return {
    durationSec: +(samples.length / sampleRate).toFixed(3),
    peak: +peak.toFixed(4),
    rms: +rms.toFixed(4),
    crestDb: rms > 0 ? +(20 * Math.log10(peak / rms)).toFixed(1) : 0,
    zeroCrossingsPerSec: Math.round(crossings / (samples.length / sampleRate)),
    spectralCentroidHz: total > 0 ? Math.round(weighted / total * binHz) : 0,
    dominantHz: Math.round(domBin * binHz),
  };
}
module.exports = { render, analyze, rng };
