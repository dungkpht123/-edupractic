import { Injectable } from '@nestjs/common';
import type {
  SiteCriterion, SiteCriterionScore, SiteRating, SiteRatingList, SiteRatingRow, SiteRatingSummary,
} from '@edupractic/contract';
import { context, currentUser } from '../../common/context.ts';
import { timeCell } from '../../common/cells.ts';
import { fail, rule } from '../../common/errors.ts';
import { dayOf, toDay } from '../../common/format.ts';
import { stored, t } from '../../common/i18n.ts';
import { roleLabel } from '../../common/labels.ts';
import { matching, paged, skipTake } from '../../common/list.ts';
import { deliver } from '../../common/table-file.ts';
import { notify } from '../../db/log.ts';
import { PrismaService } from '../../db/prisma.service.ts';
import type { SiteRating as Stored } from '../../generated/prisma/client.ts';
import type { SiteRatingDto, SiteRatingsExportQuery, SiteRatingsQuery } from './ratings.dto.ts';

const siteCriteria: SiteCriterion[] = ['LOOK', 'LAYOUT', 'EASE', 'FIT', 'CLEAR', 'FLOW', 'SPEED', 'STABLE', 'ACCURATE', 'TIME', 'EFFECT', 'REUSE'];
const criterionHeader: Record<SiteCriterion, string> = {
  LOOK: 'Giao diện đẹp, trực quan và khoa học',
  LAYOUT: 'Các chức năng được bố trí hợp lý',
  EASE: 'Hệ thống dễ sử dụng',
  FIT: 'Các chức năng đáp ứng nhu cầu kiến tập',
  CLEAR: 'Thông tin được trình bày rõ ràng, đầy đủ',
  FLOW: 'Quy trình thực hiện nghiệp vụ thuận tiện',
  SPEED: 'Tốc độ tải trang và xử lý nhanh',
  STABLE: 'Hệ thống hoạt động ổn định',
  ACCURATE: 'Thông tin hiển thị chính xác',
  TIME: 'Hệ thống giúp tiết kiệm thời gian',
  EFFECT: 'Hệ thống nâng cao hiệu quả kiến tập',
  REUSE: 'Mong muốn tiếp tục sử dụng hệ thống',
};
type Loaded = Stored & { scores: { criterion: string; stars: number }[]; user?: { fullName: string; username: string } };

const order = new Map(siteCriteria.map((criterion, index) => [criterion, index]));
const scoresOf = (rows: { criterion: string; stars: number }[]): SiteCriterionScore[] =>
  rows
    .filter((row): row is SiteCriterionScore => order.has(row.criterion as SiteCriterion))
    .sort((a, b) => order.get(a.criterion)! - order.get(b.criterion)!);

const averageOf = (scores: { stars: number }[]) =>
  scores.length ? Math.round((scores.reduce((sum, row) => sum + row.stars, 0) / scores.length) * 10) / 10 : 0;

const shown = (row: Loaded): SiteRating => {
  const scores = scoresOf(row.scores);
  return { stars: row.stars, average: averageOf(scores), scores, comment: row.comment, role: row.role, updatedAt: row.updatedAt.toISOString() };
};

@Injectable()
export class RatingsService {
  constructor(private readonly db: PrismaService) {}

  async mine(): Promise<{ rating: SiteRating | null }> {
    const row = await this.db.siteRating.findUnique({ where: { userId: currentUser().id }, include: { scores: true } });
    return { rating: row ? shown(row) : null };
  }

  /** One rating per account. The comment is optional. The role is the one in use. */
  async save(dto: SiteRatingDto): Promise<SiteRating> {
    const role = context().role ?? rule('Vui lòng chọn vai trò đang dùng.');
    const scores = scoresOf(dto.scores);
    if (scores.length !== siteCriteria.length || new Set(scores.map((row) => row.criterion)).size !== siteCriteria.length) {
      rule('Vui lòng chấm đủ các tiêu chí.');
    }
    const comment = dto.comment;
    const userId = currentUser().id;

    return this.db.write(async (tx) => {
      // Inserts nothing when the account has already rated, also when two requests arrive together.
      const { count: created } = await tx.siteRating.createMany({ data: [{ userId, role, stars: dto.stars, comment }], skipDuplicates: true });
      const row = await tx.siteRating.update({ where: { userId }, data: { role, stars: dto.stars, comment } });
      await tx.siteRatingScore.deleteMany({ where: { ratingId: row.id } });
      await tx.siteRatingScore.createMany({ data: scores.map((score) => ({ ratingId: row.id, criterion: score.criterion, stars: score.stars })) });
      // Only the first rating is news. A later edit does not notify again.
      if (created === 0) return shown({ ...row, scores });
      const chiefs = await tx.userRole.findMany({
        where: { role: 'SUPER_ADMIN', userId: { not: userId }, user: { status: 'ACTIVE' } },
        select: { userId: true },
      });
      await notify(
        tx, chiefs.map((chief) => chief.userId),
        stored('Có đánh giá & góp ý mới'),
        stored('{name} đã gửi đánh giá {stars} sao.', { name: currentUser().fullName, stars: dto.stars }),
      );
      return shown({ ...row, scores });
    });
  }

