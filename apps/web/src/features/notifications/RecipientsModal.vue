<script setup lang="ts">
import type { Items, NotificationRow } from '@/api/types';
import BaseButton from '@/components/BaseButton.vue';
import BaseModal from '@/components/BaseModal.vue';
import LoadState from '@/components/LoadState.vue';
import { useApiQuery } from '@/composables/useApiQuery';
import { formatDateTime } from '@/lib/format';
import { t } from '@/lib/i18n';

const props = defineProps<{ notification: NotificationRow }>();
const emit = defineEmits<{ close: [] }>();
const { data, error } = useApiQuery<Items<{ id: string; name: string; readAt: string | null }>>(`/notifications/${props.notification.id}/recipients`);
</script>

<template>
  <BaseModal :title="t('Người nhận {code}', { code: notification.code })" @close="emit('close')">
    <LoadState v-if="!data" :error="error" />
    <ul v-else>
      <li v-for="person in data.data" :key="person.id" class="flex justify-between gap-4 border-b border-row py-2.5 text-base last:border-0">
        <span>{{ person.name }}</span><span class="text-sm text-muted">{{ person.readAt ? t('Đã đọc {time}', { time: formatDateTime(person.readAt) }) : t('Chưa đọc') }}</span>
      </li>
    </ul>
    <template #actions><BaseButton icon="close" variant="gray" @click="emit('close')">{{ t('Đóng') }}</BaseButton></template>
  </BaseModal>
</template>
