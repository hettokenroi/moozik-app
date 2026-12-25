import '@fontsource/be-vietnam-pro/400.css';
import '@fontsource/be-vietnam-pro/500.css';
import '@fontsource/be-vietnam-pro/700.css';
import '@fontsource-variable/phudu';
import './styles.css';
import { createRoot } from 'react-dom/client';
import { App } from './App';

const root = createRoot(document.getElementById('root')!);
// Màn hình chào hiện tới khi phông chữ sẵn sàng, tối đa hơn một giây.
const fonts = Promise.all([document.fonts.load('700 1em "Phudu Variable"'), document.fonts.load('400 1em "Be Vietnam Pro"')]);
await Promise.race([fonts, new Promise((r) => setTimeout(r, 1200))]);
root.render(<App />);

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  void navigator.serviceWorker.register('./sw.js').then(() => navigator.serviceWorker.ready).then((reg) => {
    const files = performance.getEntriesByType('resource').map((e) => e.name);
    reg.active?.postMessage(files.filter((url) => url.startsWith(location.origin) && /\/(assets|icons)\/|\/theme\.js$/.test(url)));
  }).catch(() => { /* không cài được thì app vẫn chạy, chỉ không mở được khi mất mạng */ });
}
