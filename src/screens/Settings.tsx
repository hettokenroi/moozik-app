import { ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { closeDialog, DialogTitle, openDialog } from '../components/dialog';
import { Field } from '../components/Field';
import { SocialLinks } from '../components/social';
import { leave, stop } from '../player';
import { useTitle } from '../router';
import { changeEmail, changePassword, deleteAccount, MAX_SONGS, resendVerification, setTheme, toast, useStore, useUser, type Fail } from '../store';
import { EditProfile } from './Profile';

/** The shared frame of the small forms in Settings. */
function Form({ title, action, busyText, danger, children, onSave }: {
  title: string; action: string; busyText: string; danger?: boolean; children: (err: (f: Fail['field']) => string) => React.ReactNode; onSave: () => Promise<Fail | null>;
}) {
  const [fail, setFail] = useState<Fail | null>(null);
  const [busy, setBusy] = useState(false);
  // Each error shows under its own field. An error for a field that isn't there shows at the end, never hidden.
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
        <button type="button" className="btn quiet" onClick={closeDialog}>Cancel</button>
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
      title={has ? 'Change password' : 'Set a password'} action={has ? 'Change password' : 'Set password'} busyText="Saving…"
      onSave={async () => {
        const bad = await changePassword(f.old, f.password);
        if (!bad) toast(has ? 'Password changed.' : 'Password set.');
        return bad;
      }}
    >
      {(err) => (
        <>
          {has && <Field label="Current password" type="password" value={f.old} onChange={(e) => setF({ ...f, old: e.target.value })} error={err('old')} autoComplete="current-password" data-first />}
          <Field label="New password" type="password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} error={err('password')} hint="At least 6 characters." autoComplete="new-password" />
        </>
      )}
    </Form>
  );
}

function NewEmail() {
  const [f, setF] = useState({ email: '', password: '' });
  return (
    <Form
      title="Change email" action="Send confirmation" busyText="Sending…"
      onSave={async () => {
        const bad = await changeEmail(f.email, f.password);
        if (!bad) toast(`Email sent to ${f.email.trim()}. Open the link in it to change your address.`);
        return bad;
      }}
    >
      {(err) => (
        <>
          <p>Your email only changes after you open the link sent to the new address.</p>
          <Field label="New email" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} error={err('email')} autoComplete="email" data-first />
          <Field label="Current password" type="password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} error={err('old')} autoComplete="current-password" />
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
      title="Delete account?" action="Delete forever" busyText="Deleting…" danger
      onSave={async () => {
        const bad = await deleteAccount(password);
        if (!bad) {
          stop();
          toast('Account deleted.');
        }
        return bad;
      }}
    >
      {(err) => (
        <>
          <p>Your playlists, liked songs and the music you added will all be deleted. This can't be undone.</p>
          {has
            ? <Field label="Enter your password to confirm" type="password" value={password} onChange={(e) => setPassword(e.target.value)} error={err('old')} autoComplete="current-password" data-first />
            : <p className="muted">A window will open so you can sign in one last time.</p>}
        </>
      )}
    </Form>
  );
}

export function Settings() {
  const { theme, mine } = useStore();
  const user = useUser()!;
  const [sent, setSent] = useState(false);
  useTitle('Settings');
  const mb = mine.reduce((n, s) => n + (s.size ?? 0), 0) / 1024 / 1024;
  const onDevice = mine.filter((s) => !s.cloud).length;
  return (
    <div className="page settings">
      <h1>Settings</h1>
      <section>
        <h2>Account</h2>
        <ul className="settings-list">
          <li><button className="setting" onClick={() => openDialog(<EditProfile />)}><span className="grow">Name and photo<small>{user.name}</small></span><ChevronRight /></button></li>
          {user.hasPassword
            ? <li><button className="setting" onClick={() => openDialog(<NewEmail />)}><span className="grow">Email<small>{user.email}</small></span><ChevronRight /></button></li>
            : <li className="setting"><span className="grow">Email<small>{user.email ?? 'This account has no email'}</small></span></li>}
          {user.hasPassword && !user.verified && (
            <li className="setting">
              <span className="grow">Email not confirmed<small>{sent ? 'Sent. Open the link in the email, then come back here.' : 'Confirm it so you can recover a forgotten password.'}</small></span>
              {!sent && (
                <button
                  className="btn line small"
                  onClick={async () => {
                    const fail = await resendVerification();
                    if (fail) toast(fail.text);
                    else setSent(true);
                  }}
                >
                  Resend email
                </button>
              )}
            </li>
          )}
          {(user.hasPassword || user.email) && (
            <li><button className="setting" onClick={() => openDialog(<NewPassword />)}><span className="grow">{user.hasPassword ? 'Change password' : 'Set a password'}{!user.hasPassword && <small>So you can also log in with your email</small>}</span><ChevronRight /></button></li>
          )}
          <SocialLinks />
        </ul>
      </section>
      <section>
        <h2>Appearance</h2>
        <ul className="settings-list">
          <li>
            <button className="setting" role="switch" aria-checked={theme === 'dark'} onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>
              <span className="grow">Dark theme</span><span className="switch" aria-hidden="true" />
            </button>
          </li>
        </ul>
      </section>
      <section>
        <h2>My music</h2>
        <ul className="settings-list">
          <li>
            <a className="setting" href="#/my-music">
              <span className="grow">{mine.length} of {MAX_SONGS} songs<small>{mine.length ? `${mb.toFixed(1)} MB${onDevice ? `, ${onDevice} only on the device that added ${onDevice === 1 ? 'it' : 'them'}` : ''}` : 'Add MP3, M4A or WAV files from this device'}</small></span><ChevronRight />
            </a>
          </li>
        </ul>
      </section>
      <div className="row">
        <button className="btn line" onClick={() => { void leave(); location.hash = '/'; }}>Log out</button>
        <button className="btn quiet red" onClick={() => openDialog(<Remove />)}>Delete account</button>
      </div>
    </div>
  );
}
