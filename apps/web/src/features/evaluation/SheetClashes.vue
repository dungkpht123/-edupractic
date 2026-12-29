<script setup lang="ts">
import { computed } from 'vue';
import BaseButton from '@/components/BaseButton.vue';
import { formatNumber } from '@/lib/format';
import { t } from '@/lib/i18n';
import { COMMENT, type Draft, openClashes, valueOf } from '@/lib/scoreSheet';

/** Fields that were saved in another window while they were changed here. The form is saved again once each one is decided. */
const props = defineProps<{ draft: Draft; criteria: { id: string; name: string }[] }>();
defineEmits<{ settle: [field: string, takeTheirs: boolean] }>();

const shown = (value: string | number) => (value === '' ? t('để trống') : typeof value === 'number' ? formatNumber(value) : value);
const clashes = computed(() => openClashes(props.draft).map((field) => ({
  field,
  name: field === COMMENT ? t('Nhận xét chung') : props.criteria.find((criterion) => criterion.id === field)?.name ?? '',
  theirs: shown(valueOf(props.draft.saved, field)),
  mine: shown(valueOf(props.draft.typed, field)),
})));
</script>

<template>
  <div v-if="clashes.length" role="alert" class="rounded-xl border border-notice-line bg-notice px-3.5 py-3 text-sm leading-relaxed text-notice-ink">
    <p class="font-semibold">{{ t('Phiếu này vừa được lưu ở nơi khác. Chọn giá trị cần giữ rồi mới lưu hoặc nộp được.') }}</p>
    <div v-for="clash in clashes" :key="clash.field" class="mt-2.5 flex flex-wrap items-center justify-between gap-2">
      <p class="min-w-0 flex-1 basis-60 break-words whitespace-pre-line"><b>{{ clash.name }}</b>: {{ t('nơi khác lưu {theirs}, bạn nhập {mine}', { theirs: clash.theirs, mine: clash.mine }) }}</p>
      <div class="flex flex-wrap gap-2">
        <BaseButton size="sm" variant="gray" @click="$emit('settle', clash.field, true)">{{ t('Lấy giá trị đã lưu') }}</BaseButton>
        <BaseButton size="sm" variant="light" @click="$emit('settle', clash.field, false)">{{ t('Giữ giá trị của tôi') }}</BaseButton>
      </div>
    </div>
  </div>
</template>
