-- When the student joined the current group, so earlier activities keep the people they had.
ALTER TABLE "enrollments" ADD COLUMN "grouped_at" TIMESTAMPTZ(3);
UPDATE "enrollments" SET "grouped_at" = "created_at" WHERE "group_id" IS NOT NULL;
ALTER TABLE "enrollments" ADD CONSTRAINT "enrollments_grouped_at_matches_group" CHECK (("group_id" IS NULL) = ("grouped_at" IS NULL));
