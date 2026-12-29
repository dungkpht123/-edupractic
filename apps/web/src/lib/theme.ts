import { ref, watchEffect } from 'vue';

export type Theme = 'light' | 'dark';

// public/theme.js has already applied the saved theme before the first paint.
export const theme = ref<Theme>(document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');
watchEffect(() => (document.documentElement.dataset.theme = theme.value));
/** Saved only here, so dark is always someone's own choice. */
export function toggleTheme() {
  theme.value = theme.value === 'dark' ? 'light' : 'dark';
  localStorage.setItem('edupractic.theme-choice', theme.value);
}
