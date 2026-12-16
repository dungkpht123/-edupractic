// Runs before the first paint, so a dark page never flashes white. A separate file keeps the CSP free of inline scripts.
document.documentElement.dataset.theme = localStorage.getItem('edupractic.theme') === 'dark' ? 'dark' : 'light';
