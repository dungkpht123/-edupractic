import { shallowRef } from 'vue';
import type { Label } from '@/lib/i18n';

export interface ConfirmOptions {
  title: string;
  message: string;
  confirmLabel: string;
  danger?: boolean;
  /** Asks for a reason that the API requires. */
  needsReason?: boolean;
  success?: Label;
  run: (reason: string) => Promise<unknown>;
}
export const currentConfirm = shallowRef<ConfirmOptions | null>(null);

/** Opens the shared confirmation dialog. It stays open with the message when the API refuses. */
export function ask(options: ConfirmOptions) {
  currentConfirm.value = options;
}
