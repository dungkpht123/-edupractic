<script setup lang="ts">
import { computed, ref } from 'vue';
import { RouterLink, useRoute, useRouter } from 'vue-router';
import type { Role } from '@/api/types';
import { useApiQuery } from '@/composables/useApiQuery';
import { roleLabel } from '@/lib/labels';
import { navigation, pageNamed } from '@/router/navigation';
import { useSessionStore } from '@/stores/session';
import { t } from '@/lib/i18n';
import BrandMark from './BrandMark.vue';

/** Collapsed: icons only, and the name of a page shows beside its icon. */
defineProps<{ collapsed?: boolean }>();
const session = useSessionStore();
const route = useRoute();
const router = useRouter();

const groups = computed(() =>
  navigation
    .map((group) => ({ ...group, pages: group.pages.filter((page) => session.canOpen(page.roles, page.permits)) }))
    .filter((group) => group.pages.length > 0),
);
const { data: unread } = useApiQuery<{ count: number }>('/notifications/unread-count');

// Drawn outside the sidebar, because the scrolling menu would cut it off.
const tip = ref<{ label: string; top: number; left: number } | null>(null);
function showTip(event: Event, label: string) {
  const link = event.currentTarget as HTMLElement;
  if (event.type === 'focus' && !link.matches(':focus-visible')) return;
  const box = link.getBoundingClientRect();
  tip.value = { label, top: box.top + box.height / 2, left: box.right + 14 };
}

async function switchRole(event: Event) {
  const role = (event.target as HTMLSelectElement).value as Role;
  const page = route.meta.page;
  // Leave a screen that the new role cannot open, and any record opened under the old role.
  const target = page ? pageNamed(page) : null;
  if (!target || (role !== 'SUPER_ADMIN' && !target.roles.includes(role))) await router.push({ name: 'dashboard' });
  else await router.push({ name: page });
  session.setRole(role);
}
</script>

<template>
  <aside class="flex h-dvh flex-col gap-6 short:gap-2 bg-sidebar px-3 pt-[27px] pb-5 short:pt-4 short:pb-3 text-white [&_:focus-visible]:outline-white">
    <div class="border-b border-[#ffffff35] pb-[22px] short:pb-3" :class="collapsed ? 'flex justify-center' : 'px-3'"><BrandMark compact :icon-only="collapsed" /></div>

    <div v-if="!collapsed && session.user!.roles.length > 1" class="px-2">
      <label for="role-select" class="mb-2.5 ml-[3px] block text-sm font-[750] tracking-[1.5px] uppercase short:mb-1">{{ t('Vai trò đang xem') }}</label>
      <select id="role-select" class="w-full rounded-xl border border-[#ffffff38] bg-[#00000022] p-[13px] text-white short:p-2 short:text-base" :value="session.role!" @change="switchRole">
        <option v-for="role in session.user!.roles" :key="role" :value="role" class="text-ink">{{ roleLabel(role) }}</option>
      </select>
    </div>

    <nav
      class="flex min-h-0 flex-1 flex-col gap-[5px] overflow-y-auto short:gap-0.5 [scrollbar-color:#ffffff50_transparent]"
      :class="collapsed ? '[scrollbar-width:none]' : '-mr-3 pr-3 [scrollbar-width:thin]'"
      :aria-label="t('Menu chính')"
      @scroll.passive="tip = null"
    >
      <template v-for="(group, index) in groups" :key="group.heading">
        <div v-if="collapsed && index > 0" class="mx-2 my-1.5 shrink-0 border-t border-[#ffffff35]" aria-hidden="true" />
        <div v-if="!collapsed" class="px-3.5 pt-[15px] pb-[7px] short:pt-2 short:pb-0.5 text-sm tracking-[2px] uppercase">{{ t(group.heading) }}</div>
        <RouterLink
          v-for="page in group.pages"
          :key="page.name"
          :to="{ name: page.name }"
          class="relative flex items-center gap-[13px] rounded-[13px] py-3.5 text-lg short:gap-2.5 short:py-1.5 short:text-base -outline-offset-2 transition-colors duration-150"
          :class="[route.meta.page === page.name ? 'bg-sidebar-active font-extrabold text-sidebar-active-ink' : 'hover:bg-[#00000022]', collapsed ? 'justify-center' : 'px-[15px]']"
          @mouseenter="showTip($event, t(page.title))"
          @mouseleave="tip = null"
          @focus="showTip($event, t(page.title))"
          @blur="tip = null"
          @click="tip = null"
          :aria-current="route.meta.page === page.name ? 'page' : undefined"
        >
          <component :is="page.icon" :size="20" class="shrink-0" aria-hidden="true" />
          <span :class="collapsed ? 'sr-only' : 'min-w-0 flex-1'">{{ t(page.title) }}</span>
          <span v-if="page.name === 'notifications' && unread?.count" class="rounded-[20px] bg-accent-soft text-xs font-extrabold text-accent-ink" :class="collapsed ? 'absolute top-0.5 right-0 px-1.5' : 'px-2 py-0.5'">
            {{ unread.count }}<span class="sr-only"> {{ t('chưa đọc') }}</span>
          </span>
        </RouterLink>
      </template>
    </nav>
    <Teleport to="body">
      <Transition enter-active-class="transition duration-150 ease-out" enter-from-class="-translate-x-1 opacity-0" leave-active-class="transition duration-100" leave-to-class="opacity-0">
        <div v-if="collapsed && tip" class="pointer-events-none fixed z-30" :style="{ top: `${tip.top}px`, left: `${tip.left}px` }" aria-hidden="true">
          <div class="relative -translate-y-1/2 rounded-xl bg-brand px-[18px] py-3 text-[14px] leading-tight font-bold whitespace-nowrap text-white shadow-menu">
            <span class="absolute top-1/2 -left-[5px] size-3 -translate-y-1/2 rotate-45 rounded-[2px] bg-brand" />
            {{ tip.label }}
          </div>
        </div>
      </Transition>
    </Teleport>
  </aside>
</template>
