-- One journal entry for each week in place of one for each day, with formatted text.
-- Entries of the same week become one. Every text is kept, with the day it was written for in front.
DROP INDEX "journal_entries_enrollment_id_day_key";

WITH "entries" AS (
  SELECT *, "day" - (EXTRACT(ISODOW FROM "day")::int - 1) AS "week",
    -- The least finished day decides about the whole week.
    array_position(ARRAY['NEEDS_REVISION', 'DRAFT', 'SUBMITTED', 'CONFIRMED']::"journal_status"[], "status") AS "rank"
  FROM "journal_entries"
), "weeks" AS (
  SELECT "enrollment_id", "week",
    (array_agg("id" ORDER BY "day"))[1] AS "id",
    string_agg(to_char("day", 'DD/MM/YYYY') || ': ' || "content", E'\n' ORDER BY "day") AS "content",
    string_agg(to_char("day", 'DD/MM/YYYY') || ': ' || "reflection", E'\n' ORDER BY "day") AS "reflection",
    (array_agg("status" ORDER BY "rank", "day" DESC))[1] AS "status",
    max("submitted_at") AS "submitted_at",
    (array_agg("reviewed_by_id" ORDER BY "rank", "day" DESC))[1] AS "reviewed_by_id",
    (array_agg("reviewed_at" ORDER BY "rank", "day" DESC))[1] AS "reviewed_at",
    string_agg(DISTINCT "review_comment", E'\n') AS "review_comment",
    -- Checked only when every day of the week was.
    CASE WHEN bool_and("checked_at" IS NOT NULL) THEN (array_agg("checked_by_id" ORDER BY "checked_at" DESC))[1] END AS "checked_by_id",
    CASE WHEN bool_and("checked_at" IS NOT NULL) THEN max("checked_at") END AS "checked_at",
    string_agg(DISTINCT "checked_comment", E'\n') AS "checked_comment"
  FROM "entries" GROUP BY "enrollment_id", "week"
), "merged" AS (
  DELETE FROM "journal_entries" WHERE "id" NOT IN (SELECT "id" FROM "weeks")
)
UPDATE "journal_entries" AS "entry"
SET "day" = "weeks"."week", "content" = "weeks"."content", "reflection" = "weeks"."reflection", "status" = "weeks"."status", "submitted_at" = "weeks"."submitted_at",
  "reviewed_by_id" = "weeks"."reviewed_by_id", "reviewed_at" = "weeks"."reviewed_at", "review_comment" = "weeks"."review_comment",
  "checked_by_id" = "weeks"."checked_by_id", "checked_at" = "weeks"."checked_at", "checked_comment" = "weeks"."checked_comment"
FROM "weeks" WHERE "entry"."id" = "weeks"."id";

-- The text becomes HTML with lists and pictures. Lists, search and exported files read the plain text beside it.
ALTER TABLE "journal_entries" ADD COLUMN "content_text" TEXT;
UPDATE "journal_entries" SET "content_text" = replace("content", E'\r', '');
UPDATE "journal_entries"
SET "content" = '<p>' || replace(replace(replace(replace("content_text", '&', '&amp;'), '<', '&lt;'), '>', '&gt;'), E'\n', '</p><p>') || '</p>';
ALTER TABLE "journal_entries" ALTER COLUMN "content_text" SET NOT NULL;

ALTER TABLE "journal_entries" RENAME COLUMN "day" TO "week_start";
CREATE UNIQUE INDEX "journal_entries_enrollment_id_week_start_key" ON "journal_entries"("enrollment_id", "week_start");
ALTER TABLE "journal_entries" ADD CONSTRAINT "journal_entries_week_starts_on_monday" CHECK (EXTRACT(ISODOW FROM "week_start") = 1);
