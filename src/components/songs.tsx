import {
  Check, Clock3, CloudOff, Disc3, Heart, ListEnd, ListPlus, MicVocal, MoreHorizontal, Pencil, Play, Plus, Trash2, Upload, X,
} from 'lucide-react';
import { useRef, useState } from 'react';
import { albums, clock, genres, slug } from '../catalog';
import { dropFromQueue, playList, playNext, useCurrentSong, usePlayer } from '../player';
import { go } from '../router';
import {
  addToPlaylist, canUpload, createPlaylist, deletePlaylist, editSong, importFiles, pickSongs, removeFromPlaylist, removeSong, renamePlaylist, toast, toggleLike,
  useStore,
} from '../store';
import type { Place, Song } from '../types';
import { Cover, PlaylistCover } from './Cover';
import { anchorOf, closeDialog, DialogTitle, openDialog } from './dialog';
import { Field } from './Field';

export function LikeButton({ song }: { song: Song }) {
  const liked = useStore().data.likes.includes(song.id);
  return (
    <button className="icon like" aria-pressed={liked} aria-label={`Thích ${song.title}`} onClick={() => toggleLike(song.id)}>
      <Heart fill={liked ? 'currentColor' : 'none'} />
    </button>
  );
}

/* ---------- Hộp thoại ---------- */

function NameForm({ title, action, initial = '', onSave }: { title: string; action: string; initial?: string; onSave: (name: string) => void }) {
  const [name, setName] = useState(initial);
  const [error, setError] = useState('');
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!name.trim()) return setError('Nhập tên playlist trước đã.');
        onSave(name);
        closeDialog();
      }}
    >
      <DialogTitle>{title}</DialogTitle>
      <Field label="Tên playlist" value={name} onChange={(e) => setName(e.target.value)} error={error} maxLength={60} data-first />
      <div className="actions">
        <button type="button" className="btn quiet" onClick={closeDialog}>Huỷ</button>
        <button className="btn">{action}</button>
      </div>
    </form>
  );
}

function Confirm({ title, text, action, onYes }: { title: string; text: string; action: string; onYes: () => void }) {
  return (
    <>
      <DialogTitle>{title}</DialogTitle>
      <p>{text}</p>
      <div className="actions">
        <button className="btn quiet" onClick={closeDialog} data-first>Huỷ</button>
        <button className="btn danger" onClick={() => { onYes(); closeDialog(); }}>{action}</button>
      </div>
    </>
  );
}

export const newPlaylist = () =>
  openDialog(<NameForm title="Tạo playlist" action="Tạo playlist" onSave={(n) => go(`/playlist/${createPlaylist(n).id}`)} />);

/** Nút "Tạo": playlist mới, hoặc đưa nhạc từ máy lên. */
export function CreateMenu() {
  const { admin } = useStore();
  const file = useRef<HTMLInputElement>(null);
  const shared = useRef(false);
  const pick = (s: boolean) => {
    shared.current = s;
    file.current!.click();
  };
  return (
    <>
      <DialogTitle>Tạo mới</DialogTitle>
      <ul className="menu">
        <li><button onClick={newPlaylist} data-first><ListPlus /><span className="grow">Playlist<small>Gom các bài bạn hay nghe cùng nhau</small></span></button></li>
        <li><button onClick={() => pick(false)}><Upload /><span className="grow">Thêm nhạc từ máy<small>MP3, M4A, WAV. Chỉ mình bạn nghe được</small></span></button></li>
        {admin && canUpload && <li><button onClick={() => pick(true)}><Upload /><span className="grow">Đưa nhạc vào kho chung<small>Mọi người dùng app đều nghe được</small></span></button></li>}
      </ul>
      <input
        ref={file} type="file" accept="audio/*" multiple hidden
        onChange={async (e) => {
          const files = [...(e.target.files ?? [])];
          if (!files.length) return;
          closeDialog();
          go(shared.current ? '/the-loai/other' : '/nhac-cua-toi');
          toast(files.length > 1 ? `Đang thêm ${files.length} bài…` : 'Đang thêm bài…');
          const { added, failed } = await importFiles(files, shared.current);
          toast([added && `Đã thêm ${added} bài.`, failed.length && `Không thêm được: ${failed.join(', ')}.`].filter(Boolean).join(' '));
        }}
      />
    </>
  );
}

