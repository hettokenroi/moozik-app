import { ArrowDownAZ, Clock3, Plus, Search as Glass, X } from 'lucide-react';
import { useState } from 'react';
import { bundles, place, savedPaths, type Bundle } from '../bundles';
import { fold } from '../catalog';
import { Avatar } from '../components/Avatar';
import { anchorOf, openDialog } from '../components/dialog';
import { CreateMenu, newPlaylist, PlaylistMenu } from '../components/songs';
import { playList, usePlayer } from '../player';
import { go, useRoute, useTitle } from '../router';
import { useStore, useUser } from '../store';

const KINDS = ['Playlist', 'Album', 'Artist'];

/** The library: the left column on a computer, a tab of its own on a phone. */
export function Library({ side }: { side?: boolean }) {
  const s = useStore();
  const user = useUser()!;
  const route = useRoute();
  const { from, playing } = usePlayer();
  const [kind, setKind] = useState('');
  const [byName, setByName] = useState(false);
  const [q, setQ] = useState<string | null>(null);

  const fixed = bundles(['/liked', '/my-music'], s);
  const rest = bundles([...s.data.playlists.map((p) => `/playlist/${p.id}`), ...savedPaths(s)], s);
  const seen = (b: Bundle) => {
    const i = s.data.places.indexOf(b.to);
    return i < 0 ? 99 : i;
  };
  rest.sort((a, b) => (byName ? a.name.localeCompare(b.name, 'en') : seen(a) - seen(b)));
  const list = [...fixed, ...rest].filter((b) => (!kind || b.kind === kind) && (!q || fold(b.name).includes(fold(q.trim()))));

  return (
    <div className="library">
      <header>
        {!side && <a href="#/profile" aria-label="Your profile"><Avatar user={user} /></a>}
        {side ? <h2 className="grow">Library</h2> : <h1 className="grow">Library</h1>}
        <button className="icon" aria-label="Create a playlist or add music" onClick={(e) => openDialog(<CreateMenu />, anchorOf(e))}><Plus /></button>
      </header>
      <div className="chips" role="group" aria-label="Filter library">
        {KINDS.map((k) => <button key={k} className="chip" aria-pressed={kind === k} onClick={() => setKind(kind === k ? '' : k)}>{k}s</button>)}
      </div>
      <div className="library-tools">
        {q === null
          ? <button className="icon" aria-label="Search in library" onClick={() => setQ('')}><Glass /></button>
          : (
            <span className="searchbar mini-search">
              <Glass aria-hidden="true" />
              <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search in library" aria-label="Search in library" />
              <button className="icon" aria-label="Close search" onClick={() => setQ(null)}><X /></button>
            </span>
          )}
        {q === null && <button className="sort" onClick={() => setByName(!byName)} aria-label={`Sort by: ${byName ? 'name' : 'recently played'}`}>{byName ? 'Name' : 'Recent'} {byName ? <ArrowDownAZ /> : <Clock3 />}</button>}
      </div>
      <ul className="rows">
        {list.map((b) => {
          const id = b.to.split('/')[2];
          return (
            <li key={b.to}>
              <a
                href={`#${b.to}`} className="row-item" aria-current={route === b.to ? 'page' : undefined}
                onDoubleClick={() => b.songs.length && playList(b.songs.map((x) => x.id), undefined, place(b))}
                onContextMenu={b.to.startsWith('/playlist/') ? (e) => {
                  e.preventDefault();
                  openDialog(<PlaylistMenu id={id} name={b.name} leave={() => route === b.to && go('/')} />, anchorOf(e));
                } : undefined}
              >
                <span className={b.round ? 'row-art round' : 'row-art'}>{b.art}</span>
                <span className="grow">
                  <span className={from?.to === b.to ? 'track-title playing' : 'track-title'}>{b.name}</span>
                  <span className="track-sub">{b.kind}{b.round ? '' : b.kind === 'Album' ? `, ${b.sub}` : `, ${b.sub.toLowerCase()}`}</span>
                </span>
                {from?.to === b.to && playing && <span className="bars" aria-label="Playing"><i /><i /><i /></span>}
              </a>
            </li>
          );
        })}
      </ul>
      {!list.length && <p className="muted pad">{q ? `Nothing here is called "${q.trim()}".` : kind === 'Album' ? 'No albums yet. Open an album and press the plus button to save it.' : 'No artists yet. Open an artist and press "Follow".'}</p>}
      {!s.data.playlists.length && !kind && !q && (
        <div className="nudge"><strong>Create your first playlist</strong><p>Group songs you like to play together, such as "Study" or "Running".</p><button className="btn small" onClick={newPlaylist}>Create playlist</button></div>
      )}
    </div>
  );
}

export function LibraryScreen() {
  useTitle('Library');
  return <div className="page library-page"><Library /></div>;
}
