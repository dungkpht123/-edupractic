import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { Me, Session } from '@edupractic/contract';
import { context, currentUser } from '../../common/context.ts';
import { fail, rule } from '../../common/errors.ts';
import { stored, t } from '../../common/i18n.ts';
import { audit } from '../../db/log.ts';
import { type Db, PrismaService } from '../../db/prisma.service.ts';
import type { Prisma } from '../../generated/prisma/client.ts';
import type { TokenPayload } from './access.ts';
import type { ChangePasswordDto, LoginDto } from './auth.dto.ts';
import { checkNewPassword, hashPassword, verifyPassword } from './passwords.ts';

const MAX_FAILURES = 5;
const LOCK_MINUTES = 15;
export const SESSION_DAYS = 7;
/** Two tabs may refresh at the same moment, so a token still works shortly after its first use. */
const REUSE_GRACE_MS = 10_000;

const withRoles = { roles: { select: { role: true }, orderBy: { role: 'asc' } } } satisfies Prisma.UserInclude;
type Account = Prisma.UserGetPayload<{ include: typeof withRoles }>;
const sha256 = (value: string) => createHash('sha256').update(value).digest('hex');
const fromNow = (ms: number) => new Date(Date.now() + ms);
const me = ({ id, username, fullName, email, phone, mustChangePassword, roles }: Account): Me => ({
  id, username, fullName, email, phone, mustChangePassword, roles: roles.map((row) => row.role),
});

export interface OpenSession { session: Session; refreshToken: string; isPersistent: boolean }

@Injectable()
export class AuthService {
  constructor(
    private readonly db: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  async login({ username, password, remember }: LoginDto): Promise<OpenSession> {
    const name = username.toLowerCase();
    // A username never contains "@", so the two cannot be mixed up.
    const user = await this.db.user.findFirst({ where: name.includes('@') ? { email: name } : { username: name }, include: withRoles });
    const isLocked = !!user?.lockedUntil && user.lockedUntil > new Date();
    const matches = await verifyPassword(user?.passwordHash, password);
    if (!user || user.status !== 'ACTIVE' || isLocked || !matches) {
      if (user && !isLocked && !matches) await this.countFailure(user.id);
      await audit(this.db, 'auth.login-failed', stored('Đăng nhập không thành công: {username}', { username }), { entityId: user?.id });
      // The same answer in every case, so it does not tell which accounts exist.
      return fail(401, 'INVALID_CREDENTIALS', t('Thông tin đăng nhập không đúng. Sai {count} lần liên tiếp thì tài khoản bị khóa tạm {minutes} phút.', { count: MAX_FAILURES, minutes: LOCK_MINUTES }));
    }
    const sessionId = randomUUID();
    context().user = { ...me(user), sessionId };
    return this.db.write(async (tx) => {
      await tx.refreshToken.deleteMany({ where: { userId: user.id, expiresAt: { lt: new Date() } } });
      await tx.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date(), failedLoginCount: 0, lockedUntil: null } });
      await audit(tx, 'auth.login', stored('Đăng nhập'), { entityId: user.id });
      return this.open(tx, user, sessionId, remember);
    });
  }

  private async countFailure(userId: string) {
    const { failedLoginCount } = await this.db.user.update({ where: { id: userId }, data: { failedLoginCount: { increment: 1 } } });
    if (failedLoginCount >= MAX_FAILURES) {
      await this.db.user.update({ where: { id: userId }, data: { failedLoginCount: 0, lockedUntil: fromNow(LOCK_MINUTES * 60_000) } });
    }
  }

  async refresh(token: string | undefined): Promise<OpenSession> {
    const signIn = (): never => fail(401, 'UNAUTHENTICATED', t('Vui lòng đăng nhập.'));
    const row = token ? await this.db.refreshToken.findUnique({ where: { tokenHash: sha256(token) }, include: { user: { include: withRoles } } }) : null;
    if (!row || row.revokedAt || row.expiresAt < new Date() || row.user.status !== 'ACTIVE') return signIn();
    if (row.usedAt && row.usedAt.getTime() + REUSE_GRACE_MS < Date.now()) {
      // An old token came back, so someone may have copied it. Nobody keeps this session.
      await this.revoke(this.db, { familyId: row.familyId });
      return signIn();
    }
    await this.db.refreshToken.updateMany({ where: { id: row.id, usedAt: null }, data: { usedAt: new Date() } });
    return this.open(this.db, row.user, row.familyId, row.isPersistent);
  }

  async logout(token: string | undefined) {
    const row = token ? await this.db.refreshToken.findUnique({ where: { tokenHash: sha256(token) } }) : null;
    if (row) await this.revoke(this.db, { familyId: row.familyId });
  }

  async me(): Promise<Me> {
    return me(await this.db.user.findUniqueOrThrow({ where: { id: currentUser().id }, include: withRoles }));
  }

  async changePassword({ currentPassword, newPassword }: ChangePasswordDto) {
    const { id, username, sessionId } = currentUser();
    const { passwordHash } = await this.db.user.findUniqueOrThrow({ where: { id } });
    if (!(await verifyPassword(passwordHash, currentPassword))) rule(t('Mật khẩu hiện tại không đúng.'));
    if (newPassword === currentPassword) rule(t('Mật khẩu mới phải khác mật khẩu hiện tại.'));
    checkNewPassword(newPassword, username);
    const next = await hashPassword(newPassword);
    await this.db.write(async (tx) => {
      await tx.user.update({ where: { id }, data: { passwordHash: next, mustChangePassword: false } });
      await this.revoke(tx, { userId: id, familyId: { not: sessionId } });
      await audit(tx, 'auth.change-password', stored('Đổi mật khẩu'), { entityId: id });
    });
  }

  /** Ends sessions at once: the guard refuses access tokens whose session is revoked. */
  async revoke(tx: Db, where: Prisma.RefreshTokenWhereInput) {
    await tx.refreshToken.updateMany({ where: { ...where, revokedAt: null }, data: { revokedAt: new Date() } });
  }

  private async open(tx: Db, user: Account, familyId: string, isPersistent: boolean): Promise<OpenSession> {
    const refreshToken = randomBytes(32).toString('base64url');
    await tx.refreshToken.create({ data: { userId: user.id, familyId, tokenHash: sha256(refreshToken), isPersistent, expiresAt: fromNow(SESSION_DAYS * 86_400_000) } });
    const accessToken = await this.jwt.signAsync({ sub: user.id, sid: familyId } satisfies TokenPayload);
    return { session: { accessToken, user: me(user) }, refreshToken, isPersistent };
  }
}
