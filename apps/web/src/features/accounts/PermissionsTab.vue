<script setup lang="ts">
import { computed, ref } from 'vue';
import type { PermissionMatrix, Role } from '@/api/types';
import { api } from '@/api/client';
import BaseButton from '@/components/BaseButton.vue';
import BasePanel from '@/components/BasePanel.vue';
import LoadState from '@/components/LoadState.vue';
import { useAction } from '@/composables/useAction';
import { useApiQuery } from '@/composables/useApiQuery';
import { t } from '@/lib/i18n';
import { roleShort } from '@/lib/labels';

const { data, error, isPending } = useApiQuery<PermissionMatrix>('/role-permissions');
const draft = ref<Set<string> | null>(null);
const pair = (role: Role, code: string) => `${role}:${code}`;

const groups = computed(() => {
  const rows = data.value?.permissions ?? [];
  const names: string[] = [];
  for (const row of rows) if (!names.includes(row.group)) names.push(row.group);
  return names.map((name) => ({ name, rows: rows.filter((row) => row.group === name) }));
});

function selected() {
  if (draft.value) return draft.value;
  return new Set((data.value?.grants ?? []).map((grant) => pair(grant.role, grant.code)));
}
function held(role: Role, code: string) {
  return selected().has(pair(role, code));
}
function toggle(role: Role, code: string) {
  const next = new Set(selected());
  const id = pair(role, code);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  draft.value = next;
}

const save = useAction(async () => {
  const grants = [...selected()].map((id) => {
    const split = id.indexOf(':');
    return { role: id.slice(0, split) as Role, code: id.slice(split + 1) };
  });
  await api.put('/role-permissions', { grants });
  draft.value = null;
}, { success: 'Đã lưu phân quyền.' });
</script>

<template>
  <BasePanel :title="t('Phân quyền')" :description="t('Bật hoặc tắt quyền của từng vai trò. Quản trị cấp cao luôn xem được toàn bộ chức năng và không nằm trong bảng này.')">
    <LoadState v-if="error || isPending" :error="error" />
    <template v-else-if="data">
      <div class="mb-3 flex justify-end">
        <BaseButton :pending="save.pending" @click="save.execute()">{{ t('Lưu') }}</BaseButton>
      </div>
      <p class="mb-2 text-sm text-muted">{{ t('Kéo ngang bảng để xem đủ các vai trò, gồm Giáo viên cơ sở.') }}</p>
      <div class="overflow-x-auto">
        <table class="w-full min-w-[760px] border-collapse text-left text-sm">
          <thead>
            <tr class="border-b border-line">
              <th class="sticky left-0 bg-surface px-3 py-2 font-[750]">{{ t('Quyền') }}</th>
              <th v-for="role in data.roles" :key="role" class="max-w-28 px-2 py-2 text-center font-[750] leading-snug">{{ roleShort(role) }}</th>
            </tr>
          </thead>
          <tbody>
            <template v-for="group in groups" :key="group.name">
              <tr>
                <th :colspan="data.roles.length + 1" class="bg-canvas px-3 py-2 text-left text-xs font-[750] tracking-wide text-muted">{{ group.name }}</th>
              </tr>
              <tr v-for="item in group.rows" :key="item.code" class="border-t border-line">
                <td class="sticky left-0 bg-surface px-3 py-2">{{ item.label }}</td>
                <td v-for="role in data.roles" :key="role" class="px-3 py-2 text-center">
                  <input type="checkbox" class="check" :checked="held(role, item.code)" :aria-label="`${item.label} ${roleShort(role)}`" @change="toggle(role, item.code)" />
                </td>
              </tr>
            </template>
          </tbody>
        </table>
      </div>
    </template>
  </BasePanel>
</template>
