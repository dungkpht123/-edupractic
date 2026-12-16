import { Injectable } from '@nestjs/common';
import type { PermissionMatrix } from '@edupractic/contract';
import { context } from '../../common/context.ts';
import { rule } from '../../common/errors.ts';
import { t } from '../../common/i18n.ts';
import { PrismaService } from '../../db/prisma.service.ts';
import type { Role } from '../../generated/prisma/enums.ts';
import { allowsByDefault, editableRoles, permissions } from './permissions.ts';

interface GrantInput { role: Role; code: string }

/** The editable copy of the permission matrix. An empty table means the built-in defaults. */
@Injectable()
export class GrantsService {
  private cached: Map<Role, Set<string>> | null = null;
  private filled = false;

  constructor(private readonly db: PrismaService) {}

  async allows(role: Role, code: string): Promise<boolean> {
    const table = await this.table();
    if (!this.filled) return allowsByDefault(role, code);
    return table.get(role)?.has(code) ?? false;
  }

  async mine(): Promise<{ codes: string[] }> {
    const role = context().role ?? rule(t('Vui lòng chọn vai trò đang dùng.'));
    if (role === 'SUPER_ADMIN') return { codes: permissions.map((item) => item.code) };
    const table = await this.table();
    const codes = this.filled ? [...(table.get(role) ?? [])] : permissions.filter((item) => item.roles.includes(role)).map((item) => item.code);
    return { codes };
  }

  async matrix(): Promise<PermissionMatrix> {
    const table = await this.table();
    const grants = this.filled
      ? [...table.entries()].flatMap(([role, codes]) => [...codes].map((code) => ({ role, code })))
      : permissions.flatMap((item) => item.roles.map((role) => ({ role, code: item.code })));
    return {
      roles: editableRoles,
      permissions: permissions.map((item) => ({ code: item.code, group: t(item.group), label: t(item.label) })),
      grants,
    };
  }

  async replace(grants: GrantInput[]) {
    const known = new Set(permissions.map((item) => item.code));
    const rows = grants.filter((grant, index) => grants.findIndex((other) => other.role === grant.role && other.code === grant.code) === index);
    if (rows.some((grant) => !editableRoles.includes(grant.role) || !known.has(grant.code))) rule(t('Dữ liệu gửi lên không hợp lệ.'));
    await this.db.write(async (tx) => {
      await tx.rolePermission.deleteMany();
      if (rows.length) await tx.rolePermission.createMany({ data: rows });
    });
    this.cached = null;
  }

  private async table() {
    if (this.cached) return this.cached;
    const rows = await this.db.rolePermission.findMany();
    this.filled = rows.length > 0;
    const table = new Map<Role, Set<string>>();
    for (const row of rows) {
      const held = table.get(row.role) ?? new Set<string>();
      held.add(row.code);
      table.set(row.role, held);
    }
    this.cached = table;
    return table;
  }
}
