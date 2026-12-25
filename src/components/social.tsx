import { useState } from 'react';
import { social } from '../config';
import { link, loginWith, toast, unlinkSocial, useUser } from '../store';
import type { Social } from '../types';

const NAME: Record<Social, string> = { google: 'Google', facebook: 'Facebook' };
const Logo = ({ of }: { of: Social }) => (of === 'google' ? (
  <svg viewBox="0 0 48 48" aria-hidden="true">
    <path fill="#EA4335" d="M24 9.5c3.5 0 6.7 1.2 9.2 3.6l6.9-6.9C35.9 2.4 30.5 0 24 0 14.6 0 6.5 5.4 2.6 13.2l8 6.2C12.4 13.7 17.7 9.5 24 9.5Z" />
    <path fill="#4285F4" d="M47 24.6c0-1.6-.2-3.1-.4-4.6H24v9h12.9c-.6 3-2.3 5.5-4.8 7.2l7.7 6C44.4 38 47 32 47 24.6Z" />
    <path fill="#FBBC05" d="M10.5 28.6a14.5 14.5 0 0 1 0-9.2l-8-6.2a24 24 0 0 0 0 21.6l8-6.2Z" />
    <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.7-6c-2.2 1.5-4.9 2.3-8.2 2.3-6.3 0-11.6-4.2-13.5-9.9l-8 6.2C6.5 42.6 14.6 48 24 48Z" />
  </svg>
) : (
  <svg viewBox="0 0 48 48" aria-hidden="true">
    <circle cx="24" cy="24" r="24" fill="#0866FF" />
    <path fill="#fff" d="M27 40V26.5h4.7l.9-5.5H27v-3.5c0-1.6.8-3 3.1-3h2.7V9.8S30.5 9.4 28.3 9.4c-4.7 0-7.4 2.8-7.4 7.8V21H16v5.5h4.9V40H27Z" />
  </svg>
));
const on = (Object.keys(NAME) as Social[]).filter((p) => social[p]);

export function SocialLogin({ onFail }: { onFail: (text: string) => void }) {
  const [busy, setBusy] = useState(false);
  if (!on.length) return null;
  return (
    <>
      {on.map((p) => (
        <button
          key={p} type="button" className="btn line wide social" disabled={busy}
          onClick={async () => {
            setBusy(true);
            const fail = await loginWith(p);
            setBusy(false);
            onFail(fail?.text ?? '');
          }}
        >
          <Logo of={p} /> Continue with {NAME[p]}
        </button>
      ))}
      <p className="or"><span>or use your email</span></p>
    </>
  );
}

export function SocialLinks() {
  const user = useUser()!;
  const [busy, setBusy] = useState(false);
  return on.map((p) => {
    const linked = user.linked.includes(p);
    // Removing the only way to sign in would lock the person out.
    const only = linked && !user.hasPassword && user.linked.length === 1;
    return (
      <li key={p} className="setting">
        <Logo of={p} />
        <span className="grow">{NAME[p]}<small>{only ? 'Your only way to sign in' : linked ? 'Connected' : 'Not connected'}</small></span>
        {!only && (
          <button
            className="btn line small" disabled={busy} aria-label={`${linked ? 'Disconnect' : 'Connect'} ${NAME[p]}`}
            onClick={async () => {
              setBusy(true);
              const fail = await (linked ? unlinkSocial(p) : link(p));
              setBusy(false);
              if (fail?.text) toast(fail.text);
              else if (!fail) toast(linked ? `${NAME[p]} disconnected.` : `${NAME[p]} connected.`);
            }}
          >
            {linked ? 'Disconnect' : 'Connect'}
          </button>
        )}
      </li>
    );
  });
}
