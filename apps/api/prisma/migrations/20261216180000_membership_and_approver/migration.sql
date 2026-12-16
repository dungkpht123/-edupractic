-- A student can belong to several groups over time. The open stay is the current group.
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE "group_memberships" (
    "id" UUID NOT NULL,
    "enrollment_id" UUID NOT NULL,
    "group_id" UUID NOT NULL,
    "joined_at" TIMESTAMPTZ(3) NOT NULL,
    "left_at" TIMESTAMPTZ(3),
    CONSTRAINT "group_memberships_pkey" PRIMARY KEY ("id")
);

INSERT INTO "group_memberships" ("id", "enrollment_id", "group_id", "joined_at")
SELECT gen_random_uuid(), "id", "group_id", COALESCE("grouped_at", "created_at")
FROM "enrollments"
WHERE "group_id" IS NOT NULL;

CREATE INDEX "group_memberships_group_id_joined_at_idx" ON "group_memberships"("group_id", "joined_at");
CREATE INDEX "group_memberships_enrollment_id_joined_at_idx" ON "group_memberships"("enrollment_id", "joined_at");
CREATE UNIQUE INDEX "group_memberships_one_open" ON "group_memberships"("enrollment_id") WHERE "left_at" IS NULL;

ALTER TABLE "group_memberships"
  ADD CONSTRAINT "group_memberships_enrollment_id_fkey" FOREIGN KEY ("enrollment_id") REFERENCES "enrollments"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "group_memberships_group_id_fkey" FOREIGN KEY ("group_id") REFERENCES "internship_groups"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Separation of duties. Existing self-approvals are left untouched so the history stays as it was written.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM "internship_plans"
    WHERE "approved_by_id" IS NOT NULL AND "approved_by_id" = "submitted_by_id"
  ) THEN
    ALTER TABLE "internship_plans"
      ADD CONSTRAINT "plans_approver_is_not_submitter"
      CHECK ("approved_by_id" IS NULL OR "approved_by_id" <> "submitted_by_id");
  ELSE
    RAISE NOTICE 'plans_approver_is_not_submitter was not added: self-approved plans already exist and were kept.';
  END IF;
END $$;
