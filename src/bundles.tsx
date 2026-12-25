// Albums, playlists, artists, genres, liked songs... are all "a group of songs with its own page".
// Home, the library, search and the detail page all share this description.
import type { ReactNode } from 'react';
import { aboutArtist, albums, catalog, genreName, genres, many, slug } from './catalog';
import { Cover, PlaylistCover, SignCover } from './components/Cover';
import { allSongs, findSong, pickSongs, type State } from './store';
import type { Place, Song } from './types';

export interface Bundle {
  to: string;
  kind: string;
  name: string;
  songs: Song[];
  /** The line under the name. */
  sub: string;
  /** The song whose colours fill the page background. */
  face?: Song;
  colors?: [string, string];
  art: ReactNode;
  round?: boolean;
}

export const count = (n: number) => many(n, 'song');
export const place = (b: Bundle): Place => ({ kind: b.kind, name: b.name, to: b.to });

const LIKES: [string, string] = ['#ffd21f', '#16171d'];
const MINE: [string, string] = ['#2f6f8f', '#ffffff'];

export function bundle(to: string, s: State): Bundle | null {
  const [, a, id] = to.split('/');
  switch (a) {
    case 'album': {
      const al = albums.find((x) => x.id === id);
      if (!al) return null;
      const songs = catalog.filter((x) => x.album === id);
      const names = new Set(songs.map((x) => x.artist));
      const face = findSong(al.cover)!;
      return { to, kind: 'Album', name: al.name, songs, sub: names.size === 1 ? songs[0].artist : 'Various artists', face, art: <Cover song={face} /> };
    }
    case 'playlist': {
      const p = s.data.playlists.find((x) => x.id === id);
      if (!p) return null;
      const songs = pickSongs(p.songs);
      return { to, kind: 'Playlist', name: p.name, songs, sub: songs.length ? count(songs.length) : 'No songs yet', face: songs[0], art: <PlaylistCover songs={songs} /> };
    }
    case 'artist': {
      const all = allSongs(s).filter((x) => slug(x.artist) === id);
      if (!all.length) return null;
      const [face] = all;
      const name = face.artist;
      // The most played songs come first, and the play button follows the same order.
      const songs = [...all].sort((x, y) => (s.stats.plays[y.id] ?? 0) - (s.stats.plays[x.id] ?? 0));
      return { to, kind: 'Artist', name, songs, sub: aboutArtist(name) || count(songs.length), face, art: <Cover song={face} />, round: true };
    }
    case 'genre': {
      const songs = allSongs(s).filter((x) => x.genre === id);
      if (!songs.length) return null;
      return { to, kind: 'Genre', name: genreName(id), songs, sub: count(songs.length), face: songs[1] ?? songs[0], art: <PlaylistCover songs={songs} /> };
    }
    case 'liked': {
      const songs = pickSongs(s.data.likes);
      return { to, kind: 'Playlist', name: 'Liked songs', songs, sub: count(songs.length), colors: LIKES, art: <SignCover sign="heart" colors={LIKES} /> };
    }
    case 'my-music':
      return { to, kind: 'Playlist', name: 'My music', songs: s.mine, sub: s.mine.length ? count(s.mine.length) : 'Add your songs', colors: MINE, art: <SignCover sign="up" colors={MINE} /> };
    default:
      return null;
  }
}

export const bundles = (paths: string[], s: State) => paths.map((p) => bundle(p, s)).filter((b): b is Bundle => !!b);

export const albumPaths = () => [...albums].sort((a, b) => b.added - a.added).map((a) => `/album/${a.id}`);
export const artistPaths = (s: State) => [...new Set([...catalog, ...s.shared].map((x) => `/artist/${slug(x.artist)}`))];
export const genrePaths = (s: State) => genres.filter((g) => allSongs(s).some((x) => x.genre === g.id)).map((g) => `/genre/${g.id}`);
export const savedPaths = (s: State) => s.data.saved.map((k) => k.replace(/^album:/, '/album/').replace(/^artist:/, '/artist/'));
