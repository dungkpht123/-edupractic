<script setup lang="ts">
import { Bell, Menu } from '@lucide/vue';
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
const schedule = pageNamed('schedule');
const canOpenSchedule = computed(() => session.canOpen(schedule.roles, schedule.permits));
const { data: unread } = useApiQuery<{ count: number }>(() => (session.acts('STUDENT') ? '/notifications/unread-count' : null));
const newNotices = computed(() => (session.acts('STUDENT') ? unread.value?.count ?? 0 : 0));
</script>

<template>
  <header class="mb-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-3 tablet:mb-[27px] desktop:flex-nowrap">
    <div class="flex min-w-0 items-center gap-2.5 desktop:max-w-[34%] desktop:shrink-0">
      <button
        type="button"
        class="grid size-11 shrink-0 place-items-center rounded-xl border border-neutral-ink/45 text-ink transition-colors hover:bg-hover"
        :aria-label="t(sidebarHidden ? 'Hiện menu' : 'Ẩn menu')"
        :aria-expanded="!sidebarHidden"
        @click="$emit('menu')"
      >
        <Menu :size="18" />
      </button>
      <div class="min-w-0">
        <div class="mb-[7px] hidden text-sm text-muted tablet:block">
          EduPractic /
          <template v-if="detailTitle && route.meta.page"><RouterLink :to="{ name: route.meta.page }" class="hover:underline">{{ t(route.meta.title) }}</RouterLink> / </template>
          {{ detailTitle || t(route.meta.title) }}
        </div>
        <h1 class="truncate text-[23px] font-extrabold tracking-[-0.5px] tablet:text-4xl">{{ detailTitle || t(route.meta.title) }}</h1>
      </div>
    </div>

    <div class="flex w-full min-w-0 items-center justify-end gap-2 desktop:w-0 desktop:flex-1">
      <div class="flex min-h-11 w-fit max-w-full min-w-0 items-stretch divide-x divide-line overflow-hidden rounded-2xl border border-line bg-surface">
        <!-- A plan detail page already names the plan in its title. -->
        <PlanSwitcher v-if="route.name !== 'plans-detail'" />
        <RouterLink
          v-if="canOpenSchedule"
          :to="{ name: 'schedule' }"
          class="hidden shrink-0 items-center self-stretch px-3.5 text-md whitespace-nowrap text-muted hover:bg-hover hover:text-ink desktop:flex"
          :title="t(schedule.title)"
        >{{ formatToday() }}</RouterLink>
        <div v-else class="hidden shrink-0 items-center self-stretch px-3.5 text-md whitespace-nowrap text-muted desktop:flex">{{ formatToday() }}</div>
        <PreferenceToggles grouped class="shrink-0" />
      </div>
      <RouterLink
        v-if="newNotices"
        :to="{ name: 'notifications' }"
        class="relative grid size-11 shrink-0 place-items-center rounded-xl border border-neutral-ink/45 text-ink transition-colors hover:bg-hover"
        :aria-label="t('{count} thông báo chưa đọc', { count: newNotices })"
        :title="t('Thông báo')"
      >
        <Bell :size="18" aria-hidden="true" />
        <span class="absolute -top-1.5 -right-1.5 min-w-5 rounded-full bg-accent-soft px-1 text-center text-xs leading-5 font-extrabold text-accent-ink">{{ newNotices > 99 ? '99+' : newNotices }}</span>
      </RouterLink>
      <UserMenu class="shrink-0" />
    </div>
  </header>
</template>
