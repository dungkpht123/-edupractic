import { AsyncLocalStorage } from 'node:async_hooks';
import type { Role } from '../generated/prisma/enums.ts';

export type Lang = 'vi' | 'en';
export interface CurrentUser { id: string; username: string; fullName: string; roles: Role[]; mustChangePassword: boolean; sessionId: string }
/** What every layer may need to know about the request being handled. */
export interface RequestContext { lang: Lang; ip: string | null; user: CurrentUser | null; role: Role | null }

const storage = new AsyncLocalStorage<RequestContext>();
const outside: RequestContext = { lang: 'vi', ip: null, user: null, role: null };

export const runInContext = <T>(context: RequestContext, work: () => T): T => storage.run(context, work);
export const context = (): RequestContext => storage.getStore() ?? outside;

export function currentUser(): CurrentUser {
  const { user } = context();
  if (!user) throw new Error('No signed-in user in this context');
  return user;
}

/** An administrator may do everything that the two office roles may do. */
export const grantedBy = (role: Role): Role[] => (role === 'ADMIN' ? ['ADMIN', 'MANAGER', 'LEADER'] : [role]);
/** Whether the role in use grants one of these roles. */
export function acts(...roles: Role[]): boolean {
  const { role } = context();
  return !!role && grantedBy(role).some((granted) => roles.includes(granted));
}
