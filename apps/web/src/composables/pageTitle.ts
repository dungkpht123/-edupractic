import { onUnmounted, ref, toValue, watchEffect, type MaybeRefOrGetter } from 'vue';

/** Title of the record that a detail page shows. Empty on list pages. */
export const detailTitle = ref('');

export function useDetailTitle(title: MaybeRefOrGetter<string | undefined>) {
  watchEffect(() => (detailTitle.value = toValue(title) ?? ''));
  onUnmounted(() => (detailTitle.value = ''));
}
