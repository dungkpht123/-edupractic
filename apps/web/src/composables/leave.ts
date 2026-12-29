import { onUnmounted } from 'vue';
import { onBeforeRouteLeave, onBeforeRouteUpdate } from 'vue-router';
import { t } from '@/lib/i18n';
import { useSessionStore } from '@/stores/session';
import { ask } from './confirm';

type Check = () => boolean | Promise<boolean>;
const checks = new Set<Check>();

/** Keeps a screen open while it holds something unsaved. `check` answers whether it may close, and drops the text when the user says so. */
export function useLeaveGuard(check: Check) {
  const session = useSessionStore();
  // Nothing can be saved any more once the session is over.
  const guard: Check = () => !session.isSignedIn || check();
  checks.add(guard);
  onUnmounted(() => checks.delete(guard));
  onBeforeRouteLeave(guard);
  // Another record on the same screen. Filters and tabs keep what was typed.
  onBeforeRouteUpdate((to, from) => (to.path === from.path && to.query.thread === from.query.thread) || guard());
}

/** For a change that is not a navigation, like another plan in the top bar. */
export async function mayLeave(): Promise<boolean> {
  for (const check of checks) if (!(await check())) return false;
  return true;
}

/** Answers true when the user gives up what was typed. */
export const confirmDiscard = (message: string) =>
  new Promise<boolean>((answer) =>
    ask({ title: t('Thay đổi chưa lưu'), message, confirmLabel: t('Bỏ thay đổi'), cancelLabel: t('Tiếp tục sửa'), danger: true, answer }));
