import { VueQueryPlugin } from '@tanstack/vue-query';
import { createPinia } from 'pinia';
import { createApp } from 'vue';
import { t } from '@/lib/i18n';
import App from './App.vue';
import { setSessionExpiredHandler, setSessionRefreshedHandler } from './api/client';
import { toast } from './composables/toast';
import { failedPage } from './lib/loadFailure';
import { queryClient } from './lib/queryClient';
import { router } from './router';
import { useSessionStore } from './stores/session';
import './styles/main.css';

const app = createApp(App);
app.use(createPinia());
app.use(VueQueryPlugin, { queryClient });

setSessionRefreshedHandler((next) => useSessionStore().acceptRefresh(next));
setSessionExpiredHandler(() => {
  const session = useSessionStore();
  if (!session.isSignedIn) return;
  session.clear();
  toast(t('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.'), 'error');
  void router.push({ name: 'login', query: { redirect: router.currentRoute.value.fullPath } });
});

// After a deploy, an open tab still asks for page files that no longer exist. Load the page it
// wanted from the server, once: the mark is only cleared when a page opens. If the file is still
// missing then, App.vue offers a way out.
const RELOADED = 'edupractic.reloaded';
let fileMissing = false;
window.addEventListener('vite:preloadError', () => { fileMissing = true; });
router.beforeEach(() => { fileMissing = false; });
router.onError((_error, to) => {
  if (!fileMissing) return;
  if (!navigator.onLine || sessionStorage.getItem(RELOADED)) {
    // A page that is already open stays, with whatever was typed in it.
    if (router.currentRoute.value.matched.length) toast(t('Kiểm tra kết nối mạng rồi thử lại. Hệ thống cũng có thể đang được cập nhật.'), 'error');
    else failedPage.value = router.resolve(to.fullPath).href;
    return;
  }
  sessionStorage.setItem(RELOADED, '1');
  window.location.assign(router.resolve(to.fullPath).href);
});
router.afterEach(() => {
  sessionStorage.removeItem(RELOADED);
  failedPage.value = null;
});

app.use(router);
app.mount('#root');
