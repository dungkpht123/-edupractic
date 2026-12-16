import { ref, watchEffect } from 'vue';

export type Theme = 'light' | 'dark';

// public/theme.js has already applied the saved theme before the first paint.
export const theme = ref<Theme>(document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');
watchEffect(() => {
  document.documentElement.dataset.theme = theme.value;
  localStorage.setItem('edupractic.theme', theme.value);
});
export const toggleTheme = () => (theme.value = theme.value === 'dark' ? 'light' : 'dark');
