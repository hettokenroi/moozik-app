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
  return min < 1 ? 'under 1 min' : min < 60 ? `${min} min` : `${Math.floor(min / 60)} hr ${min % 60} min`;
};

export function Missing() {
  useTitle('Page not found');
  return <div className="page"><h1>Page not found</h1><p>What you're looking for may have been deleted.</p><p><a className="btn" href="#/">Go to Home</a></p></div>;
}

const EMPTY: Record<string, ReactNode> = {
  liked: <><p>Tap the heart next to a song to save it here.</p><a className="btn" href="#/search">Find songs</a></>,
  playlist: <><p>Open the three-dot menu next to a song and choose "Add to playlist".</p><a className="btn" href="#/search">Find songs</a></>,
  'my-music': <p>Choose MP3, M4A or WAV files from this device, up to 25 MB each. Name a file "Artist - Title" and the app fills in the details for you.</p>,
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
  const key = type === 'album' ? `album:${id}` : type === 'artist' ? `artist:${id}` : '';
  const saved = s.data.saved.includes(key);
  const away = (type === 'playlist' ? s.data.playlists.find((p) => p.id === id)!.songs.length : type === 'liked' ? s.data.likes.length : 0) - b.songs.length;
  const artistAlbums = type === 'artist' ? bundles([...new Set(b.songs.map((x) => x.album).filter(Boolean))].map((a) => `/album/${a}`), s) : [];
  const owner = ['playlist', 'liked', 'my-music'].includes(type) ? user.name : b.kind === 'Genre' ? '' : b.sub;
  const facts = [owner, b.songs.length ? `${count(b.songs.length)}, ${length(b.songs)}` : 'no songs yet', type === 'my-music' ? `room for ${MAX_SONGS - s.mine.length} more` : ''].filter(Boolean);

  return (
    <div className="collection" style={ground ? { '--ground': ground, '--ink': textOn(ground) } as CSSProperties : undefined}>
      <header>
        <button className="icon back only-small" onClick={() => back(type === 'genre' ? '/search' : '/')} aria-label="Back"><ArrowLeft /></button>
        <div className={b.round ? 'face round' : 'face'}>{b.art}</div>
        <div className="face-text">
          <p>{b.kind}</p>
          <h1>{b.name}</h1>
          <p>{type === 'artist' ? `${aboutArtist(b.name)} ${facts[1]}`.trim() : facts.join(', ')}</p>
        </div>
      </header>
      <div className="collection-body">
        <div className="tools">
          <PlayFab ids={ids} from={place(b)} className="large" />
          {b.songs.length > 1 && <button className="icon mode" aria-pressed={shuffle} onClick={toggleShuffle} aria-label="Shuffle"><Shuffle /></button>}
          {type === 'album' && (
            <button className="icon save" aria-pressed={saved} aria-label={saved ? 'Remove from library' : 'Save to library'} onClick={() => toggleSaved(key)}>{saved ? <CircleCheck /> : <CirclePlus />}</button>
          )}
          {type === 'artist' && <button className="btn line small" aria-pressed={saved} onClick={() => toggleSaved(key)}>{saved ? 'Following' : 'Follow'}</button>}
          {type === 'playlist' && (
            <button className="icon" aria-label="Playlist options" onClick={(e) => openDialog(<PlaylistMenu id={id} name={b.name} leave={() => back('/')} />, anchorOf(e))}><MoreHorizontal /></button>
          )}
          {type === 'my-music' && <button className="btn small" onClick={(e) => openDialog(<CreateMenu />, anchorOf(e))}><Plus /> Add music</button>}
        </div>
        {type === 'artist' && <h2>Popular</h2>}
        {b.songs.length ? (
          <SongTable
            songs={b.songs} from={place(b)} playlist={type === 'playlist' ? id : undefined} plays={type !== 'my-music'}
          />
        ) : <div className="empty">{EMPTY[type]}</div>}
        {away > 0 && <p className="muted small">{count(away)} in this list {away === 1 ? 'is' : 'are'} no longer in the app.</p>}
        {artistAlbums.length > 0 && <Shelf title="Albums">{artistAlbums.map((a) => <BundleCard key={a.to} b={a} />)}</Shelf>}
      </div>
    </div>
  );
}
