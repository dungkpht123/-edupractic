import type { Paged } from '@edupractic/contract';
import { Prisma } from '../generated/prisma/client.ts';
import type { ListQuery } from './dto.ts';

/** Lower case, without accents: "Nguyễn Đức" becomes "nguyen duc". */
export const normalize = (value: string) =>
  value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').toLowerCase();

export const skipTake = ({ page, pageSize }: ListQuery) => ({ skip: (page - 1) * pageSize, take: pageSize });
export const paged = <T>(query: ListQuery, data: T[], total: number): Paged<T> => ({ data, meta: { page: query.page, pageSize: query.pageSize, total } });

const idOf = (row: object) => {
  const record = row as Record<string, unknown>;
  return String(record.id ?? record.enrollmentId ?? '');
};
const compare = (a: unknown, b: unknown) => {
  if (a == null && b == null) return 0;
  if (a == null) return 1;
  if (b == null) return -1;
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  return String(a).localeCompare(String(b), 'vi', { numeric: true, sensitivity: 'base' });
};

/** Stable sort. A missing value sorts last. Equal values keep a unique id order. */
export function sortRows<T extends object>(query: { sort?: string; dir?: string }, rows: T[]): T[] {
  if (!query.sort) return rows;
  const dir = query.dir === 'desc' ? -1 : 1;
  const key = query.sort;
  return [...rows].sort((a, b) => dir * compare((a as Record<string, unknown>)[key], (b as Record<string, unknown>)[key]) || idOf(a).localeCompare(idOf(b)));
}

/** Every row the search matches, before the page is cut. */
export function matching<T extends object>(query: ListQuery, rows: T[], searchable: (row: T) => (string | null)[]): T[] {
  const needle = normalize(query.search ?? '');
  const found = needle ? rows.filter((row) => normalize(searchable(row).filter(Boolean).join(' ')).includes(needle)) : rows;
  return sortRows(query, found);
}

/**
 * Searches and cuts one page in memory. For lists that one plan or a small catalog limits to a few thousand rows.
 * Accounts, students and the audit log grow without such a limit and are searched by the database.
 */
export function page<T extends object>(query: ListQuery, rows: T[], searchable: (row: T) => (string | null)[]): Paged<T> {
  const matches = matching(query, rows, searchable);
  const { skip, take } = skipTake(query);
  return paged(query, matches.slice(skip, skip + take), matches.length);
}

export function countBy<T>(rows: T[], keyOf: (row: T) => string): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const row of rows) counts[keyOf(row)] = (counts[keyOf(row)] ?? 0) + 1;
  return counts;
}

/** all = the filtered rows, page = the current page, selected = the chosen ids. `exclude` removes rows from all. */
export function pickRows<T>(query: { scope?: string; page: number; pageSize: number; ids?: string[]; exclude?: string[] }, rows: T[], rowId: (row: T) => string): T[] {
  if (query.scope === 'page') {
    const { skip, take } = skipTake(query);
    return rows.slice(skip, skip + take);
  }
  if (query.scope === 'selected') {
    const ids = new Set(query.ids ?? []);
    return rows.filter((row) => ids.has(rowId(row)));
  }
  const exclude = new Set(query.exclude ?? []);
  return exclude.size ? rows.filter((row) => !exclude.has(rowId(row))) : rows;
}

/** SQL condition: the columns together contain the search text, ignoring case and accents. */
export function contains(search: string, ...columns: string[]): Prisma.Sql {
  const pattern = `%${normalize(search).replace(/[\\%_]/g, '\\$&')}%`;
  return Prisma.sql`unaccent(lower(concat_ws(' ', ${Prisma.raw(columns.join(', '))}))) LIKE ${pattern}`;
}
