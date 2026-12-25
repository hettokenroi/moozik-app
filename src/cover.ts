import type { Song } from './types';

const rad = Math.PI / 180;
const xy = (r: number, a: number) => `${(50 + r * Math.cos(a * rad)).toFixed(2)} ${(50 + r * Math.sin(a * rad)).toFixed(2)}`;

interface Mark {
  d: string;
  w: number;
  from: number;
  to: number;
}

/**
 * Turns a score into arcs: the angle is the time, the radius is the pitch and the arc length is the note length.
 * Songs without a score (files added by people) are drawn from how loud the sound is.
 */
export function marks(song: Song, whole: boolean): Mark[] {
  if (song.notes?.length) {
    const notes = whole ? song.notes : song.notes.slice(0, 20);
    const t0 = whole ? 0 : notes[0][0];
    const t1 = whole ? song.duration : Math.max(...notes.map((n) => n[0] + n[1]));
    const tones = [...new Set(notes.map((n) => n[2]))].sort((a, b) => a - b);
    const w = whole ? 2.1 : 5;
    const [r0, r1] = whole ? [17, 46] : [15, 43];
    return notes.map(([t, len, m]) => {
      const r = r0 + ((r1 - r0) * tones.indexOf(m)) / Math.max(1, tones.length - 1);
      const cap = (w / r / rad) * 0.62;
      const a = -90 + (360 * (t - t0)) / (t1 - t0) + cap / 2;
      const b = Math.max(a + 0.4, a + (360 * len) / (t1 - t0) - cap * 1.25);
      return { d: `M${xy(r, a)}A${r.toFixed(2)} ${r.toFixed(2)} 0 ${b - a > 180 ? 1 : 0} 1 ${xy(r, b)}`, w, from: t, to: t + len };
    });
  }
  const peaks = song.peaks ?? [];
  const n = whole ? peaks.length : 32;
  const size = peaks.length / n;
  return Array.from({ length: n }, (_, i) => {
    const part = peaks.slice(Math.floor(i * size), Math.floor((i + 1) * size));
    const v = part.length ? Math.max(...part) : 0.3;
    const a = -90 + (360 * (i + 0.5)) / n;
    const mid = 31;
    const h = 1 + v * 13.5;
    return { d: `M${xy(mid - h, a)}L${xy(mid + h, a)}`, w: whole ? 0.75 : 3, from: (song.duration * i) / n, to: (song.duration * (i + 1)) / n };
  });
}

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** The text colour that reads best on a given background. */
export const textOn = (hex: string) => {
  const l = luminance(hex);
  return 1.05 / (l + 0.05) > (l + 0.05) / 0.058 ? '#ffffff' : '#16171d';
};

export async function artwork(song: Song) {
  const [ground, ink, hot] = song.colors;
  const lines = marks(song, false).map((m) => `<path d="${m.d}" stroke-width="${m.w}"/>`).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 100 100"><rect width="100" height="100" fill="${ground}"/><g fill="none" stroke="${ink}" stroke-linecap="round">${lines}</g><circle cx="50" cy="50" r="6" fill="${hot}"/></svg>`;
  const img = new Image();
  img.src = `data:image/svg+xml,${encodeURIComponent(svg)}`;
  await img.decode();
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  canvas.getContext('2d')!.drawImage(img, 0, 0, 512, 512);
  return canvas.toDataURL('image/png');
}
