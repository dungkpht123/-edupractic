<script setup lang="ts">
import { AtSign, Mail, Phone, UserRound } from '@lucide/vue';
import { reactive } from 'vue';
import { RouterLink } from 'vue-router';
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
const canOpenProfiles = session.acts('MANAGER', 'SUPER_ADMIN');
const keepsRoles = session.role !== 'SUPER_ADMIN' && props.user?.id === session.user!.id;
const sameRoles = () => props.user!.roles.length === form.roles.length && form.roles.every((role) => props.user!.roles.includes(role));
const save = useAction(
  async () => {
    if (!props.user) return api.post('/users', form);
    // One request, so a refused role leaves the other details as they were.
    await api.patch(`/users/${props.user.id}`, { fullName: form.fullName, email: form.email, phone: form.phone, ...(sameRoles() ? {} : { roles: form.roles }) });
    if (props.user.id === session.user!.id) await session.reload();
  },
  { inline: true, success: () => (props.user ? t('Đã lưu tài khoản.') : t('Đã tạo tài khoản. Bấm Kích hoạt để cấp mật khẩu tạm.')), done: () => emit('close') },
);
</script>

<template>
  <FormModal :title="user ? t('Sửa tài khoản {username}', { username: user.username }) : t('Thêm tài khoản')" :pending="save.pending" :error="save.error" @submit="save.execute()" @close="emit('close')">
    <FormField label="Tên đăng nhập">
      <span class="input-group block"><AtSign :size="16" aria-hidden="true" /><input v-model="form.username" class="input" required maxlength="50" autocapitalize="none" :disabled="!!user" /></span>
    </FormField>
    <FormField label="Họ và tên">
      <span class="input-group block"><UserRound :size="16" aria-hidden="true" /><input v-model="form.fullName" class="input" required maxlength="100" /></span>
    </FormField>
    <FormField label="Email" optional>
      <span class="input-group block"><Mail :size="16" aria-hidden="true" /><input v-model="form.email" class="input" type="email" /></span>
    </FormField>
    <FormField label="Số điện thoại" optional>
      <span class="input-group block"><Phone :size="16" aria-hidden="true" /><input v-model="form.phone" class="input" type="tel" maxlength="20" /></span>
    </FormField>
    <fieldset class="tablet:col-span-2">
      <legend class="mb-2 text-base font-semibold text-ink">{{ t('Vai trò') }}</legend>
      <div class="grid gap-2.5 tablet:grid-cols-2">
        <label v-for="role in choices" :key="role" class="flex min-h-10 cursor-pointer items-center gap-2.5 rounded-control border border-field px-3 py-2 text-base hover:border-field-hover has-checked:border-hover-line has-checked:bg-brand-soft has-checked:text-brand-ink"><input v-model="form.roles" type="checkbox" class="check" :value="role" :disabled="keepsRoles" />{{ roleLabel(role) }}</label>
      </div>
      <div v-if="!user" class="mt-3 rounded-xl border border-line bg-brand-soft px-3.5 py-3">
        <p class="text-sm leading-relaxed text-ink">{{ t('Tài khoản của giảng viên, giáo viên cơ sở và sinh viên được tạo cùng hồ sơ, do cán bộ quản lý nhập.') }}</p>
        <div v-if="canOpenProfiles" class="mt-2.5 flex flex-wrap gap-2">
          <RouterLink :to="{ path: '/students', query: { tab: 'all' } }" class="inline-flex min-h-8 items-center rounded-control border border-hover-line bg-surface px-2.5 text-sm font-semibold text-brand-ink hover:bg-hover" @click="emit('close')">{{ t('Mở Hồ sơ sinh viên') }}</RouterLink>
          <RouterLink :to="{ path: '/groups', query: { tab: 'lecturers' } }" class="inline-flex min-h-8 items-center rounded-control border border-hover-line bg-surface px-2.5 text-sm font-semibold text-brand-ink hover:bg-hover" @click="emit('close')">{{ t('Mở hồ sơ giảng viên') }}</RouterLink>
          <RouterLink :to="{ path: '/schools', query: { tab: 'mentors' } }" class="inline-flex min-h-8 items-center rounded-control border border-hover-line bg-surface px-2.5 text-sm font-semibold text-brand-ink hover:bg-hover" @click="emit('close')">{{ t('Mở giáo viên cơ sở') }}</RouterLink>
        </div>
      </div>
    </fieldset>
  </FormModal>
</template>
