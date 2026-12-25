import raw from './data/catalog.json';
import type { Song } from './types';

export const catalog = raw as unknown as Song[];

export const genres = [
  { id: 'classical', name: 'Classical' },
  { id: 'christmas', name: 'Christmas' },
  { id: 'lofi', name: 'Lo-fi' },
  { id: 'electronic', name: 'Electronic' },
  { id: 'rock', name: 'Rock' },
  { id: 'vpop', name: 'V-pop' },
  { id: 'usuk', name: 'US-UK' },
  { id: 'kpop', name: 'K-pop' },
  { id: 'other', name: 'Other' },
];

export const genreName = (id: string) => genres.find((g) => g.id === id)?.name ?? 'Other';

export const albums = [
  { id: 'pocket-classics', name: 'Pocket Classics', cover: 'ode-to-joy', added: Date.UTC(2026, 11, 20) },
  { id: 'christmas-eve', name: 'Christmas Eve', cover: 'jingle-bells', added: Date.UTC(2026, 11, 23) },
  { id: 'rainy-attic', name: 'Rainy Day Attic', cover: 'rain-in-the-alley', added: Date.UTC(2026, 11, 21) },
  { id: 'high-voltage', name: 'High Voltage', cover: 'midnight-highway', added: Date.UTC(2026, 11, 22) },
];

const about: Record<string, string> = {
  'Ludwig van Beethoven': 'German composer, 1770 to 1827.',
  'Johann Pachelbel': 'German Baroque composer, 1653 to 1706.',
  'Erik Satie': 'French composer, 1866 to 1925.',
  'James Lord Pierpont': 'American songwriter, 1822 to 1893.',
  'Franz Xaver Gruber': 'Austrian teacher and organist, 1787 to 1863.',
  'Traditional Carol': 'An old English carol, author unknown.',
  Moozik: 'Music written for this app.',
};
export const aboutArtist = (name: string) => about[name] ?? '';

/** Turns "Erik Satie" into "erik-satie", for use in links. */
export const slug = (s: string) => fold(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'other';

const palettes: Song['colors'][] = [
  ['#1f4d3a', '#f3e6c4', '#ffb000'],
  ['#c8372d', '#ffe3b0', '#1b1b1f'],
  ['#14284b', '#f4ebd0', '#f7c948'],
  ['#18a999', '#06231f', '#fff06a'],
  ['#f06a3c', '#1a1310', '#fff1d0'],
  ['#6f8fa6', '#12202b', '#ffe27a'],
  ['#f2b705', '#1d1d22', '#c8321f'],
];

export function paletteFor(text: string): Song['colors'] {
  let h = 0;
  for (const c of text) h = (h * 31 + c.codePointAt(0)!) >>> 0;
  return palettes[h % palettes.length];
}

/** Drops accents, so typing "fur elise" still finds "Für Elise". */
export const fold = (s: string) =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\u0111/g, 'd').replace(/\u0110/g, 'D').toLowerCase();

/** 1 song, 2 songs, 1,200 songs. */
export const many = (n: number, what: string) => `${n.toLocaleString('en-US')} ${what}${n === 1 ? '' : 's'}`;

export const clock = (s: number) => {
  const t = Math.max(0, Math.floor(s || 0));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
};
