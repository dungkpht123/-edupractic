import { locale, t } from './i18n';

// English uses en-GB, so dates stay day first in both languages.
const timeZone = 'Asia/Ho_Chi_Minh';
const inputFormat = new Intl.DateTimeFormat('sv-SE', {
  year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', timeZone,
});

export const formatDate = (value: string | null | undefined) =>
  value ? new Date(value).toLocaleDateString(locale(), { day: '2-digit', month: '2-digit', year: 'numeric', timeZone }) : '—';
export const formatToday = () =>
  new Date().toLocaleDateString(locale(), { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric', timeZone });
export const formatTime = (value: string) => new Date(value).toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit', hour12: false, timeZone });
export const formatDateTime = (value: string | null | undefined) => (value ? `${formatTime(value)} ${formatDate(value)}` : '—');
export const formatDateRange = (from: string, to: string) => `${formatDate(from)} – ${formatDate(to)}`;
export const formatTimeRange = (from: string, to: string) =>
  formatDate(from) === formatDate(to)
    ? `${formatTime(from)} – ${formatTime(to)}, ${formatDate(from)}`
    : `${formatDateTime(from)} – ${formatDateTime(to)}`;
export const formatNumber = (value: number) => value.toLocaleString(locale());
export const formatScore = (value: number | null | undefined) =>
  value === null || value === undefined ? '—' : value.toLocaleString(locale(), { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const formatPercent = (done: number, total: number) => (total === 0 ? '—' : `${Math.round((done / total) * 100)}%`);
export const formatSize = (bytes: number) =>
  bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${formatNumber(Math.round((bytes / 1024 / 1024) * 10) / 10)} MB`;

const DAY = 86_400_000;
const shiftDay = (day: string, by: number) => new Date(Date.parse(day) + by * DAY).toISOString().slice(0, 10);
const mondayOf = (day: string) => shiftDay(day, -((new Date(day).getUTCDay() + 6) % 7));
export const sundayOf = (monday: string) => shiftDay(monday, 6);
/** Tuần 2 (21/12/2026 – 27/12/2026) */
export const formatWeek = ({ week, weekStart }: { week: number; weekStart: string }) =>
  `${t('Tuần {week}', { week })} (${formatDateRange(weekStart, sundayOf(weekStart))})`;
/** Calendar weeks from one day to another, newest first. Week 1 holds the first day. */
export function weeksBetween(from: string, to: string) {
  const weeks: { week: number; weekStart: string }[] = [];
  for (let weekStart = mondayOf(from); weekStart <= to; weekStart = shiftDay(weekStart, 7)) weeks.unshift({ week: weeks.length + 1, weekStart });
  return weeks;
}

/** <input type="datetime-local"> has no zone, so it is always read as Vietnam time. */
export const toDateTimeInput = (iso: string) => inputFormat.format(new Date(iso)).replace(' ', 'T');
export const fromDateTimeInput = (value: string) => new Date(`${value}:00+07:00`).toISOString();
/** Calendar day in Vietnam, as YYYY-MM-DD. */
export const dayOf = (value: string | Date) => inputFormat.format(new Date(value)).slice(0, 10);
