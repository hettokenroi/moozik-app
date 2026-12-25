import {
  Check, Clock3, CloudOff, Disc3, Heart, ListEnd, ListPlus, MicVocal, MoreHorizontal, Pencil, Play, Plus, Trash2, Upload, X,
} from 'lucide-react';
import { useRef, useState } from 'react';
import { albums, clock, genres, many, slug } from '../catalog';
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
    <button className="icon like" aria-pressed={liked} aria-label={`Like ${song.title}`} onClick={() => toggleLike(song.id)}>
      <Heart fill={liked ? 'currentColor' : 'none'} />
    </button>
  );
}

/* ---------- Dialogs ---------- */

function NameForm({ title, action, initial = '', onSave }: { title: string; action: string; initial?: string; onSave: (name: string) => void }) {
  const [name, setName] = useState(initial);
  const [error, setError] = useState('');
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!name.trim()) return setError('Enter a playlist name first.');
        onSave(name);
        closeDialog();
      }}
    >
      <DialogTitle>{title}</DialogTitle>
      <Field label="Playlist name" value={name} onChange={(e) => setName(e.target.value)} error={error} maxLength={60} data-first />
      <div className="actions">
        <button type="button" className="btn quiet" onClick={closeDialog}>Cancel</button>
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
        <button className="btn quiet" onClick={closeDialog} data-first>Cancel</button>
        <button className="btn danger" onClick={() => { onYes(); closeDialog(); }}>{action}</button>
      </div>
    </>
  );
}

export const newPlaylist = () =>
  openDialog(<NameForm title="New playlist" action="Create playlist" onSave={(n) => go(`/playlist/${createPlaylist(n).id}`)} />);

/** The "Create" button: a new playlist, or music from this device. */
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
      <DialogTitle>Create</DialogTitle>
      <ul className="menu">
        <li><button onClick={newPlaylist} data-first><ListPlus /><span className="grow">Playlist<small>Group songs you like to play together</small></span></button></li>
        <li><button onClick={() => pick(false)}><Upload /><span className="grow">Add music from this device<small>MP3, M4A or WAV. Only you can hear it</small></span></button></li>
        {admin && canUpload && <li><button onClick={() => pick(true)}><Upload /><span className="grow">Add to the shared library<small>Everyone using the app can hear it</small></span></button></li>}
      </ul>
      <input
        ref={file} type="file" accept="audio/*" multiple hidden
        onChange={async (e) => {
          const files = [...(e.target.files ?? [])];
          if (!files.length) return;
          closeDialog();
          go(shared.current ? '/genre/other' : '/my-music');
          toast(files.length > 1 ? `Adding ${files.length} songs…` : 'Adding the song…');
          const { added, failed } = await importFiles(files, shared.current);
          toast([added && `Added ${many(added, 'song')}.`, failed.length && `Couldn't add: ${failed.join(', ')}.`].filter(Boolean).join(' '));
        }}
      />
    </>
  );
}

function AddToPlaylist({ song }: { song: Song }) {
  const { playlists } = useStore().data;
  return (
    <>
      <DialogTitle>Add to playlist</DialogTitle>
      <p className="muted">{song.title}</p>
      <ul className="menu">
        <li>
          <button
            data-first
            onClick={() => openDialog(
              <NameForm title="New playlist" action="Create playlist" onSave={(n) => { createPlaylist(n, [song.id]); toast(`Created "${n.trim()}" with this song.`); }} />,
            )}
          >
            <Plus /> New playlist
          </button>
        </li>
        {playlists.map((p) => {
          const has = p.songs.includes(song.id);
          return (
            <li key={p.id}>
              <button aria-pressed={has} onClick={() => (has ? removeFromPlaylist(p.id, song.id) : addToPlaylist(p.id, song.id))}>
                <span className="thumb"><PlaylistCover songs={pickSongs(p.songs)} /></span>
                <span className="grow">{p.name}</span>
                {has && <Check aria-label="Already in this playlist" />}
              </button>
            </li>
          );
        })}
      </ul>
      <div className="actions"><button className="btn" onClick={closeDialog}>Done</button></div>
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
        if (!f.title.trim()) return setError('The song needs a title.');
        void editSong(song, { title: f.title.trim(), artist: f.artist.trim() || 'Unknown artist', genre: f.genre });
        closeDialog();
      }}
    >
      <DialogTitle>Edit song details</DialogTitle>
      <Field label="Title" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} error={error} maxLength={200} data-first />
      <Field label="Artist" value={f.artist} onChange={(e) => setF({ ...f, artist: e.target.value })} maxLength={200} />
      <div className="field">
        <label htmlFor="genre">Genre</label>
        <div className="field-box">
          <select id="genre" value={f.genre} onChange={(e) => setF({ ...f, genre: e.target.value })}>
            {genres.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
          </select>
        </div>
      </div>
      <div className="actions">
        <button type="button" className="btn quiet" onClick={closeDialog}>Cancel</button>
        <button className="btn">Save song</button>
      </div>
    </form>
  );
}

