// Runs before the first paint. Every page starts light, and dark only after someone turned it on here.
// A separate file keeps the CSP free of inline scripts.
document.documentElement.dataset.theme = localStorage.getItem('edupractic.theme-choice') === 'dark' ? 'dark' : 'light';
