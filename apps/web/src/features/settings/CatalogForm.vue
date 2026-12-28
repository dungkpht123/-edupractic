<script lang="ts">
import type { AcademicYear, Major, StudentClass } from '@/api/types';

/** Without `row` the form adds a new entry. */
export type CatalogEntry = { kind: 'year'; row?: AcademicYear } | { kind: 'major'; row?: Major } | { kind: 'class'; row?: StudentClass };
</script>

<script setup lang="ts">
import { computed, reactive } from 'vue';
import { api } from '@/api/client';
import FormField from '@/components/FormField.vue';
import FormModal from '@/components/FormModal.vue';
import { useAction } from '@/composables/useAction';
import { t } from '@/lib/i18n';

const props = defineProps<{ entry: CatalogEntry; majors: Major[] }>();
const emit = defineEmits<{ close: [] }>();

// The units of Vinh University that run teacher education majors.
const vinhFaculties = [
  'Khoa Toán học', 'Khoa Tin học', 'Khoa Vật lý', 'Khoa Hóa học', 'Khoa Sinh học', 'Khoa Ngữ văn', 'Khoa Lịch sử', 'Khoa Địa lý', 'Khoa Ngoại ngữ',
  'Khoa Giáo dục Mầm non', 'Khoa Giáo dục Tiểu học', 'Khoa Giáo dục Chính trị', 'Khoa Giáo dục Thể chất', 'Khoa Tâm lý - Giáo dục', 'Trung tâm Giáo dục Quốc phòng - An ninh',
];
// Names already stored stay selectable, or saving would lose them.
const faculties = computed(() => [...new Set([...vinhFaculties, ...props.majors.flatMap((major) => major.faculty || [])])]);

const paths = { year: '/academic-years', major: '/majors', class: '/classes' };
// One form for three small catalogs. Each one reads only its own fields.
const form = reactive({ code: '', name: '', startDate: '', endDate: '', majorId: '', faculty: null as string | null, cohort: '' as string | null, isActive: true, ...props.entry.row });
const save = useAction(
  () => {
    const path = paths[props.entry.kind];
    return props.entry.row ? api.patch(`${path}/${props.entry.row.id}`, form) : api.post(path, form);
  },
  { inline: true, success: 'Đã lưu danh mục.', done: () => emit('close') },
);
</script>

<template>
  <FormModal :title="entry.kind === 'year' ? t('Năm học') : entry.kind === 'major' ? t('Ngành đào tạo') : t('Lớp sinh viên')" :pending="save.pending" :error="save.error" @submit="save.execute()" @close="emit('close')">
    <template v-if="entry.kind === 'year'">
      <FormField label="Năm học" full><input v-model="form.name" class="input" required maxlength="20" placeholder="2027–2028" /></FormField>
      <FormField label="Ngày bắt đầu"><input v-model="form.startDate" class="input" type="date" required /></FormField>
      <FormField label="Ngày kết thúc"><input v-model="form.endDate" class="input" type="date" :min="form.startDate" required /></FormField>
    </template>
    <template v-else>
      <FormField :label="entry.kind === 'major' ? 'Mã ngành' : 'Mã lớp'"><input v-model="form.code" class="input" required maxlength="20" /></FormField>
      <FormField :label="entry.kind === 'major' ? 'Tên ngành' : 'Tên lớp'"><input v-model="form.name" class="input" required maxlength="150" /></FormField>
      <FormField v-if="entry.kind === 'major'" label="Khoa" hint="Dùng để theo dõi và so sánh giữa các khoa." optional full>
        <select v-model="form.faculty" class="input">
          <option :value="null">{{ t('Chưa chọn khoa') }}</option>
          <option v-for="faculty in faculties" :key="faculty" :value="faculty">{{ faculty }}</option>
        </select>
      </FormField>
      <FormField v-if="entry.kind === 'class'" label="Khóa học" optional full><input v-model="form.cohort" class="input" maxlength="20" placeholder="K65" /></FormField>
      <FormField v-if="entry.kind === 'class'" label="Ngành" full>
        <select v-model="form.majorId" class="input" required>
          <option value="" disabled>{{ t('Chọn ngành') }}</option>
          <option v-for="major in majors.filter((m) => m.isActive || m.id === form.majorId)" :key="major.id" :value="major.id">{{ major.name }}</option>
        </select>
      </FormField>
      <label class="flex cursor-pointer items-center gap-2 text-base tablet:col-span-2"><input v-model="form.isActive" type="checkbox" class="check" /><span>{{ entry.kind === 'major' ? t('Đang đào tạo') : t('Đang hoạt động') }}</span></label>
    </template>
  </FormModal>
</template>
