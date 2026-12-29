import { Injectable } from '@nestjs/common';
import type { AuditRow, Paged, UserRow } from '@edupractic/contract';
import { statusCell, timeCell } from '../../common/cells.ts';
import { context, currentUser } from '../../common/context.ts';
import type { ListQuery } from '../../common/dto.ts';
import { found, rule, stateChanged } from '../../common/errors.ts';
import { userCode } from '../../common/format.ts';
import { render, type StoredText, stored, t, templatesMatching } from '../../common/i18n.ts';
import { roleLabel } from '../../common/labels.ts';
import { contains, normalize, paged, pickRows, skipTake } from '../../common/list.ts';
import { asDownload, tableFile } from '../../common/table-file.ts';
import { audit } from '../../db/log.ts';
import { type Db, PrismaService } from '../../db/prisma.service.ts';
import { nameOrNull, person } from '../../db/rows.ts';
import { Prisma } from '../../generated/prisma/client.ts';
import type { Role } from '../../generated/prisma/enums.ts';
import { AuthService } from '../auth/auth.service.ts';
import { hashPassword, randomPassword } from '../auth/passwords.ts';
import { createAccount, updateAccount } from './accounts.ts';
import type { AuditExportQuery, AuditQuery, CreateUserDto, UpdateUserDto, UsersExportQuery, UsersQuery } from './users.dto.ts';

const withRoles = { roles: { select: { role: true }, orderBy: { role: 'asc' } } } satisfies Prisma.UserInclude;
const userRow = (u: Prisma.UserGetPayload<{ include: typeof withRoles }>): UserRow => ({
  id: u.id, code: userCode(u.seq), username: u.username, fullName: u.fullName, email: u.email, phone: u.phone, roles: u.roles.map((row) => row.role),
  status: u.status, lastLoginAt: u.lastLoginAt?.toISOString() ?? null,
});

const adminRoles: Role[] = ['ADMIN', 'SUPER_ADMIN'];
/** A manager looks after everyone's account except the administrators'. */
function protectAdmins(roles: Role[]) {
  if (!adminRoles.includes(context().role!) && roles.some((role) => adminRoles.includes(role))) rule(t('Chỉ quản trị viên mới thao tác được với tài khoản quản trị.'));
}

function checkRoles(roles: Role[]) {
  if (roles.length === 0) rule(t('Tài khoản phải có ít nhất một vai trò.'));
  if (roles.length > 1 && (roles.includes('STUDENT') || roles.includes('MENTOR'))) {
    rule(t('Vai trò Sinh viên và Giáo viên cơ sở không kết hợp với vai trò khác.'));
  }
}

@Injectable()
export class UsersService {
  constructor(
    private readonly db: PrismaService,
    private readonly auth: AuthService,
  ) {}

  async list(query: UsersQuery): Promise<Paged<UserRow>> {
    const where = await this.userWhere(query);
    const [rows, total] = await Promise.all([
      this.db.user.findMany({ where, include: withRoles, orderBy: this.userOrder(query), ...skipTake(query) }), this.db.user.count({ where }),
    ]);
    return paged(query, rows.map(userRow), total);
  }

  create(dto: CreateUserDto): Promise<UserRow> {
    checkRoles(dto.roles);
    protectAdmins(dto.roles);
    if (dto.roles.includes('SUPER_ADMIN') && context().role !== 'SUPER_ADMIN') rule(t('Chỉ quản trị cấp cao mới cấp vai trò này.'));
    if (dto.roles.some((role) => !['ADMIN', 'MANAGER', 'LEADER', 'SUPER_ADMIN'].includes(role))) {
      rule(t('Giảng viên, giáo viên cơ sở và sinh viên do cán bộ quản lý tạo hồ sơ trước.'));
    }
    return this.db.write(async (tx) => {
      const { id } = await createAccount(tx, dto.username, dto, dto.roles);
      await audit(tx, 'user.create', stored('Tạo tài khoản {username}', { username: dto.username }), { entityId: id, after: { roles: dto.roles } });
      return userRow(await tx.user.findUniqueOrThrow({ where: { id }, include: withRoles }));
    });
  }

  /** Details and roles of one form are saved together, or not at all. */
  update(id: string, { roles, ...dto }: UpdateUserDto) {
    return this.db.write(async (tx) => {
      const { username, fullName, email, phone, roles: held } = await this.find(tx, id);
      if (roles && !(roles.length === held.length && held.every(({ role }) => roles.includes(role)))) await this.changeRoles(tx, id, roles);
      await updateAccount(tx, id, dto);
      await audit(tx, 'user.update', stored('Cập nhật tài khoản {username}', { username }), { entityId: id, before: { fullName, email, phone }, after: dto });
    });
  }

  setRoles(id: string, roles: Role[]) {
    return this.db.write((tx) => this.changeRoles(tx, id, roles));
  }

