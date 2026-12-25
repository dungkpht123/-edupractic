<script setup lang="ts">
import { Check, Copy } from '@lucide/vue';
import { onMounted, reactive, ref } from 'vue';
import { api } from '@/api/client';
import { ApiError, errorMessage } from '@/api/error';
import type { LecturerRow } from '@/api/types';
import BaseButton from '@/components/BaseButton.vue';
import FormField from '@/components/FormField.vue';
import FormModal from '@/components/FormModal.vue';
import { useAction } from '@/composables/useAction';
import { t } from '@/lib/i18n';

type CreatedLecturer = { id: string; lecturerCode: string; username: string; temporaryPassword: string };

const props = defineProps<{ lecturer: LecturerRow | null }>();
const emit = defineEmits<{ close: [] }>();

const form = reactive({
  lecturerCode: props.lecturer?.lecturerCode ?? '', academicTitle: props.lecturer?.academicTitle ?? '', fullName: props.lecturer?.fullName ?? '',
  email: props.lecturer?.email ?? '', phone: props.lecturer?.phone ?? '',
});
const issued = ref<CreatedLecturer | null>(null);
const codePending = ref(false);
const codeError = ref('');
const copied = ref(false);

async function fillCode() {
  form.lecturerCode = '';
  codeError.value = '';
  codePending.value = true;
  try {
    const next = await api.get<{ lecturerCode: string }>('/lecturers/next-code');
    if (!issued.value) form.lecturerCode = next.lecturerCode;
  } catch (cause) {
    codeError.value = errorMessage(cause);
  } finally {
    codePending.value = false;
  }
}

onMounted(() => {
  if (!props.lecturer) void fillCode();
});

const save = useAction(async () => {
  if (props.lecturer) return api.patch(`/lecturers/${props.lecturer.id}`, form);
  try {
    return await api.post<CreatedLecturer>('/lecturers', form);
  } catch (cause) {
    if (cause instanceof ApiError && cause.statusCode === 409) await fillCode();
    throw cause;
  }
}, {
  inline: true,
  success: () => t(props.lecturer ? 'Đã lưu hồ sơ giảng viên.' : 'Đã tạo hồ sơ giảng viên. Hãy lưu mật khẩu tạm bên dưới.'),
  done: (result) => {
    if (props.lecturer) emit('close');
    else issued.value = result as CreatedLecturer;
  },
});

async function copy() {
  if (!issued.value) return;
  await navigator.clipboard.writeText(issued.value.temporaryPassword);
  copied.value = true;
}

function submit() {
  if (issued.value) emit('close');
  else if (!codePending.value && form.lecturerCode) save.execute();
}
</script>

<template>
  <FormModal
    :title="lecturer ? t('Sửa hồ sơ {name}', { name: lecturer.fullName }) : t('Thêm hồ sơ giảng viên')"
    :submit-label="issued ? 'Đóng' : 'Lưu'"
    :pending="save.pending || codePending"
    :error="save.error || codeError"
    @submit="submit()"
    @close="emit('close')"
  >
    <FormField label="Mã giảng viên" :hint="lecturer ? undefined : 'Mã được cấp ngay khi mở mẫu, theo cấu trúc mã đang dùng.'">
      <input v-model="form.lecturerCode" class="input" required maxlength="20" :readonly="!lecturer || !!issued" :disabled="!!issued" :placeholder="lecturer ? undefined : t('Đang cấp mã')" />
    </FormField>
    <FormField label="Học hàm, học vị" optional><input v-model="form.academicTitle" class="input" maxlength="20" placeholder="ThS." :disabled="!!issued" /></FormField>
    <FormField label="Họ và tên" full><input v-model="form.fullName" class="input" required maxlength="100" :disabled="!!issued" /></FormField>
    <FormField label="Email" optional><input v-model="form.email" class="input" type="email" :disabled="!!issued" /></FormField>
    <FormField label="Số điện thoại" optional><input v-model="form.phone" class="input" type="tel" maxlength="20" :disabled="!!issued" /></FormField>
    <div v-if="issued" class="tablet:col-span-2 rounded-xl bg-canvas p-3.5">
      <p class="text-base leading-relaxed">{{ t('Hãy chuyển mật khẩu này cho giảng viên. Mật khẩu chỉ hiện một lần và phải đổi ngay ở lần đăng nhập đầu tiên.') }}</p>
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
