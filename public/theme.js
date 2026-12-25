// Runs before the page is drawn, so the wrong colours never flash.
try {
  document.documentElement.dataset.theme = JSON.parse(localStorage.getItem('m143.theme') || 'null')
    || (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark');
} catch {
  document.documentElement.dataset.theme = 'dark';
}
