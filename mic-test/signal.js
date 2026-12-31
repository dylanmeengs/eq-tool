// THROWAWAY SPIKE: the test track, and the maths that reads it back.
// Everything is defined in seconds, so it can be rebuilt at whatever sample rate the phone records at.

export const T = {
  marker1: 0.5, markerLen: 0.3,
  quiet: [1.0, 2.8],
  steady: [3.0, 9.0],
  steps: [9.5, 11.0, 12.5, 14.0], stepLen: 1.5,
  sweep: 16.0, sweepLen: 8,
  marker2: 26.0,
  end: 27.0,
};
export const STEP_DB = [-14, -20, -26, -32]; // loudness of each step, 6 dB apart
const STEADY_DB = -20;
const F0 = 20, F1 = 20000;
const db = (x) => 10 * Math.log10(Math.max(x, 1e-20));
const amp = (d) => Math.pow(10, d / 20);

function fade(i, n, sr, sec = 0.02) {
  const k = sec * sr;
  return Math.min(1, i / k, (n - 1 - i) / k);
}

export function marker(sr) {
  const n = Math.round(T.markerLen * sr), out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    out[i] = 0.5 * fade(i, n, sr) * Math.sin(2 * Math.PI * (1000 * t + (3000 / (2 * T.markerLen)) * t * t));
  }
  return out;
}

export function sweep(sr) {
  const n = Math.round(T.sweepLen * sr), out = new Float32Array(n), L = Math.log(F1 / F0);
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    out[i] = 0.35 * fade(i, n, sr) * Math.sin(2 * Math.PI * F0 * (T.sweepLen / L) * (Math.exp((t / T.sweepLen) * L) - 1));
  }
  return out;
}

function pink(n) {
  let s = 12345, b0 = 0, b1 = 0, b2 = 0, sum = 0;
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    const w = s / 2147483648 - 1;
    b0 = 0.99765 * b0 + w * 0.099046;
    b1 = 0.963 * b1 + w * 0.2965164;
    b2 = 0.57 * b2 + w * 1.0526913;
    out[i] = b0 + b1 + b2 + w * 0.1848;
    sum += out[i] * out[i];
  }
  const g = 1 / Math.sqrt(sum / n);
  for (let i = 0; i < n; i++) out[i] *= g;
  return out;
}

export function buildTrack(sr) {
  const out = new Float32Array(Math.round(T.end * sr));
  const put = (sig, at, g = 1) => {
    const o = Math.round(at * sr);
    for (let i = 0; i < sig.length; i++) out[o + i] += sig[i] * g;
  };
  const noise = (sec, d) => {
    const x = pink(Math.round(sec * sr));
    return x.map((v, i) => Math.max(-0.98, Math.min(0.98, v * amp(d))) * fade(i, x.length, sr));
  };
  put(marker(sr), T.marker1);
  put(noise(T.steady[1] - T.steady[0], STEADY_DB), T.steady[0]);
  T.steps.forEach((at, i) => put(noise(T.stepLen, STEP_DB[i]), at));
  put(sweep(sr), T.sweep);
  put(marker(sr), T.marker2);
  return out;
}

export function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const h = len >> 1, cos = new Float64Array(h), sin = new Float64Array(h);
    for (let k = 0; k < h; k++) { cos[k] = Math.cos((-2 * Math.PI * k) / len); sin[k] = Math.sin((-2 * Math.PI * k) / len); }
    for (let i = 0; i < n; i += len) for (let k = 0; k < h; k++) {
      const a = i + k, b = a + h;
      const x = re[b] * cos[k] - im[b] * sin[k], y = re[b] * sin[k] + im[b] * cos[k];
      re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y;
    }
  }
}
const pow2 = (n) => 1 << Math.ceil(Math.log2(n));

// Strength of a marker match at every position: 1 is a perfect match, near 0 is none.
function matchMarker(rec, sr) {
  const m = marker(sr), n = pow2(rec.length + m.length);
  const ar = new Float64Array(n), ai = new Float64Array(n), br = new Float64Array(n), bi = new Float64Array(n);
  ar.set(rec); br.set(m); fft(ar, ai); fft(br, bi);
  for (let i = 0; i < n; i++) {
    const r = ar[i] * br[i] + ai[i] * bi[i], q = ai[i] * br[i] - ar[i] * bi[i];
    ar[i] = r; ai[i] = -q;
  }
  fft(ar, ai);
  let em = 0; for (const v of m) em += v * v;
  const out = new Float32Array(rec.length);
  let e = 0;
  for (let i = 0; i < m.length && i < rec.length; i++) e += rec[i] * rec[i];
  for (let i = 0; i + m.length < rec.length; i++) {
    out[i] = Math.abs(ar[i] / n) / Math.sqrt(Math.max(e, 1e-9) * em);
    e += rec[i + m.length] ** 2 - rec[i] ** 2;
  }
  return out;
}

