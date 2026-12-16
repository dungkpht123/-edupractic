import { onMounted, onUnmounted, ref, useTemplateRef } from 'vue';

/** A small menu below a button. A click outside closes it. The wrapping element needs ref="menu". */
export function useMenu() {
  const open = ref(false);
  const root = useTemplateRef<HTMLElement>('menu');
  const onPointer = (event: Event) => {
    if (!root.value?.contains(event.target as Node)) open.value = false;
  };
  onMounted(() => document.addEventListener('pointerdown', onPointer));
  onUnmounted(() => document.removeEventListener('pointerdown', onPointer));
  return open;
}
