// Applies the picked theme before the first paint, so the page never flashes the wrong colors.
// Mirrors src/web/theme.ts (key "hq-theme": "light" | "dark"; missing = follow the phone).
(function () {
  var saved = null;
  try {
    saved = localStorage.getItem('hq-theme');
  } catch (e) {
    // storage blocked: follow the phone
  }
  var theme =
    saved === 'light' || saved === 'dark'
      ? saved
      : window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches
        ? 'dark'
        : 'light';
  document.documentElement.setAttribute('data-theme', theme);
  document.documentElement.style.colorScheme = theme;
})();