function power(x, a, b) {
  let s = 0, n = 0;
  for (let i = Math.max(0, Math.round(a)); i < Math.min(x.length, Math.round(b)); i++) { s += x[i] * x[i]; n++; }
  return n ? s / n : 0;
}

export const BANDS = [31.5, 40, 50, 63, 80, 100, 125, 160, 200, 250, 315, 400, 500, 630, 800, 1000, 1250, 1600,
  2000, 2500, 3150, 4000, 5000, 6300, 8000, 10000, 12500, 16000];

function bandEnergy(x, a, b, sr) {
  const i0 = Math.max(0, Math.round(a)), seg = x.subarray(i0, Math.round(b)), n = pow2(seg.length);
  const re = new Float64Array(n), im = new Float64Array(n);
  re.set(seg); fft(re, im);
  return BANDS.map((f) => {
    let s = 0;
    const hi = Math.min(n / 2, Math.floor((f * 2 ** (1 / 6) * n) / sr));
    for (let k = Math.ceil((f * 2 ** (-1 / 6) * n) / sr); k <= hi; k++) s += re[k] ** 2 + im[k] ** 2;
    return s / n;
  });
}

export function analyse(rec, sr) {
  const match = matchMarker(rec, sr);
  // The two markers are a known time apart, so look for the best pair rather than the best single match.
  const gap = Math.round((T.marker2 - T.marker1) * sr), slack = Math.round(0.02 * sr);
  let best = { score: 0 };
  for (let i = 0; i + gap - slack < match.length; i++) {
    if (match[i] < 0.15) continue;
    for (let j = i + gap - slack; j <= i + gap + slack && j < match.length; j++) {
      const s = Math.min(match[i], match[j]);
      if (s > best.score) best = { score: s, i, j };
    }
  }
  if (best.score < 0.2) return { ok: false, reason: 'markers', score: best.score };

  const zero = best.i - T.marker1 * sr;
  const at = (t) => zero + t * sr;
  const quiet = power(rec, at(T.quiet[0]), at(T.quiet[1]));
  const lvl = (a, b) => db(Math.max(power(rec, at(a), at(b)) - quiet, 1e-14));

  let peak = 0;
  for (let i = Math.max(0, Math.round(zero)); i < Math.min(rec.length, at(T.end)); i++) peak = Math.max(peak, Math.abs(rec[i]));

  const steady = [];
  for (let t = T.steady[0] + 0.25; t + 1 <= T.steady[1]; t += 1) steady.push(lvl(t, t + 1));
  const steps = T.steps.map((t) => lvl(t + 0.3, t + T.stepLen - 0.1));
  const stepSnr = T.steps.map((t) => db(power(rec, at(t + 0.3), at(t + T.stepLen - 0.1)) / Math.max(quiet, 1e-14)));

  const got = bandEnergy(rec, at(T.sweep), at(T.sweep + T.sweepLen + 0.5), sr);
  const ref = sweep(sr), want = bandEnergy(ref, 0, ref.length, sr);
  const q = bandEnergy(rec, at(T.quiet[0]), at(T.quiet[1]), sr);
  const scale = (T.sweepLen + 0.5) / (T.quiet[1] - T.quiet[0]);
  const raw = BANDS.map((_, i) => db(Math.max(got[i] - q[i] * scale, 1e-12) / want[i]));
  const snr = BANDS.map((_, i) => db(got[i] / Math.max(q[i] * scale, 1e-14)));
  const mids = raw.filter((_, i) => BANDS[i] >= 500 && BANDS[i] <= 2000);
  const mid = mids.reduce((a, b) => a + b, 0) / mids.length;

  return {
    ok: true, score: best.score, peak, quietDb: db(quiet), steady, steps, stepSnr,
    driftPpm: ((best.j - best.i) / gap - 1) * 1e6,
    response: raw.map((v) => v - mid), snr,
  };
}

// Plain verdicts. 'unsure' means the recording can't answer that question.
export function verdicts(r) {
  const out = {};
  const loud = r.stepSnr[0];
  const fall = r.steady[0] - r.steady[r.steady.length - 1];
  out.noise = loud < 12 ? 'unsure' : Math.abs(fall) > 2 ? 'bad' : 'good';
  // Only compare steps that stand clear of the background noise.
  const usable = r.stepSnr.filter((s) => s > 6).length;
  const errs = [];
  for (let i = 1; i < usable; i++) errs.push(Math.abs(r.steps[i - 1] - r.steps[i] - 6));
  out.gain = r.peak > 0.98 || errs.length < 2 ? 'unsure' : Math.max(...errs) > 1.5 ? 'bad' : 'good';
  const hi = BANDS.map((f, i) => [f, i]).filter(([f]) => f >= 8000 && f <= 12500).map(([, i]) => r.response[i]);
  out.treble = loud < 12 ? 'unsure' : hi.reduce((a, b) => a + b, 0) / hi.length < -25 ? 'bad' : 'good';
  return out;
}
