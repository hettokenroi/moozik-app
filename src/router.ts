import { useEffect, useSyncExternalStore } from 'react';

const path = () => {
  const raw = location.hash.replace(/^#/, '');
  try {
    return decodeURI(raw) || '/';
  } catch {
    // Đường dẫn bị cắt hỏng thì hiện trang "Không có trang này", không để app đứng im.
    return raw;
  }
};
const scrolls = new Map<string, number>();
let current = path();
let clicked = false;
let depth = 0;
let view: HTMLElement | null = null;

/** Vùng nội dung ở giữa tự cuộn riêng, nên phải nhớ vị trí cuộn của nó thay vì của cả trang. */
export function watch(el: HTMLElement | null) {
  view = el;
  el?.addEventListener('scroll', () => scrolls.set(current, el.scrollTop), { passive: true });
}

document.addEventListener('click', (e) => {
  const a = (e.target as Element).closest?.<HTMLAnchorElement>('a[href^="#/"]');
  // Mở ở tab khác, hoặc bấm vào đúng trang đang xem, thì trang này không chuyển đi đâu.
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

/** Gọi sau khi màn hình mới hiện ra: mở mới thì lên đầu trang, bấm Quay lại thì về đúng chỗ cũ. */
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
