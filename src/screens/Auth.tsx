import { useState } from 'react';
import { closeDialog, DialogTitle, openDialog } from '../components/dialog';
import { Field } from '../components/Field';
import { SocialLogin } from '../components/social';
import { useTitle } from '../router';
import { login, register, sendReset, type Fail } from '../store';

function Reset({ initial }: { initial: string }) {
  const [email, setEmail] = useState(initial);
  const [fail, setFail] = useState<Fail | null>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  if (sent) {
    return (
      <>
        <DialogTitle>Kiểm tra hộp thư</DialogTitle>
        <p>Nếu {email.trim()} đã có tài khoản, bạn sẽ nhận được thư có đường dẫn đặt mật khẩu mới. Không thấy thì xem thêm mục Thư rác.</p>
        <div className="actions"><button className="btn" onClick={closeDialog}>Xong</button></div>
      </>
    );
  }
  return (
    <form
      noValidate
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        const bad = await sendReset(email);
        setBusy(false);
        setFail(bad);
        setSent(!bad);
      }}
    >
      <DialogTitle>Đặt lại mật khẩu</DialogTitle>
      <p>Nhập email đã đăng ký, app sẽ gửi đường dẫn để bạn đặt mật khẩu mới.</p>
      <Field label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" error={fail?.text} data-first />
      <div className="actions">
        <button type="button" className="btn quiet" onClick={closeDialog}>Huỷ</button>
        <button className="btn" disabled={busy}>{busy ? 'Đang gửi…' : 'Gửi đường dẫn'}</button>
      </div>
    </form>
  );
}

export function Auth() {
  const [signup, setSignup] = useState(false);
  const [f, setF] = useState({ name: '', email: '', password: '' });
  const [fail, setFail] = useState<Fail | null>(null);
  const [busy, setBusy] = useState(false);
  useTitle(signup ? 'Tạo tài khoản' : 'Đăng nhập');
  const on = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setF({ ...f, [k]: e.target.value });
    if (fail?.field === k || fail?.field === 'form') setFail(null);
  };
  const err = (k: Fail['field']) => (fail?.field === k ? fail.text : '');

  return (
    <main className="auth">
      <div className="auth-art">
        <img src="./icons/logo.svg" alt="" width="240" height="240" />
        <p className="wordmark">Moozik App</p>
      </div>
      <form
        noValidate
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setFail(null);
          const bad = signup ? await register(f.name, f.email, f.password) : await login(f.email, f.password);
          setBusy(false);
          setFail(bad);
        }}
      >
        <h1>{signup ? 'Tạo tài khoản' : 'Đăng nhập'}</h1>
        <SocialLogin onFail={(text) => setFail(text ? { field: 'form', text } : null)} />
        {signup && <Field label="Tên của bạn" value={f.name} onChange={on('name')} error={err('name')} autoComplete="name" maxLength={60} />}
        <Field label="Email" type="email" value={f.email} onChange={on('email')} error={err('email')} autoComplete="username" maxLength={120} />
        <Field
          label="Mật khẩu" type="password" value={f.password} onChange={on('password')} error={err('password')}
          autoComplete={signup ? 'new-password' : 'current-password'} hint={signup ? 'Ít nhất 6 ký tự.' : undefined}
        />
        {err('form') && <p className="error" role="alert">{err('form')}</p>}
        <button className="btn wide" disabled={busy}>{busy ? 'Đang mở…' : signup ? 'Tạo tài khoản' : 'Đăng nhập'}</button>
        <div className="auth-links">
          <button type="button" className="link" onClick={() => { setSignup(!signup); setFail(null); }}>
            {signup ? 'Đã có tài khoản? Đăng nhập' : 'Chưa có tài khoản? Đăng ký'}
          </button>
          {!signup && <button type="button" className="link" onClick={() => openDialog(<Reset initial={f.email} />)}>Quên mật khẩu</button>}
        </div>
      </form>
    </main>
  );
}
