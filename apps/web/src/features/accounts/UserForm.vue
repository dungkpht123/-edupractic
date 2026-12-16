<script setup lang="ts">
import { reactive } from 'vue';
import { api } from '@/api/client';
import type { Role, UserRow } from '@/api/types';
import FormField from '@/components/FormField.vue';
import FormModal from '@/components/FormModal.vue';
import { useAction } from '@/composables/useAction';
import { t } from '@/lib/i18n';
import { allRoles, roleLabel } from '@/lib/labels';
import { useSessionStore } from '@/stores/session';

const props = defineProps<{ user: UserRow | null }>();
const emit = defineEmits<{ close: [] }>();
const session = useSessionStore();

const form = reactive({
  username: props.user?.username ?? '', fullName: props.user?.fullName ?? '', email: props.user?.email ?? '', phone: props.user?.phone ?? '', roles: [...(props.user?.roles ?? [])],
});
// People with a profile are created from their profile page, so a new account here is for office staff.
// Only an administrator hands out the administrator role, and only a super administrator the one above it.
const choices = (props.user ? allRoles : (['MANAGER', 'LEADER', 'ADMIN', 'SUPER_ADMIN'] satisfies Role[]))
  .filter((role) => session.role === 'SUPER_ADMIN' || (role !== 'SUPER_ADMIN' && !(role === 'ADMIN' && session.acts('MANAGER'))));
const keepsRoles = session.acts('MANAGER') && props.user?.id === session.user!.id;
const sameRoles = () => props.user!.roles.length === form.roles.length && form.roles.every((role) => props.user!.roles.includes(role));
const save = useAction(
  async () => {
    if (!props.user) return api.post('/users', form);
    await api.patch(`/users/${props.user.id}`, form);
    if (!sameRoles()) await api.put(`/users/${props.user.id}/roles`, { roles: form.roles });
    if (props.user.id === session.user!.id) await session.reload();
  },
  { inline: true, success: () => (props.user ? t('Đã lưu tài khoản.') : t('Đã tạo tài khoản. Bấm Kích hoạt để cấp mật khẩu tạm.')), done: () => emit('close') },
);
</script>

<template>
  <FormModal :title="user ? t('Sửa tài khoản {username}', { username: user.username }) : t('Thêm tài khoản')" :pending="save.pending" :error="save.error" @submit="save.execute()" @close="emit('close')">
    <FormField label="Tên đăng nhập"><input v-model="form.username" class="input" required maxlength="50" autocapitalize="none" :disabled="!!user" /></FormField>
    <FormField label="Họ và tên"><input v-model="form.fullName" class="input" required maxlength="100" /></FormField>
    <FormField label="Email" optional><input v-model="form.email" class="input" type="email" /></FormField>
    <FormField label="Số điện thoại" optional><input v-model="form.phone" class="input" type="tel" maxlength="20" /></FormField>
    <fieldset class="tablet:col-span-2">
      <legend class="mb-2 text-xs font-[750] text-muted">{{ t('Vai trò') }}</legend>
      <div class="grid gap-2.5 tablet:grid-cols-2">
        <label v-for="role in choices" :key="role" class="flex cursor-pointer items-center gap-2 text-base"><input v-model="form.roles" type="checkbox" class="check" :value="role" :disabled="keepsRoles" />{{ roleLabel(role) }}</label>
      </div>
      <p v-if="!user" class="mt-2.5 text-xs leading-normal text-muted">{{ t('Tài khoản của giảng viên, giáo viên cơ sở và sinh viên được tạo cùng hồ sơ, do cán bộ quản lý nhập.') }}</p>
    </fieldset>
  </FormModal>
</template>
