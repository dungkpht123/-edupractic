<script setup lang="ts">
import { Award, CalendarDays, CircleCheck, Clock, FileText, GraduationCap, Lock, MessageSquareText, School, Sprout, Users } from '@lucide/vue';
import type { Component } from 'vue';
import { RouterLink } from 'vue-router';
import type { Dashboard, Role } from '@/api/types';
import BasePanel from '@/components/BasePanel.vue';
import EmptyState from '@/components/EmptyState.vue';
import LoadState from '@/components/LoadState.vue';
import ProgressRow from '@/components/ProgressRow.vue';
import StatusPill from '@/components/StatusPill.vue';
import { useApiQuery } from '@/composables/useApiQuery';
import { useCurrentPlan } from '@/composables/useCurrentPlan';
import { formatDate, formatDateTime } from '@/lib/format';
import { t, type Label } from '@/lib/i18n';
import { roleLabel } from '@/lib/labels';
import { useSessionStore } from '@/stores/session';

const session = useSessionStore();
const { planId, isLoading } = useCurrentPlan();
// Waits for the plan list, so the figures do not appear twice.
const { data, error } = useApiQuery<Dashboard>(() => (isLoading.value ? null : '/dashboard'), () => ({ planId: planId.value }));

const intro: Record<Role, Label> = {
  LEADER: 'Theo dõi tình hình tổ chức, tiến độ triển khai và kết quả kiến tập trên toàn đơn vị.',
  MANAGER: 'Điều phối kế hoạch, hồ sơ, cơ sở tiếp nhận, phân công và tiến độ kiến tập.',
  LECTURER: 'Theo dõi nhóm sinh viên được phân công, lịch hoạt động, minh chứng và nội dung cần nhận xét.',
  MENTOR: 'Phối hợp tiếp nhận, hướng dẫn sinh viên và xác nhận các nội dung thuộc phạm vi phụ trách tại cơ sở.',
  STUDENT: 'Theo dõi kế hoạch, lịch hoạt động, nhiệm vụ và tình trạng hồ sơ kiến tập của bản thân.',
  ADMIN: 'Quản trị tài khoản, vai trò, danh mục dùng chung và nhật ký. Không lập, duyệt hay xem hồ sơ nghiệp vụ.',
  SUPER_ADMIN: 'Có mọi quyền trong hệ thống: xem, lập, duyệt và sửa dữ liệu toàn trường, đồng thời chỉnh quyền của từng vai trò.',
};
const icons: Record<string, Component> = {
  students: GraduationCap, school: School, groups: Users, check: CircleCheck, users: Users, pending: Clock, lock: Lock, calendar: CalendarDays,
  file: FileText, message: MessageSquareText, award: Award,
};
</script>

