<script setup lang="ts">
import { computed, reactive, ref } from 'vue';
import { api } from '@/api/client';
import type { DirectiveKind, DirectiveRow, Items, PlanRow } from '@/api/types';
import BaseButton from '@/components/BaseButton.vue';
import BasePanel from '@/components/BasePanel.vue';
import EmptyState from '@/components/EmptyState.vue';
import FormField from '@/components/FormField.vue';
import FormModal from '@/components/FormModal.vue';
import LoadState from '@/components/LoadState.vue';
import SearchSelect from '@/components/SearchSelect.vue';
import { useAction } from '@/composables/useAction';
import { useApiQuery } from '@/composables/useApiQuery';
import { formatDateTime } from '@/lib/format';
import { t } from '@/lib/i18n';
import { directiveLabel, directiveOptions } from '@/lib/labels';
import { useSessionStore } from '@/stores/session';

/** What the leader asks for while the plan is reviewed or carried out, and how the office answers. */
const props = defineProps<{ plan: PlanRow }>();
const session = useSessionStore();
const { data, error } = useApiQuery<Items<DirectiveRow>>(() => `/plans/${props.plan.id}/directives`);
const canWrite = computed(() => session.acts('LEADER') && ['SUBMITTED', 'APPROVED', 'PUBLISHED'].includes(props.plan.status));
const canAnswer = computed(() => session.acts('MANAGER') && ['DRAFT', 'SUBMITTED', 'APPROVED', 'PUBLISHED'].includes(props.plan.status));

const writing = ref(false);
const form = reactive<{ kind: DirectiveKind; content: string }>({ kind: 'GUIDANCE', content: '' });
const write = useAction(() => api.post(`/plans/${props.plan.id}/directives`, form), {
  inline: true, success: 'Đã gửi ý kiến chỉ đạo.',
  done: () => {
    writing.value = false;
    form.content = '';
  },
});
const answering = ref<DirectiveRow>();
const answer = ref('');
const reply = useAction(() => api.post(`/directives/${answering.value!.id}/answer`, { answer: answer.value }), {
  inline: true, success: 'Đã gửi phản hồi.', done: () => (answering.value = undefined),
});
function openAnswer(row: DirectiveRow) {
  answer.value = '';
  reply.error = '';
  answering.value = row;
}
</script>

<template>
  <BasePanel :title="t('Ý kiến chỉ đạo')" :description="t('Lãnh đạo chỉ đạo hoặc yêu cầu điều chỉnh trong quá trình tổ chức. Cán bộ quản lý phản hồi việc đã làm.')">
    <template v-if="canWrite" #actions><BaseButton icon="send" @click="writing = true">{{ t('Gửi ý kiến') }}</BaseButton></template>
    <LoadState v-if="!data" :error="error" />
    <EmptyState v-else-if="data.data.length === 0">{{ t('Chưa có ý kiến chỉ đạo nào.') }}</EmptyState>
    <ul v-else>
      <li v-for="row in data.data" :key="row.id" class="border-b border-row py-3.5 last:border-0">
        <div class="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
          <b class="text-base">{{ row.author }}</b><span class="text-muted">{{ directiveLabel(row.kind) }} · {{ formatDateTime(row.at) }}</span>
        </div>
        <p class="mt-1.5 max-w-[75ch] text-base leading-relaxed whitespace-pre-line">{{ row.content }}</p>
        <div v-if="row.answer" class="mt-2.5 rounded-xl bg-canvas p-3.5 text-sm leading-relaxed">
          <b>{{ row.answeredBy }}</b><span class="text-muted"> · {{ formatDateTime(row.answeredAt) }}</span>
          <p class="mt-1 text-base whitespace-pre-line">{{ row.answer }}</p>
        </div>
        <BaseButton icon="reply" v-else-if="canAnswer" size="sm" variant="light" class="mt-2.5" @click="openAnswer(row)">{{ t('Phản hồi') }}</BaseButton>
        <p v-else class="mt-2 text-sm font-semibold text-accent-ink">{{ t('Chưa có phản hồi.') }}</p>
      </li>
    </ul>
  </BasePanel>
  <FormModal v-if="writing" :title="t('Gửi ý kiến chỉ đạo')" submit-label="Gửi" :pending="write.pending" :error="write.error" @submit="write.execute()" @close="writing = false">
    <FormField label="Loại ý kiến" full>
      <SearchSelect v-model="form.kind" :options="directiveOptions()" required />
    </FormField>
    <FormField label="Nội dung" hint="Mọi cán bộ quản lý sẽ nhận thông báo." full><textarea v-model="form.content" class="input min-h-32" required maxlength="5000" /></FormField>
  </FormModal>
  <FormModal v-if="answering" :title="t('Phản hồi ý kiến chỉ đạo')" submit-label="Gửi" :pending="reply.pending" :error="reply.error" @submit="reply.execute()" @close="answering = undefined">
    <p class="text-base leading-relaxed whitespace-pre-line tablet:col-span-2">{{ answering.content }}</p>
    <FormField label="Việc đã làm hoặc ý kiến của bạn" hint="Mỗi ý kiến được phản hồi một lần." full><textarea v-model="answer" class="input min-h-32" required maxlength="5000" /></FormField>
  </FormModal>
</template>
