import { Bell as Icon } from 'lucide-react';
import { unread, useStore } from '../store';

export function Bell() {
  const n = unread(useStore());
  return (
    <a className="icon bell" href="#/notifications" aria-label={n ? `Notifications, ${n} new` : 'Notifications'}>
      <Icon />{n > 0 && <span className="badge" aria-hidden="true">{n > 9 ? '9+' : n}</span>}
    </a>
  );
}