  private async changeRoles(tx: Db, id: string, roles: Role[]) {
    checkRoles(roles);
    protectAdmins(roles);
    if (id === currentUser().id && context().role !== 'SUPER_ADMIN') rule(t('Bạn không thể tự thay đổi vai trò của mình.'));
    const user = await this.find(tx, id);
    const before = user.roles.map((row) => row.role);
    if ((roles.includes('SUPER_ADMIN') || before.includes('SUPER_ADMIN')) && context().role !== 'SUPER_ADMIN') {
      rule(t('Chỉ quản trị cấp cao mới cấp vai trò này.'));
    }
    if (id === currentUser().id && before.includes('ADMIN') && !roles.includes('ADMIN')) rule(t('Bạn không thể tự bỏ vai trò Quản trị viên của mình.'));
    if (id === currentUser().id && before.includes('SUPER_ADMIN') && !roles.includes('SUPER_ADMIN')) rule(t('Bạn không thể tự bỏ vai trò Quản trị cấp cao của mình.'));
    const profiles = { STUDENT: user.studentProfile, LECTURER: user.lecturerProfile, MENTOR: user.mentorProfile };
    if (Object.entries(profiles).some(([role, profile]) => roles.includes(role as Role) && !profile)) {
      rule(t('Người này chưa có hồ sơ phù hợp với vai trò. Cán bộ quản lý cần tạo hồ sơ trước.'));
    }
    await tx.userRole.deleteMany({ where: { userId: id, role: { notIn: roles } } });
    await tx.userRole.createMany({ data: roles.filter((role) => !before.includes(role)).map((role) => ({ userId: id, role, grantedById: currentUser().id })) });
    await audit(tx, 'user.roles', stored('Thay đổi vai trò của {username}', { username: user.username }), { entityId: id, before: { roles: before }, after: { roles } });
  }

  activate(id: string) {
    return this.issuePassword(id, 'user.activate', ({ username, status }) => {
      if (status !== 'PENDING') rule(t('Tài khoản này đã được kích hoạt.'));
      return stored('Kích hoạt tài khoản {username}', { username });
    });
  }

  resetPassword(id: string) {
    return this.issuePassword(id, 'user.reset-password', ({ username, status }) => {
      if (status !== 'ACTIVE') rule(t('Chỉ đặt lại mật khẩu cho tài khoản đang hoạt động.'));
      return stored('Đặt lại mật khẩu của {username}', { username });
    });
  }

  lock(id: string) {
    if (id === currentUser().id) rule(t('Bạn không thể tự khóa tài khoản của mình.'));
    return this.db.write(async (tx) => {
      const { username, status } = await this.find(tx, id);
      if (status !== 'ACTIVE') rule(t('Chỉ khóa được tài khoản đang hoạt động.'));
      await tx.user.update({ where: { id }, data: { status: 'LOCKED' } });
      await this.auth.revoke(tx, { userId: id });
      await audit(tx, 'user.lock', stored('Khóa tài khoản {username}', { username }), { entityId: id });
    });
  }

  unlock(id: string) {
    return this.db.write(async (tx) => {
      const { username, status } = await this.find(tx, id);
      if (status !== 'LOCKED') rule(t('Tài khoản này không bị khóa.'));
      await tx.user.update({ where: { id }, data: { status: 'ACTIVE', failedLoginCount: 0, lockedUntil: null } });
      await audit(tx, 'user.unlock', stored('Mở khóa tài khoản {username}', { username }), { entityId: id });
    });
  }

  async auditLogs(query: AuditQuery): Promise<Paged<AuditRow>> {
    const where = this.auditWhere(query);
    const skip = (query.page - 1) * query.pageSize;
    const [ids, counted] = await Promise.all([
      this.db.$queryRaw<{ id: bigint }[]>`
        SELECT l.id FROM audit_logs l LEFT JOIN users u ON u.id = l.actor_id
        WHERE ${where} ORDER BY l.id DESC LIMIT ${query.pageSize} OFFSET ${skip}`,
      this.db.$queryRaw<{ total: number }[]>`SELECT count(*)::int AS total FROM audit_logs l LEFT JOIN users u ON u.id = l.actor_id WHERE ${where}`,
    ]);
    return paged(query, await this.auditRows(ids.map((row) => row.id)), Number(counted[0]?.total ?? 0));
  }

  async exportUsers(query: UsersExportQuery) {
    const where = await this.userWhere(query);
    const rows = [];
    for (let skip = 0; ; skip += 1000) {
      const batch = await this.db.user.findMany({ where, include: withRoles, orderBy: this.userOrder(query), skip, take: 1000 });
      rows.push(...batch.map(userRow));
      if (batch.length < 1000) break;
    }
    const picked = pickRows(query, rows, (row) => row.id);
    return this.send('Tài khoản', 'Tai-khoan', query, ['Mã', 'Tên đăng nhập', 'Họ và tên', 'Vai trò', 'Trạng thái'], picked.map((row) => [
      row.code, row.username, row.fullName, row.roles.map(roleLabel).join(', '), statusCell('user', row.status),
    ]));
  }

