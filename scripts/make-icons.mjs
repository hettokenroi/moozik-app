// Draws the "1-4-3" logo: three rings of notes, with 1 arc inside, 4 in the middle and 3 outside.
import { deflateSync } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const dir = fileURLToPath(new URL('../public/icons/', import.meta.url));
mkdirSync(dir, { recursive: true });
const RINGS = [
  { r: 13.5, arcs: [[-60, 210]] },
  { r: 24.5, arcs: [[-78, -12], [12, 78], [102, 168], [192, 258]] },
  { r: 35.5, arcs: [[-84, 12], [36, 132], [156, 252]] },
];
const W = 6.6;
const pt = (r, a) => [50 + r * Math.cos((a * Math.PI) / 180), 50 + r * Math.sin((a * Math.PI) / 180)];
const f = (n) => n.toFixed(2);

const paths = RINGS.flatMap(({ r, arcs }) => arcs.map(([a, b]) => {
  const [x0, y0] = pt(r, a);
  const [x1, y1] = pt(r, b);
  return `<path d="M${f(x0)} ${f(y0)}A${r} ${r} 0 ${b - a > 180 ? 1 : 0} 1 ${f(x1)} ${f(y1)}"/>`;
}));
writeFileSync(`${dir}logo.svg`, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="46" fill="#ffd21f"/><g fill="none" stroke="#16171d" stroke-width="${W}" stroke-linecap="round">${paths.join('')}</g><circle cx="50" cy="50" r="4.6" fill="#e0402c"/></svg>\n`);

function color(x, y) {
  const d = Math.hypot(x - 50, y - 50);
  if (d <= 4.6) return [224, 64, 44];
  for (const { r, arcs } of RINGS) {
    for (const [a, b] of arcs) {
      const ang = ((((Math.atan2(y - 50, x - 50) * 180) / Math.PI - a) % 360) + 360) % 360;
      if (ang <= b - a && Math.abs(d - r) <= W / 2) return [22, 23, 29];
      for (const e of [a, b]) {
        const [px, py] = pt(r, e);
        if (Math.hypot(x - px, y - py) <= W / 2) return [22, 23, 29];
      }
    }
  }
  return [255, 210, 31];
}

const crc = (buf) => {
  let c = ~0;
  for (const b of buf) { c ^= b; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0); }
  return ~c >>> 0;
};
const chunk = (type, data) => {
  const body = Buffer.concat([Buffer.from(type), data]);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE(crc(body), body.length + 4);
  return out;
};
for (const size of [192, 512]) {
  const raw = Buffer.alloc((size * 3 + 1) * size);
  const S = 3;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const sum = [0, 0, 0];
    for (let i = 0; i < S; i++) for (let j = 0; j < S; j++) {
      // Slightly smaller, so nothing is cut off when the system rounds the icon.
      const u = (((x + (i + 0.5) / S) / size) * 100 - 50) * 1.18 + 50;
      const v = (((y + (j + 0.5) / S) / size) * 100 - 50) * 1.18 + 50;
      color(u, v).forEach((c, k) => (sum[k] += c));
    }
    const o = y * (size * 3 + 1) + 1 + x * 3;
    sum.forEach((c, k) => (raw[o + k] = Math.round(c / (S * S))));
  }
  const head = Buffer.alloc(13);
  head.writeUInt32BE(size, 0);
  head.writeUInt32BE(size, 4);
  head.set([8, 2, 0, 0, 0], 8);
  writeFileSync(`${dir}icon-${size}.png`, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]));
}
