<script setup lang="ts">
import { Check, Sparkle } from '@lucide/vue';
import { RouterView } from 'vue-router';
import PreferenceToggles from '@/components/PreferenceToggles.vue';
import { t, type Label } from '@/lib/i18n';
import BrandMark from './BrandMark.vue';

const strengths: Label[] = ['Quản lý tập trung', 'Theo dõi tiến độ', 'Báo cáo minh bạch'];
</script>

<template>
  <div class="relative grid h-dvh grid-cols-1 grid-rows-[minmax(64px,1fr)_auto_minmax(12px,1fr)] bg-canvas desktop:grid-cols-[52fr_48fr] desktop:grid-rows-1">
    <PreferenceToggles class="absolute top-3 right-3 z-10 tablet:right-5" />

    <section class="hero relative isolate -mb-12 flex flex-col overflow-hidden px-4 pt-3 text-white tablet:px-6 desktop:mb-0 desktop:min-h-min desktop:px-[clamp(32px,3.5vw,64px)] desktop:py-[clamp(24px,4.5dvh,44px)]">
      <div class="rings absolute top-1/2 right-0 -z-10 hidden aspect-square w-[min(46vw,820px)] translate-x-[46%] -translate-y-1/2 rounded-full desktop:block" aria-hidden="true" />
      <BrandMark compact />

      <div class="my-auto hidden max-w-[680px] py-6 desktop:block">
        <p class="inline-flex items-center gap-2 rounded-full border border-[#ffffff3d] bg-[#ffffff1f] px-3 py-1.5 text-sm font-bold tracking-[0.6px] uppercase">
          <Sparkle :size="14" fill="currentColor" aria-hidden="true" /> {{ t('Nền tảng quản lý giáo dục') }}
        </p>
        <h2 class="mt-5 text-[clamp(34px,3.65vw,58px)] leading-[1.12] font-extrabold tracking-[-0.025em]">
          <span class="block">{{ t('Kết nối nhà trường.') }}</span>
          <span class="block">{{ t('Đồng hành phát triển.') }}</span>
        </h2>
        <p class="mt-4 max-w-[560px] text-lg leading-relaxed text-pretty text-[#ffffffe0]">
          {{ t('Quản lý tập trung hoạt động kiến tập sư phạm, kết nối sinh viên, giảng viên và cơ sở tiếp nhận trên cùng một nền tảng.') }}
        </p>
        <ul class="mt-6 flex flex-wrap gap-2">
          <li v-for="item in strengths" :key="item" class="flex items-center gap-1.5 rounded-full border border-[#ffffff33] bg-[#ffffff1a] py-1.5 pr-2.5 pl-1.5 text-sm font-semibold min-[1160px]:text-base min-[1280px]:pr-3 min-[1280px]:text-md">
            <span class="grid size-5 place-items-center rounded-full bg-[#ffffff33]"><Check :size="14" :stroke-width="3" aria-hidden="true" /></span>
            {{ t(item) }}
          </li>
        </ul>
      </div>

      <p class="hidden text-base text-[#ffffffd0] desktop:block">© 2026 EduPractic · {{ t('Nền tảng quản lý hoạt động kiến tập sư phạm.') }}</p>
    </section>

    <!-- Keep space for the toggles above the card, then center it when the viewport allows. -->
    <div class="portal grid grid-cols-1 justify-items-center px-3 desktop:grid-rows-[minmax(64px,1fr)_auto_minmax(12px,1fr)] desktop:px-6">
      <main class="relative w-full max-w-[472px] rounded-[22px] border border-line bg-surface px-4 py-5 shadow-[0_18px_48px_rgb(28_65_42/0.1)] tablet:px-8 tablet:py-7 desktop:row-start-2">
        <RouterView />
      </main>
    </div>
  </div>
</template>

<style scoped>
.hero {
  background:
    radial-gradient(60% 50% at 8% 100%, rgb(120 220 160 / 0.28), transparent 70%),
    radial-gradient(46% 42% at 84% 88%, rgb(240 120 34 / 0.34), transparent 72%),
    linear-gradient(145deg, #23a267 0%, #16834f 42%, #0b5433 100%);
}
[data-theme='dark'] .hero {
  background:
    radial-gradient(60% 50% at 8% 100%, rgb(80 190 130 / 0.16), transparent 70%),
    radial-gradient(46% 42% at 84% 88%, rgb(240 120 34 / 0.2), transparent 72%),
    linear-gradient(145deg, #156942 0%, #0f4a2e 42%, #082a1a 100%);
}
.rings {
  background: repeating-radial-gradient(circle closest-side, transparent 0 calc(20% - 1.5px), rgb(255 255 255 / 0.16) calc(20% - 1px) calc(20% - 0.5px), transparent 20%);
}
@media (min-width: 1051px) {
  .portal {
    background:
      radial-gradient(50% 42% at 100% 0%, color-mix(in srgb, var(--color-brand) 10%, transparent), transparent 70%),
      radial-gradient(46% 40% at 0% 100%, color-mix(in srgb, var(--color-accent) 8%, transparent), transparent 70%);
  }
}
@media (max-height: 680px) {
  main {
    padding-block: 16px;
  }
}
</style>
