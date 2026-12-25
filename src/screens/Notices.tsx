import { KeyRound, Link2, MonitorSmartphone, PartyPopper } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Cover } from '../components/Cover';
import { useTitle } from '../router';
import { feed, savePrefs, useStore } from '../store';

const rel = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });
function ago(at: number) {
  const min = Math.round((at - Date.now()) / 60000);
  if (min > -1) return 'Just now';
  if (min > -60) return rel.format(min, 'minute');
  if (min > -1440) return rel.format(Math.round(min / 60), 'hour');
  if (min > -1440 * 30) return rel.format(Math.round(min / 1440), 'day');
  return new Date(at).toLocaleDateString('en-US', { dateStyle: 'medium' });
}
const ICONS = { welcome: PartyPopper, login: MonitorSmartphone, password: KeyRound, linked: Link2 };

export function Notices() {
  const s = useStore();
  const [seen] = useState(s.data.seen);
  useTitle('Notifications');
  useEffect(() => savePrefs({ seen: Date.now() }), []);
  return (
    <div className="page notices">
      <h1>Notifications</h1>
      <ul className="rows">
        {feed(s).map((n) => {
          const Icon = ICONS[n.kind as keyof typeof ICONS];
          return (
            <li key={n.id}>
              <a className="row-item" href={`#${n.to}`}>
                <span className="row-art">{n.song ? <Cover song={n.song} /> : Icon && <span className="notice-icon"><Icon /></span>}</span>
                <span className="grow"><span className="notice-text">{n.text}</span><span className="muted small">{n.detail}</span><span className="muted small">{ago(n.at)}</span></span>
                {n.at > seen && <span className="dot"><span className="hidden">New</span></span>}
              </a>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
