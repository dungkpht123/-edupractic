/** The scores and the comment of one form, as typed or as saved. */
export interface Sheet { scores: Record<string, number | ''>; comment: string; version: string | null }
/** A form being filled in, beside what the server last had. `clashes` are fields that someone else saved while they were changed here. */
export interface Draft { typed: Sheet; saved: Sheet; clashes: string[] }

/** The comment as a field, next to the ids of the criteria. */
export const COMMENT = 'comment';

export const toSheet = (scores: [id: string, score: number | null | undefined][], { comment, version }: { comment: string | null; version: string | null }): Sheet =>
  ({ scores: Object.fromEntries(scores.map(([id, score]) => [id, score ?? ''])), comment: comment ?? '', version });
export const copySheet = (sheet: Sheet): Sheet => ({ ...sheet, scores: { ...sheet.scores } });
export const startDraft = (latest: Sheet): Draft => ({ typed: copySheet(latest), saved: latest, clashes: [] });

export const valueOf = (sheet: Sheet, field: string) => (field === COMMENT ? sheet.comment : sheet.scores[field] ?? '');
const setValue = (sheet: Sheet, field: string, value: string | number) => {
  if (field === COMMENT) sheet.comment = String(value);
  else sheet.scores[field] = value as number | '';
};
const differs = ({ typed, saved }: Draft, field: string) => valueOf(typed, field) !== valueOf(saved, field);

export const isDirty = (draft: Draft) => [...Object.keys(draft.saved.scores), COMMENT].some((field) => differs(draft, field));
/** Fields where the user still has to choose. Until then the form is not saved, because that would silently replace the other value. */
export const openClashes = (draft: Draft) => draft.clashes.filter((field) => differs(draft, field));

/** Takes over what was saved elsewhere, field by field. A field that was changed on both sides keeps what is typed and becomes a clash. */
export function refreshDraft(draft: Draft, latest: Sheet): Draft {
  // An answer that was on its way while a newer version was saved here.
  if (draft.saved.version && (latest.version ?? '') < draft.saved.version) return draft;
  const typed = copySheet(latest);
  const clashes: string[] = [];
  for (const field of [...Object.keys(latest.scores), COMMENT]) {
    if (!differs(draft, field)) continue;
    const [mine, theirs] = [valueOf(draft.typed, field), valueOf(latest, field)];
    setValue(typed, field, mine);
    if (mine !== theirs && (theirs !== valueOf(draft.saved, field) || draft.clashes.includes(field))) clashes.push(field);
  }
  return { typed, saved: latest, clashes };
}

/** The user's choice for a clash: the value saved elsewhere, or the one typed here. */
export function settle(draft: Draft, field: string, takeTheirs: boolean) {
  if (takeTheirs) setValue(draft.typed, field, valueOf(draft.saved, field));
  draft.clashes = draft.clashes.filter((one) => one !== field);
}
