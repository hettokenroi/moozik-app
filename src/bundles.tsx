// Album, playlist, nghệ sĩ, thể loại, bài đã thích... đều là "một nhóm bài có trang riêng".
// Trang chủ, thư viện, tìm kiếm và trang chi tiết cùng dùng chung cách mô tả này.
import type { ReactNode } from 'react';
import { aboutArtist, albums, catalog, genreName, genres, slug } from './catalog';
import { Cover, PlaylistCover, SignCover } from './components/Cover';
import { allSongs, findSong, pickSongs, type State } from './store';
import type { Place, Song } from './types';

export interface Bundle {
  to: string;
  kind: string;
  name: string;
  songs: Song[];
  /** Dòng phụ dưới tên. */
  sub: string;
  /** Bài lấy màu nền cho trang. */
  face?: Song;
  colors?: [string, string];
  art: ReactNode;
  round?: boolean;
}

export const count = (n: number) => `${n} bài`;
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
      return { to, kind: 'Album', name: al.name, songs, sub: names.size === 1 ? songs[0].artist : 'Nhiều nghệ sĩ', face, art: <Cover song={face} /> };
    }
    case 'playlist': {
      const p = s.data.playlists.find((x) => x.id === id);
      if (!p) return null;
      const songs = pickSongs(p.songs);
      return { to, kind: 'Playlist', name: p.name, songs, sub: songs.length ? count(songs.length) : 'Chưa có bài nào', face: songs[0], art: <PlaylistCover songs={songs} /> };
    }
    case 'nghe-si': {
      const all = allSongs(s).filter((x) => slug(x.artist) === id);
      if (!all.length) return null;
      const [face] = all;
      const name = face.artist;
      // Bài nhiều người nghe đứng trước, và nút phát cũng phát theo đúng thứ tự này.
      const songs = [...all].sort((x, y) => (s.stats.plays[y.id] ?? 0) - (s.stats.plays[x.id] ?? 0));
      return { to, kind: 'Nghệ sĩ', name, songs, sub: aboutArtist(name) || count(songs.length), face, art: <Cover song={face} />, round: true };
    }
    case 'the-loai': {
      const songs = allSongs(s).filter((x) => x.genre === id);
      if (!songs.length) return null;
      return { to, kind: 'Thể loại', name: genreName(id), songs, sub: count(songs.length), face: songs[1] ?? songs[0], art: <PlaylistCover songs={songs} /> };
    }
    case 'yeu-thich': {
      const songs = pickSongs(s.data.likes);
      return { to, kind: 'Playlist', name: 'Bài đã thích', songs, sub: count(songs.length), colors: LIKES, art: <SignCover sign="heart" colors={LIKES} /> };
    }
    case 'nhac-cua-toi':
      return { to, kind: 'Playlist', name: 'Nhạc của tôi', songs: s.mine, sub: s.mine.length ? count(s.mine.length) : 'Thêm nhạc từ máy', colors: MINE, art: <SignCover sign="up" colors={MINE} /> };
    default:
      return null;
  }
}

export const bundles = (paths: string[], s: State) => paths.map((p) => bundle(p, s)).filter((b): b is Bundle => !!b);

export const albumPaths = () => [...albums].sort((a, b) => b.added - a.added).map((a) => `/album/${a.id}`);
export const artistPaths = (s: State) => [...new Set([...catalog, ...s.shared].map((x) => `/nghe-si/${slug(x.artist)}`))];
export const genrePaths = (s: State) => genres.filter((g) => allSongs(s).some((x) => x.genre === g.id)).map((g) => `/the-loai/${g.id}`);
export const savedPaths = (s: State) => s.data.saved.map((k) => k.replace(/^album:/, '/album/').replace(/^artist:/, '/nghe-si/'));
