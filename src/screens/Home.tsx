import { useState } from 'react';
import { albumPaths, artistPaths, bundle, bundles, count, genrePaths, place } from '../bundles';
import { catalog, clock, genreName, many } from '../catalog';
import { Avatar } from '../components/Avatar';
import { BundleCard, PlayFab, Shelf, SongCard } from '../components/cards';
import { Cover, Disc } from '../components/Cover';
import { Bell } from '../components/Bell';
import { textOn } from '../cover';
import { currentId, now, playList, resumeAt, toggle, usePlayer } from '../player';
import { useTitle } from '../router';
import { allSongs, findSong, pickSongs, useStore, useUser } from '../store';
import type { Place, Song } from '../types';

const greeting = (h = new Date().getHours()) => (h < 4 ? 'Up late' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening');
/** Keeps a short name on one line. */
const together = (name: string) => (name.length > 20 ? name : name.replace(/ /g, '\u00a0'));
const HOME = (name: string): Place => ({ kind: 'Home', name, to: `/#${name}` });
let kept = '';

/** The big panel at the top: the last song, or a suggested album for newcomers. */
function Banner() {
  const s = useStore();
  const { data } = s;
  const { playing, from } = usePlayer();
  const id = currentId() ?? data.last?.id;
  const song = id ? findSong(id) : undefined;
  if (!song) {
    const b = bundle(albumPaths()[0], s)!;
    return <Tile song={b.face!} lead="New album" title={b.name} sub={`${count(b.songs.length)}, ${b.sub}`} label="Play album" onPlay={() => playList(b.songs.map((s) => s.id), undefined, place(b))} />;
  }
  // Right after opening, the player hasn't returned to its old spot yet, so use the saved position.
  const at = now() || resumeAt(data.last, song);
  const src = from ?? data.last?.from;
  return (
    <Tile
      song={song} title={song.title} sub={song.artist}
      lead={src && !src.to.startsWith('/#') ? `From ${src.kind.toLowerCase()} ${src.name}` : 'Now playing'}
      label={playing ? 'Pause' : at > 1 ? `Resume from ${clock(at)}` : 'Play this song'}
      onPlay={() => (currentId() ? toggle() : playList(allSongs().map((s) => s.id), song.id))}
    />
  );
}
function Tile({ song, lead, title, sub, label, onPlay }: { song: Song; lead: string; title: string; sub: string; label: string; onPlay: () => void }) {
  return (
    <section className="banner" style={{ background: song.colors[0], color: textOn(song.colors[0]) }}>
      <div className="banner-text">
        <p>{lead}</p>
        <h2>{title}</h2>
        <p>{sub}</p>
        <button className="btn solid" onClick={onPlay}>{label}</button>
      </div>
      <Disc song={song} />
    </section>
  );
}

export function Home() {
  const s = useStore();
  const user = useUser()!;
  const [genre, setGenre] = useState(kept);
  const pick = (g: string) => setGenre((kept = g));
  useTitle('');

  const inGenre = (x: Song) => !genre || x.genre === genre;
  const likes = (x: Song) => s.stats.likes[x.id] ?? 0;
  const plays = (x: Song) => s.stats.plays[x.id] ?? 0;
  const pool = [...catalog, ...s.shared].filter(inGenre);
  const loved = [...pool].filter(likes).sort((a, b) => likes(b) - likes(a) || plays(b) - plays(a)).slice(0, 10);
  const starters = pickSongs(['jingle-bells', 'midnight-highway', 'canon', 'rain-in-the-alley', 'blackout', 'silent-night', 'gymnopedie', 'elevator-no-8']).filter(inGenre);
  const top = loved.length >= 4 ? loved : [...loved, ...starters.filter((x) => !loved.includes(x))].slice(0, 8);
  const recent = pickSongs(s.data.recent).filter(inGenre).slice(0, 10);
  const own = allSongs(s).filter((x) => inGenre(x) && (s.data.plays[x.id] ?? 0) > 1).sort((a, b) => s.data.plays[b.id] - s.data.plays[a.id]).slice(0, 10);
  const some = (paths: string[]) => bundles(paths, s).filter((b) => b.songs.some(inGenre));
  const tiles = bundles([...new Set(['/liked', ...s.data.places, ...s.data.playlists.map((p) => `/playlist/${p.id}`), ...albumPaths()])], s);
  // Full rows look best: 8 tiles, or 4 when there isn't much yet.
  tiles.length = tiles.length < 8 ? 4 : 8;
  const ids = (list: Song[]) => list.map((x) => x.id);

  return (
    <div className="home">
      <header className="home-head">
        <a href="#/profile" aria-label="Your profile" className="only-small"><Avatar user={user} /></a>
        <div className="chips" role="group" aria-label="Filter by genre">
          <button className="chip" aria-pressed={!genre} onClick={() => pick('')}>All</button>
          {genrePaths(s).map((p) => {
            const g = p.split('/')[2];
            return <button key={g} className="chip" aria-pressed={genre === g} onClick={() => pick(genre === g ? '' : g)}>{genreName(g)}</button>;
          })}
        </div>
        <span className="only-small"><Bell /></span>
      </header>

      <h1>{genre ? genreName(genre) : `${greeting()}, ${together(user.name)}`}</h1>
      {!genre && (
        <>
          <ul className="tiles">
            {tiles.map((b) => (
              <li key={b.to}>
                <a href={`#${b.to}`}><span className="tile-art">{b.art}</span><span>{b.name}</span></a>
                <PlayFab ids={ids(b.songs)} from={place(b)} />
              </li>
            ))}
          </ul>
          <Banner />
        </>
      )}

      {top.length > 0 && (
        <Shelf title={loved.length >= 4 ? 'Most liked' : 'Try these'}>
          {top.map((x) => <SongCard key={x.id} song={x} sub={likes(x) ? `${x.artist}, ${many(likes(x), 'like')}` : x.artist} list={ids(top)} from={HOME('Most liked')} art={<Cover song={x} />} />)}
        </Shelf>
      )}
      {some(albumPaths()).length > 0 && <Shelf title="Albums for you">{some(albumPaths()).map((b) => <BundleCard key={b.to} b={b} />)}</Shelf>}
      {own.length > 2 && (
        <Shelf title="Your most played">
          {own.map((x) => <SongCard key={x.id} song={x} sub={many(s.data.plays[x.id], 'play')} list={ids(own)} from={HOME('Most played')} art={<Cover song={x} />} />)}
        </Shelf>
      )}
      {recent.length > 2 && (
        <Shelf title="Recently played">
          {recent.map((x) => <SongCard key={x.id} song={x} sub={x.artist} list={ids(recent)} from={HOME('Recently played')} art={<Cover song={x} />} />)}
        </Shelf>
      )}
      <Shelf title="Artists">{some(artistPaths(s)).map((b) => <BundleCard key={b.to} b={b} />)}</Shelf>
      {!genre && <Shelf title="Browse by genre" more="/search">{bundles(genrePaths(s), s).map((b) => <BundleCard key={b.to} b={b} />)}</Shelf>}
    </div>
  );
}
