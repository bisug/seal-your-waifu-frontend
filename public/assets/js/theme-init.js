try {
  const scheme = localStorage.getItem('seal-theme');
  let dark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  if (scheme === 'light' || scheme === 'dark') {
    document.querySelector('meta[name="color-scheme"]').content = scheme;
    document.documentElement.classList.toggle('dark', scheme === 'dark');
    dark = scheme === 'dark';
  } else if (dark) {
    document.documentElement.classList.add('dark');
  }
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#1b1714' : '#f7f3ec');
} catch {}
