import { useEffect, useRef, useSyncExternalStore, type ReactNode } from 'react';
import { getState, useUser } from '../store';

let node: ReactNode = null;
let key = 0;
/** Whoever was signed in when the dialog opened. After logging out, an old dialog must not show again. */
let owner: string | undefined;
const subs = new Set<() => void>();
const tell = () => subs.forEach((f) => f());
let box: HTMLDialogElement | null = null;

/** On a wide screen a menu opens right next to the click. On a phone every dialog slides up from the bottom. */
type Anchor = { x: number; y: number } | null;
let anchor: Anchor = null;
export const anchorOf = (e: React.MouseEvent): Anchor => {
  if (e.type === 'contextmenu') return { x: e.clientX, y: e.clientY };
  const b = e.currentTarget.getBoundingClientRect();
  return { x: b.right, y: b.bottom + 4 };
};

export function openDialog(n: ReactNode, at: Anchor = null) {
  node = n;
  anchor = at;
  owner = getState().user?.id;
  key++;
  tell();
}
export const closeDialog = () => box?.close();

export function DialogHost() {
  const shown = useSyncExternalStore((f) => (subs.add(f), () => void subs.delete(f)), () => key);
  const ref = useRef<HTMLDialogElement>(null);
  const user = useUser()?.id;
  useEffect(() => {
    if (user !== owner) closeDialog();
  }, [user]);
  useEffect(() => {
    box = ref.current;
    if (!node || !box) return;
    const floating = !!anchor && matchMedia('(min-width: 900px)').matches;
    box.classList.toggle('floating', floating);
    box.style.inset = '';
    if (!box.open) box.showModal();
    if (floating) {
      const w = box.offsetWidth;
      const h = box.offsetHeight;
      const left = Math.max(8, Math.min(anchor!.x + w > innerWidth - 8 ? anchor!.x - w : anchor!.x, innerWidth - w - 8));
      box.style.inset = `${Math.max(8, Math.min(anchor!.y, innerHeight - h - 8))}px auto auto ${left}px`;
    }
    (box.querySelector<HTMLElement>('[data-first]') ?? box.querySelector<HTMLElement>('h2'))?.focus();
  }, [shown]);
  useEffect(() => {
    const f = () => box?.open && box.close();
    window.addEventListener('hashchange', f);
    return () => window.removeEventListener('hashchange', f);
  }, []);
  return (
    <dialog
      ref={ref}
      className="dialog"
      aria-labelledby="dialog-title"
      onClose={() => {
        // This event arrives late. If another dialog has already opened, leave its content alone.
        if (box?.open) return;
        node = null;
        key++;
        tell();
      }}
      onPointerDown={(e) => e.target === e.currentTarget && closeDialog()}
    >
      {node && user === owner && <div className="dialog-body" key={shown}>{node}</div>}
    </dialog>
  );
}

export const DialogTitle = ({ children }: { children: ReactNode }) => (
  <h2 id="dialog-title" tabIndex={-1}>{children}</h2>
);
