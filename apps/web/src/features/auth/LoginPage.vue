<script setup lang="ts">
import { ArrowRight } from '@lucide/vue';
import { reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import BaseButton from '@/components/BaseButton.vue';
import BaseModal from '@/components/BaseModal.vue';
import FormError from '@/components/FormError.vue';
import { useAction } from '@/composables/useAction';
import { t } from '@/lib/i18n';
import { useSessionStore } from '@/stores/session';

const session = useSessionStore();
const route = useRoute();
const router = useRouter();

const form = reactive({ username: '', password: '', remember: false });
const isShown = ref(false);
const isAskingForPassword = ref(false);
const login = useAction(() => session.login(form), {
  inline: true,
  done: () => {
    const target = String(route.query.redirect ?? '');
    // Only paths inside this site, never another address.
    void router.replace(/^\/(?![/\\])/.test(target) ? target : { name: 'dashboard' });
  },
});

const field = 'input h-11 rounded-xl! px-3.5! text-lg! tablet:text-[15px]!';
</script>

<template>
  <p class="eyebrow text-sm font-extrabold tracking-[1.6px] text-brand-ink uppercase">EduPractic Portal</p>
  <h1 class="mt-2 text-[clamp(23px,2.1vw,29px)] leading-tight font-extrabold tracking-[-0.02em]">{{ t('Chào mừng trở lại') }}</h1>
  <p class="intro mt-1.5 text-md leading-normal text-pretty text-muted">{{ t('Đăng nhập để tiếp tục sử dụng hệ thống EduPractic.') }}</p>

  <form class="mt-5 grid grid-cols-1 gap-3.5" @submit.prevent="login.execute()">
    <label class="block">
      <span class="mb-1.5 block text-md font-bold">{{ t('Email hoặc tên đăng nhập') }}</span>
      <input v-model="form.username" :class="field" :placeholder="t('Nhập email hoặc tên đăng nhập')" autocomplete="username" autocapitalize="none" spellcheck="false" required autofocus />
    </label>
    <div>
      <label for="password" class="mb-1.5 block text-md font-bold">{{ t('Mật khẩu') }}</label>
      <div class="relative">
        <input id="password" v-model="form.password" :class="[field, 'pr-[76px]!']" :type="isShown ? 'text' : 'password'" :placeholder="t('Nhập mật khẩu')" autocomplete="current-password" required />
        <button
          type="button"
          class="absolute inset-y-1 right-1 rounded-lg px-3 text-md font-bold text-brand-ink hover:bg-brand-soft"
          :aria-label="isShown ? t('Ẩn mật khẩu') : t('Hiện mật khẩu')"
          aria-controls="password"
          @click="isShown = !isShown"
        >
          {{ isShown ? t('Ẩn') : t('Hiện') }}
        </button>
      </div>
    </div>
    <div class="flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5 text-base min-[375px]:text-md">
      <label class="flex cursor-pointer items-center gap-1.5"><input v-model="form.remember" type="checkbox" class="check" /> {{ t('Ghi nhớ đăng nhập') }}</label>
      <button type="button" class="link" @click="isAskingForPassword = true">{{ t('Quên mật khẩu?') }}</button>
    </div>
    <FormError :message="login.error" class="mt-0! px-2! py-1.5!" />
    <BaseButton type="submit" :pending="login.pending" class="h-11 rounded-xl! text-lg! shadow-[0_6px_16px_rgb(22_131_79/0.2)]">
      {{ t('Đăng nhập') }} <ArrowRight v-if="!login.pending" :size="18" aria-hidden="true" />
    </BaseButton>
  </form>

  <p class="notice mt-4 rounded-xl border border-hover-line bg-brand-soft px-3 py-2.5 text-base leading-normal text-ink">
    <b>{{ t('Lưu ý:') }}</b> {{ t('Tài khoản do nhà trường cấp. Nhập sai 5 lần liên tiếp thì tài khoản bị khóa tạm 15 phút.') }}
  </p>
  <p class="terms mt-3 text-center text-sm leading-normal text-balance text-muted">{{ t('Bằng việc đăng nhập, bạn đồng ý tuân thủ quy định sử dụng hệ thống của nhà trường.') }}</p>

  <BaseModal v-if="isAskingForPassword" :title="t('Quên mật khẩu')" @close="isAskingForPassword = false">
    <p class="text-md leading-relaxed">{{ t('Hệ thống không gửi mật khẩu qua email. Hãy liên hệ quản trị viên của nhà trường để được cấp mật khẩu tạm, rồi đặt mật khẩu mới trong lần đăng nhập kế tiếp.') }}</p>
    <template #actions><BaseButton @click="isAskingForPassword = false">{{ t('Đã hiểu') }}</BaseButton></template>
  </BaseModal>
</template>

<style scoped>
@media (max-height: 680px) {
  .eyebrow {
    display: none;
  }
  h1 {
    margin-top: 0;
  }
  form {
    margin-top: 14px;
    gap: 10px;
  }
}
@media (max-height: 599px), (max-width: 480px) and (max-height: 640px) {
  .intro {
    display: none;
  }
  form {
    margin-top: 10px;
    gap: 8px;
  }
  .notice {
    margin-top: 8px;
    padding-block: 6px;
  }
  .terms {
    margin-top: 6px;
  }
}
</style>
