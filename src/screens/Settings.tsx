import { ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { closeDialog, DialogTitle, openDialog } from '../components/dialog';
import { Field } from '../components/Field';
import { SocialLinks } from '../components/social';
import { leave, stop } from '../player';
import { useTitle } from '../router';
import { changeEmail, changePassword, deleteAccount, MAX_SONGS, resendVerification, setTheme, toast, useStore, useUser, type Fail } from '../store';
import { EditProfile } from './Profile';

/** Khung chung cho các biểu mẫu nhỏ trong Cài đặt. */
function Form({ title, action, busyText, danger, children, onSave }: {
  title: string; action: string; busyText: string; danger?: boolean; children: (err: (f: Fail['field']) => string) => React.ReactNode; onSave: () => Promise<Fail | null>;
}) {
  const [fail, setFail] = useState<Fail | null>(null);
  const [busy, setBusy] = useState(false);
  // Lỗi của ô nào hiện dưới ô đó. Lỗi không thuộc ô nào đang có thì hiện ở cuối, không bao giờ giấu đi.
  const shown = new Set<Fail['field']>();
  const fields = children((f) => {
    shown.add(f);
    return fail?.field === f ? fail.text : '';
  });
  return (
    <form
      noValidate
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        const bad = await onSave();
        setBusy(false);
        setFail(bad);
        if (!bad) closeDialog();
      }}
    >
      <DialogTitle>{title}</DialogTitle>
      {fields}
      {fail?.text && !shown.has(fail.field) && <p className="error" role="alert">{fail.text}</p>}
      <div className="actions">
        <button type="button" className="btn quiet" onClick={closeDialog}>Huỷ</button>
        <button className={danger ? 'btn danger' : 'btn'} disabled={busy}>{busy ? busyText : action}</button>
      </div>
    </form>
  );
}

function NewPassword() {
  const has = useUser()!.hasPassword;
  const [f, setF] = useState({ old: '', password: '' });
  return (
    <Form
      title={has ? 'Đổi mật khẩu' : 'Đặt mật khẩu'} action={has ? 'Đổi mật khẩu' : 'Đặt mật khẩu'} busyText="Đang lưu…"
      onSave={async () => {
        const bad = await changePassword(f.old, f.password);
        if (!bad) toast(has ? 'Đã đổi mật khẩu.' : 'Đã đặt mật khẩu.');
        return bad;
      }}
    >
      {(err) => (
        <>
          {has && <Field label="Mật khẩu hiện tại" type="password" value={f.old} onChange={(e) => setF({ ...f, old: e.target.value })} error={err('old')} autoComplete="current-password" data-first />}
          <Field label="Mật khẩu mới" type="password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} error={err('password')} hint="Ít nhất 6 ký tự." autoComplete="new-password" />
        </>
      )}
    </Form>
  );
}

function NewEmail() {
  const [f, setF] = useState({ email: '', password: '' });
  return (
    <Form
      title="Đổi email" action="Gửi thư xác nhận" busyText="Đang gửi…"
      onSave={async () => {
        const bad = await changeEmail(f.email, f.password);
        if (!bad) toast(`Đã gửi thư tới ${f.email.trim()}. Bấm đường dẫn trong thư để đổi email.`);
        return bad;
      }}
    >
      {(err) => (
        <>
          <p>Email chỉ đổi sau khi bạn bấm đường dẫn trong thư gửi tới địa chỉ mới.</p>
          <Field label="Email mới" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} error={err('email')} autoComplete="email" data-first />
          <Field label="Mật khẩu hiện tại" type="password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} error={err('old')} autoComplete="current-password" />
        </>
      )}
    </Form>
  );
}

