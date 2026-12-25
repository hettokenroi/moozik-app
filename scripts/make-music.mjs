// Builds public/audio/*.mp3 and src/data/catalog.json from songs.mjs.
// Everything: npm run music. Only some songs: npm run music canon blackout
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { Mp3Encoder } from '@breezystack/lamejs';
import { SR, drums, instruments, makeBus, master, rain, reverb } from './synth.mjs';
import { songs } from './songs.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));

function render(song) {
  const spb = 60 / song.bpm;
  const events = [];
  const lead = [];
  let end = 0;
  song.build({
    note(inst, beat, beats, m, vel, pan = 0, isLead = false) {
      events.push((bus) => instruments[inst](bus, beat * spb, beats * spb, m, vel, pan));
      end = Math.max(end, (beat + beats) * spb);
      if (isLead) lead.push([+(beat * spb).toFixed(2), +(beats * spb).toFixed(2), m]);
    },
    drum(name, beat, ...args) {
      events.push((bus) => drums[name](bus, beat * spb, ...args));
    },
  });
  const bus = makeBus(end + 1.8);
  for (const e of events) e(bus);
  if (song.rain) rain(bus, song.rain);
  reverb(bus, song.reverb);
  const peak = master(bus);

  const enc = new Mp3Encoder(2, SR, 112);
  const toInt = (x) => Int16Array.from(x, (v) => Math.max(-1, Math.min(1, v)) * 32000);
  const [l, r] = [toInt(bus.l), toInt(bus.r)];
  const parts = [];
  for (let i = 0; i < l.length; i += 1152) parts.push(Buffer.from(enc.encodeBuffer(l.subarray(i, i + 1152), r.subarray(i, i + 1152))));
  parts.push(Buffer.from(enc.flush()));
  const mp3 = Buffer.concat(parts);
  writeFileSync(`${root}public/audio/${song.id}.mp3`, mp3);

  lead.sort((a, b) => a[0] - b[0]);
  const { id, title, artist, genre, album, colors } = song;
  return { id, title, artist, genre, album, colors, src: `audio/${id}.mp3`, duration: +(bus.n / SR).toFixed(2), notes: lead, peak, kb: Math.round(mp3.length / 1024) };
}

if (isMainThread) {
  mkdirSync(`${root}public/audio`, { recursive: true });
  mkdirSync(`${root}src/data`, { recursive: true });
  const only = process.argv.slice(2);
  const todo = songs.map((_, i) => i).filter((i) => !only.length || only.includes(songs[i].id));
  const out = [];
  const lanes = Math.min(4, Math.max(1, availableParallelism() - 1), todo.length);
  await Promise.all(Array.from({ length: lanes }, async () => {
    while (todo.length) {
      const i = todo.shift();
      out[i] = await new Promise((ok, fail) => new Worker(fileURLToPath(import.meta.url), { workerData: i }).once('message', ok).once('error', fail));
      const s = out[i];
      console.log(`${s.id.padEnd(20)} ${s.duration.toFixed(1)}s  ${s.kb} KB  peak ${s.peak.toFixed(2)}  ${s.notes.length} notes`);
    }
  }));
  const file = `${root}src/data/catalog.json`;
  const old = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : [];
  const rows = songs.map((s, i) => {
    if (!out[i]) return old.find((x) => x.id === s.id);
    const { peak, kb, ...row } = out[i];
    return row;
  }).filter(Boolean);
  writeFileSync(file, `[\n${rows.map((r) => `  ${JSON.stringify(r)}`).join(',\n')}\n]\n`);
} else {
  parentPort.postMessage(render(songs[workerData]));
}