function AddToPlaylist({ song }: { song: Song }) {
  const { playlists } = useStore().data;
  return (
    <>
      <DialogTitle>Thêm vào playlist</DialogTitle>
      <p className="muted">{song.title}</p>
      <ul className="menu">
        <li>
          <button
            data-first
            onClick={() => openDialog(
              <NameForm title="Tạo playlist" action="Tạo playlist" onSave={(n) => { createPlaylist(n, [song.id]); toast(`Đã tạo "${n.trim()}" với bài này.`); }} />,
            )}
          >
            <Plus /> Tạo playlist mới
          </button>
        </li>
        {playlists.map((p) => {
          const has = p.songs.includes(song.id);
          return (
            <li key={p.id}>
              <button aria-pressed={has} onClick={() => (has ? removeFromPlaylist(p.id, song.id) : addToPlaylist(p.id, song.id))}>
                <span className="thumb"><PlaylistCover songs={pickSongs(p.songs)} /></span>
                <span className="grow">{p.name}</span>
                {has && <Check aria-label="Đã có trong playlist" />}
              </button>
            </li>
          );
        })}
      </ul>
      <div className="actions"><button className="btn" onClick={closeDialog}>Xong</button></div>
    </>
  );
}

function EditSong({ song }: { song: Song }) {
  const [f, setF] = useState({ title: song.title, artist: song.artist, genre: song.genre });
  const [error, setError] = useState('');
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!f.title.trim()) return setError('Bài hát cần có tên.');
        void editSong(song, { title: f.title.trim(), artist: f.artist.trim() || 'Chưa rõ nghệ sĩ', genre: f.genre });
        closeDialog();
      }}
    >
      <DialogTitle>Sửa thông tin bài hát</DialogTitle>
      <Field label="Tên bài" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} error={error} maxLength={200} data-first />
      <Field label="Nghệ sĩ" value={f.artist} onChange={(e) => setF({ ...f, artist: e.target.value })} maxLength={200} />
      <div className="field">
        <label htmlFor="genre">Thể loại</label>
        <div className="field-box">
          <select id="genre" value={f.genre} onChange={(e) => setF({ ...f, genre: e.target.value })}>
            {genres.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
          </select>
        </div>
      </div>
      <div className="actions">
        <button type="button" className="btn quiet" onClick={closeDialog}>Huỷ</button>
        <button className="btn">Lưu bài hát</button>
      </div>
    </form>
  );
}

export function PlaylistMenu({ id, name, leave }: { id: string; name: string; leave: () => void }) {
  return (
    <>
      <DialogTitle>{name}</DialogTitle>
      <ul className="menu">
        <li><button data-first onClick={() => openDialog(<NameForm title="Đổi tên playlist" action="Lưu tên mới" initial={name} onSave={(n) => renamePlaylist(id, n)} />)}><Pencil /> Đổi tên</button></li>
        <li>
          <button
            onClick={() => openDialog(
              <Confirm
                title="Xoá playlist?" text={`"${name}" sẽ bị xoá. Các bài hát trong đó vẫn còn trong app.`} action="Xoá playlist"
                onYes={() => { leave(); void deletePlaylist(id); toast(`Đã xoá "${name}".`); }}
              />,
            )}
          >
            <Trash2 /> Xoá playlist
          </button>
        </li>
      </ul>
    </>
  );
}

