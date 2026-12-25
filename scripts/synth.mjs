// A small sound synthesiser that runs in Node. Every instrument is added straight into a stereo "bus".
export const SR = 44100;
const TAU = Math.PI * 2;

export const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);

const STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export function midi(name) {
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(name);
  if (!m) throw new Error(`Invalid note: ${name}`);
  return 12 * (Number(m[3]) + 1) + STEP[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
}

export function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const makeBus = (seconds) => {
  const n = Math.ceil(seconds * SR);
  return { l: new Float32Array(n), r: new Float32Array(n), n };
};

function add(bus, start, len, pan, fn) {
  const i0 = Math.max(0, Math.round(start * SR));
  const n = Math.min(Math.round(len * SR), bus.n - i0);
  const gl = Math.cos(((pan + 1) * Math.PI) / 4);
  const gr = Math.sin(((pan + 1) * Math.PI) / 4);
  for (let i = 0; i < n; i++) {
    const v = fn(i / SR, i);
    bus.l[i0 + i] += v * gl;
    bus.r[i0 + i] += v * gr;
  }
}

const gate = (t, dur, a, rel) =>
  t < a ? t / a : t < dur ? 1 : Math.max(0, 1 - (t - dur) / rel);

export const instruments = {
  piano(bus, t0, dur, m, vel, pan = 0) {
    const f = hz(m);
    const decay = 1.1 + (84 - m) * 0.035;
    const ring = Math.min(dur + 0.35, decay * 3);
    const partials = [1, 0.52, 0.28, 0.16, 0.09, 0.05, 0.03].filter((_, k) => f * (k + 1) < 15000);
    add(bus, t0, ring, pan, (t) => {
      const e = gate(t, dur, 0.003, 0.35);
      let v = 0;
      for (let k = 0; k < partials.length; k++) {
        const n = k + 1;
        const fk = f * n * Math.sqrt(1 + 0.0004 * n * n);
        v += partials[k] * Math.exp((-t * (1 + k * 0.7)) / decay) * Math.sin(TAU * fk * t);
      }
      return v * e * vel * 0.34;
    });
  },
  epiano(bus, t0, dur, m, vel, pan = 0) {
    const f = hz(m);
    add(bus, t0, dur + 0.5, pan, (t) => {
      const mod = Math.sin(TAU * f * t) * 1.1 * Math.exp(-t * 3) + Math.sin(TAU * f * 14 * t) * 0.14 * Math.exp(-t * 18);
      return Math.sin(TAU * f * t + mod) * Math.exp(-t * 0.9) * gate(t, dur, 0.004, 0.5) * (1 + 0.12 * Math.sin(TAU * 4.6 * t)) * vel * 0.3;
    });
  },
  bell(bus, t0, dur, m, vel, pan = 0) {
    const f = hz(m);
    add(bus, t0, 2.4, pan, (t) =>
      (Math.sin(TAU * f * t) * Math.exp(-t * 2.2) +
        0.45 * Math.sin(TAU * f * 2.756 * t) * Math.exp(-t * 4.5) +
        0.22 * Math.sin(TAU * f * 5.404 * t) * Math.exp(-t * 9)) *
      Math.min(1, t / 0.002) * vel * 0.26);
  },
  strings(bus, t0, dur, m, vel, pan = 0) {
    const f = hz(m);
    const ph = [0, 0, 0];
    const det = [0.9965, 1, 1.0038];
    let lp = 0;
    const cut = 1 - Math.exp((-TAU * Math.min(5200, 900 + f * 3)) / SR);
    const a = Math.min(0.09, dur * 0.3);
    add(bus, t0, dur + 0.3, pan, (t) => {
      const vib = 1 + 0.0035 * Math.sin(TAU * 5.2 * t) * Math.min(1, t * 2);
      let v = 0;
      for (let k = 0; k < 3; k++) {
        ph[k] += (f * det[k] * vib) / SR;
        ph[k] -= Math.floor(ph[k]);
        v += 2 * ph[k] - 1;
      }
      lp += cut * (v - lp);
      return lp * gate(t, dur, a, 0.3) * vel * 0.1;
    });
  },
  brass(bus, t0, dur, m, vel, pan = 0) {
    const f = hz(m);
    let ph = 0;
    let lp = 0;
    add(bus, t0, dur + 0.12, pan, (t) => {
      ph += f / SR;
      ph -= Math.floor(ph);
      const c = 1 - Math.exp((-TAU * (f * 1.5 + 2600 * Math.min(1, t / 0.07) * Math.exp(-t * 0.8))) / SR);
      lp += c * (2 * ph - 1 - lp);
      return lp * gate(t, dur, 0.025, 0.12) * vel * 0.2;
    });
  },
  pluck(bus, t0, dur, m, vel, pan = 0) {
    const f = hz(m);
    const N = Math.max(2, Math.round(SR / f));
    const buf = new Float32Array(N);
    const r = rng(m * 7919 + Math.round(t0 * 1000));
    for (let i = 0; i < N; i++) buf[i] = r() * 2 - 1;
    let p = 0;
    add(bus, t0, dur + 0.6, pan, (t) => {
      const v = buf[p];
      const q = (p + 1) % N;
      buf[p] = (v + buf[q]) * 0.498;
      p = q;
      return v * gate(t, dur, 0.001, 0.6) * vel * 0.4;
    });
  },
  bass(bus, t0, dur, m, vel) {
    const f = hz(m);
    add(bus, t0, dur + 0.06, 0, (t) =>
      Math.tanh(1.5 * (Math.sin(TAU * f * t) + 0.35 * Math.sin(TAU * 2 * f * t) * Math.exp(-t * 5))) *
      gate(t, dur, 0.006, 0.06) * vel * 0.34);
  },
  synth(bus, t0, dur, m, vel, pan = 0) {
    const f = hz(m);
    let a = 0;
    let b = 0.37;
    let lp = 0;
    let lp2 = 0;
    add(bus, t0, dur + 0.15, pan, (t) => {
      a += (f * 0.997) / SR;
      b += (f * 1.004) / SR;
      a -= Math.floor(a);
      b -= Math.floor(b);
      const c = 1 - Math.exp((-TAU * (500 + 4200 * Math.exp(-t * 7))) / SR);
      lp += c * (a + b - 1 - lp);
      lp2 += c * (lp - lp2);
      return lp2 * gate(t, dur, 0.004, 0.15) * vel * 0.36;
    });
  },
  // Distorted power chords, for rock.
  guitar(bus, t0, dur, m, vel, pan = 0) {
    const notes = [m, m + 7, m + 12].map((x) => {
      const N = Math.round(SR / hz(x));
      const buf = new Float32Array(N);
      const r = rng(x * 31 + Math.round(t0 * 997) + Math.round(pan * 50));
      for (let i = 0; i < N; i++) buf[i] = r() * 2 - 1;
      return { N, buf, p: 0 };
    });
    let lp = 0;
    let hp = 0;
    add(bus, t0, dur + 0.05, pan, (t) => {
      let v = 0;
      for (const s of notes) {
        const q = (s.p + 1) % s.N;
        const x = s.buf[s.p];
        s.buf[s.p] = (x + s.buf[q]) * 0.4995;
        s.p = q;
        v += x;
      }
      v = Math.tanh(v * 5);
      lp += 0.36 * (v - lp);
      hp += 0.012 * (lp - hp);
      return (lp - hp) * gate(t, dur, 0.002, 0.05) * vel * 0.24;
    });
  },
  lead(bus, t0, dur, m, vel, pan = 0) {
    const f = hz(m);
    let ph = 0;
    let lp = 0;
    add(bus, t0, dur + 0.12, pan, (t) => {
      ph += (f * (1 + 0.006 * Math.sin(TAU * 5.5 * t) * Math.min(1, t * 3))) / SR;
      ph -= Math.floor(ph);
      const v = Math.tanh((2 * ph - 1 + 0.5 * Math.sin(TAU * ph)) * 3);
      lp += 0.28 * (v - lp);
      return lp * gate(t, dur, 0.008, 0.12) * vel * 0.17;
    });
  },
};

export const drums = {
  kick: (bus, t0, vel = 1) =>
    add(bus, t0, 0.32, 0, (t) => Math.sin(TAU * (48 * t + 9 * (1 - Math.exp(-t * 32)))) * Math.exp(-t * 11) * vel * 0.8),
  snare(bus, t0, vel = 1) {
    const r = rng(Math.round(t0 * 4410) + 5);
    let lp = 0;
    add(bus, t0, 0.24, 0.06, (t) => {
      const x = r() * 2 - 1;
      lp += 0.2 * (x - lp);
      return ((x - lp) * 0.5 * Math.exp(-t * 19) + Math.sin(TAU * 185 * t) * 0.5 * Math.exp(-t * 26)) * vel * 0.55;
    });
  },
  hat(bus, t0, vel = 1, open = false) {
    const r = rng(Math.round(t0 * 4410) + 11);
    let a = 0;
    let b = 0;
    add(bus, t0, open ? 0.3 : 0.07, 0.28, (t) => {
      const x = r() * 2 - 1;
      const y = x - 2 * a + b;
      b = a;
      a = x;
      return y * 0.25 * Math.exp(-t * (open ? 12 : 62)) * vel * 0.32;
    });
  },
  timpani: (bus, t0, m, vel = 1) => {
    const f = hz(m);
    add(bus, t0, 1.1, 0, (t) => (Math.sin(TAU * f * t) + 0.5 * Math.sin(TAU * f * 1.5 * t)) * Math.exp(-t * 4.2) * Math.min(1, t / 0.003) * vel * 0.4);
  },
  jingle(bus, t0, vel = 1) {
    const r = rng(Math.round(t0 * 4410) + 3);
    add(bus, t0, 0.16, -0.3, (t) =>
      (Math.sin(TAU * 5200 * t) + Math.sin(TAU * 6730 * t) + Math.sin(TAU * 8110 * t) + (r() - 0.5)) * Math.exp(-t * 26) * vel * 0.05);
  },
};

export function rain(bus, vel) {
  const r = rng(143);
  let a = 0;
  let b = 0;
  let pop = 0;
  for (let i = 0; i < bus.n; i++) {
    a += 0.12 * (r() * 2 - 1 - a);
    b += 0.12 * (r() * 2 - 1 - b);
    if (r() < 0.00012) pop = (r() - 0.5) * 1.6;
    pop *= 0.93;
    bus.l[i] += (a * 0.5 + pop * 0.25) * vel;
    bus.r[i] += (b * 0.5 + pop * 0.2) * vel;
  }
}

export function reverb(bus, wet, room = 0.8) {
  if (!wet) return;
  const make = (len, fb) => ({ buf: new Float32Array(len), p: 0, fb, lp: 0 });
  for (const [ch, off] of [['l', 0], ['r', 31]]) {
    const x = bus[ch];
    const combs = [1557, 1617, 1491, 1422, 1277, 1356].map((n) => make(n + off, room));
    const passes = [225, 556, 441].map((n) => make(n + off, 0.5));
    for (let i = 0; i < bus.n; i++) {
      let s = 0;
      for (const c of combs) {
        const y = c.buf[c.p];
        c.lp = y * 0.7 + c.lp * 0.3;
        c.buf[c.p] = x[i] + c.lp * c.fb;
        c.p = (c.p + 1) % c.buf.length;
        s += y;
      }
      s /= 6;
      for (const p of passes) {
        const y = p.buf[p.p];
        p.buf[p.p] = s + y * p.fb;
        p.p = (p.p + 1) % p.buf.length;
        s = y - s;
      }
      x[i] += s * wet;
    }
  }
}

// Balances the volume by RMS so all songs sound equally loud, then softly limits the peaks.
export function master(bus, target = 0.13) {
  let sum = 0;
  for (let i = 0; i < bus.n; i++) sum += bus.l[i] ** 2 + bus.r[i] ** 2;
  const g = target / Math.sqrt(sum / (2 * bus.n) || 1);
  const fade = Math.round(1.6 * SR);
  let peak = 0;
  for (let i = 0; i < bus.n; i++) {
    const k = Math.min(1, (bus.n - i) / fade);
    bus.l[i] = Math.tanh(bus.l[i] * g) * k;
    bus.r[i] = Math.tanh(bus.r[i] * g) * k;
    peak = Math.max(peak, Math.abs(bus.l[i]), Math.abs(bus.r[i]));
  }
  return peak;
}
