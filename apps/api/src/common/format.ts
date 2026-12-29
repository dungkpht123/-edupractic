import { context } from './context.ts';

// English uses en-GB, so dates stay day first in both languages.
const locale = () => (context().lang === 'en' ? 'en-GB' : 'vi-VN');
const timeZone = 'Asia/Ho_Chi_Minh';
const isoDay = new Intl.DateTimeFormat('sv-SE', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone });

export const formatDate = (value: Date) => value.toLocaleDateString(locale(), { day: '2-digit', month: '2-digit', year: 'numeric', timeZone });
const formatTime = (value: Date) => value.toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit', hour12: false, timeZone });
export const formatDateTime = (value: Date) => `${formatTime(value)} ${formatDate(value)}`;
export const formatTimeRange = (from: Date, to: Date) =>
  formatDate(from) === formatDate(to)
    ? `${formatTime(from)} – ${formatTime(to)}, ${formatDate(from)}`
    : `${formatTime(from)} ${formatDate(from)} – ${formatTime(to)} ${formatDate(to)}`;
export const formatNumber = (value: number) => value.toLocaleString(locale());
export const formatScore = (value: number) => value.toLocaleString(locale(), { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const formatPercent = (done: number, total: number) => (total === 0 ? '—' : `${Math.round((done / total) * 100)}%`);

/** Calendar day in Vietnam, as YYYY-MM-DD. */
export const dayOf = (value: Date) => isoDay.format(value);
/** A DATE column holds midnight UTC. */
export const toDay = (value: Date) => value.toISOString().slice(0, 10);
export const toDayOrNull = (value: Date | null) => (value ? toDay(value) : null);
export const fromDay = (value: string) => new Date(`${value}T00:00:00Z`);
/** Today in Vietnam, comparable with a DATE column. */
export const today = () => fromDay(dayOf(new Date()));

const DAY = 86_400_000;
/** The Monday of the week that holds this DATE. */
export const mondayOf = (day: Date) => new Date(day.getTime() - ((day.getUTCDay() + 6) % 7) * DAY);
export const sundayOf = (day: Date) => new Date(mondayOf(day).getTime() + 6 * DAY);
/** Week 1 is the calendar week in which the placement starts. */
export const weekNumber = (planStart: Date, weekStart: Date) => Math.round((weekStart.getTime() - mondayOf(planStart).getTime()) / (7 * DAY)) + 1;
/** 2 (21/12/2026 – 27/12/2026) */
export const formatWeek = (planStart: Date, weekStart: Date) => `${weekNumber(planStart, weekStart)} (${formatDate(weekStart)} – ${formatDate(sundayOf(weekStart))})`;

export const userCode = (seq: number) => `TK${String(seq).padStart(3, '0')}`;
export const activityCode = (seq: number) => `HD${String(seq).padStart(2, '0')}`;
export const notificationCode = (seq: number) => `TB${String(seq).padStart(3, '0')}`;
