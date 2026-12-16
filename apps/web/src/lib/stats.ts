import { CircleCheck, CircleX, ClipboardList, Clock } from '@lucide/vue';
import type { Component } from 'vue';
import { t, type Label } from './i18n';

/** One figure of the summary card. green: the whole, or what is done. orange: waits for someone. red: missing. */
export interface Stat { label: string; value: string | number; icon: Component; tone: 'green' | 'orange' | 'red'; note?: string }

const stat = (icon: Component, tone: Stat['tone']) => (label: Label, value: string | number, note?: string | false): Stat => ({ label: t(label), value, icon, tone, note: note || undefined });
export const total = stat(ClipboardList, 'green');
export const done = stat(CircleCheck, 'green');
export const waiting = stat(Clock, 'orange');
export const missing = stat(CircleX, 'red');

export const sumOf = (counts: Record<string, number>) => Object.values(counts).reduce((sum, count) => sum + count, 0);
