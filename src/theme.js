const root = document.documentElement;
const toggle = document.querySelector('#theme-toggle');
const themeColor = document.querySelector('meta[name="theme-color"]');

function setTheme(theme) {
  root.dataset.theme = theme;
  toggle.textContent = theme === 'dark' ? 'Light mode' : 'Dark mode';
  themeColor.content = theme === 'dark' ? '#121316' : '#f4f3ee';
}

setTheme(root.dataset.theme ?? 'dark');
toggle.hidden = false;
toggle.addEventListener('click', () => {
  const theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
  setTheme(theme);
  try {
    localStorage.setItem('portfolio-theme', theme);
  } catch {
    // The toggle still works for the current page if storage is blocked.
  }
});
