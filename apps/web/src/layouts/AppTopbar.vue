<script setup lang="ts">
import { Bell, CalendarDays, Menu } from '@lucide/vue';
import { computed } from 'vue';
import { RouterLink, useRoute } from 'vue-router';
import PreferenceToggles from '@/components/PreferenceToggles.vue';
import { detailTitle } from '@/composables/pageTitle';
import { useApiQuery } from '@/composables/useApiQuery';
import { formatToday } from '@/lib/format';
import { t } from '@/lib/i18n';
import { pageNamed } from '@/router/navigation';
import { useSessionStore } from '@/stores/session';
import PlanSwitcher from './PlanSwitcher.vue';
import UserMenu from './UserMenu.vue';

defineProps<{ sidebarHidden?: boolean }>();
defineEmits<{ menu: [] }>();
const route = useRoute();
const session = useSessionStore();
const page = computed(() => (route.meta.page ? pageNamed(route.meta.page) : null));
const schedule = pageNamed('schedule');
const canOpenSchedule = computed(() => session.canOpen(schedule.roles, schedule.permits));
const { data: unread } = useApiQuery<{ count: number }>(() => (session.acts('STUDENT') ? '/notifications/unread-count' : null));
const newNotices = computed(() => (session.acts('STUDENT') ? unread.value?.count ?? 0 : 0));
</script>

<template>
  <!-- One row on a wide screen: page title on the left, controls on the right. Below that the controls get their own row above the title. -->
  <header class="mb-5 flex flex-wrap items-center gap-x-2.5 gap-y-4 tablet:mb-6">
    <button
      type="button"
      class="grid size-[46px] shrink-0 place-items-center rounded-xl border border-line bg-surface text-ink transition-colors hover:border-hover-line hover:bg-hover"
      :aria-label="t(sidebarHidden ? 'Mở rộng menu' : 'Thu gọn menu')"
      :aria-expanded="!sidebarHidden"
      @click="$emit('menu')"
    >
      <Menu :size="18" />
    </button>

    <div class="contents min-w-0 flex-1 items-center justify-end gap-2.5 tablet:flex wide:order-last wide:max-w-[64%] wide:flex-none">
      <!-- A plan detail page already names the plan in its title. -->
      <PlanSwitcher v-if="route.name !== 'plans-detail'" class="order-1 w-full tablet:order-none tablet:w-[420px] tablet:shrink" />
      <component
        :is="canOpenSchedule ? RouterLink : 'div'"
        v-bind="canOpenSchedule ? { to: { name: 'schedule' }, title: t(schedule.title) } : {}"
        class="hidden h-[46px] shrink-0 items-center gap-2.5 rounded-xl border border-line bg-surface px-3.5 text-md whitespace-nowrap desktop:flex"
        :class="{ 'hover:border-hover-line hover:bg-hover': canOpenSchedule }"
      >
        <CalendarDays :size="17" class="text-brand-ink" aria-hidden="true" />{{ formatToday() }}
      </component>
      <PreferenceToggles theme-only class="max-tablet:ml-auto" />
      <RouterLink
        v-if="newNotices"
        :to="{ name: 'notifications' }"
        class="relative grid size-[46px] shrink-0 place-items-center rounded-xl border border-line bg-surface text-ink transition-colors hover:border-hover-line hover:bg-hover"
        :aria-label="t('{count} thông báo chưa đọc', { count: newNotices })"
        :title="t('Thông báo')"
      >
        <Bell :size="18" aria-hidden="true" />
        <span class="absolute -top-1.5 -right-1.5 min-w-5 rounded-full bg-accent-soft px-1 text-center text-xs leading-5 font-extrabold text-accent-ink">{{ newNotices > 99 ? '99+' : newNotices }}</span>
      </RouterLink>
      <UserMenu class="shrink-0" />
    </div>

    <div class="order-2 flex w-full min-w-0 items-center gap-3.5 tablet:order-none wide:ml-1.5 wide:w-0 wide:flex-1">
      <span v-if="page" class="grid size-12 shrink-0 place-items-center rounded-2xl border border-brand/35 bg-brand-soft text-brand-ink tablet:size-[62px]">
        <component :is="page.icon" class="size-6 tablet:size-8" :stroke-width="1.7" aria-hidden="true" />
      </span>
      <div class="min-w-0">
        <div class="mb-1 hidden truncate text-sm text-muted tablet:block">
          EduPractic /
          <template v-if="detailTitle && page"><RouterLink :to="{ name: page.name }" class="hover:underline">{{ t(route.meta.title) }}</RouterLink> / </template>
          {{ detailTitle || t(route.meta.title) }}
        </div>
        <h1 class="text-[23px] leading-tight font-extrabold tracking-[-0.5px] tablet:text-3xl" :class="{ 'line-clamp-2': detailTitle }">{{ detailTitle || t(route.meta.title) }}</h1>
        <p v-if="!detailTitle && page && page.description !== page.title" class="mt-1 text-sm leading-normal text-muted tablet:text-md">{{ t(page.description) }}</p>
      </div>
    </div>
  </header>
</template>
