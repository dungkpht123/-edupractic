import { shallowRef } from 'vue';

/** The address of a page whose files are still missing after one reload. The app then shows a way out instead of an empty screen. */
export const failedPage = shallowRef<string | null>(null);
