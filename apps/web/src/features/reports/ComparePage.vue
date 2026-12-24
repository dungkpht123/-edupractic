<script setup lang="ts">
import BaseTabs from '@/components/BaseTabs.vue';
import { useTab } from '@/composables/useListQuery';
import CompareTab from './CompareTab.vue';
import ScoreBoardTab from './ScoreBoardTab.vue';

const tab = useTab(() => ['compare', 'scores'] as const);
</script>

<template>
  <BaseTabs v-model="tab" :tabs="[{ value: 'compare', label: 'So sánh kết quả' }, { value: 'scores', label: 'Bảng điểm toàn khóa' }]" />
  <ScoreBoardTab v-if="tab === 'scores'" />
  <CompareTab v-else />
</template>