  async list(query: SiteRatingsQuery): Promise<SiteRatingList> {
    onlyAdmins();
    const listed = matching(query, await this.matched(query), (row) => [row.fullName, row.username, row.comment]);
    const { skip, take } = skipTake(query);
    const everyone = { roles: { none: { role: 'SUPER_ADMIN' } } } as const;
    const [rated, total, holders, raters] = await Promise.all([
      this.db.siteRating.count({ where: { user: everyone } }),
      this.db.user.count({ where: everyone }),
      this.db.userRole.groupBy({ by: ['role'], where: { user: everyone }, _count: true }),
      this.db.userRole.groupBy({ by: ['role'], where: { user: { ...everyone, siteRating: { isNot: null } } }, _count: true }),
    ]);
    const roles = holders.map((row) => ({ role: row.role, rated: raters.find((sent) => sent.role === row.role)?._count ?? 0, total: row._count }));
    return { ...paged(query, listed.slice(skip, skip + take), listed.length), summary: summaryOf(listed), participation: { rated, total, roles } };
  }

  async exportRatings(query: SiteRatingsExportQuery) {
    onlyAdmins();
    const listed = matching(query, await this.matched(query), (row) => [row.fullName, row.username, row.comment]);
    const filter = [
      query.role ? roleLabel(query.role) : '',
      query.from ? toDay(query.from) : '',
      query.to ? toDay(query.to) : '',
      query.search ?? '',
    ].filter(Boolean).join(' · ');
    return deliver(this.db, {
      title: 'Đánh giá & góp ý',
      kind: 'Đánh giá & góp ý',
      fileName: 'Danh-gia-gop-y',
      format: 'xlsx',
      filter,
      columns: [
        { header: 'Người gửi' }, { header: 'Tài khoản' }, { header: 'Vai trò' }, { header: 'Hài lòng chung', kind: 'int' },
        ...siteCriteria.map((criterion) => ({ header: criterionHeader[criterion], kind: 'int' as const })),
        { header: 'Góp ý' }, { header: 'Thời điểm' },
      ],
      rows: listed.map((row) => [
        row.fullName, row.username, roleLabel(row.role), row.stars,
        ...siteCriteria.map((criterion) => row.scores.find((score) => score.criterion === criterion)?.stars ?? null),
        row.comment, timeCell(row.updatedAt),
      ]),
    });
  }

  private async matched(query: SiteRatingsQuery): Promise<SiteRatingRow[]> {
    const rows = await this.db.siteRating.findMany({
      include: { user: { select: { fullName: true, username: true } }, scores: true },
      orderBy: { updatedAt: 'desc' },
    });
    return rows
      .filter((row) => {
        if (query.role && row.role !== query.role) return false;
        const day = dayOf(row.updatedAt);
        if (query.from && day < toDay(query.from)) return false;
        if (query.to && day > toDay(query.to)) return false;
        return true;
      })
      .map((row) => ({ id: row.id, fullName: row.user.fullName, username: row.user.username, ...shown(row) }));
  }
}

/** Rating results stay with the administrator and the super administrator, even if the matrix is edited. */
function onlyAdmins() {
  const role = context().role;
  if (role !== 'ADMIN' && role !== 'SUPER_ADMIN') fail(403, 'FORBIDDEN', t('Bạn không có quyền thực hiện thao tác này.'));
}

function summaryOf(rows: SiteRating[]): SiteRatingSummary {
  const stars: SiteRatingSummary['stars'] = [0, 0, 0, 0, 0];
  const roles = new Map<SiteRating['role'], SiteRating[]>();
  let sum = 0;
  let happy = 0;
  for (const row of rows) {
    stars[row.stars - 1]! += 1;
    sum += row.stars;
    if (row.stars >= 4) happy += 1;
    roles.set(row.role, [...(roles.get(row.role) ?? []), row]);
  }
  return {
    count: rows.length,
    average: rows.length ? Math.round((sum / rows.length) * 10) / 10 : null,
    satisfaction: rows.length ? Math.round((happy / rows.length) * 100) : null,
    comments: rows.filter((row) => row.comment).length,
    stars,
    roles: [...roles].map(([role, sent]) => ({ role, count: sent.length, average: averageOf(sent) })),
    criteria: siteCriteria.map((criterion) => {
      const values = rows.map((row) => row.scores.find((score) => score.criterion === criterion)?.stars).filter((stars): stars is number => stars != null);
      const given: SiteRatingSummary['stars'] = [0, 0, 0, 0, 0];
      for (const value of values) given[value - 1]! += 1;
      return { criterion, average: values.length ? averageOf(values.map((value) => ({ stars: value }))) : null, stars: given };
    }),
  };
}