<template>
  <section class="mb-5 flex items-center justify-between gap-[15px] rounded-panel border border-line bg-linear-105 from-welcome-from to-welcome-to px-[27px] py-[25px]">
    <div>
      <h2 class="mb-[7px] text-2xl font-bold">{{ t('Xin chào, {name}!', { name: session.user!.fullName }) }}</h2>
      <p class="text-base leading-[1.55] text-neutral-ink">{{ t(intro[session.role!]) }}</p>
      <p class="mt-1 text-sm text-neutral-ink">{{ roleLabel(session.role!) }}</p>
    </div>
    <Sprout :size="46" :stroke-width="1.6" class="hidden shrink-0 text-brand tablet:block" aria-hidden="true" />
  </section>

  <LoadState v-if="!data" :error="error" />
  <template v-else>
    <section class="mb-[19px] grid grid-cols-2 gap-[9px] tablet:gap-[15px] desktop:grid-cols-4">
      <div v-for="(stat, index) in data.stats" :key="stat.label" class="rounded-panel border border-line bg-surface p-[13px] shadow-panel tablet:p-[19px]">
        <div class="flex items-center justify-between gap-2 text-sm text-muted">
          {{ stat.label }}
          <span class="grid size-[38px] shrink-0 place-items-center rounded-xl" :class="index % 2 ? 'bg-accent-soft text-accent-ink' : 'bg-brand-soft text-brand-ink'">
            <component :is="icons[stat.icon]" :size="18" aria-hidden="true" />
          </span>
        </div>
        <strong class="mt-2.5 block text-3xl tablet:text-[30px]">{{ stat.value }}</strong>
        <small class="text-xs text-muted">{{ stat.hint }}</small>
      </div>
    </section>

    <div v-if="data.tasks.length || data.agenda.length || session.acts('STUDENT')" class="mb-4 grid gap-4 desktop:grid-cols-2">
      <BasePanel v-if="data.tasks.length || session.acts('STUDENT', 'LECTURER', 'MENTOR')" :title="t('Việc cần làm')">
        <EmptyState v-if="data.tasks.length === 0">{{ t('Chưa có việc cần xử lý.') }}</EmptyState>
        <ul v-else>
          <li v-for="(task, index) in data.tasks" :key="index" class="flex flex-wrap items-center gap-3 border-b border-row py-3 last:border-0">
            <div class="min-w-[180px] flex-1">
              <b class="block text-base leading-normal">{{ task.title }}</b>
              <p v-if="task.detailKind === 'comment'" class="mt-1 text-sm leading-normal">{{ t('Góp ý: {comment}', { comment: task.detail }) }}</p>
              <p v-else-if="task.detail" class="mt-1 text-sm leading-normal" :class="task.detailKind === 'block' ? 'font-semibold text-accent-ink' : 'text-muted'">{{ task.detail }}</p>
              <p v-if="task.at" class="mt-1 text-sm text-muted">{{ formatDateTime(task.at) }}</p>
            </div>
            <StatusPill v-if="task.badge && task.badgeKind" :kind="task.badgeKind" :value="task.badge" />
            <RouterLink :to="{ name: task.page, query: task.query }" class="link text-sm font-semibold">{{ t('Xem') }}</RouterLink>
          </li>
        </ul>
      </BasePanel>
      <BasePanel v-if="session.acts('STUDENT')" :title="t('Lịch sắp tới')">
        <EmptyState v-if="data.agenda.length === 0">{{ t('Chưa có hoạt động sắp tới.') }}</EmptyState>
        <ul v-else>
          <li v-for="event in data.agenda" :key="event.id" class="border-b border-row py-3 last:border-0">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <RouterLink :to="{ name: 'schedule', query: { activity: event.id } }" class="text-base font-bold hover:text-brand-ink">{{ event.title }}</RouterLink>
              <StatusPill v-if="event.attendance" kind="attendance" :value="event.attendance" />
              <span v-else class="text-sm text-muted">{{ t('Chưa điểm danh') }}</span>
            </div>
            <p class="mt-1 text-sm text-muted">
              {{ formatDateTime(event.startAt) }}<template v-if="event.place"> · {{ event.place }}</template>
            </p>
            <RouterLink :to="{ name: 'schedule', query: { activity: event.id } }" class="link mt-1 inline-block text-sm font-semibold">{{ t('Xem') }}</RouterLink>
          </li>
        </ul>
      </BasePanel>
    </div>

    <div class="grid gap-x-4 desktop:grid-cols-[1.3fr_0.9fr]">
      <BasePanel :title="session.acts('MANAGER', 'LEADER') || session.role === 'SUPER_ADMIN' ? t('Hoạt động gần đây') : t('Thông báo gần đây')">
        <EmptyState v-if="data.recent.length === 0">{{ t('Chưa có hoạt động nào.') }}</EmptyState>
        <ul v-else>
          <li v-for="(item, index) in data.recent" :key="index" class="flex gap-[13px] border-b border-row py-3 last:border-0">
            <span class="mt-[5px] size-[9px] shrink-0 rounded-full bg-accent" aria-hidden="true" />
            <div class="min-w-0">
              <RouterLink v-if="item.page" :to="{ name: item.page, query: item.query }" class="mb-[5px] block text-base leading-normal font-bold hover:text-brand-ink">{{ item.text }}</RouterLink>
              <strong v-else class="mb-[5px] block text-base leading-normal">{{ item.text }}</strong>
              <small class="text-xs text-muted">{{ formatDate(item.at) }} · {{ item.source }}</small>
            </div>
          </li>
        </ul>
      </BasePanel>
      <BasePanel :title="t('Truy cập nhanh')">
        <div class="grid grid-cols-2 gap-[9px]">
          <RouterLink
            v-for="item in data.quick"
            :key="item.page"
            :to="{ name: item.page }"
            class="rounded-xl border border-line bg-surface p-3.5 transition-colors hover:border-hover-line hover:bg-hover"
          >
            <b class="mb-[5px] block text-sm">{{ item.title }}</b>
            <small class="text-xs text-muted">{{ item.hint }}</small>
          </RouterLink>
        </div>
      </BasePanel>
    </div>

    <BasePanel v-if="data.progress.length" :title="t('Tiến độ các nội dung kiến tập')">
      <div class="grid gap-[17px]"><ProgressRow v-for="metric in data.progress" :key="metric.key" :metric="metric" /></div>
    </BasePanel>
  </template>
</template>
