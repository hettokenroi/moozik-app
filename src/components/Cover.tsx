import { memo, useEffect, useMemo, useRef } from 'react';
import { marks } from '../cover';
import { now, seek } from '../player';
import type { Song } from '../types';

export const Cover = memo(function Cover({ song, className = '' }: { song: Song; className?: string }) {
  const lines = useMemo(() => marks(song, false), [song]);
  const [ground, ink, hot] = song.colors;
  return (
    <svg className={`cover ${className}`} viewBox="0 0 100 100" aria-hidden="true">
      <rect width="100" height="100" fill={ground} />
      <g fill="none" stroke={ink} strokeLinecap="round">
        {lines.map((m, i) => <path key={i} d={m.d} strokeWidth={m.w} />)}
      </g>
      <circle cx="50" cy="50" r="6" fill={hot} />
    </svg>
  );
});

/** The covers of the two fixed lists: liked songs and the person's own music. */
export function SignCover({ sign, colors: [ground, ink] }: { sign: 'heart' | 'up'; colors: [string, string] }) {
  return (
    <svg className="cover" viewBox="0 0 100 100" aria-hidden="true">
      <rect width="100" height="100" fill={ground} />
      {sign === 'heart'
        ? <path fill={ink} d="M50 74 28.6 53.2c-6.6-6.5-6.6-16.9 0-23.3 6-5.8 15.4-5.4 21.4.9 6-6.3 15.4-6.7 21.4-.9 6.6 6.4 6.6 16.8 0 23.3Z" />
        : <path fill="none" stroke={ink} strokeWidth="6.5" strokeLinecap="round" strokeLinejoin="round" d="M50 60V28M37 40l13-13 13 13M28 58v10c0 3 2 5 5 5h34c3 0 5-2 5-5V58" />}
    </svg>
  );
}

export function PlaylistCover({ songs }: { songs: Song[] }) {
  if (!songs.length) {
    return (
      <svg className="cover blank" viewBox="0 0 100 100" aria-hidden="true">
        <rect width="100" height="100" />
        <circle cx="50" cy="50" r="32" /><circle cx="50" cy="50" r="18" /><circle cx="50" cy="50" r="4" />
      </svg>
    );
  }
  if (songs.length < 4) return <Cover song={songs[0]} />;
  return <span className="cover mosaic">{songs.slice(0, 4).map((s) => <Cover key={s.id} song={s} />)}</span>;
}

/** The disc of a whole song. Notes light up as they sound, and the disc can be turned by hand to seek. */
export function Disc({ song, live = false }: { song: Song; live?: boolean }) {
  const lines = useMemo(() => marks(song, true), [song]);
  const svg = useRef<SVGSVGElement>(null);
  const [, ink, hot] = song.colors;

  useEffect(() => {
    if (!live) return;
    const el = svg.current!;
    const paths = [...el.querySelectorAll<SVGPathElement>('.marks path')];
    const seen: string[] = [];
    const still = matchMedia('(prefers-reduced-motion: reduce)');
    let last = -1;
    let raf = 0;
    const paint = () => {
      const t = now();
      if (t !== last) {
        last = t;
        el.style.transform = still.matches ? '' : `rotate(${(-360 * t) / song.duration}deg)`;
        for (let i = 0; i < paths.length; i++) {
          const s = t >= lines[i].to ? 'past' : t >= lines[i].from ? 'on' : '';
          if (seen[i] !== s) paths[i].setAttribute('class', (seen[i] = s));
        }
      }
      raf = requestAnimationFrame(paint);
    };
    paint();
    return () => cancelAnimationFrame(raf);
  }, [live, lines, song.duration]);

  const grab = useRef<{ a: number; t: number } | null>(null);
  const angle = (e: React.PointerEvent) => {
    const b = e.currentTarget.getBoundingClientRect();
    return (Math.atan2(e.clientY - b.top - b.height / 2, e.clientX - b.left - b.width / 2) * 180) / Math.PI;
  };
  const drag = live
    ? {
        onPointerDown: (e: React.PointerEvent) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          grab.current = { a: angle(e), t: now() };
        },
        onPointerMove: (e: React.PointerEvent) => {
          const g = grab.current;
          if (!g) return;
          const a = angle(e);
          const turn = ((a - g.a + 540) % 360) - 180;
          const t = Math.max(0, Math.min(song.duration - 0.1, g.t - (turn / 360) * song.duration));
          grab.current = { a, t };
          seek(t);
        },
        onPointerUp: () => (grab.current = null),
        onPointerCancel: () => (grab.current = null),
      }
    : {};

  return (
    <div className={live ? 'disc live' : 'disc'} style={{ '--hot': hot } as React.CSSProperties} aria-hidden="true" {...drag}>
      <svg ref={svg} viewBox="0 0 100 100">
        <circle cx="50" cy="50" r="50" fill={ink} />
        <g className="marks" fill="none" stroke={song.colors[0]} strokeLinecap="round">
          {lines.map((m, i) => <path key={i} d={m.d} strokeWidth={m.w} />)}
        </g>
        <circle cx="50" cy="50" r="10" fill={hot} />
        <circle cx="50" cy="50" r="1.6" fill={song.colors[0]} />
      </svg>
    </div>
  );
}
