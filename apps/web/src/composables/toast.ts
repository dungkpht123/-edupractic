import { CircleCheck, TriangleAlert, X } from '@lucide/vue';
import { h } from 'vue';
import { toast as toastify, ToastActions } from 'vue3-toastify';
import { t } from '@/lib/i18n';

export type ToastTone = 'success' | 'error';

/** The cards live in the popover of App.vue: in the top layer, so also above an open dialog. */
function raiseHost() {
  const host = document.querySelector<HTMLElement>('.Toastify');
  if (!host) return;
  // Only the last one opened is on top. Raising restarts the time of the cards on show.
  if (host.matches(':popover-open') && document.querySelector('dialog:modal')) host.hidePopover();
  if (!host.matches(':popover-open')) host.showPopover();
}

export function toast(message: string, tone: ToastTone = 'success') {
  const failed = tone === 'error';
  raiseHost();
  // The same message again takes the place of its first card.
  ToastActions.dismissForce(message);
  toastify({ title: t(failed ? 'Có lỗi xảy ra' : 'Thành công'), content: message }, {
    toastId: message,
    type: tone,
    role: failed ? 'alert' : 'status',
    // Not at the bottom, where the cards would cover the buttons of a form.
    position: 'top-right',
    transition: 'slide',
    autoClose: failed ? 8000 : 3500,
    closeOnClick: false,
    clearOnUrlChange: false,
    icon: () => h(failed ? TriangleAlert : CircleCheck, { size: 19, 'aria-hidden': 'true' }),
    closeButton: ({ closeToast }) =>
      h('button', { type: 'button', class: 'toast-close', 'aria-label': t('Đóng thông báo'), onClick: closeToast }, h(X, { size: 16, 'aria-hidden': 'true' })),
  });
}
