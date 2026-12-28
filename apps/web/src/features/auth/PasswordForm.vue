<script setup lang="ts">
import { reactive, ref } from 'vue';
import { api } from '@/api/client';
import { ApiError } from '@/api/error';
import BaseButton from '@/components/BaseButton.vue';
import FormError from '@/components/FormError.vue';
import FormField from '@/components/FormField.vue';
import { useAction } from '@/composables/useAction';
import { t } from '@/lib/i18n';

const emit = defineEmits<{ changed: [] }>();
const form = reactive({ currentPassword: '', newPassword: '' });
const repeated = ref('');
const save = useAction(
  async () => {
    if (form.newPassword !== repeated.value) throw new ApiError(422, 'MISMATCH', t('Hai lần nhập mật khẩu mới không giống nhau.'));
    await api.post('/auth/change-password', { ...form });
  },
  {
    inline: true,
    success: 'Đã đổi mật khẩu.',
    done: () => {
      Object.assign(form, { currentPassword: '', newPassword: '' });
      repeated.value = '';
      emit('changed');
    },
  },
);
</script>

<template>
  <form class="grid gap-3.5" @submit.prevent="save.execute()">
    <FormField label="Mật khẩu hiện tại"><input v-model="form.currentPassword" class="input" type="password" autocomplete="current-password" required /></FormField>
    <FormField label="Mật khẩu mới" hint="Ít nhất 10 ký tự."><input v-model="form.newPassword" class="input" type="password" autocomplete="new-password" minlength="10" required /></FormField>
    <FormField label="Nhập lại mật khẩu mới"><input v-model="repeated" class="input" type="password" autocomplete="new-password" required /></FormField>
    <FormError :message="save.error" class="mt-0!" />
    <div><BaseButton icon="password" type="submit" :pending="save.pending">{{ t('Đổi mật khẩu') }}</BaseButton></div>
  </form>
</template>
