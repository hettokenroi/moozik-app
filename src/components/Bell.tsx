import { Bell as Icon } from 'lucide-react';
import { unread, useStore } from '../store';

export function Bell() {
  const n = unread(useStore());
  return (
    <a className="icon bell" href="#/thong-bao" aria-label={n ? `Thông báo, ${n} mục mới` : 'Thông báo'}>
      <Icon />{n > 0 && <span className="badge" aria-hidden="true">{n > 9 ? '9+' : n}</span>}
    </a>
  );
}
