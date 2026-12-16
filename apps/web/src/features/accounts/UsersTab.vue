<script setup lang="ts">
import { Plus } from '@lucide/vue';
import { computed, ref } from 'vue';
import { api } from '@/api/client';
import type { Paged, UserRow } from '@/api/types';
import BaseButton from '@/components/BaseButton.vue';
import BasePanel from '@/components/BasePanel.vue';
import DataTable, { type Column } from '@/components/DataTable.vue';
import FilterSelect from '@/components/FilterSelect.vue';
import ExportButton from '@/components/ExportButton.vue';
import ListToolbar from '@/components/ListToolbar.vue';
import StatusPill from '@/components/StatusPill.vue';
import { ask } from '@/composables/confirm';
import { useAction } from '@/composables/useAction';
import { useApiQuery } from '@/composables/useApiQuery';
import { useListQuery } from '@/composables/useListQuery';
import { useSelection } from '@/composables/useSelection';
import { formatDateTime } from '@/lib/format';
import { t } from '@/lib/i18n';
import { allRoles, optionsOf, roleLabel, roleShort } from '@/lib/labels';
import { pageNamed } from '@/router/navigation';
import { useSessionStore } from '@/stores/session';
import PasswordModal from './PasswordModal.vue';
import UserForm from './UserForm.vue';

const session = useSessionStore();
/** The leader only reads this list. A manager runs every account except those of the administrators. */
const canManage = computed(() => session.canOpen(['ADMIN', 'MANAGER'], ['accounts.manage']));
const canTouch = (row: UserRow) => !session.acts('MANAGER') || !row.roles.some((role) => role === 'ADMIN' || role === 'SUPER_ADMIN');
const list = useListQuery(['role', 'status']);
const picked = useSelection(() => `${session.role}|${list.search.value}|${list.sort.value}|${list.dir.value}|${JSON.stringify(list.filters.value)}`);
const { data, error } = useApiQuery<Paged<UserRow>>('/users', list.params);
const columns = computed<Column[]>(() => [
  { key: 'code', label: 'Mã tài khoản', nowrap: true, sort: true }, { key: 'username', label: 'Tên đăng nhập', sort: true }, { key: 'roles', label: 'Vai trò' },
  { key: 'lastLoginAt', label: 'Đăng nhập gần nhất', nowrap: true }, { key: 'status', label: 'Trạng thái' },
  ...(canManage.value ? [{ key: 'actions', label: 'Thao tác', align: 'right' } as const] : []),
]);

/** undefined: closed. null: a new account. */
const editing = ref<UserRow | null>();
/** Shown once. The password cannot be read again later. */
const issued = ref<{ user: UserRow; password: string }>();

type Issued = { temporaryPassword: string };
const activate = useAction((row: UserRow) => api.post<Issued>(`/users/${row.id}/activate`), {
  done: ({ temporaryPassword }, user) => (issued.value = { user, password: temporaryPassword }),
});
const reset = (user: UserRow) =>
  ask({
    title: t('Đặt lại mật khẩu'), message: t('Cấp mật khẩu tạm mới cho {name}? Mật khẩu hiện tại sẽ không dùng được nữa.', { name: user.fullName }),
    confirmLabel: t('Đặt lại mật khẩu'), success: 'Đã cấp mật khẩu tạm.',
    run: async () => {
      const { temporaryPassword } = await api.post<Issued>(`/users/${user.id}/reset-password`);
      issued.value = { user, password: temporaryPassword };
    },
  });
const lock = (user: UserRow) =>
  ask({
    title: t('Khóa tài khoản'), message: t('{name} sẽ bị đăng xuất và không đăng nhập được cho đến khi mở khóa.', { name: user.fullName }), confirmLabel: t('Khóa'), danger: true,
    success: 'Đã khóa tài khoản.', run: () => api.post(`/users/${user.id}/lock`),
  });
const unlock = useAction((row: UserRow) => api.post(`/users/${row.id}/unlock`), { success: 'Đã mở khóa tài khoản.' });
</script>

<template>
  <BasePanel :title="t('Danh sách tài khoản')" :description="t(pageNamed('accounts').description)">
    <template v-if="canManage" #actions><BaseButton @click="editing = null"><Plus :size="15" /><span>{{ t('Thêm tài khoản') }}</span></BaseButton></template>
    <ListToolbar :search="list.search.value" @search="list.set({ search: $event })" @clear="list.clear()">
      <FilterSelect label="Tất cả vai trò" :options="allRoles.map((role) => ({ value: role, label: roleLabel(role) }))" :model-value="list.filters.value.role" @update:model-value="list.set({ role: $event })" />
      <FilterSelect label="Tất cả trạng thái" :options="optionsOf('user')" :model-value="list.filters.value.status" @update:model-value="list.set({ status: $event })" />
      <ExportButton path="/users/export" :query="list.params.value" :selection="picked" :total="data?.meta.total" />
    </ListToolbar>
    <DataTable :columns="columns" :data="data" :error="error" :row-key="(row) => row.id" :min-width="960" empty="Không có tài khoản nào phù hợp." selectable :is-selected="picked.has" @toggle="picked.toggle" @toggle-page="picked.togglePage" @page="list.setPage" @page-size="list.setPageSize" @sort="list.setSort" :sort="list.sort.value" :dir="list.dir.value">
      <template #username="{ row }"><b>{{ row.username }}</b><br /><span class="text-muted">{{ row.fullName }}</span></template>
      <template #roles="{ row }">{{ row.roles.map(roleShort).join(', ') }}</template>
      <template #lastLoginAt="{ row }">{{ row.lastLoginAt ? formatDateTime(row.lastLoginAt) : t('Chưa đăng nhập') }}</template>
      <template #status="{ row }"><StatusPill kind="user" :value="row.status" /></template>
      <template #actions="{ row }">
        <div v-if="canTouch(row)" class="flex justify-end gap-1.5">
          <BaseButton v-if="row.status === 'PENDING'" size="sm" :disabled="activate.pending" @click="activate.execute(row)">{{ t('Kích hoạt') }}</BaseButton>
          <BaseButton size="sm" variant="light" @click="editing = row">{{ t('Sửa') }}</BaseButton>
          <template v-if="row.status === 'ACTIVE'">
            <BaseButton size="sm" variant="gray" @click="reset(row)">{{ t('Đặt lại mật khẩu') }}</BaseButton>
            <BaseButton v-if="row.id !== session.user?.id" size="sm" variant="gray" @click="lock(row)">{{ t('Khóa') }}</BaseButton>
          </template>
          <BaseButton v-if="row.status === 'LOCKED'" size="sm" variant="gray" :disabled="unlock.pending" @click="unlock.execute(row)">{{ t('Mở khóa') }}</BaseButton>
        </div>
      </template>
    </DataTable>
  </BasePanel>
  <UserForm v-if="editing !== undefined" :user="editing" @close="editing = undefined" />
  <PasswordModal v-if="issued" :username="issued.user.username" :password="issued.password" @close="issued = undefined" />
</template>
