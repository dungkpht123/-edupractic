<script setup lang="ts">
import { Check, Copy } from '@lucide/vue';
import { reactive, ref, watch } from 'vue';
import { api } from '@/api/client';
import { ApiError, errorMessage } from '@/api/error';
import type { StudentClass, StudentRow } from '@/api/types';
import BaseButton from '@/components/BaseButton.vue';
import FormField from '@/components/FormField.vue';
import FormModal from '@/components/FormModal.vue';
import { useAction } from '@/composables/useAction';
import { genderOptions } from '@/lib/labels';
import { t } from '@/lib/i18n';

type CreatedStudent = { id: string; studentCode: string; username: string; temporaryPassword: string };

const props = defineProps<{ student: StudentRow | null; classes: StudentClass[] }>();
const emit = defineEmits<{ close: [] }>();

const form = reactive({
  studentCode: props.student?.studentCode ?? '', fullName: props.student?.fullName ?? '', classId: props.student?.classId ?? '',
  dateOfBirth: props.student?.dateOfBirth ?? '', gender: props.student?.gender ?? '', email: props.student?.email ?? '', phone: props.student?.phone ?? '',
});
const issued = ref<CreatedStudent | null>(null);
const codePending = ref(false);
const codeError = ref('');
const copied = ref(false);

async function fillCode(classId: string) {
  form.studentCode = '';
  codeError.value = '';
  if (!classId) return;
  codePending.value = true;
  try {
    const next = await api.get<{ studentCode: string }>('/students/next-code', { classId });
    if (form.classId === classId && !issued.value) form.studentCode = next.studentCode;
  } catch (cause) {
    if (form.classId === classId) codeError.value = errorMessage(cause);
  } finally {
    if (form.classId === classId) codePending.value = false;
  }
}

watch(() => form.classId, (classId) => {
  if (!props.student && !issued.value) void fillCode(classId);
});

const save = useAction(async () => {
  if (props.student) return api.patch(`/students/${props.student.id}`, form);
  try {
    return await api.post<CreatedStudent>('/students', form);
  } catch (cause) {
    if (cause instanceof ApiError && cause.statusCode === 409 && form.classId) await fillCode(form.classId);
    throw cause;
  }
}, {
  inline: true,
  success: () => t(props.student ? 'Đã lưu hồ sơ sinh viên.' : 'Đã tạo hồ sơ sinh viên. Hãy lưu mật khẩu tạm bên dưới.'),
  done: (result) => {
    if (props.student) emit('close');
    else issued.value = result as CreatedStudent;
  },
});

async function copy() {
  if (!issued.value) return;
  await navigator.clipboard.writeText(issued.value.temporaryPassword);
  copied.value = true;
}

function submit() {
  if (issued.value) emit('close');
  else if (!codePending.value && form.studentCode) save.execute();
}
</script>

<template>
  <FormModal
    :title="student ? t('Sửa hồ sơ {name}', { name: student.fullName }) : t('Thêm hồ sơ sinh viên')"
    :submit-label="issued ? 'Đóng' : 'Lưu'"
    :pending="save.pending || codePending"
    :error="save.error || codeError"
    @submit="submit()"
    @close="emit('close')"
  >
    <FormField label="Họ và tên"><input v-model="form.fullName" class="input" required maxlength="100" :disabled="!!issued" /></FormField>
    <FormField label="Lớp">
      <select v-model="form.classId" class="input" required :disabled="!!issued">
        <option value="" disabled>{{ t('Chọn lớp') }}</option>
        <option v-for="item in classes.filter((c) => c.isActive || c.id === form.classId)" :key="item.id" :value="item.id">{{ item.name }} – {{ item.majorName }}</option>
      </select>
    </FormField>
    <FormField :label="'Mã sinh viên'" :hint="student ? undefined : 'Mã được cấp ngay khi chọn lớp, theo cấu trúc mã đang dùng.'">
      <input v-model="form.studentCode" class="input" required maxlength="20" :readonly="!student || !!issued" :disabled="!!issued" :placeholder="student ? undefined : t('Chọn lớp để cấp mã')" />
    </FormField>
    <FormField label="Ngày sinh" optional><input v-model="form.dateOfBirth" class="input" type="date" :disabled="!!issued" /></FormField>
    <FormField label="Giới tính" optional>
      <select v-model="form.gender" class="input" :disabled="!!issued">
        <option value="">{{ t('Chưa khai báo') }}</option>
        <option v-for="item in genderOptions()" :key="item.value" :value="item.value">{{ item.label }}</option>
      </select>
    </FormField>
    <FormField label="Email" optional><input v-model="form.email" class="input" type="email" :disabled="!!issued" /></FormField>
    <FormField label="Số điện thoại" optional><input v-model="form.phone" class="input" type="tel" maxlength="20" :disabled="!!issued" /></FormField>
    <div v-if="issued" class="tablet:col-span-2 rounded-xl bg-canvas p-3.5">
      <p class="text-base leading-relaxed">{{ t('Hãy chuyển mật khẩu này cho sinh viên. Mật khẩu chỉ hiện một lần và phải đổi ngay ở lần đăng nhập đầu tiên.') }}</p>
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
