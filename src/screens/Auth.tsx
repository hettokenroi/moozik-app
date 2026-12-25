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
        <DialogTitle>Check your inbox</DialogTitle>
        <p>If {email.trim()} has an account, you'll get an email with a link to set a new password. If it doesn't show up, check your spam folder.</p>
        <div className="actions"><button className="btn" onClick={closeDialog}>Done</button></div>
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
      <DialogTitle>Reset password</DialogTitle>
      <p>Enter the email you signed up with and we'll send you a link to set a new password.</p>
      <Field label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" error={fail?.text} data-first />
      <div className="actions">
        <button type="button" className="btn quiet" onClick={closeDialog}>Cancel</button>
        <button className="btn" disabled={busy}>{busy ? 'Sending…' : 'Send link'}</button>
      </div>
    </form>
  );
}

export function Auth() {
  const [signup, setSignup] = useState(false);
  const [f, setF] = useState({ name: '', email: '', password: '' });
  const [fail, setFail] = useState<Fail | null>(null);
  const [busy, setBusy] = useState(false);
  useTitle(signup ? 'Create account' : 'Log in');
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
        <h1>{signup ? 'Create account' : 'Log in'}</h1>
        <SocialLogin onFail={(text) => setFail(text ? { field: 'form', text } : null)} />
        {signup && <Field label="Your name" value={f.name} onChange={on('name')} error={err('name')} autoComplete="name" maxLength={60} />}
        <Field label="Email" type="email" value={f.email} onChange={on('email')} error={err('email')} autoComplete="username" maxLength={120} />
        <Field
          label="Password" type="password" value={f.password} onChange={on('password')} error={err('password')}
          autoComplete={signup ? 'new-password' : 'current-password'} hint={signup ? 'At least 6 characters.' : undefined}
        />
        {err('form') && <p className="error" role="alert">{err('form')}</p>}
        <button className="btn wide" disabled={busy}>{busy ? 'Opening…' : signup ? 'Create account' : 'Log in'}</button>
        <div className="auth-links">
          <button type="button" className="link" onClick={() => { setSignup(!signup); setFail(null); }}>
            {signup ? 'Already have an account? Log in' : 'No account yet? Sign up'}
          </button>
          {!signup && <button type="button" className="link" onClick={() => openDialog(<Reset initial={f.email} />)}>Forgot password?</button>}
        </div>
      </form>
    </main>
  );
}
