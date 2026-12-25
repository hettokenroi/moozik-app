import { Search as Glass, X } from 'lucide-react';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { albumPaths, artistPaths, bundles, genrePaths, place, type Bundle } from '../bundles';
import { fold, genreName, slug } from '../catalog';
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

/** Ô tìm kiếm: nằm trên thanh đầu trang ở màn hình rộng, và trong trang Tìm kiếm trên điện thoại. */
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
        ref={input} value={text} placeholder="Bạn muốn nghe gì?" aria-label="Tìm bài hát, nghệ sĩ, album, playlist" enterKeyHint="search" autoComplete="off"
        onFocus={() => auto && !text && go('/tim')}
        onChange={(e) => {
          setQ(e.target.value);
          if (auto) go('/tim');
        }}
      />
      {text && <button className="icon" aria-label="Xoá chữ đang tìm" onClick={() => { setQ(''); input.current?.focus(); }}><X /></button>}
    </div>
  );
}

const TABS = ['Tất cả', 'Bài hát', 'Nghệ sĩ', 'Album', 'Playlist'] as const;

export function Search() {
  const s = useStore();
  const text = useQ();
  const wide = useMedia('(min-width: 900px)');
  const [tab, setTab] = useState<(typeof TABS)[number]>('Tất cả');
  useTitle('Tìm kiếm');

  const words = fold(text).split(/\s+/).filter(Boolean);
  const hit = (t: string) => words.every((w) => fold(t).includes(w));
  const songs = words.length ? allSongs(s).filter((x) => hit(`${x.title} ${x.artist} ${genreName(x.genre)}`)) : [];
  // Bài có tên khớp đứng trước bài chỉ khớp nghệ sĩ hoặc thể loại.
  songs.sort((a, b) => Number(hit(b.title)) - Number(hit(a.title)));
  const find = (paths: string[]) => (words.length ? bundles(paths, s).filter((b) => hit(b.name)) : []);
  const artists = find([...new Set([...artistPaths(s), ...s.mine.map((x) => `/nghe-si/${slug(x.artist)}`)])]);
  const lists = find([...genrePaths(s), '/yeu-thich', '/nhac-cua-toi', ...s.data.playlists.map((p) => `/playlist/${p.id}`)]);
  const discs = find(albumPaths());
  const best: Bundle | undefined = artists[0] ?? discs[0] ?? lists[0];
  const total = songs.length + artists.length + lists.length + discs.length;
  const from: Place = { kind: 'Tìm kiếm', name: `"${text.trim()}"`, to: '/tim' };
  const show = (t: (typeof TABS)[number]) => tab === 'Tất cả' || tab === t;
  const group = (name: 'Nghệ sĩ' | 'Album' | 'Playlist', list: Bundle[]) =>
    show(name) && list.length > 0 && <section className="shelf"><h2>{name}</h2><ul className="cards wrap">{list.map((b) => <BundleCard key={b.to} b={b} />)}</ul></section>;

  return (
    <div className="page search">
      <h1 className={wide ? 'hidden' : undefined}>Tìm kiếm</h1>
      {!wide && <SearchBox />}
      {words.length > 0 ? (
        <>
          <div className="chips" role="group" aria-label="Loại kết quả">
            {TABS.map((t) => <button key={t} className="chip" aria-pressed={tab === t} onClick={() => setTab(t)}>{t}</button>)}
          </div>
          <p className={total ? 'hidden' : 'muted'} role="status">{total ? `${total} kết quả` : `Không có gì khớp với "${text.trim()}". Thử gõ ít chữ hơn, không cần dấu.`}</p>
          <div className={tab === 'Tất cả' && best && songs.length ? 'results' : undefined}>
            {tab === 'Tất cả' && best && (
              <section>
                <h2>Kết quả hàng đầu</h2>
                <div className="best">
                  <a href={`#${best.to}`}><span className={best.round ? 'best-art round' : 'best-art'}>{best.art}</span><strong>{best.name}</strong><span className="muted">{best.kind}</span></a>
                  <PlayFab ids={best.songs.map((x) => x.id)} from={place(best)} />
                </div>
              </section>
            )}
            {show('Bài hát') && songs.length > 0 && (
              <section>
                <h2>Bài hát</h2>
                <SongTable songs={tab === 'Tất cả' ? songs.slice(0, 4) : songs} list={songs.map((x) => x.id)} from={from} brief />
              </section>
            )}
          </div>
          {group('Nghệ sĩ', artists)}
          {group('Album', discs)}
          {group('Playlist', lists)}
          {total > 0 && !(show('Bài hát') && songs.length) && !(show('Nghệ sĩ') && artists.length) && !(show('Album') && discs.length) && !(show('Playlist') && lists.length)
            && <p className="muted">Không có {tab.toLowerCase()} nào khớp.</p>}
        </>
      ) : (
        <section>
          <h2>Duyệt tìm tất cả</h2>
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
