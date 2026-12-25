// The scores of the 13 sample songs. The first seven melodies are in the public domain, the last six were written for this app.
import { midi, rng } from './synth.mjs';

// "E5 D#5:2 r" -> a note, a note twice as long, a rest. unit is the default length, in beats.
export function parse(text, unit = 1) {
  let at = 0;
  const out = [];
  for (const tok of text.trim().split(/[\s|]+/)) {
    if (!tok) continue;
    const [name, len] = tok.split(':');
    const d = (len ? Number(len) : 1) * unit;
    if (name !== 'r') out.push({ at, d, m: midi(name) });
    at += d;
  }
  out.beats = at;
  return out;
}

const QUAL = {
  '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11],
  m9: [0, 3, 7, 10, 14], 9: [0, 4, 7, 10, 14], maj9: [0, 4, 7, 11, 14], 13: [0, 4, 10, 14, 21],
};
export function chord(name, octave) {
  const [, root, q] = /^([A-G][#b]?)(.*)$/.exec(name);
  const base = midi(root + octave);
  return QUAL[q].map((x) => base + x);
}
const root = (name, octave) => midi(/^[A-G][#b]?/.exec(name)[0] + octave);

const line = (c, inst, notes, at, vel, o = {}) => {
  for (const n of notes) c.note(inst, at + n.at, n.d * (o.legato ?? 0.96), n.m + (o.up ?? 0), vel, o.pan ?? 0, o.lead);
};

export const songs = [
  {
    id: 'fur-elise', title: 'Für Elise', artist: 'Ludwig van Beethoven', genre: 'classical', album: 'pocket-classics', bpm: 72, reverb: 0.2,
    colors: ['#1f4d3a', '#f3e6c4', '#ffb000'],
    build(c) {
      const u = 0.25; // sixteenth note
      const A1 = 'E5 D#5 E5 B4 D5 C5 | A4:2 r C4 E4 A4 | B4:2 r E4 G#4 B4 | C5:2 r E4 E5 D#5 |';
      const A2 = 'E5 D#5 E5 B4 D5 C5 | A4:2 r C4 E4 A4 | B4:2 r E4 C5 B4 |';
      const B = 'A4:2 r B4 C5 D5 | E5:3 G4 F5 E5 | D5:3 F4 E5 D5 | C5:3 E4 D5 C5 | B4:2 r E4 E5 r | r E5 E6 r r D#5 | E5 r r D#5 E5 D#5 |';
      const right = parse(`E5 D#5 | ${A1} ${A2} A4:2 r:2 E5 D#5 | ${A1} ${A2} ${B} ${A1} ${A2} A4:2 r:2 E5 D#5 | ${A1} ${A2} A4:8`, u);
      const am = 'A2 E3 A3 r:3';
      const e = 'E2 E3 G#3 r:3';
      const L = `r:6 | ${am} | ${e} | ${am} | r:6 | ${am} | ${e} |`;
      const Bl = `${am} | C3 G3 C4 r:3 | G2 G3 B3 r:3 | A2 E3 A3 r:3 | E2 E3 E4 r:3 | r:6 | r:6 |`;
      const left = parse(`r:2 | ${L} ${am} | ${L} ${Bl} ${L} ${am} | ${L} A2 E3 A3 E3 A2:4`, u);
      line(c, 'piano', right, 0, 0.8, { lead: true, legato: 1.3 });
      line(c, 'piano', left, 0, 0.5, { legato: 2, pan: -0.25 });
    },
  },
  {
    id: 'canon', title: 'Canon in D', artist: 'Johann Pachelbel', genre: 'classical', album: 'pocket-classics', bpm: 76, reverb: 0.3,
    colors: ['#c8372d', '#ffe3b0', '#1b1b1f'],
    build(c) {
      const ground = parse('D3 A2 B2 F#2 G2 D2 G2 A2', 2);
      const v = [
        parse('F#5 E5 D5 C#5 B4 A4 B4 C#5', 2),
        parse('D5 F#5 A5 G5 F#5 D5 F#5 E5 D5 B4 D5 A5 G5 B5 A5 G5', 1),
        parse('A5:2 F#5 G5 A5:2 F#5 G5 A5 A4 B4 C#5 D5 E5 F#5 G5 | F#5:2 D5 E5 F#5:2 F#4 G4 A4 B4 A4 G4 A4 F#4 G4 A4 | G4:2 B4 A4 G4:2 F#4 E4 F#4 E4 D4 E4 F#4 G4 A4 B4 | G4:2 B4 A4 B4:2 C#5 D5 A4 B4 C#5 D5 E5 F#5 G5 A5', 0.25),
      ];
      const triads = ['D', 'A', 'Bm', 'F#m', 'G', 'D', 'G', 'A'];
      for (let p = 0; p < 5; p++) {
        line(c, 'strings', ground, p * 16, 0.9, { pan: -0.2, up: 12, lead: p === 0 });
        line(c, 'bass', ground, p * 16, 0.32, { legato: 0.7 });
        triads.forEach((t, i) => {
          const [a, b, d] = chord(t, 3);
          [a, d, b + 12, d].forEach((m, k) => c.note('pluck', p * 16 + i * 2 + k * 0.5, 0.5, m, 0.34, 0.35));
        });
        if (p >= 1 && p <= 3) line(c, 'strings', v[p - 1], p * 16, 0.95, { pan: 0.15, lead: true });
        if (p >= 2) line(c, 'strings', v[p - 2], p * 16, 0.62, { pan: -0.45, lead: p === 4 });
      }
      for (const m of [50, 57, 62, 66]) c.note('strings', 80, 4, m, 0.7, 0, m === 66);
    },
  },
  {
    id: 'gymnopedie', title: 'Gymnopédie No. 1', artist: 'Erik Satie', genre: 'classical', album: 'pocket-classics', bpm: 80, reverb: 0.32,
    colors: ['#dde3ea', '#24405c', '#d9482b'],
    build(c) {
      const G = ['G2', ['B3', 'D4', 'F#4']];
      const D = ['D2', ['A3', 'C#4', 'F#4']];
      const bars = [G, D, G, D, G, D, G, D, G, D, G, D, G, D, G, D, ['F#2', ['A3', 'C#4', 'F#4']], ['B1', ['A3', 'D4', 'F#4']], ['E2', ['G3', 'B3', 'E4']], ['E2', ['G3', 'B3', 'D4']], ['A2', ['G3', 'C#4', 'E4']], ['D2', ['A3', 'D4', 'F#4']]];
      bars.forEach(([low, up], i) => {
        c.note('piano', i * 3, 3, midi(low), 0.55, -0.2);
        for (const n of up) c.note('piano', i * 3 + 1, 2, midi(n), 0.3, -0.1);
      });
      const phrase = 'r F#5 A5 | G5 F#5 C#5 | B4 C#5 D5 | A4:3 |';
      line(c, 'piano', parse(`r:12 | ${phrase} F#4:12 | ${phrase} C#5:3 | F#5:3 | E4:6 | C#5 B4 A4 | D5:5`), 0, 0.78, { lead: true, legato: 1.05, pan: 0.1 });
    },
  },
  {
    id: 'ode-to-joy', title: 'Ode to Joy', artist: 'Ludwig van Beethoven', genre: 'classical', album: 'pocket-classics', bpm: 126, reverb: 0.26,
    colors: ['#f2b705', '#1d1d22', '#c8321f'],
    build(c) {
      const a = 'F#4 F#4 G4 A4 | A4 G4 F#4 E4 | D4 D4 E4 F#4 |';
      const tune = parse(`${a} F#4:1.5 E4:0.5 E4:2 | ${a} E4:1.5 D4:0.5 D4:2 | E4 E4 F#4 D4 | E4 F#4:0.5 G4:0.5 F#4 D4 | E4 F#4:0.5 G4:0.5 F#4 E4 | D4 E4 A3:2 | ${a} E4:1.5 D4:0.5 D4:2`);
      const har = 'D A D A D A D D A A A A D A D D'.split(' ');
      line(c, 'strings', tune, 0, 0.85, { lead: true });
      line(c, 'strings', tune, 0, 0.5, { up: -12, pan: -0.4 });
      line(c, 'brass', tune, 64, 0.75, { up: 12, lead: true });
      line(c, 'strings', tune, 64, 0.8, { pan: 0.35 });
      har.forEach((h, i) => {
        const [x, y, z] = chord(h, 3);
        c.note('strings', i * 4, 4, x - 12, 0.6, 0);
        for (const m of [x, y, z]) c.note('strings', 64 + i * 4, 3.9, m, 0.55, -0.3);
        c.note('bass', 64 + i * 4, 1.8, x - 12, 0.7);
        c.note('bass', 66 + i * 4, 1.8, z - 24, 0.6);
        c.drum('timpani', 64 + i * 4, x - 12, 0.7);
        if (i % 4 === 3) [2, 2.5, 3, 3.5].forEach((b) => c.drum('timpani', 64 + i * 4 + b, 45, 0.5));
      });
      for (const m of [38, 50, 57, 62, 66, 74]) c.note('brass', 128, 4, m, 0.5, 0, m === 74);
    },
  },
  {
    id: 'jingle-bells', title: 'Jingle Bells', artist: 'James Lord Pierpont', genre: 'christmas', album: 'christmas-eve', bpm: 196, reverb: 0.16,
    colors: ['#b3202a', '#ffffff', '#f7c948'],
    build(c) {
      const verse = parse('D4 B4 A4 G4 | D4:3 D4:0.5 D4:0.5 | D4 B4 A4 G4 | E4:4 | E4 C5 B4 A4 | F#4:4 | D5 D5 C5 A4 | B4:4 | D4 B4 A4 G4 | D4:4 | D4 B4 A4 G4 | E4:3 E4 | E4 C5 B4 A4 | D5 D5 D5 D5 | E5 D5 C5 A4 | G4:2 D5:2');
      const half = 'B4 B4 B4:2 | B4 B4 B4:2 | B4 D5 G4:1.5 A4:0.5 | B4:4 | C5 C5 C5:1.5 C5:0.5 | C5 B4 B4 B4:0.5 B4:0.5 |';
      const chorus = parse(`${half} B4 A4 A4 B4 | A4:2 D5:2 | ${half} D5 D5 C5 A4 | G4:4`);
      const hv = 'G G G C C D D G G G G C C D D G'.split(' ');
      const hc = 'G G G G C G A D G G G G C G D G'.split(' ');
      [[verse, hv, 0], [chorus, hc, 64], [chorus, hc, 128]].forEach(([tune, har, at], part) => {
        line(c, 'bell', tune, at, 0.95, { up: 12, lead: true });
        if (part) line(c, 'piano', tune, at, 0.6, { up: part === 2 ? 12 : 0, pan: 0.2 });
        har.forEach((h, i) => {
          const [x, y, z] = chord(h, 3);
          c.note('bass', at + i * 4, 0.9, x - 12, 0.7);
          c.note('bass', at + i * 4 + 2, 0.9, z - 24, 0.65);
          for (const b of [1, 3]) for (const m of [y, z, x + 12]) c.note('piano', at + i * 4 + b, 0.5, m, 0.34, -0.3);
          for (let b = 0; b < 4; b++) {
            c.drum('jingle', at + i * 4 + b, 1);
            c.drum('jingle', at + i * 4 + b + 0.5, 0.5);
          }
          if (part === 2) { c.drum('snare', at + i * 4 + 1, 0.3); c.drum('snare', at + i * 4 + 3, 0.3); }
        });
      });
      for (const m of [43, 55, 67, 79]) c.note('bell', 192, 4, m + 12, 0.6, 0, m === 79);
    },
  },
  {
    id: 'silent-night', title: 'Silent Night', artist: 'Franz Xaver Gruber', genre: 'christmas', album: 'christmas-eve', bpm: 92, reverb: 0.38,
    colors: ['#14284b', '#f4ebd0', '#f7c948'],
    build(c) {
      const s = 'G4:1.5 A4:0.5 G4 | E4:3 |';
      const f = 'A4:2 A4 | C5:1.5 B4:0.5 A4 |';
      const tune = parse(`${s} ${s} D5:2 D5 | B4:3 | C5:2 C5 | G4:3 | ${f} ${s} ${f} ${s} D5:2 D5 | F5:1.5 D5:0.5 B4 | C5:3 | E5:3 | C5:1.5 G4:0.5 E4 | G4:1.5 F4:0.5 D4 | C4:6`);
      const har = 'C C C C C C G G C C F F C C F F C C G G C C C G C C'.split(' ');
      line(c, 'bell', tune, 6, 0.9, { up: 12, lead: true });
      har.forEach((h, i) => {
        const [x, y, z] = chord(h, 3);
        [x, z, y + 12, z, x + 12, z].forEach((m, k) => c.note('piano', i * 3 + k * 0.5, 0.9, m, 0.24, -0.25));
        if (i >= 10) for (const m of [x, y, z]) c.note('strings', i * 3, 3, m, 0.42, 0.3);
      });
    },
  },
  {
    id: 'merry-christmas', title: 'We Wish You a Merry Christmas', artist: 'Traditional Carol', genre: 'christmas', album: 'christmas-eve', bpm: 184, reverb: 0.18,
    colors: ['#0e6b4f', '#fff2d8', '#ff6b4a'],
    build(c) {
      const a = 'G4 G4:0.5 A4:0.5 G4:0.5 F#4:0.5 | E4 E4 E4 | A4 A4:0.5 B4:0.5 A4:0.5 G4:0.5 | F#4 D4 D4 | B4 B4:0.5 C5:0.5 B4:0.5 A4:0.5 | G4 E4 D4:0.5 D4:0.5 | E4 A4 F#4 | G4:2 D4 |';
      const b = 'G4 G4 G4 | F#4:2 F#4 | G4 F#4 E4 | D4:2 A4 | B4 A4 G4 | D5 D4 D4:0.5 D4:0.5 | E4 A4 F#4 | G4:2 D4 |';
      const ha = 'G C A D B Em D G'.split(' ');
      const hb = 'G D A D G D D G'.split(' ');
      const parts = [[a, ha], [b, hb], [a, ha], [a, ha], [b, hb], [a, ha]];
      c.note('pluck', 0, 1, midi('D4'), 0.8, 0, true);
      parts.forEach(([t, har], p) => {
        const at = 1 + p * 24;
        const late = p >= 3;
        line(c, late ? 'brass' : 'pluck', parse(t), at, 0.85, { up: 12, lead: true });
        if (late) line(c, 'bell', parse(t), at, 0.5, { up: 12, pan: 0.3 });
        har.forEach((h, i) => {
          const [x, y, z] = chord(h.replace('Em', 'Em'), 3);
          c.note('bass', at + i * 3, 0.9, x - 12, 0.7);
          for (const k of [1, 2]) for (const m of [x, y, z]) c.note('pluck', at + i * 3 + k, 0.6, m, 0.3, -0.35);
          c.drum('jingle', at + i * 3 + 1, 0.8);
          c.drum('jingle', at + i * 3 + 2, 0.8);
          if (late) c.drum('timpani', at + i * 3, x - 12, 0.5);
        });
      });
      for (const m of [43, 55, 59, 62, 67]) c.note('brass', 145, 3, m, 0.5, 0, m === 67);
    },
  },
  {
    id: 'rain-in-the-alley', title: 'Rain in the Alley', artist: 'Moozik', genre: 'lofi', album: 'rainy-attic', bpm: 76, reverb: 0.2, rain: 0.1,
    colors: ['#6f8fa6', '#12202b', '#ffe27a'],
    build(c) {
      const prog = ['Dm9', 'G13', 'Cmaj9', 'Am7'];
      const motif = [
        'r:1.5 A4:0.5 C5 D5 | E5:1.5 D5:0.5 B4:2 | r:0.5 G4:0.5 B4 E5:1.5 D5:0.5 | C5:3 r |',
        'r:1.5 F5:0.5 E5 D5 | B4:1.5 D5:0.5 E5:2 | r:0.5 G5:0.5 E5 D5:1.5 B4:0.5 | A4:3 r |',
        'r D5:0.5 E5:0.5 F5 A5 | G5:1.5 E5:0.5 D5:2 | r:0.5 E5:0.5 D5 B4 G4 | A4:3 r |',
      ];
      lofi(c, prog, 6, (bar) => bar >= 1 && bar < 5 ? motif[(bar - 1) % 3] : null, 'epiano');
    },
  },
  {
    id: 'third-floor-coffee', title: 'Third-Floor Coffee', artist: 'Moozik', genre: 'lofi', album: 'rainy-attic', bpm: 84, reverb: 0.16, rain: 0.03,
    colors: ['#7a4b2e', '#ffe9cf', '#ffc247'],
    build(c) {
      const prog = ['Fmaj9', 'Em7', 'Dm9', 'Cmaj9'];
      const motif = [
        'C5:0.5 A4:0.5 r C5 E5 | D5:1.5 B4:0.5 G4:2 | F4:0.5 A4:0.5 C5 E5:1.5 D5:0.5 | B4:2 r:2 |',
        'r:0.5 E5:0.5 G5 E5 C5 | D5:1.5 E5:0.5 B4:2 | A4 C5:0.5 D5:0.5 F5 E5 | G4:2 r:2 |',
      ];
      lofi(c, prog, 6, (bar) => bar >= 1 && bar !== 5 ? motif[(bar - 1) % 2] : null, 'pluck');
    },
  },
  {
    id: 'midnight-highway', title: 'Midnight Highway', artist: 'Moozik', genre: 'electronic', album: 'high-voltage', bpm: 112, reverb: 0.22,
    colors: ['#101820', '#ff5a36', '#ffd21f'],
    build(c) {
      const prog = ['Am', 'F', 'C', 'G'];
      const tune = [
        'A4:1.5 C5:1.5 E5 | F5:1.5 E5:1.5 C5 | G4:1.5 C5:1.5 E5 | D5:3 B4 |',
        'A5:1.5 G5:1.5 E5 | F5:1.5 E5:1.5 C5 | E5:1.5 D5:1.5 C5 | D5:2 B4:2 |',
      ].map((t) => parse(t));
      for (let sec = 0; sec < 7; sec++) {
        const at = sec * 16;
        prog.forEach((h, i) => {
          const t = chord(h, 3);
          const b = at + i * 4;
          const arp = [t[0], t[1], t[2], t[0] + 12, t[2], t[1] + 12, t[0] + 12, t[2]];
          for (let k = 0; k < 16; k++) if (sec !== 4 || k % 2 === 0) c.note('synth', b + k * 0.25, 0.2, arp[k % 8] + 12, 0.36, k % 2 ? 0.45 : -0.45, sec < 2 && k % 2 === 0);
          for (const m of t) c.note('strings', b, 4, m, 0.5, 0);
          if (sec > 0) for (let k = 0; k < 8; k++) c.note('bass', b + k * 0.5, 0.42, t[0] - 12 + (k % 4 === 3 ? 12 : 0), sec === 4 ? 0.35 : 0.8);
          if (sec > 0 && sec !== 4) for (let k = 0; k < 4; k++) {
            c.drum('kick', b + k, 0.95);
            c.drum('hat', b + k + 0.5, 0.8, k === 3);
            if (k % 2) c.drum('snare', b + k, 0.8);
          }
        });
        if (sec >= 2) line(c, 'lead', tune[sec % 2], at, sec === 4 ? 0.6 : 0.85, { lead: true, pan: 0.08 });
      }
      for (const m of [33, 57, 60, 64, 69]) c.note('synth', 112, 3, m, 0.5, 0, m === 69);
    },
  },
  {
    id: 'elevator-no-8', title: 'Elevator No. 8', artist: 'Moozik', genre: 'electronic', album: 'high-voltage', bpm: 122, reverb: 0.18,
    colors: ['#18a999', '#06231f', '#fff06a'],
    build(c) {
      const prog = ['Fm', 'Db', 'Ab', 'Eb'];
      const tune = [
        'F5:0.5 r:0.5 C5:0.5 F5 Ab5:0.5 G5:0.5 F5:0.5 | Eb5:0.5 r:0.5 C5:0.5 Db5 F5:1.5 | C5:0.5 r:0.5 Ab4:0.5 C5 Eb5:0.5 F5:0.5 Eb5:0.5 | Bb4:0.5 r:0.5 C5:0.5 Eb5 G5:1.5 |',
        'Ab5:0.5 r:0.5 F5:0.5 Ab5 C6:0.5 Bb5:0.5 Ab5:0.5 | F5:0.5 r:0.5 Db5:0.5 F5 Ab5:1.5 | G5:0.5 r:0.5 Eb5:0.5 C5 Eb5:0.5 F5:0.5 G5:0.5 | Eb5 Bb4 Eb5:2 |',
      ].map((t) => parse(t));
      for (let sec = 0; sec < 7; sec++) {
        const at = sec * 16;
        const full = sec !== 0 && sec !== 3;
        prog.forEach((h, i) => {
          const t = chord(h, 3);
          const b = at + i * 4;
          for (const k of [0, 0.75, 1.5, 2.5, 3.25]) for (const m of t) c.note('epiano', b + k, 0.25, m + 12, 0.32, -0.3, sec === 0);
          for (const k of [0, 0.75, 1.5, 2, 2.75, 3.5]) c.note('bass', b + k, 0.32, t[0] - 12, full ? 0.85 : 0.4);
          for (let k = 0; k < 4; k++) {
            if (full) c.drum('kick', b + k, 0.95);
            c.drum('hat', b + k + 0.5, 0.75, true);
            if (full && k % 2) c.drum('snare', b + k, 0.7);
            if (sec > 1) { c.drum('hat', b + k + 0.25, 0.35); c.drum('hat', b + k + 0.75, 0.4); }
          }
        });
        if (sec >= 1) line(c, sec % 2 ? 'bell' : 'synth', tune[(sec >> 1) % 2], at, sec % 2 ? 0.8 : 1, { lead: true, pan: 0.15 });
      }
      for (const m of [29, 53, 56, 60, 65]) c.note('epiano', 112, 3, m + 12, 0.6, 0, m === 65);
    },
  },
  {
    id: 'blackout', title: 'Blackout', artist: 'Moozik', genre: 'rock', album: 'high-voltage', bpm: 148, reverb: 0.1,
    colors: ['#1b1b1b', '#f2f2f2', '#ff3b1f'],
    build(c) {
      const riff = [['E2', 0, 0.5], ['E2', 0.5, 0.5], ['G2', 1, 1], ['E2', 2, 0.5], ['A2', 2.5, 1], ['G2', 3.5, 0.5]];
      const cho = ['E2', 'C2', 'G2', 'D2'];
      const solo = [
        'E5 G5 A5:1.5 G5:0.5 | E5:2 D5 B4 | D5 E5 G5:1.5 E5:0.5 | D5:3 r |',
        'B5 A5 G5:1.5 A5:0.5 | G5:2 E5 D5 | E5:0.5 G5:0.5 E5:0.5 D5:0.5 B4 D5 | E5:4 |',
      ].map((t) => parse(t));
      for (let sec = 0; sec < 9; sec++) {
        const at = sec * 16;
        const isCho = [3, 4, 7, 8].includes(sec);
        for (let i = 0; i < 4; i++) {
          const b = at + i * 4;
          if (isCho) {
            for (let k = 0; k < 8; k++) for (const p of [-0.7, 0.7]) c.note('guitar', b + k * 0.5, 0.48, midi(cho[i]) + 12 * (cho[i] === 'C2' || cho[i] === 'D2' ? 1 : 0), 0.62, p);
            c.note('bass', b, 3.9, midi(cho[i]) + (cho[i] === 'C2' || cho[i] === 'D2' ? 12 : 0), 0.8);
          } else {
            for (const [n, x, d] of riff) {
              c.note('guitar', b + x, d * 0.92, midi(n), 0.7, -0.6, sec < 2 || sec === 5);
              if (sec > 0) c.note('guitar', b + x, d * 0.92, midi(n), 0.7, 0.6);
              if (sec > 0) c.note('bass', b + x, d * 0.92, midi(n), 0.75);
            }
          }
          if (sec > 0) for (let k = 0; k < 4; k++) {
            c.drum('hat', b + k, 0.9, isCho);
            c.drum('hat', b + k + 0.5, 0.6);
            c.drum(k % 2 ? 'snare' : 'kick', b + k, 1);
            if (k === 2) c.drum('kick', b + k + 0.5, 0.8);
          }
        }
        if (sec === 2 || isCho || sec === 6) line(c, 'lead', solo[sec % 2], at, 0.9, { lead: true });
      }
      for (const p of [-0.6, 0.6]) c.note('guitar', 144, 4, midi('E2'), 0.8, p, p > 0);
      c.drum('kick', 144, 1);
    },
  },
  {
    id: 'raincoat-for-two', title: 'Raincoat for Two', artist: 'Moozik', genre: 'rock', album: 'rainy-attic', bpm: 88, reverb: 0.24,
    colors: ['#f06a3c', '#1a1310', '#fff1d0'],
    build(c) {
      const prog = ['D', 'A', 'Bm', 'G'];
      const tune = [
        'F#4 A4 D5:1.5 C#5:0.5 | C#5 B4:0.5 A4:0.5 E4:2 | D4:0.5 F#4:0.5 B4 D5:1.5 C#5:0.5 | B4:3 A4 |',
        'F#5:1.5 E5:0.5 D5 A4 | E5:1.5 D5:0.5 C#5:2 | D5 C#5:0.5 B4:0.5 F#4 B4 | A4:2 G4:2 |',
      ].map((t) => parse(t));
      for (let sec = 0; sec < 6; sec++) {
        const at = sec * 16;
        const loud = sec >= 3;
        prog.forEach((h, i) => {
          const [x, y, z] = chord(h, 3);
          const b = at + i * 4;
          [x, z, x + 12, y + 12, z + 12, y + 12, x + 12, z].forEach((m, k) => c.note('pluck', b + k * 0.5, 0.45, m, 0.55, k % 2 ? 0.3 : -0.3, sec === 0));
          if (sec > 0) c.note('bass', b, 3.6, x - 12, 0.75);
          if (loud) for (const p of [-0.75, 0.75]) c.note('guitar', b, 3.9, x - 12, 0.5, p);
          if (sec > 0) {
            c.drum('kick', b, 0.9);
            c.drum('snare', b + 2, 0.85);
            c.drum('kick', b + 2.5, 0.6);
            for (let k = 0; k < 8; k++) c.drum('hat', b + k * 0.5, k % 2 ? 0.35 : 0.65);
          }
        });
        if (sec >= 1) line(c, loud ? 'lead' : 'epiano', tune[(sec + 1) % 2], at, 0.95, { lead: true });
      }
      for (const m of [38, 50, 57, 62, 66]) c.note('pluck', 96, 4, m, 0.6, 0, m === 66);
    },
  },
];

function lofi(c, prog, rounds, motifAt, leadInst) {
  const r = rng(prog.join('').length * 17);
  for (let sec = 0; sec < rounds; sec++) {
    const tune = motifAt(sec);
    prog.forEach((h, i) => {
      const b = sec * 16 + i * 4;
      const t = chord(h, 3);
      t.forEach((m, k) => {
        c.note('epiano', b + k * 0.03, 2.2, m, 0.42, -0.25 + k * 0.12, !tune);
        c.note('epiano', b + 2.66 + k * 0.02, 1.1, m, 0.26, -0.25 + k * 0.12, !tune);
      });
      const low = root(h, 2);
      c.note('bass', b, 1.4, low, 0.85);
      c.note('bass', b + 2.66, 0.9, low + (r() > 0.5 ? 7 : 0), 0.7);
      if (sec > 0) {
        c.drum('kick', b, 0.8);
        c.drum('kick', b + 2.66, 0.6);
        c.drum('snare', b + 1, 0.5);
        c.drum('snare', b + 3, 0.55);
        for (let k = 0; k < 4; k++) {
          c.drum('hat', b + k, 0.5);
          c.drum('hat', b + k + 0.66, 0.28);
        }
      }
    });
    if (tune) line(c, leadInst, parse(tune), sec * 16, 0.85, { lead: true, up: leadInst === 'pluck' ? 12 : 0, pan: 0.2 });
  }
}