function Remove() {
  const has = useUser()!.hasPassword;
  const [password, setPassword] = useState('');
  return (
    <Form
      title="Xoá tài khoản?" action="Xoá vĩnh viễn" busyText="Đang xoá…" danger
      onSave={async () => {
        const bad = await deleteAccount(password);
        if (!bad) {
          stop();
          toast('Đã xoá tài khoản.');
        }
        return bad;
      }}
    >
      {(err) => (
        <>
          <p>Playlist, bài đã thích và nhạc bạn đã thêm sẽ bị xoá hết, không lấy lại được.</p>
          {has
            ? <Field label="Nhập mật khẩu để xác nhận" type="password" value={password} onChange={(e) => setPassword(e.target.value)} error={err('old')} autoComplete="current-password" data-first />
            : <p className="muted">Một cửa sổ sẽ mở ra để bạn đăng nhập lại lần cuối.</p>}
        </>
      )}
    </Form>
  );
}

export function Settings() {
  const { theme, mine } = useStore();
  const user = useUser()!;
  const [sent, setSent] = useState(false);
  useTitle('Cài đặt');
  const mb = mine.reduce((n, s) => n + (s.size ?? 0), 0) / 1024 / 1024;
  const onDevice = mine.filter((s) => !s.cloud).length;
  return (
    <div className="page settings">
      <h1>Cài đặt</h1>
      <section>
        <h2>Tài khoản</h2>
        <ul className="settings-list">
          <li><button className="setting" onClick={() => openDialog(<EditProfile />)}><span className="grow">Tên và ảnh đại diện<small>{user.name}</small></span><ChevronRight /></button></li>
          {user.hasPassword
            ? <li><button className="setting" onClick={() => openDialog(<NewEmail />)}><span className="grow">Email<small>{user.email}</small></span><ChevronRight /></button></li>
            : <li className="setting"><span className="grow">Email<small>{user.email ?? 'Tài khoản này không có email'}</small></span></li>}
          {user.hasPassword && !user.verified && (
            <li className="setting">
              <span className="grow">Email chưa được xác nhận<small>{sent ? 'Đã gửi. Bấm đường dẫn trong thư rồi quay lại đây.' : 'Xác nhận để lấy lại được mật khẩu khi quên.'}</small></span>
              {!sent && (
                <button
                  className="btn line small"
                  onClick={async () => {
                    const fail = await resendVerification();
                    if (fail) toast(fail.text);
                    else setSent(true);
                  }}
                >
                  Gửi lại thư
                </button>
              )}
            </li>
          )}
          {(user.hasPassword || user.email) && (
            <li><button className="setting" onClick={() => openDialog(<NewPassword />)}><span className="grow">{user.hasPassword ? 'Đổi mật khẩu' : 'Đặt mật khẩu'}{!user.hasPassword && <small>Để đăng nhập được bằng cả email</small>}</span><ChevronRight /></button></li>
          )}
          <SocialLinks />
        </ul>
      </section>
      <section>
        <h2>Giao diện</h2>
        <ul className="settings-list">
          <li>
            <button className="setting" role="switch" aria-checked={theme === 'dark'} onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>
              <span className="grow">Giao diện tối</span><span className="switch" aria-hidden="true" />
            </button>
          </li>
        </ul>
      </section>
      <section>
        <h2>Nhạc của tôi</h2>
        <ul className="settings-list">
          <li>
            <a className="setting" href="#/nhac-cua-toi">
              <span className="grow">{mine.length} trên {MAX_SONGS} bài<small>{mine.length ? `${mb.toFixed(1)} MB${onDevice ? `, ${onDevice} bài mới chỉ có trên máy đã thêm` : ''}` : 'Thêm file MP3, M4A hoặc WAV từ máy'}</small></span><ChevronRight />
            </a>
          </li>
        </ul>
      </section>
      <div className="row">
        <button className="btn line" onClick={() => { void leave(); location.hash = '/'; }}>Đăng xuất</button>
        <button className="btn quiet red" onClick={() => openDialog(<Remove />)}>Xoá tài khoản</button>
      </div>
    </div>
  );
}
