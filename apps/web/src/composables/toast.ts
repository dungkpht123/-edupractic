import { shallowRef } from 'vue';

export type ToastTone = 'success' | 'error';
export const currentToast = shallowRef<{ message: string; tone: ToastTone } | null>(null);

let timer: ReturnType<typeof setTimeout> | undefined;
export function dismissToast() {
  clearTimeout(timer);
  currentToast.value = null;
}
export function toast(message: string, tone: ToastTone = 'success') {
  clearTimeout(timer);
  currentToast.value = { message, tone };
  timer = setTimeout(dismissToast, tone === 'error' ? 8000 : 3500);
}
