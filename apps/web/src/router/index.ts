import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router';
import type { Role } from '@/api/types';
import type { Label } from '@/lib/i18n';
import { usePlanStore } from '@/stores/plan';
import { useSessionStore } from '@/stores/session';
import { pageNamed } from './navigation';

declare module 'vue-router' {
  interface RouteMeta {
    title: Label;
    /** Page in the menu that this route belongs to. */
    page?: string;
    roles?: Role[];
    permits?: string[];
    needsPlan?: boolean;
  }
}

/** A page from the menu, or a detail screen below it. */
function screen(name: string, component: RouteRecordRaw['component'], detail?: { suffix: string; roles?: Role[]; permits?: string[]; needsPlan?: boolean }): RouteRecordRaw {
  const page = pageNamed(name);
  return {
    name: detail ? `${name}-detail` : name,
    path: page.path + (detail?.suffix ?? ''),
    component,
    meta: {
      title: page.title, page: name, roles: detail?.roles ?? page.roles, permits: detail?.permits ?? page.permits,
      needsPlan: detail ? detail.needsPlan : page.needsPlan,
    },
  } as RouteRecordRaw;
}

export const router = createRouter({
  history: createWebHistory(),
  scrollBehavior: (to, from, saved) => saved ?? (to.path === from.path ? false : { top: 0 }),
  routes: [
    {
      path: '/auth',
      redirect: { name: 'login' },
      component: () => import('@/layouts/AuthLayout.vue'),
      children: [
        { name: 'login', path: '/login', component: () => import('@/features/auth/LoginPage.vue'), meta: { title: 'Đăng nhập' } },
        { name: 'change-password', path: '/change-password', component: () => import('@/features/auth/ChangePasswordPage.vue'), meta: { title: 'Đổi mật khẩu' } },
      ],
    },
    {
      path: '/',
      component: () => import('@/layouts/AppLayout.vue'),
      children: [
        screen('dashboard', () => import('@/features/dashboard/DashboardPage.vue')),
        screen('compare', () => import('@/features/reports/ComparePage.vue')),
        screen('students', () => import('@/features/students/StudentsPage.vue')),
        screen('students', () => import('@/features/students/EnrollmentPage.vue'), { suffix: '/:id' }),
        screen('schools', () => import('@/features/schools/SchoolsPage.vue')),
        screen('schools', () => import('@/features/schools/SchoolPage.vue'), { suffix: '/:id' }),
        screen('groups', () => import('@/features/groups/GroupsPage.vue')),
        screen('groups', () => import('@/features/groups/GroupPage.vue'), { suffix: '/:id' }),
        screen('plans', () => import('@/features/plans/PlansPage.vue')),
        screen('plans', () => import('@/features/plans/PlanPage.vue'), { suffix: '/:id' }),
        screen('schedule', () => import('@/features/schedule/SchedulePage.vue')),
        screen('journal', () => import('@/features/journal/JournalPage.vue')),
        screen('tracking', () => import('@/features/tracking/TrackingPage.vue')),
        screen('feedback', () => import('@/features/feedback/FeedbackPage.vue')),
        screen('evaluation', () => import('@/features/evaluation/EvaluationPage.vue')),
        screen('evaluation', () => import('@/features/evaluation/ScorePage.vue'), { suffix: '/:id', roles: ['LECTURER', 'MENTOR'], permits: ['evaluation.forms'] }),
        screen('reports', () => import('@/features/reports/ReportsPage.vue')),
        screen('documents', () => import('@/features/documents/DocumentsPage.vue')),
        screen('messages', () => import('@/features/messages/MessagesPage.vue')),
        screen('notifications', () => import('@/features/notifications/NotificationsPage.vue')),
        screen('accounts', () => import('@/features/accounts/AccountsPage.vue')),
        screen('rating', () => import('@/features/rating/RatingPage.vue')),
        screen('settings', () => import('@/features/settings/SettingsPage.vue')),
        { name: 'not-found', path: '/:pathMatch(.*)*', component: () => import('@/layouts/NotFoundPage.vue'), meta: { title: 'Không tìm thấy trang' } },
      ],
    },
  ],
});

router.beforeEach(async (to) => {
  const session = useSessionStore();
  await session.restore();
  if (!session.isSignedIn) return to.name === 'login' ? true : { name: 'login', query: to.path === '/' ? {} : { redirect: to.fullPath } };
  if (session.user!.mustChangePassword) return to.name === 'change-password' ? true : { name: 'change-password' };
  if (to.name === 'login') return { name: 'dashboard' };
  // Only keeps the interface tidy. The API checks every request itself.
  if (to.meta.roles && !session.canOpen(to.meta.roles, to.meta.permits ?? [])) return { name: 'dashboard' };
  // A link that names its plan opens the right one in a new tab too. After that the top bar decides.
  const { plan, ...query } = to.query;
  if (typeof plan === 'string') {
    usePlanStore().select(plan);
    return { path: to.path, query, hash: to.hash, replace: true };
  }
  return true;
});
