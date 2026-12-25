import { Camera, Settings as Gear } from 'lucide-react';
import { useRef, useState } from 'react';
import { bundles, savedPaths } from '../bundles';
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
      <DialogTitle>Sửa hồ sơ</DialogTitle>
      <div className="photo">
        <Avatar user={user} size="big" />
        <div className="photo-buttons">
          <button type="button" className="btn line small" onClick={() => file.current!.click()}>Chọn ảnh</button>
          {user.photo && <button type="button" className="btn quiet small" onClick={() => void setPhoto(null)}>Bỏ ảnh</button>}
        </div>
        <input
          ref={file} type="file" accept="image/*" hidden aria-label="Ảnh đại diện"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (f) void setPhoto(f);
          }}
        />
      </div>
      <Field label="Tên của bạn" value={name} onChange={(e) => setName(e.target.value)} error={error} maxLength={60} data-first />
      <div className="actions"><button type="button" className="btn quiet" onClick={closeDialog}>Huỷ</button><button className="btn">Lưu hồ sơ</button></div>
    </form>
  );
}

export function Profile() {
  const s = useStore();
  const user = useUser()!;
  useTitle('Hồ sơ');
  const { playlists, plays } = s.data;
  const top = allSongs(s).filter((x) => plays[x.id]).sort((a, b) => plays[b.id] - plays[a.id]).slice(0, 5);
  const following = bundles(savedPaths(s), s).filter((b) => b.round);
  const total = Object.values(plays).reduce((n, x) => n + x, 0);
  const facts = [`${playlists.length} playlist`, `${s.data.likes.length} bài đã thích`, `${following.length} nghệ sĩ đang theo dõi`];
  return (
    <div className="collection profile">
      <header>
        <button className="face round photo-edit" onClick={() => openDialog(<EditProfile />)} aria-label="Sửa ảnh đại diện"><Avatar user={user} size="big" /><Camera aria-hidden="true" /></button>
        <div className="face-text"><p>Hồ sơ</p><h1>{user.name}</h1><p>{facts.join(', ')}</p></div>
      </header>
      <div className="collection-body">
        <div className="tools">
          <button className="btn line small" onClick={() => openDialog(<EditProfile />)}>Sửa hồ sơ</button>
          <a className="btn line small" href="#/cai-dat"><Gear /> Cài đặt</a>
        </div>
        {top.length > 0 ? (
          <section><h2>Bạn nghe nhiều nhất</h2><p className="muted">{total.toLocaleString('vi-VN')} lượt nghe từ trước tới nay</p><SongTable songs={top} from={{ kind: 'Hồ sơ', name: 'Bạn nghe nhiều nhất', to: '/#top' }} brief /></section>
        ) : <p className="muted">Nghe vài bài, bài bạn nghe nhiều nhất sẽ hiện ở đây.</p>}
        {playlists.length > 0 && <Shelf title="Playlist của bạn">{bundles(playlists.map((p) => `/playlist/${p.id}`), s).map((b) => <BundleCard key={b.to} b={b} />)}</Shelf>}
        {following.length > 0 && <Shelf title="Đang theo dõi">{following.map((b) => <BundleCard key={b.to} b={b} />)}</Shelf>}
      </div>
    </div>
  );
}
