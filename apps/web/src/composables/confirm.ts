import { shallowRef } from 'vue';
import type { Label } from '@/lib/i18n';

export interface ConfirmOptions {
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel?: string;
  danger?: boolean;
  /** Asks for a reason that the API requires. */
  needsReason?: boolean;
  success?: Label;
  run?: (reason: string) => Promise<unknown>;
  /** In place of `run`, for a question that changes nothing by itself. Called with false when the dialog closes. */
  answer?: (yes: boolean) => void;
}
export const currentConfirm = shallowRef<ConfirmOptions | null>(null);

/** Opens the shared confirmation dialog. It stays open with the message when the API refuses. */
export function ask(options: ConfirmOptions) {
  currentConfirm.value?.answer?.(false);
  currentConfirm.value = options;
}
