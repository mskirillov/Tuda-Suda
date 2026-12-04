export const THEME_STORAGE_KEY = 'tuda-suda-theme';
export const DARK_THEME_QUERY = '(prefers-color-scheme: dark)';
export type Theme = 'light' | 'dark';

export function getCurrentTheme(): Theme {
  const { theme } = document.documentElement.dataset;
  if (theme === 'light' || theme === 'dark') return theme;
  return window.matchMedia(DARK_THEME_QUERY).matches ? 'dark' : 'light';
}

export function subscribeToTheme(onChange: () => void) {
  const media = window.matchMedia(DARK_THEME_QUERY);
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme'],
  });
  media.addEventListener('change', onChange);

  return () => {
    media.removeEventListener('change', onChange);
    observer.disconnect();
  };
}

export const themeInitScript = `
  try {
    const theme = localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)});
    if (theme === 'light' || theme === 'dark') {
      document.documentElement.dataset.theme = theme;
    }
  } catch {}
`;
