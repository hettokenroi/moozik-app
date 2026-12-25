import { Camera, Settings as Gear } from 'lucide-react';
import { useRef, useState } from 'react';
import { bundles, savedPaths } from '../bundles';
import { many } from '../catalog';
import { Avatar } from '../components/Avatar';
import { BundleCard, Shelf } from '../components/cards';
import { closeDialog, DialogTitle, openDialog } from '../components/dialog';
import { Field } from '../components/Field';
import { SongTable } from '../components/songs';
import { useTitle } from '../router';
import { allSongs, rename, setPhoto, useStore, useUser } from '../store';

export function EditProfile() {
  const user = useUser()!;
  const [name, setName] = useState(user.name);
  const [error, setError] = useState('');
  const file = useRef<HTMLInputElement>(null);
  return (
    <form
      noValidate
      onSubmit={async (e) => {
        e.preventDefault();
        const bad = await rename(name);
        if (bad) return setError(bad.text);
        closeDialog();
      }}
    >
      <DialogTitle>Edit profile</DialogTitle>
      <div className="photo">
        <Avatar user={user} size="big" />
        <div className="photo-buttons">
          <button type="button" className="btn line small" onClick={() => file.current!.click()}>Choose photo</button>
          {user.photo && <button type="button" className="btn quiet small" onClick={() => void setPhoto(null)}>Remove photo</button>}
        </div>
        <input
          ref={file} type="file" accept="image/*" hidden aria-label="Profile photo"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (f) void setPhoto(f);
          }}
        />
      </div>
      <Field label="Your name" value={name} onChange={(e) => setName(e.target.value)} error={error} maxLength={60} data-first />
      <div className="actions"><button type="button" className="btn quiet" onClick={closeDialog}>Cancel</button><button className="btn">Save profile</button></div>
    </form>
  );
}

export function Profile() {
  const s = useStore();
  const user = useUser()!;
  useTitle('Profile');
  const { playlists, plays } = s.data;
  const top = allSongs(s).filter((x) => plays[x.id]).sort((a, b) => plays[b.id] - plays[a.id]).slice(0, 5);
  const following = bundles(savedPaths(s), s).filter((b) => b.round);
  const total = Object.values(plays).reduce((n, x) => n + x, 0);
  const facts = [many(playlists.length, 'playlist'), many(s.data.likes.length, 'liked song'), `following ${many(following.length, 'artist')}`];
  return (
    <div className="collection profile">
      <header>
        <button className="face round photo-edit" onClick={() => openDialog(<EditProfile />)} aria-label="Edit profile photo"><Avatar user={user} size="big" /><Camera aria-hidden="true" /></button>
        <div className="face-text"><p>Profile</p><h1>{user.name}</h1><p>{facts.join(', ')}</p></div>
      </header>
      <div className="collection-body">
        <div className="tools">
          <button className="btn line small" onClick={() => openDialog(<EditProfile />)}>Edit profile</button>
          <a className="btn line small" href="#/settings"><Gear /> Settings</a>
        </div>
        {top.length > 0 ? (
          <section><h2>Your most played</h2><p className="muted">{total.toLocaleString('en-US')} {total === 1 ? 'play' : 'plays'} so far</p><SongTable songs={top} from={{ kind: 'Profile', name: 'Your most played', to: '/#top' }} brief /></section>
        ) : <p className="muted">Play a few songs and your most played ones will show up here.</p>}
        {playlists.length > 0 && <Shelf title="Your playlists">{bundles(playlists.map((p) => `/playlist/${p.id}`), s).map((b) => <BundleCard key={b.to} b={b} />)}</Shelf>}
        {following.length > 0 && <Shelf title="Following">{following.map((b) => <BundleCard key={b.to} b={b} />)}</Shelf>}
      </div>
    </div>
  );
}
