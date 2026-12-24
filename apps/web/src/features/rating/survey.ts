import type { SiteCriterion, SiteRatingSummary } from '@/api/types';
import { locale, type Label } from '@/lib/i18n';

/** The rating survey, shared by the form and the charts. */
export const agree: Label[] = ['Rất không đồng ý', 'Không đồng ý', 'Trung lập', 'Đồng ý', 'Hoàn toàn đồng ý'];
export const starLabels: Label[] = ['Rất không hài lòng', 'Không hài lòng', 'Bình thường', 'Hài lòng', 'Rất hài lòng'];
export const siteCriteria: SiteCriterion[] = ['LOOK', 'LAYOUT', 'EASE', 'FIT', 'CLEAR', 'FLOW', 'SPEED', 'STABLE', 'ACCURATE', 'TIME', 'EFFECT', 'REUSE'];
export const criterionLabel: Record<SiteCriterion, Label> = {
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
export const groups: { title: Label; criteria: SiteCriterion[] }[] = [
  { title: 'Giao diện và trải nghiệm', criteria: ['LOOK', 'LAYOUT', 'EASE'] },
  { title: 'Chức năng và nghiệp vụ', criteria: ['FIT', 'CLEAR', 'FLOW'] },
  { title: 'Hiệu năng hệ thống', criteria: ['SPEED', 'STABLE', 'ACCURATE'] },
  { title: 'Hiệu quả sử dụng', criteria: ['TIME', 'EFFECT', 'REUSE'] },
];

/** Scores of every criterion group: how many of each star, and their average with one decimal. */
export const groupScoresOf = (summary: SiteRatingSummary | undefined) => groups.map((group) => {
  const rows = summary?.criteria.filter((row) => group.criteria.includes(row.criterion)) ?? [];
  const stars = [0, 1, 2, 3, 4].map((index) => rows.reduce((sum, row) => sum + row.stars[index]!, 0));
  const total = stars.reduce((sum, count) => sum + count, 0);
  const points = stars.reduce((sum, count, index) => sum + count * (index + 1), 0);
  return { title: group.title, criteria: group.criteria, stars, total, average: total ? Math.round((points / total) * 10) / 10 : null };
});

/** One decimal, so the shares of a chart add up to 100%. */
export const formatShare = (count: number, total: number) =>
  (total ? `${((count / total) * 100).toLocaleString(locale(), { maximumFractionDigits: 1 })}%` : '—');

/** Always one decimal, so 3 reads as 3.0 next to 2.9. */
export const formatAverage = (value: number | null) =>
  (value === null ? '—' : value.toLocaleString(locale(), { minimumFractionDigits: 1, maximumFractionDigits: 1 }));
