import { useState } from 'react';
import { albumPaths, artistPaths, bundle, bundles, genrePaths, place } from '../bundles';
import { catalog, clock, genreName } from '../catalog';
import { Avatar } from '../components/Avatar';
import { BundleCard, PlayFab, Shelf, SongCard } from '../components/cards';
import { Cover, Disc } from '../components/Cover';
import { Bell } from '../components/Bell';
import { textOn } from '../cover';
import { currentId, now, playList, resumeAt, toggle, usePlayer } from '../player';
import { useTitle } from '../router';
import { allSongs, findSong, pickSongs, useStore, useUser } from '../store';
import type { Place, Song } from '../types';

const greeting = (h = new Date().getHours()) => (h < 4 ? 'Khuya rồi' : h < 11 ? 'Chào buổi sáng' : h < 14 ? 'Chào buổi trưa' : h < 18 ? 'Chào buổi chiều' : 'Chào buổi tối');
/** Tên để chào: "Nguyễn Văn An" và "An Nguyễn" đều gọi là "An". */
const SURNAMES = /^(Nguyễn|Trần|Lê|Phạm|Hoàng|Huỳnh|Phan|Vũ|Võ|Đặng|Bùi|Đỗ|Hồ|Ngô|Dương|Lý|Đinh|Trương|Đoàn)$/i;
const callName = (name: string) => {
  const words = name.trim().split(/\s+/);
  return SURNAMES.test(words[words.length - 1]) ? words[0] : words[words.length - 1];
};
const HOME = (name: string): Place => ({ kind: 'Trang chủ', name, to: `/#${name}` });
let kept = '';

/** Tấm lớn đầu trang: bài đang nghe dở, hoặc một album gợi ý cho người mới. */
function Banner() {
  const s = useStore();
  const { data } = s;
  const { playing, from } = usePlayer();
  const id = currentId() ?? data.last?.id;
  const song = id ? findSong(id) : undefined;
  if (!song) {
    const b = bundle(albumPaths()[0], s)!;
    return <Tile song={b.face!} lead="Album mới" title={b.name} sub={`${b.songs.length} bài, ${b.sub}`} label="Nghe album" onPlay={() => playList(b.songs.map((s) => s.id), undefined, place(b))} />;
  }
  // Vừa mở app thì trình phát chưa kịp về chỗ cũ, nên lấy vị trí đã lưu.
  const at = now() || resumeAt(data.last, song);
  const src = from ?? data.last?.from;
  return (
    <Tile
      song={song} title={song.title} sub={song.artist}
      lead={src && !src.to.startsWith('/#') ? `Từ ${src.kind.toLowerCase()} ${src.name}` : 'Bài đang nghe'}
      label={playing ? 'Tạm dừng' : at > 1 ? `Nghe tiếp từ ${clock(at)}` : 'Nghe bài này'}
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
  const starters = pickSongs(['jingle-bells', 'xa-lo-nua-dem', 'canon', 'mua-dau-hem', 'cup-dien', 'dem-thanh', 'gymnopedie', 'thang-may-so-8']).filter(inGenre);
  const top = loved.length >= 4 ? loved : [...loved, ...starters.filter((x) => !loved.includes(x))].slice(0, 8);
  const recent = pickSongs(s.data.recent).filter(inGenre).slice(0, 10);
  const own = allSongs(s).filter((x) => inGenre(x) && (s.data.plays[x.id] ?? 0) > 1).sort((a, b) => s.data.plays[b.id] - s.data.plays[a.id]).slice(0, 10);
  const some = (paths: string[]) => bundles(paths, s).filter((b) => b.songs.some(inGenre));
  const tiles = bundles([...new Set(['/yeu-thich', ...s.data.places, ...s.data.playlists.map((p) => `/playlist/${p.id}`), ...albumPaths()])], s);
  // Đủ hàng mới đẹp: 8 ô, hoặc 4 ô khi chưa có nhiều.
  tiles.length = tiles.length < 8 ? 4 : 8;
  const ids = (list: Song[]) => list.map((x) => x.id);

  return (
    <div className="home">
      <header className="home-head">
        <a href="#/ca-nhan" aria-label="Trang cá nhân" className="only-small"><Avatar user={user} /></a>
        <div className="chips" role="group" aria-label="Lọc theo thể loại">
          <button className="chip" aria-pressed={!genre} onClick={() => pick('')}>Tất cả</button>
          {genrePaths(s).map((p) => {
            const g = p.split('/')[2];
            return <button key={g} className="chip" aria-pressed={genre === g} onClick={() => pick(genre === g ? '' : g)}>{genreName(g)}</button>;
          })}
        </div>
        <span className="only-small"><Bell /></span>
      </header>

      <h1>{genre ? genreName(genre) : `${greeting()}, ${callName(user.name)}`}</h1>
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
        <Shelf title={loved.length >= 4 ? 'Được yêu thích nhất' : 'Nghe thử'}>
          {top.map((x) => <SongCard key={x.id} song={x} sub={likes(x) ? `${x.artist}, ${likes(x)} lượt thích` : x.artist} list={ids(top)} from={HOME('Được yêu thích')} art={<Cover song={x} />} />)}
        </Shelf>
      )}
      {some(albumPaths()).length > 0 && <Shelf title="Album cho bạn">{some(albumPaths()).map((b) => <BundleCard key={b.to} b={b} />)}</Shelf>}
      {own.length > 2 && (
        <Shelf title="Bạn nghe nhiều nhất">
          {own.map((x) => <SongCard key={x.id} song={x} sub={`${s.data.plays[x.id]} lượt nghe`} list={ids(own)} from={HOME('Nghe nhiều nhất')} art={<Cover song={x} />} />)}
        </Shelf>
      )}
      {recent.length > 2 && (
        <Shelf title="Mới nghe gần đây">
          {recent.map((x) => <SongCard key={x.id} song={x} sub={x.artist} list={ids(recent)} from={HOME('Mới nghe gần đây')} art={<Cover song={x} />} />)}
        </Shelf>
      )}
      <Shelf title="Nghệ sĩ">{some(artistPaths(s)).map((b) => <BundleCard key={b.to} b={b} />)}</Shelf>
      {!genre && <Shelf title="Nghe theo thể loại" more="/tim">{bundles(genrePaths(s), s).map((b) => <BundleCard key={b.to} b={b} />)}</Shelf>}
    </div>
  );
}
