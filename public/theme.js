// Chạy trước khi vẽ trang để không bị nháy sai màu.
try {
  document.documentElement.dataset.theme = JSON.parse(localStorage.getItem('m143.theme') || 'null')
    || (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark');
} catch {
  document.documentElement.dataset.theme = 'dark';
}
