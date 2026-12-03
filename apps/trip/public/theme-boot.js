// Applies the picked theme before the first paint, so the page never flashes the wrong colors.
// Mirrors src/theme.ts (key "trip-theme": "light" | "dark"; missing = follow the phone).
(function () {
  var saved = null;
  try {
    saved = localStorage.getItem('trip-theme');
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
