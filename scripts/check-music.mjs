// Checks the scores: do the melody notes on strong beats belong to the chord being played, and is there an unusually long silence?
import { songs } from './songs.mjs';
let bad = 0;
for (const s of songs) {
  const lead = [], back = [];
  s.build({ note: (i, b, d, m, v, p, L) => (L ? lead : back).push([b, d, m]), drum() {} });
  let hit = 0, clash = 0;
  for (const [b, d, m] of lead) {
    if (Math.abs(b - Math.round(b)) > 0.01) continue;
    const under = back.filter(([x, y]) => x <= b + 0.05 && x + y > b + 0.05).map((n) => n[2] % 12);
    if (!under.length) continue;
    hit++;
    if (under.some((u) => [1, 11].includes((((m % 12) - u) + 12) % 12)) && !under.includes(m % 12)) clash++;
  }
  const all = [...lead, ...back].sort((a, b) => a[0] - b[0]);
  let end = 0, gap = 0;
  for (const [b, d] of all) { gap = Math.max(gap, b - end); end = Math.max(end, b + d); }
  const rate = hit ? clash / hit : 0;
  if (gap > 2 || rate > 0.2) bad++;
  console.log(s.id.padEnd(20), `${end.toFixed(1)} beats long`, `| ${hit} strong notes, ${clash} clash (${Math.round(rate * 100)}%)`, `| longest silence ${gap.toFixed(2)} beats`);
}
process.exitCode = bad ? 1 : 0;
