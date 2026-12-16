<script setup lang="ts">
import { Plus } from '@lucide/vue';
import { computed, ref } from 'vue';
import { RouterLink, useRouter } from 'vue-router';
import type { AcademicYear, Items, Paged, PlanRow } from '@/api/types';
import BaseButton from '@/components/BaseButton.vue';
import BasePanel from '@/components/BasePanel.vue';
import DataTable, { type Column } from '@/components/DataTable.vue';
import ExportButton from '@/components/ExportButton.vue';
import FilterSelect from '@/components/FilterSelect.vue';
import ListToolbar from '@/components/ListToolbar.vue';
import StatusPill from '@/components/StatusPill.vue';
import { useApiQuery } from '@/composables/useApiQuery';
import { useListQuery } from '@/composables/useListQuery';
import { useSelection } from '@/composables/useSelection';
import { formatDateRange } from '@/lib/format';
import { t } from '@/lib/i18n';
import { optionsOf, semesterLabel, semesterOptions } from '@/lib/labels';
import { pageNamed } from '@/router/navigation';
import { useSessionStore } from '@/stores/session';
import PlanForm from './PlanForm.vue';

const session = useSessionStore();
const router = useRouter();
const isOffice = computed(() => session.acts('MANAGER', 'LEADER'));
const list = useListQuery(['status', 'academicYearId', 'semester']);
const picked = useSelection(() => `${session.role}|${list.search.value}|${list.sort.value}|${list.dir.value}|${JSON.stringify(list.filters.value)}`);
const { data, error } = useApiQuery<Paged<PlanRow>>('/plans', list.params);
const { data: years } = useApiQuery<Items<AcademicYear>>(() => (isOffice.value ? '/academic-years' : null));
const columns: Column[] = [
  { key: 'code', label: 'Mã kế hoạch', nowrap: true, sort: true }, { key: 'name', label: 'Tên kế hoạch', sort: true }, { key: 'academicYear', label: 'Năm học', nowrap: true },
  { key: 'semester', label: 'Học kỳ', nowrap: true },  { key: 'time', label: 'Thời gian', nowrap: true }, { key: 'status', label: 'Trạng thái' },
];
const creating = ref(false);
</script>

<template>
  <BasePanel :title="t('Danh sách kế hoạch')" :description="t(pageNamed('plans').description)">
    <template v-if="session.acts('MANAGER')" #actions><BaseButton @click="creating = true"><Plus :size="15" /><span>{{ t('Lập kế hoạch') }}</span></BaseButton></template>
    <ListToolbar :search="list.search.value" @search="list.set({ search: $event })" @clear="list.clear()">
      <FilterSelect v-if="isOffice" label="Tất cả trạng thái" :options="optionsOf('plan')" :model-value="list.filters.value.status" @update:model-value="list.set({ status: $event })" />
      <FilterSelect v-if="isOffice" label="Tất cả năm học" :options="(years?.data ?? []).map((y) => ({ value: y.id, label: y.name }))" :model-value="list.filters.value.academicYearId" @update:model-value="list.set({ academicYearId: $event })" />
      <FilterSelect v-if="isOffice" label="Tất cả học kỳ" :options="semesterOptions()" :model-value="list.filters.value.semester" @update:model-value="list.set({ semester: $event })" />
      <ExportButton path="/plans/export" :query="list.params.value" :selection="picked" :total="data?.meta.total" />
    </ListToolbar>
    <DataTable :columns="columns" :data="data" :error="error" :row-key="(row) => row.id" empty="Không có kế hoạch nào phù hợp." selectable :is-selected="picked.has" @toggle="picked.toggle" @toggle-page="picked.togglePage" @page="list.setPage" @page-size="list.setPageSize" @sort="list.setSort" :sort="list.sort.value" :dir="list.dir.value">
      <template #code="{ row }"><RouterLink :to="{ name: 'plans-detail', params: { id: row.id } }" class="link">{{ row.code }}</RouterLink></template>
      <template #name="{ row }"><b>{{ row.name }}</b></template>
      <template #semester="{ row }">{{ semesterLabel(row.semester) }}</template>
      <template #time="{ row }">{{ formatDateRange(row.startDate, row.endDate) }}</template>
      <template #status="{ row }"><StatusPill kind="plan" :value="row.status" /></template>
    </DataTable>
  </BasePanel>
  <PlanForm v-if="creating" @close="creating = false" @created="router.push({ name: 'plans-detail', params: { id: $event } })" />
</template>
