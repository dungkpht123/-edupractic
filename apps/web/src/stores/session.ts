import { defineStore } from 'pinia';
import { computed, ref, shallowRef } from 'vue';
import { api, credentials } from '@/api/client';
import type { Me, Role, Session } from '@/api/types';
import { queryClient } from '@/lib/queryClient';
import { usePlanStore } from '@/stores/plan';

const ROLE_KEY = 'edupractic.role';

export const useSessionStore = defineStore('session', () => {
  const user = shallowRef<Me | null>(null);
  const role = ref<Role | null>(null);
  const permissions = ref<string[] | null>(null);
  const isSignedIn = computed(() => user.value !== null);
  /** Only the role chosen for this session. An administrator does not inherit the office roles. Super Admin holds every staff power. */
  const acts = (...roles: Role[]) => {
    if (role.value === 'SUPER_ADMIN') return roles.some((item) => item !== 'STUDENT');
    return role.value !== null && roles.includes(role.value);
  };
  /** Super Admin sees every screen. Other roles follow the edited permission matrix once it has loaded. */
  function canOpen(roles: Role[], permits: string[] = []) {
    if (role.value === 'SUPER_ADMIN') return true;
    if (permissions.value) return permits.some((code) => permissions.value!.includes(code));
    return role.value !== null && roles.includes(role.value);
  }
  function loadPermissions() {
    if (!role.value) return;
    void api.get<{ codes: string[] }>('/role-permissions/mine').then((answer) => (permissions.value = answer.codes)).catch(() => (permissions.value = null));
  }

  function apply(session: Session) {
    credentials.token = session.accessToken;
    user.value = session.user;
    const remembered = sessionStorage.getItem(ROLE_KEY) as Role | null;
    setRole(remembered && session.user.roles.includes(remembered) ? remembered : session.user.roles[0]!);
  }
  function setRole(next: Role) {
    const changed = role.value !== null && role.value !== next;
    role.value = next;
    credentials.role = next;
    sessionStorage.setItem(ROLE_KEY, next);
    permissions.value = null;
    loadPermissions();
    if (!changed) return;
    usePlanStore().clear();
    queryClient.clear();
  }
  function clear() {
    credentials.token = null;
    credentials.role = null;
    user.value = null;
    role.value = null;
    permissions.value = null;
    sessionStorage.removeItem(ROLE_KEY);
    queryClient.clear();
  }
  /** Keeps this tab on the signed-in account. Another tab may have replaced the refresh cookie. */
  function acceptRefresh(next: Session) {
    if (!user.value || next.user.id !== user.value.id) return false;
    credentials.token = next.accessToken;
    user.value = next.user;
    if (!role.value || !next.user.roles.includes(role.value)) setRole(next.user.roles[0]!);
    return true;
  }

  let restoring: Promise<void> | null = null;
  /** Signs in again from the refresh cookie after a page load. Runs once. */
  const restore = () =>
    (restoring ??= api.post<Session>('/auth/refresh').then(apply, () => {}));

  async function login(form: { username: string; password: string }) {
    const session = await api.post<Session>('/auth/login', form);
    queryClient.clear();
    apply(session);
  }
  async function logout() {
    await api.post('/auth/logout').catch(() => {});
    clear();
  }
  async function reload() {
    user.value = await api.get<Me>('/auth/me');
  }

  return { user, role, permissions, isSignedIn, acts, canOpen, setRole, clear, acceptRefresh, restore, login, logout, reload };
});
