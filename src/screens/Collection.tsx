import { ArrowLeft, CircleCheck, CirclePlus, MoreHorizontal, Plus, Shuffle } from 'lucide-react';
import type { CSSProperties, ReactNode } from 'react';
import { bundle, bundles, count, place } from '../bundles';
import { aboutArtist } from '../catalog';
import { BundleCard, PlayFab, Shelf } from '../components/cards';
import { anchorOf, openDialog } from '../components/dialog';
import { CreateMenu, PlaylistMenu, SongTable } from '../components/songs';
import { textOn } from '../cover';
import { toggleShuffle, usePlayer } from '../player';
import { back, useTitle } from '../router';
import { MAX_SONGS, toggleSaved, useStore, useUser } from '../store';
import type { Song } from '../types';

const length = (songs: Song[]) => {
  const min = Math.round(songs.reduce((n, s) => n + s.duration, 0) / 60);
  return min < 1 ? 'dưới 1 phút' : min < 60 ? `${min} phút` : `${Math.floor(min / 60)} giờ ${min % 60} phút`;
};

export function Missing() {
  useTitle('Không có trang này');
  return <div className="page"><h1>Không có trang này</h1><p>Mục bạn mở có thể đã bị xoá.</p><p><a className="btn" href="#/">Về trang chủ</a></p></div>;
}

const EMPTY: Record<string, ReactNode> = {
  'yeu-thich': <><p>Bấm hình trái tim cạnh một bài để lưu vào đây.</p><a className="btn" href="#/tim">Tìm bài hát</a></>,
  playlist: <><p>Mở nút ba chấm cạnh một bài rồi chọn "Thêm vào playlist".</p><a className="btn" href="#/tim">Tìm bài hát</a></>,
  'nhac-cua-toi': <p>Chọn file MP3, M4A hoặc WAV trên máy, tối đa 25 MB mỗi bài. Đặt tên file kiểu "Nghệ sĩ - Tên bài" thì app tự điền giúp.</p>,
};

export function Collection({ path }: { path: string }) {
  const s = useStore();
  const user = useUser()!;
  const { shuffle } = usePlayer();
  const b = bundle(path, s);
  useTitle(b?.name ?? '');
  if (!b) return <Missing />;
  const [, type, id] = path.split('/');
  const ids = b.songs.map((x) => x.id);
  const ground = b.colors?.[0] ?? b.face?.colors[0];
  const key = type === 'album' ? `album:${id}` : type === 'nghe-si' ? `artist:${id}` : '';
  const saved = s.data.saved.includes(key);
  const away = (type === 'playlist' ? s.data.playlists.find((p) => p.id === id)!.songs.length : type === 'yeu-thich' ? s.data.likes.length : 0) - b.songs.length;
  const artistAlbums = type === 'nghe-si' ? bundles([...new Set(b.songs.map((x) => x.album).filter(Boolean))].map((a) => `/album/${a}`), s) : [];
  const owner = ['playlist', 'yeu-thich', 'nhac-cua-toi'].includes(type) ? user.name : b.kind === 'Thể loại' ? '' : b.sub;
  const facts = [owner, b.songs.length ? `${count(b.songs.length)}, ${length(b.songs)}` : 'Chưa có bài nào', type === 'nhac-cua-toi' ? `còn thêm được ${MAX_SONGS - s.mine.length} bài` : ''].filter(Boolean);

  return (
    <div className="collection" style={ground ? { '--ground': ground, '--ink': textOn(ground) } as CSSProperties : undefined}>
      <header>
        <button className="icon back only-small" onClick={() => back(type === 'the-loai' ? '/tim' : '/')} aria-label="Quay lại"><ArrowLeft /></button>
        <div className={b.round ? 'face round' : 'face'}>{b.art}</div>
        <div className="face-text">
          <p>{b.kind}</p>
          <h1>{b.name}</h1>
          <p>{type === 'nghe-si' ? `${aboutArtist(b.name)} ${facts[1]}`.trim() : facts.join(', ')}</p>
        </div>
      </header>
      <div className="collection-body">
        <div className="tools">
          <PlayFab ids={ids} from={place(b)} className="large" />
          {b.songs.length > 1 && <button className="icon mode" aria-pressed={shuffle} onClick={toggleShuffle} aria-label="Phát ngẫu nhiên"><Shuffle /></button>}
          {type === 'album' && (
            <button className="icon save" aria-pressed={saved} aria-label={saved ? 'Bỏ khỏi thư viện' : 'Lưu vào thư viện'} onClick={() => toggleSaved(key)}>{saved ? <CircleCheck /> : <CirclePlus />}</button>
          )}
          {type === 'nghe-si' && <button className="btn line small" aria-pressed={saved} onClick={() => toggleSaved(key)}>{saved ? 'Đang theo dõi' : 'Theo dõi'}</button>}
          {type === 'playlist' && (
            <button className="icon" aria-label="Tuỳ chọn playlist" onClick={(e) => openDialog(<PlaylistMenu id={id} name={b.name} leave={() => back('/')} />, anchorOf(e))}><MoreHorizontal /></button>
          )}
          {type === 'nhac-cua-toi' && <button className="btn small" onClick={(e) => openDialog(<CreateMenu />, anchorOf(e))}><Plus /> Thêm nhạc</button>}
        </div>
        {type === 'nghe-si' && <h2>Phổ biến</h2>}
        {b.songs.length ? (
          <SongTable
            songs={b.songs} from={place(b)} playlist={type === 'playlist' ? id : undefined} plays={type !== 'nhac-cua-toi'}
          />
        ) : <div className="empty">{EMPTY[type]}</div>}
        {away > 0 && <p className="muted small">{count(away)} trong danh sách này không còn trong app.</p>}
        {artistAlbums.length > 0 && <Shelf title="Album">{artistAlbums.map((a) => <BundleCard key={a.to} b={a} />)}</Shelf>}
      </div>
    </div>
  );
}
