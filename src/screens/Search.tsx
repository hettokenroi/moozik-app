import { Search as Glass, X } from 'lucide-react';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { albumPaths, artistPaths, bundles, genrePaths, place, type Bundle } from '../bundles';
import { fold, genreName, many, slug } from '../catalog';
import { BundleCard, PlayFab } from '../components/cards';
import { Cover } from '../components/Cover';
import { SongTable } from '../components/songs';
import { textOn } from '../cover';
import { go, useMedia, useTitle } from '../router';
import { allSongs, useStore } from '../store';
import type { Place } from '../types';

let q = '';
const subs = new Set<() => void>();
const setQ = (v: string) => {
  q = v;
  subs.forEach((f) => f());
};
const useQ = () => useSyncExternalStore((f) => (subs.add(f), () => void subs.delete(f)), () => q);

/** The search box: in the top bar on a wide screen, and on the Search page on a phone. */
export function SearchBox({ auto }: { auto?: boolean }) {
  const text = useQ();
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!auto) return;
    const f = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        input.current?.focus();
      }
    };
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
  }, [auto]);
  return (
    <div className="searchbar" role="search">
      <Glass aria-hidden="true" />
      <input
        ref={input} value={text} placeholder="What do you want to play?" aria-label="Search songs, artists, albums and playlists" enterKeyHint="search" autoComplete="off"
        onFocus={() => auto && !text && go('/search')}
        onChange={(e) => {
          setQ(e.target.value);
          if (auto) go('/search');
        }}
      />
      {text && <button className="icon" aria-label="Clear search" onClick={() => { setQ(''); input.current?.focus(); }}><X /></button>}
    </div>
  );
}

const TABS = ['All', 'Songs', 'Artists', 'Albums', 'Playlists'] as const;

export function Search() {
  const s = useStore();
  const text = useQ();
  const wide = useMedia('(min-width: 900px)');
  const [tab, setTab] = useState<(typeof TABS)[number]>('All');
  useTitle('Search');

  const words = fold(text).split(/\s+/).filter(Boolean);
  const hit = (t: string) => words.every((w) => fold(t).includes(w));
  const songs = words.length ? allSongs(s).filter((x) => hit(`${x.title} ${x.artist} ${genreName(x.genre)}`)) : [];
  // Songs whose title matches come before those matching only by artist or genre.
  songs.sort((a, b) => Number(hit(b.title)) - Number(hit(a.title)));
  const find = (paths: string[]) => (words.length ? bundles(paths, s).filter((b) => hit(b.name)) : []);
  const artists = find([...new Set([...artistPaths(s), ...s.mine.map((x) => `/artist/${slug(x.artist)}`)])]);
  const lists = find([...genrePaths(s), '/liked', '/my-music', ...s.data.playlists.map((p) => `/playlist/${p.id}`)]);
  const discs = find(albumPaths());
  const best: Bundle | undefined = artists[0] ?? discs[0] ?? lists[0];
  const total = songs.length + artists.length + lists.length + discs.length;
  const from: Place = { kind: 'Search', name: `"${text.trim()}"`, to: '/search' };
  const show = (t: (typeof TABS)[number]) => tab === 'All' || tab === t;
  const group = (name: 'Artists' | 'Albums' | 'Playlists', list: Bundle[]) =>
    show(name) && list.length > 0 && <section className="shelf"><h2>{name}</h2><ul className="cards wrap">{list.map((b) => <BundleCard key={b.to} b={b} />)}</ul></section>;

  return (
    <div className="page search">
      <h1 className={wide ? 'hidden' : undefined}>Search</h1>
      {!wide && <SearchBox />}
      {words.length > 0 ? (
        <>
          <div className="chips" role="group" aria-label="Type of result">
            {TABS.map((t) => <button key={t} className="chip" aria-pressed={tab === t} onClick={() => setTab(t)}>{t}</button>)}
          </div>
          <p className={total ? 'hidden' : 'muted'} role="status">{total ? many(total, 'result') : `Nothing matches "${text.trim()}". Try fewer letters. Accents don't matter.`}</p>
          <div className={tab === 'All' && best && songs.length ? 'results' : undefined}>
            {tab === 'All' && best && (
              <section>
                <h2>Top result</h2>
                <div className="best">
                  <a href={`#${best.to}`}><span className={best.round ? 'best-art round' : 'best-art'}>{best.art}</span><strong>{best.name}</strong><span className="muted">{best.kind}</span></a>
                  <PlayFab ids={best.songs.map((x) => x.id)} from={place(best)} />
                </div>
              </section>
            )}
            {show('Songs') && songs.length > 0 && (
              <section>
                <h2>Songs</h2>
                <SongTable songs={tab === 'All' ? songs.slice(0, 4) : songs} list={songs.map((x) => x.id)} from={from} brief />
              </section>
            )}
          </div>
          {group('Artists', artists)}
          {group('Albums', discs)}
          {group('Playlists', lists)}
          {total > 0 && !(show('Songs') && songs.length) && !(show('Artists') && artists.length) && !(show('Albums') && discs.length) && !(show('Playlists') && lists.length)
            && <p className="muted">No matching {tab.toLowerCase()}.</p>}
        </>
      ) : (
        <section>
          <h2>Browse all</h2>
          <ul className="genres">
            {bundles([...genrePaths(s), ...albumPaths()], s).map((b) => (
              <li key={b.to}>
                <a href={`#${b.to}`} style={{ background: b.face!.colors[0], color: textOn(b.face!.colors[0]) }}>
                  <span>{b.name}</span>
                  <Cover song={b.songs[b.songs.length - 1]} />
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
