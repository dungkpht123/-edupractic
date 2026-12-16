import { ref, watchEffect } from 'vue';
import { en } from './en';

// Vietnamese is the source text and also the key. A text without an English entry does not compile.
export type Lang = 'vi' | 'en';
export type Message = keyof typeof en;
type ParamsOf<T extends string> = T extends `${string}{${infer Name}}${infer Rest}` ? Name | ParamsOf<Rest> : never;
/** A text without parameters. Used where the text is declared in one place and translated in another. */
export type Label = { [K in Message]: [ParamsOf<K>] extends [never] ? K : never }[Message];
type Args<K extends Message> = [ParamsOf<K>] extends [never] ? [] : [params: Record<ParamsOf<K>, string | number>];

const KEY = 'edupractic.lang';
export const lang = ref<Lang>(localStorage.getItem(KEY) === 'en' ? 'en' : 'vi');
watchEffect(() => {
  localStorage.setItem(KEY, lang.value);
  document.documentElement.lang = lang.value;
});
export const locale = () => (lang.value === 'en' ? 'en-GB' : 'vi-VN');

/** Fills {name}. English entries may also choose a plural form: {count|student|students}. */
function fill(text: string, params: Record<string, string | number> = {}): string {
  return text.replace(/\{(\w+)(?:\|([^|}]*)\|([^}]*))?\}/g, (_, name: string, one?: string, many?: string) =>
    one === undefined ? String(params[name]) : Number(params[name]) === 1 ? one : many!);
}
/** Reads `lang`, so anything rendered from it changes with the language. */
export function t<K extends Message>(message: K, ...[params]: Args<K>): string {
  return fill(lang.value === 'en' ? en[message] : message, params);
}
