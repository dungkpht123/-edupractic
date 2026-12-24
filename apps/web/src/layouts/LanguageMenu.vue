<script setup lang="ts">
import { Check, Languages } from '@lucide/vue';
import { lang, t } from '@/lib/i18n';
import MenuFlyout from './MenuFlyout.vue';

const expanded = defineModel<boolean>({ required: true });
// Each language is written in itself, so its speakers find it.
const languages = [{ value: 'vi', name: 'Tiếng Việt' }, { value: 'en', name: 'English' }] as const;
function choose(value: (typeof languages)[number]['value']) {
  lang.value = value;
  expanded.value = false;
}
</script>

<template>
  <MenuFlyout v-model="expanded" :icon="Languages" :label="t('Ngôn ngữ')">
    <template #value><span class="text-xs font-bold text-muted uppercase">{{ lang }}</span></template>
    <button
      v-for="language in languages"
      :key="language.value"
      type="button"
      :lang="language.value"
      class="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-base hover:bg-canvas"
      :class="{ 'font-bold text-brand-ink': lang === language.value }"
      :aria-pressed="lang === language.value"
      @click="choose(language.value)"
    >
      <span class="flex-1">{{ language.name }}</span><Check v-if="lang === language.value" :size="16" aria-hidden="true" />
    </button>
  </MenuFlyout>
</template>
