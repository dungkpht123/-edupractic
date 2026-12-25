import { applyDecorators, type CanActivate, type ExecutionContext, Injectable, SetMetadata } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { ApiBearerAuth, ApiHeader } from '@nestjs/swagger';
import type { Request } from 'express';
import { context, grantedBy } from '../../common/context.ts';
import { fail } from '../../common/errors.ts';
import { t } from '../../common/i18n.ts';
import { PrismaService } from '../../db/prisma.service.ts';
import { Role } from '../../generated/prisma/enums.ts';
import { GrantsService } from './grants.service.ts';
import { permissionOf } from './permissions.ts';

/** PUBLIC: no sign-in. SIGNED_IN: any account, even before it has changed its temporary password or chosen a role. */
type Rule = 'PUBLIC' | 'SIGNED_IN' | Role[];
const RULE = 'access-rule';

export const Public = () => SetMetadata(RULE, 'PUBLIC' satisfies Rule);
export const SignedIn = () => applyDecorators(SetMetadata(RULE, 'SIGNED_IN' satisfies Rule), ApiBearerAuth());
/** Roles that may call this route. List every role; an administrator is not implied. */
export const Access = (...roles: Role[]) =>
  applyDecorators(SetMetadata(RULE, roles satisfies Rule), ApiBearerAuth(), ApiHeader({ name: 'X-Active-Role', required: false, enum: Role }));

export const OFFICE: Role[] = ['MANAGER', 'LEADER'];
export const SUPERVISORS: Role[] = ['LECTURER', 'MENTOR'];
export const STAFF: Role[] = [...OFFICE, ...SUPERVISORS];
export const EVERYONE: Role[] = [...STAFF, 'STUDENT'];

export interface TokenPayload { sub: string; sid: string }

/** Deny by default: a route without a rule is closed, so forgetting one never opens it. */
@Injectable()
export class AccessGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    private readonly db: PrismaService,
    private readonly grants: GrantsService,
  ) {}

  async canActivate(execution: ExecutionContext): Promise<boolean> {
    const rule = this.reflector.getAllAndOverride<Rule | undefined>(RULE, [execution.getHandler(), execution.getClass()]);
    if (rule === 'PUBLIC') return true;
    const request = execution.switchToHttp().getRequest<Request>();
    const user = await this.authenticate(request);
    const current = context();
    current.user = user;
    if (rule === 'SIGNED_IN') return true;
    if (user.mustChangePassword) fail(403, 'PASSWORD_CHANGE_REQUIRED', t('Vui lòng đổi mật khẩu tạm trước khi tiếp tục.'));

    const wanted = request.header('x-active-role');
    if (!wanted && user.roles.length !== 1) fail(400, 'ROLE_REQUIRED', t('Vui lòng chọn vai trò đang dùng.'));
    const role = user.roles.find((held) => held === (wanted ?? user.roles[0])) ?? fail(403, 'FORBIDDEN', t('Bạn không được cấp vai trò này.'));
    current.role = role;
    if (role === 'SUPER_ADMIN') return true;
    const code = permissionOf(request.method, request.path);
    const allowed = code ? await this.grants.allows(role, code) : !!rule && grantedBy(role).some((granted) => rule.includes(granted));
    if (!allowed) fail(403, 'FORBIDDEN', t('Bạn không có quyền thực hiện thao tác này.'));
    return true;
  }

  /** Reads the account on every request, so locking it or changing its roles works at once. */
  private async authenticate(request: Request) {
    const expired = (): never => fail(401, 'UNAUTHENTICATED', t('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.'));
    const token = request.header('authorization')?.replace(/^Bearer /, '');
    if (!token) return expired();
    const payload = await this.jwt.verifyAsync<TokenPayload>(token).catch(expired);
    const user = await this.db.user.findUnique({
      where: { id: payload.sub },
      select: {
        id: true, username: true, fullName: true, status: true, mustChangePassword: true, roles: { select: { role: true }, orderBy: { role: 'asc' } },
        refreshTokens: { where: { familyId: payload.sid, revokedAt: null, expiresAt: { gt: new Date() } }, select: { id: true }, take: 1 },
      },
    });
    if (user?.status !== 'ACTIVE' || user.refreshTokens.length === 0) return expired();
    const { id, username, fullName, mustChangePassword } = user;
    return { id, username, fullName, mustChangePassword, roles: user.roles.map((row) => row.role), sessionId: payload.sid };
  }
}
