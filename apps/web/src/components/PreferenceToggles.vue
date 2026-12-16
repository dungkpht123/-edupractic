<script setup lang="ts">
import { Languages, Moon, Sun } from '@lucide/vue';
import { lang, t } from '@/lib/i18n';
import { theme, toggleTheme } from '@/lib/theme';

const props = defineProps<{ grouped?: boolean }>();
const style = props.grouped
  ? 'flex min-w-11 flex-1 items-center justify-center gap-1.5 self-stretch px-2.5 text-sm font-[750] text-neutral-ink hover:bg-hover'
  : 'flex h-[42px] min-w-[42px] items-center justify-center gap-1.5 rounded-xl border border-line bg-surface px-2.5 text-sm font-[750] text-neutral-ink hover:border-hover-line hover:bg-hover';
</script>

<template>
  <div class="flex" :class="grouped ? 'items-stretch self-stretch divide-x divide-line' : 'items-center gap-2'">
    <button
      type="button"
      :class="style"
      :aria-label="lang === 'vi' ? 'Switch to English' : 'Chuyển sang tiếng Việt'"
      :title="lang === 'vi' ? 'Switch to English' : 'Chuyển sang tiếng Việt'"
      @click="lang = lang === 'vi' ? 'en' : 'vi'"
    >
      <Languages :size="17" aria-hidden="true" /> {{ lang === 'vi' ? 'VI' : 'EN' }}
    </button>
    <button
      type="button"
      :class="style"
      :aria-label="theme === 'dark' ? t('Chuyển sang giao diện sáng') : t('Chuyển sang giao diện tối')"
      :title="theme === 'dark' ? t('Chuyển sang giao diện sáng') : t('Chuyển sang giao diện tối')"
      @click="toggleTheme"
    >
      <component :is="theme === 'dark' ? Sun : Moon" :size="17" aria-hidden="true" />
    </button>
  </div>
</template>
