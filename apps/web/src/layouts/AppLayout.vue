<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import { RouterView, useRoute } from 'vue-router';
import NoPlan from '@/components/NoPlan.vue';
import { useCurrentPlan } from '@/composables/useCurrentPlan';
import { useSessionStore } from '@/stores/session';
import AppSidebar from './AppSidebar.vue';
import AppTopbar from './AppTopbar.vue';

const route = useRoute();
const session = useSessionStore();
const { plan } = useCurrentPlan();
const menuOpen = ref(false);
const collapsed = ref(false);
const wideQuery = window.matchMedia('(min-width: 701px)');
const wide = ref(wideQuery.matches);
const syncWide = () => (wide.value = wideQuery.matches);
onMounted(() => {
  syncWide();
  wideQuery.addEventListener('change', syncWide);
});
onUnmounted(() => wideQuery.removeEventListener('change', syncWide));
watch(() => route.fullPath, () => (menuOpen.value = false));

const sidebarHidden = computed(() => (wide.value ? collapsed.value : !menuOpen.value));
function toggleMenu() {
  if (wide.value) collapsed.value = !collapsed.value;
  else menuOpen.value = !menuOpen.value;
}
const sidebarClass = computed(() => {
  if (wide.value) return 'w-auto translate-x-0';
  const drawer = 'w-[min(84vw,350px)]';
  return menuOpen.value ? `visible ${drawer} translate-x-0 shadow-[15px_0_35px_#102c1d30]` : `invisible ${drawer} -translate-x-[105%]`;
});
</script>

<template>
  <!-- The user is gone for a moment while signing out. -->
  <div
    v-if="session.user"
    class="min-h-dvh tablet:grid"
    :class="wide && collapsed ? 'tablet:grid-cols-1' : 'tablet:grid-cols-[275px_minmax(0,1fr)] desktop:grid-cols-[330px_minmax(0,1fr)]'"
    @keydown.esc="menuOpen = false"
  >
    <div v-if="menuOpen && !wide" class="fixed inset-0 z-20 bg-[#14231970]" @click="menuOpen = false" />
    <AppSidebar
      class="fixed inset-y-0 left-0 z-25 transition-[translate,visibility,width] duration-[220ms] tablet:sticky tablet:top-0 tablet:z-auto"
      :class="sidebarClass"
      :style="wide && collapsed ? { display: 'none' } : undefined"
    />
    <main class="min-w-0 px-[13px] py-[17px] tablet:p-[23px] desktop:px-9 desktop:pt-[30px] desktop:pb-[45px]">
      <AppTopbar :sidebar-hidden="sidebarHidden" @menu="toggleMenu" />
      <NoPlan v-if="route.meta.needsPlan && !plan" />
      <RouterView v-else :key="`${session.role}:${route.path}`" />
    </main>
  </div>
</template>