export function SongMenu({ song, playlist }: { song: Song; playlist?: string }) {
  const { admin, data } = useStore();
  const hasQueue = usePlayer().queue.length > 0;
  const liked = data.likes.includes(song.id);
  const album = albums.find((a) => a.id === song.album);
  const own = song.mine || (song.shared && admin);
  return (
    <>
      <div className="menu-head">
        <span className="thumb"><Cover song={song} /></span>
        <div className="grow"><DialogTitle>{song.title}</DialogTitle><p className="muted">{song.artist}</p></div>
        <button className="icon" onClick={closeDialog} aria-label="Đóng"><X /></button>
      </div>
      <ul className="menu">
        <li><button onClick={() => openDialog(<AddToPlaylist song={song} />)}><ListPlus /> Thêm vào playlist</button></li>
        <li><button onClick={() => { toggleLike(song.id); closeDialog(); }}><Heart fill={liked ? 'currentColor' : 'none'} /> {liked ? 'Bỏ thích' : 'Thích bài này'}</button></li>
        {hasQueue && <li><button onClick={() => { playNext(song.id); closeDialog(); }}><ListEnd /> Phát tiếp theo</button></li>}
        <li><button onClick={() => go(`/nghe-si/${slug(song.artist)}`)}><MicVocal /> Mở trang nghệ sĩ</button></li>
        {album && <li><button onClick={() => go(`/album/${album.id}`)}><Disc3 /> Mở album</button></li>}
        {playlist && (
          <li><button onClick={() => { void removeFromPlaylist(playlist, song.id); closeDialog(); toast(`Đã bỏ "${song.title}" khỏi playlist.`); }}><X /> Bỏ khỏi playlist này</button></li>
        )}
        {own && (
          <>
            <li><button onClick={() => openDialog(<EditSong song={song} />)}><Pencil /> Sửa thông tin</button></li>
            <li>
              <button
                onClick={() => openDialog(
                  <Confirm
                    title="Xoá bài hát?" action="Xoá bài hát"
                    text={song.shared ? `"${song.title}" sẽ bị xoá khỏi kho chung, không ai nghe được nữa.` : `"${song.title}" sẽ bị xoá khỏi app và mọi playlist. File gốc trên máy bạn vẫn còn.`}
                    onYes={() => { dropFromQueue(song.id); void removeSong(song); }}
                  />,
                )}
              >
                <Trash2 /> Xoá khỏi app
              </button>
            </li>
          </>
        )}
      </ul>
    </>
  );
}

/* ---------- Bảng bài hát ---------- */

function State({ song }: { song: Song }) {
  const { uploading, here } = useStore();
  const pct = uploading[song.id];
  if (pct !== undefined) return <>Đang tải lên {pct}%</>;
  if (song.mine && !song.cloud) return <><CloudOff aria-hidden="true" /> {here.has(song.id) ? 'Chỉ có trên máy này' : 'Chỉ có trên máy đã thêm'}, {song.artist}</>;
  return <>{song.artist}</>;
}

interface TableProps {
  songs: Song[];
  from: Place;
  playlist?: string;
  /** Hiện cột tổng lượt nghe của mọi người. */
  plays?: boolean;
  /** Rút gọn: không có dòng tiêu đề và cột album. */
  brief?: boolean;
  /** Cả danh sách sẽ phát, khi bảng chỉ hiện một phần. */
  list?: string[];
}

export function SongTable({ songs, from, playlist, plays, brief, list }: TableProps) {
  const current = useCurrentSong();
  const { playing } = usePlayer();
  const { stats } = useStore();
  const ids = list ?? songs.map((s) => s.id);
  return (
    <div className={`table${brief ? ' brief' : ''}${plays ? ' with-plays' : ''}`}>
      {!brief && (
        <div className="track track-head" aria-hidden="true">
          <span className="track-play"><span className="track-no">#</span>Tiêu đề</span><span className="col-album">Album</span>{plays && <span className="col-plays">Lượt nghe</span>}<span className="gap" /><Clock3 className="col-time" /><span className="gap" />
        </div>
      )}
      <ol>
        {songs.map((s, i) => {
          const on = current?.id === s.id;
          const album = albums.find((a) => a.id === s.album);
          const menu = (e: React.MouseEvent) => {
            e.preventDefault();
            openDialog(<SongMenu song={s} playlist={playlist} />, anchorOf(e));
          };
          return (
            <li key={s.id} className={on ? 'track on' : 'track'} onContextMenu={menu}>
              <button className="track-play" onClick={() => playList(ids, s.id, from)} aria-current={on || undefined} aria-label={`${s.title}, ${s.artist}`}>
                <span className="track-no">
                  {on && playing ? <span className="bars" aria-hidden="true"><i /><i /><i /></span> : <span>{i + 1}</span>}
                  <Play fill="currentColor" aria-hidden="true" />
                </span>
                <span className="thumb"><Cover song={s} /></span>
                <span className="grow"><span className="track-title">{s.title}</span><span className="track-sub"><State song={s} /></span></span>
              </button>
              <span className="col-album">{album ? <a href={`#/album/${album.id}`}>{album.name}</a> : s.mine ? <a href="#/nhac-cua-toi">Nhạc của tôi</a> : null}</span>
              {plays && <span className="col-plays">{(stats.plays[s.id] ?? 0).toLocaleString('vi-VN')}</span>}
              <LikeButton song={s} />
              <span className="col-time">{clock(s.duration)}</span>
              <button className="icon more" aria-label={`Tuỳ chọn cho ${s.title}`} onClick={menu}><MoreHorizontal /></button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
