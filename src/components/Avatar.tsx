import type { User } from '../types';

export function Avatar({ user, size }: { user: User; size?: 'big' }) {
  const cls = size ? `avatar ${size}` : 'avatar';
  return user.photo
    ? <img className={cls} src={user.photo} alt="" />
    : <span className={cls} aria-hidden="true">{[...user.name][0].toUpperCase()}</span>;
}
