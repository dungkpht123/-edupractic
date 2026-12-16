import { context } from './context.ts';
import { en } from './en.ts';

// Vietnamese is the source text and also the key, like in the web app. A text without an English entry does not compile.
export type Message = keyof typeof en;
type ParamsOf<T extends string> = T extends `${string}{${infer Name}}${infer Rest}` ? Name | ParamsOf<Rest> : never;
/** A text without parameters. */
export type Label = { [K in Message]: [ParamsOf<K>] extends [never] ? K : never }[Message];
type Params = Record<string, string | number>;
type Args<K extends Message> = [ParamsOf<K>] extends [never] ? [] : [params: Record<ParamsOf<K>, string | number>];

/** Fills {name}. English entries may also choose a plural form: {count|student|students}. */
function fill(text: string, params: Params = {}): string {
  return text.replace(/\{(\w+)(?:\|([^|}]*)\|([^}]*))?\}/g, (_, name: string, one?: string, many?: string) =>
    one === undefined ? String(params[name] ?? '') : Number(params[name]) === 1 ? one : many!);
}
const translated = (key: string) => (context().lang === 'en' ? ((en as Record<string, string>)[key] ?? key) : key);

/** Uses the language of the request, taken from Accept-Language. */
export const t = <K extends Message>(message: K, ...[params]: Args<K>): string => fill(translated(message), params);

/** A text kept as template and parameters, so a stored record can be read in either language. */
export interface StoredText { key: Message; params: Params }
export const stored = <K extends Message>(message: K, ...[params]: Args<K>): StoredText => ({ key: message, params: params ?? {} });
/** Records without params were typed by a person and are shown as they are. */
export const render = (template: string, params: unknown): string => (params ? fill(translated(template), params as Params) : template);

/** Templates whose text in the current language contains the needle. Lets a search find translated records. */
export function templatesMatching(needle: string, normalize: (text: string) => string): string[] {
  return Object.keys(en).filter((key) => normalize(translated(key)).includes(needle));
}
