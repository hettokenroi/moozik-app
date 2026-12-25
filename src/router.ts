import { useEffect, useSyncExternalStore } from 'react';

const path = () => {
  const raw = location.hash.replace(/^#/, '');
  try {
    return decodeURI(raw) || '/';
  } catch {
    // If the link is broken, show the "page not found" page instead of freezing.
    return raw;
  }
};
const scrolls = new Map<string, number>();
let current = path();
let clicked = false;
let depth = 0;
let view: HTMLElement | null = null;

/** The middle area scrolls on its own, so its position has to be remembered instead of the whole page's. */
export function watch(el: HTMLElement | null) {
  view = el;
  el?.addEventListener('scroll', () => scrolls.set(current, el.scrollTop), { passive: true });
}

document.addEventListener('click', (e) => {
  const a = (e.target as Element).closest?.<HTMLAnchorElement>('a[href^="#/"]');
  // Opening in another tab, or clicking the page already open, doesn't move this page anywhere.
  if (a && a.hash !== (location.hash || '#/') && !e.ctrlKey && !e.metaKey && !e.shiftKey) clicked = true;
}, true);

const sub = (f: () => void) => {
  const g = () => {
    current = path();
    f();
  };
  window.addEventListener('hashchange', g);
  return () => window.removeEventListener('hashchange', g);
};
export const useRoute = () => useSyncExternalStore(sub, path);

export function go(to: string) {
  if (path() === to) return;
  clicked = true;
  location.hash = to;
}

/** Call after a new screen appears: a new page starts at the top, and Back returns to the old spot. */
export function settle(route: string) {
  const forward = clicked;
  clicked = false;
  depth = Math.max(0, depth + (forward ? 1 : -1));
  view?.scrollTo(0, forward ? 0 : scrolls.get(route) ?? 0);
  return forward;
}

export function back(fallback = '/') {
  if (depth > 0) history.back();
  else go(fallback);
}

export function useMedia(q: string) {
  return useSyncExternalStore(
    (f) => {
      const m = matchMedia(q);
      m.addEventListener('change', f);
      return () => m.removeEventListener('change', f);
    },
    () => matchMedia(q).matches,
  );
}

export function useTitle(title: string) {
  useEffect(() => {
    document.title = title ? `${title} | Moozik App` : 'Moozik App';
  }, [title]);
}
