import raw from './data/catalog.json';
import type { Song } from './types';

export const catalog = raw as unknown as Song[];

export const genres = [
  { id: 'classical', name: 'Cổ điển' },
  { id: 'christmas', name: 'Giáng sinh' },
  { id: 'lofi', name: 'Lo-fi' },
  { id: 'electronic', name: 'Điện tử' },
  { id: 'rock', name: 'Rock' },
  { id: 'vpop', name: 'V-pop' },
  { id: 'usuk', name: 'US-UK' },
  { id: 'kpop', name: 'K-pop' },
  { id: 'other', name: 'Khác' },
];

export const genreName = (id: string) => genres.find((g) => g.id === id)?.name ?? 'Khác';

export const albums = [
  { id: 'co-dien', name: 'Cổ điển bỏ túi', cover: 'hoan-ca', added: Date.UTC(2026, 11, 20) },
  { id: 'dem-noel', name: 'Đêm Noel', cover: 'jingle-bells', added: Date.UTC(2026, 11, 23) },
  { id: 'gac-xep', name: 'Gác xép ngày mưa', cover: 'mua-dau-hem', added: Date.UTC(2026, 11, 21) },
  { id: 'dien-cao-the', name: 'Điện cao thế', cover: 'xa-lo-nua-dem', added: Date.UTC(2026, 11, 22) },
];

const about: Record<string, string> = {
  'Ludwig van Beethoven': 'Nhà soạn nhạc người Đức, 1770 đến 1827.',
  'Johann Pachelbel': 'Nhà soạn nhạc người Đức thời Baroque, 1653 đến 1706.',
  'Erik Satie': 'Nhà soạn nhạc người Pháp, 1866 đến 1925.',
  'James Lord Pierpont': 'Nhạc sĩ người Mỹ, 1822 đến 1893.',
  'Franz Xaver Gruber': 'Thầy giáo và nghệ sĩ đàn organ người Áo, 1787 đến 1863.',
  'Dân ca Anh': 'Bài hát dân gian, không rõ tác giả.',
  Moozik: 'Nhạc viết riêng cho app này.',
};
export const aboutArtist = (name: string) => about[name] ?? '';

/** "Erik Satie" thành "erik-satie", dùng trong đường dẫn. */
export const slug = (s: string) => fold(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'khac';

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

/** Bỏ dấu để gõ "dem thanh" vẫn ra "Đêm thánh". */
export const fold = (s: string) =>
  s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();

export const clock = (s: number) => {
  const t = Math.max(0, Math.floor(s || 0));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
};