  async exportAudit(query: AuditExportQuery) {
    const where = this.auditWhere(query);
    const ids: bigint[] = [];
    for (let skip = 0; ; skip += 1000) {
      const batch = await this.db.$queryRaw<{ id: bigint }[]>`
        SELECT l.id FROM audit_logs l LEFT JOIN users u ON u.id = l.actor_id
        WHERE ${where} ORDER BY l.id DESC LIMIT 1000 OFFSET ${skip}`;
      ids.push(...batch.map((row) => row.id));
      if (batch.length < 1000) break;
    }
    const rows = await this.auditRows(ids);
    const picked = pickRows(query, rows, (row) => String(row.id));
    return this.send('Nhật ký', 'Nhat-ky', query, ['Thời điểm', 'Người thực hiện', 'Vai trò', 'Thao tác', 'Lý do'], picked.map((row) => [
      timeCell(row.at), row.actor, row.actorRole && roleLabel(row.actorRole), row.label, row.reason,
    ]));
  }

  private userOrder(query: ListQuery): Prisma.UserOrderByWithRelationInput[] {
    const dir = query.dir === 'desc' ? 'desc' : 'asc';
    const field = query.sort === 'fullName' ? 'fullName' : query.sort === 'username' ? 'username' : 'seq';
    return [{ [field]: dir }, { id: 'asc' }];
  }

  private async userWhere(query: UsersQuery): Promise<Prisma.UserWhereInput> {
    const where: Prisma.UserWhereInput = { status: query.status ?? undefined, roles: query.role ? { some: { role: query.role } } : undefined };
    if (query.search) {
      const rows = await this.db.$queryRaw<{ id: string }[]>`
        SELECT id FROM users WHERE ${contains(query.search, "'TK' || lpad(seq::text, greatest(3, length(seq::text)), '0')", 'username', 'full_name', 'email')}`;
      where.id = { in: rows.map((row) => row.id) };
    }
    return where;
  }

  /** The answer never includes passwords, tokens or score snapshots. */
  private auditWhere(query: AuditQuery): Prisma.Sql {
    const filters: Prisma.Sql[] = [];
    if (query.actorId) filters.push(Prisma.sql`l.actor_id = ${query.actorId}::uuid`);
    if (query.entityType) filters.push(Prisma.sql`l.entity_type = ${query.entityType}`);
    if (query.action) filters.push(Prisma.sql`l.action = ${query.action}`);
    if (query.from) filters.push(Prisma.sql`l.created_at >= ${query.from}`);
    if (query.to) filters.push(Prisma.sql`l.created_at < ${new Date(query.to.getTime() + 86_400_000)}`);
    if (query.search) {
      const templates = templatesMatching(normalize(query.search), normalize);
      filters.push(Prisma.sql`(
        ${contains(query.search, 'u.full_name', "coalesce(l.reason, '')", 'l.action', 'l.entity_type', 'l.params::text')}
        OR l.label = ANY(${templates.length ? templates : ['']})
      )`);
    }
    return filters.length ? Prisma.join(filters, ' AND ') : Prisma.sql`TRUE`;
  }

  private async auditRows(ids: bigint[]): Promise<AuditRow[]> {
    if (!ids.length) return [];
    const rows = await this.db.auditLog.findMany({ where: { id: { in: ids } }, include: { actor: person } });
    const order = new Map(ids.map((id, index) => [id.toString(), index]));
    return rows.sort((a, b) => (order.get(a.id.toString()) ?? 0) - (order.get(b.id.toString()) ?? 0)).map((log) => ({
      id: Number(log.id), at: log.createdAt.toISOString(), actor: nameOrNull(log.actor) ?? t('Hệ thống'), actorRole: log.actorRole, action: log.action,
      entityType: log.entityType, label: render(log.label, log.params), reason: log.reason,
    }));
  }

  private async send(kind: string, fileName: string, query: { format: 'xlsx' | 'pdf'; search?: string }, headers: string[], rows: (string | number | null)[][]) {
    const file = await tableFile({
      title: kind, kind, fileName, format: query.format, filter: query.search ?? '', columns: headers.map((header) => ({ header, kind: 'text' })), rows,
    });
    await this.db.write((tx) => audit(tx, 'export.create', stored('Xuất {kind} ({count} dòng)', { kind, count: file.count }), { after: { format: query.format, count: file.count } }));
    return asDownload(file);
  }

  /** The account about to be changed. */
  private async find(tx: Db, id: string) {
    const user = found(await tx.user.findUnique({ where: { id }, include: { ...withRoles, studentProfile: true, lecturerProfile: true, mentorProfile: true } }));
    protectAdmins(user.roles.map((row) => row.role));
    return user;
  }

  /** Sets a random password that must be changed at the next sign-in, and ends every open session. */
  private async issuePassword(id: string, action: string, check: (user: { username: string; status: string }) => StoredText) {
    const temporaryPassword = randomPassword();
    const passwordHash = await hashPassword(temporaryPassword);
    await this.db.write(async (tx) => {
      const user = await this.find(tx, id);
      const text = check(user);
      const { count } = await tx.user.updateMany({
        where: { id, status: user.status }, data: { status: 'ACTIVE', passwordHash, mustChangePassword: true, failedLoginCount: 0, lockedUntil: null },
      });
      if (count === 0) stateChanged();
      await this.auth.revoke(tx, { userId: id });
      await audit(tx, action, text, { entityId: id });
    });
    return { temporaryPassword };
  }
}
