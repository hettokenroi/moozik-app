import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { place, type Bundle } from '../bundles';
import { currentId, playList, resume, toggle, usePlayer } from '../player';
import type { Place, Song } from '../types';

/** The round play button. Becomes a pause button while this very list is playing. */
export function PlayFab({ ids, from, start, className = '' }: { ids: string[]; from: Place; start?: string; className?: string }) {
  const p = usePlayer();
  const here = p.from?.to === from.to && (!start || p.queue[p.pos] === start);
  const on = here && p.playing;
  if (!ids.length) return null;
  return (
    <button
      className={`fab ${className}`} aria-label={`${on ? 'Pause' : 'Play'} ${from.name}`}
      onClick={() => (here && currentId() ? resume(ids) : playList(ids, start, from))}
    >
      {on ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}
    </button>
  );
}

function Card({ to, title, sub, art, round, ids, from, start }: {
  to: string; title: string; sub: string; art: ReactNode; round?: boolean; ids: string[]; from: Place; start?: string;
}) {
  return (
    <li className={round ? 'card round' : 'card'}>
      <a href={`#${to}`}>
        <span className="card-art">{art}</span>
        <span className="card-title">{title}</span>
        <span className="card-sub">{sub}</span>
      </a>
      <PlayFab ids={ids} from={from} start={start} />
    </li>
  );
}

export const BundleCard = ({ b, sub }: { b: Bundle; sub?: string }) => (
  <Card to={b.to} title={b.name} sub={sub ?? (b.round ? b.kind : b.sub)} art={b.art} round={b.round} ids={b.songs.map((s) => s.id)} from={place(b)} />
);

export function SongCard({ song, sub, list, from, art }: { song: Song; sub: string; list: string[]; from: Place; art: ReactNode }) {
  const p = usePlayer();
  const here = p.queue[p.pos] === song.id;
  return (
    <li className="card">
      <button onClick={() => (here ? toggle() : playList(list, song.id, from))} aria-label={`${here && p.playing ? 'Pause' : 'Play'} ${song.title}, ${song.artist}`}>
        <span className="card-art">{art}</span>
        <span className="card-title">{song.title}</span>
        <span className="card-sub">{sub}</span>
        <span className="fab" aria-hidden="true">{here && p.playing ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}</span>
      </button>
    </li>
  );
}

/** A row of cards that scrolls sideways. On a computer it gets two arrow buttons when the row is wider than the frame. */
export function Shelf({ title, more, children }: { title: string; more?: string; children: ReactNode }) {
  const row = useRef<HTMLUListElement>(null);
  const [ends, setEnds] = useState('both');
  const check = () => {
    const el = row.current;
    if (!el) return;
    const start = el.scrollLeft < 4;
    const end = el.scrollLeft + el.clientWidth > el.scrollWidth - 4;
    setEnds(start && end ? 'both' : start ? 'start' : end ? 'end' : '');
  };
  useEffect(() => {
    const watch = new ResizeObserver(check);
    watch.observe(row.current!);
    return () => watch.disconnect();
  }, []);
  useEffect(check);
  const move = (dir: number) => row.current!.scrollBy({ left: dir * row.current!.clientWidth * 0.8, behavior: 'smooth' });
  return (
    <section className="shelf">
      <div className="shelf-head">
        <h2>{title}</h2>
        {more && <a href={`#${more}`}>See all</a>}
        {ends !== 'both' && (
          <>
            <button className="icon" aria-label={`Back: ${title}`} disabled={ends === 'start'} onClick={() => move(-1)}><ChevronLeft /></button>
            <button className="icon" aria-label={`More: ${title}`} disabled={ends === 'end'} onClick={() => move(1)}><ChevronRight /></button>
          </>
        )}
      </div>
      <ul className="cards" ref={row} onScroll={check}>{children}</ul>
    </section>
  );
}
