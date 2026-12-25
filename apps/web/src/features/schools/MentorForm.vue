<script setup lang="ts">
import { Check, Copy } from '@lucide/vue';
import { reactive, ref, watch } from 'vue';
import { api } from '@/api/client';
import { ApiError, errorMessage } from '@/api/error';
import type { HostSchoolRow, MentorRow } from '@/api/types';
import BaseButton from '@/components/BaseButton.vue';
import FormField from '@/components/FormField.vue';
import FormModal from '@/components/FormModal.vue';
import { useAction } from '@/composables/useAction';
import { t } from '@/lib/i18n';

type CreatedMentor = { id: string; username: string; temporaryPassword: string };

const props = defineProps<{ mentor: MentorRow | null; schools: HostSchoolRow[] }>();
const emit = defineEmits<{ close: [] }>();

const form = reactive({
  username: '', fullName: props.mentor?.fullName ?? '', hostSchoolId: props.mentor?.hostSchoolId ?? '', position: props.mentor?.position ?? '',
  email: props.mentor?.email ?? '', phone: props.mentor?.phone ?? '',
});
const issued = ref<CreatedMentor | null>(null);
const codePending = ref(false);
const codeError = ref('');
const copied = ref(false);

async function fillCode(hostSchoolId: string) {
  form.username = '';
  codeError.value = '';
  if (!hostSchoolId) return;
  codePending.value = true;
  try {
    const next = await api.get<{ username: string }>('/mentors/next-code');
    if (form.hostSchoolId === hostSchoolId && !issued.value) form.username = next.username;
  } catch (cause) {
    if (form.hostSchoolId === hostSchoolId) codeError.value = errorMessage(cause);
  } finally {
    if (form.hostSchoolId === hostSchoolId) codePending.value = false;
  }
}

watch(() => form.hostSchoolId, (hostSchoolId) => {
  if (!props.mentor && !issued.value) void fillCode(hostSchoolId);
});

const save = useAction(async () => {
  if (props.mentor) return api.patch(`/mentors/${props.mentor.id}`, form);
  try {
    return await api.post<CreatedMentor>('/mentors', form);
  } catch (cause) {
    if (cause instanceof ApiError && cause.statusCode === 409 && form.hostSchoolId) await fillCode(form.hostSchoolId);
    throw cause;
  }
}, {
  inline: true,
  success: () => t(props.mentor ? 'Đã lưu hồ sơ giáo viên cơ sở.' : 'Đã tạo hồ sơ giáo viên cơ sở. Hãy lưu mật khẩu tạm bên dưới.'),
  done: (result) => {
    if (props.mentor) emit('close');
    else issued.value = result as CreatedMentor;
  },
});

async function copy() {
  if (!issued.value) return;
  await navigator.clipboard.writeText(issued.value.temporaryPassword);
  copied.value = true;
}

function submit() {
  if (issued.value) emit('close');
  else if (!codePending.value && form.username) save.execute();
}
</script>

<template>
  <FormModal
    :title="mentor ? t('Sửa hồ sơ {name}', { name: mentor.fullName }) : t('Thêm giáo viên cơ sở')"
    :submit-label="issued ? 'Đóng' : 'Lưu'"
    :pending="save.pending || codePending"
    :error="save.error || codeError"
    @submit="submit()"
    @close="emit('close')"
  >
    <FormField label="Họ và tên" :full="!!mentor"><input v-model="form.fullName" class="input" required maxlength="100" :disabled="!!issued" /></FormField>
    <FormField v-if="!mentor" label="Tên đăng nhập" :hint="'Mã được cấp ngay khi chọn cơ sở, theo cấu trúc tên đăng nhập đang dùng.'">
      <input v-model="form.username" class="input" required maxlength="50" autocapitalize="none" readonly :disabled="!!issued" :placeholder="t('Chọn cơ sở để cấp mã')" />
    </FormField>
    <FormField label="Cơ sở" full>
      <select v-model="form.hostSchoolId" class="input" required :disabled="!!issued">
        <option value="" disabled>{{ t('Chọn cơ sở') }}</option>
        <option v-for="item in schools" :key="item.id" :value="item.id">{{ item.name }}</option>
      </select>
    </FormField>
    <FormField label="Chức vụ" optional full><input v-model="form.position" class="input" maxlength="100" :disabled="!!issued" /></FormField>
    <FormField label="Email" optional><input v-model="form.email" class="input" type="email" :disabled="!!issued" /></FormField>
    <FormField label="Số điện thoại" optional><input v-model="form.phone" class="input" type="tel" maxlength="20" :disabled="!!issued" /></FormField>
    <div v-if="issued" class="tablet:col-span-2 rounded-xl bg-canvas p-3.5">
      <p class="text-base leading-relaxed">{{ t('Hãy chuyển mật khẩu này cho giáo viên cơ sở. Mật khẩu chỉ hiện một lần và phải đổi ngay ở lần đăng nhập đầu tiên.') }}</p>
      <p class="mt-3 text-sm text-muted">{{ t('Tên đăng nhập') }}</p>
      <code class="text-base font-bold select-all">{{ issued.username }}</code>
      <p class="mt-3 text-sm text-muted">{{ t('Mật khẩu tạm') }}</p>
      <div class="mt-1 flex items-center gap-2.5">
        <code class="flex-1 text-lg font-bold break-all select-all">{{ issued.temporaryPassword }}</code>
        <BaseButton variant="light" size="sm" @click="copy"><component :is="copied ? Check : Copy" :size="14" /><span>{{ copied ? t('Đã chép') : t('Sao chép') }}</span></BaseButton>
      </div>
    </div>
  </FormModal>
</template>
