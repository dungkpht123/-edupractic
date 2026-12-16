import { reactive, ref } from 'vue';
import { ApiError, errorMessage } from '@/api/error';
import { t, type Label } from '@/lib/i18n';
import { queryClient } from '@/lib/queryClient';
import { toast } from './toast';

interface Options<V, R> {
  /** A fixed text is translated here, at the moment it is shown. */
  success?: Label | ((result: R, variables: V) => string);
  done?: (result: R, variables: V) => void;
  /** The caller shows `error` itself, for example inside a form. */
  inline?: boolean;
}

/** Runs one write. On success every query is refetched, because most writes change several lists. */
export function useAction<V = void, R = unknown>(run: (variables: V) => Promise<R>, options: Options<V, R> = {}) {
  const pending = ref(false);
  const error = ref('');

  async function execute(variables: V) {
    if (pending.value) return;
    pending.value = true;
    error.value = '';
    try {
      const result = await run(variables);
      options.done?.(result, variables);
      if (options.success) toast(typeof options.success === 'string' ? t(options.success) : options.success(result, variables));
      void queryClient.invalidateQueries();
    } catch (cause) {
      if (options.inline) error.value = errorMessage(cause);
      else toast(errorMessage(cause), 'error');
      // Someone else changed the record, so what is on screen is out of date.
      if (cause instanceof ApiError && cause.statusCode === 409) void queryClient.invalidateQueries();
    } finally {
      pending.value = false;
    }
  }
  return reactive({ execute, pending, error });
}