export function PlaylistMenu({ id, name, leave }: { id: string; name: string; leave: () => void }) {
  return (
    <>
      <DialogTitle>{name}</DialogTitle>
      <ul className="menu">
        <li><button data-first onClick={() => openDialog(<NameForm title="Rename playlist" action="Save name" initial={name} onSave={(n) => renamePlaylist(id, n)} />)}><Pencil /> Rename</button></li>
        <li>
          <button
            onClick={() => openDialog(
              <Confirm
                title="Delete playlist?" text={`"${name}" will be deleted. Its songs will stay in the app.`} action="Delete playlist"
                onYes={() => { leave(); void deletePlaylist(id); toast(`Deleted "${name}".`); }}
              />,
            )}
          >
            <Trash2 /> Delete playlist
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
        <button className="icon" onClick={closeDialog} aria-label="Close"><X /></button>
      </div>
      <ul className="menu">
        <li><button onClick={() => openDialog(<AddToPlaylist song={song} />)}><ListPlus /> Add to playlist</button></li>
        <li><button onClick={() => { toggleLike(song.id); closeDialog(); }}><Heart fill={liked ? 'currentColor' : 'none'} /> {liked ? 'Unlike' : 'Like this song'}</button></li>
        {hasQueue && <li><button onClick={() => { playNext(song.id); closeDialog(); }}><ListEnd /> Play next</button></li>}
        <li><button onClick={() => go(`/artist/${slug(song.artist)}`)}><MicVocal /> Go to artist</button></li>
        {album && <li><button onClick={() => go(`/album/${album.id}`)}><Disc3 /> Go to album</button></li>}
        {playlist && (
          <li><button onClick={() => { void removeFromPlaylist(playlist, song.id); closeDialog(); toast(`Removed "${song.title}" from the playlist.`); }}><X /> Remove from this playlist</button></li>
        )}
        {own && (
          <>
            <li><button onClick={() => openDialog(<EditSong song={song} />)}><Pencil /> Edit details</button></li>
            <li>
              <button
                onClick={() => openDialog(
                  <Confirm
                    title="Delete song?" action="Delete song"
                    text={song.shared ? `"${song.title}" will be deleted from the shared library and nobody will be able to play it.` : `"${song.title}" will be deleted from the app and every playlist. The original file on your device stays.`}
                    onYes={() => { dropFromQueue(song.id); void removeSong(song); }}
                  />,
                )}
              >
                <Trash2 /> Delete from the app
              </button>
            </li>
          </>
        )}
      </ul>
    </>
  );
}

/* ---------- Song table ---------- */

function State({ song }: { song: Song }) {
  const { uploading, here } = useStore();
  const pct = uploading[song.id];
  if (pct !== undefined) return <>Uploading {pct}%</>;
  if (song.mine && !song.cloud) return <><CloudOff aria-hidden="true" /> {here.has(song.id) ? 'Only on this device' : 'Only on the device that added it'}, {song.artist}</>;
  return <>{song.artist}</>;
}

interface TableProps {
  songs: Song[];
  from: Place;
  playlist?: string;
  /** Shows the column with everyone's total plays. */
  plays?: boolean;
  /** Compact: no header row and no album column. */
  brief?: boolean;
  /** The full list to play, when the table only shows part of it. */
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
          <span className="track-play"><span className="track-no">#</span>Title</span><span className="col-album">Album</span>{plays && <span className="col-plays">Plays</span>}<span className="gap" /><Clock3 className="col-time" /><span className="gap" />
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
              <span className="col-album">{album ? <a href={`#/album/${album.id}`}>{album.name}</a> : s.mine ? <a href="#/my-music">My music</a> : null}</span>
              {plays && <span className="col-plays">{(stats.plays[s.id] ?? 0).toLocaleString('en-US')}</span>}
              <LikeButton song={s} />
              <span className="col-time">{clock(s.duration)}</span>
              <button className="icon more" aria-label={`Options for ${s.title}`} onClick={menu}><MoreHorizontal /></button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
