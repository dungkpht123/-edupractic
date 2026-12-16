-- Daily journal, two-way messages, documents and forms, leader directives, self check-in and grade proposals.
-- Also the catalog fields that reports compare by: cohort, faculty and semester. They are nullable, so existing rows stay valid.

CREATE TYPE "journal_status" AS ENUM ('DRAFT', 'SUBMITTED', 'NEEDS_REVISION', 'CONFIRMED');

CREATE TYPE "document_category" AS ENUM ('EVALUATION_FORM', 'JOURNAL_FORM', 'REPORT_FORM', 'OTHER_FORM', 'GUIDE');

CREATE TYPE "directive_kind" AS ENUM ('GUIDANCE', 'ADJUSTMENT');

ALTER TABLE "majors" ADD COLUMN     "faculty" VARCHAR(150);

ALTER TABLE "student_classes" ADD COLUMN     "cohort" VARCHAR(20);

ALTER TABLE "internship_plans" ADD COLUMN     "semester" INTEGER;

CREATE TABLE "check_ins" (
    "activity_id" UUID NOT NULL,
    "enrollment_id" UUID NOT NULL,
    "checked_in_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "check_ins_pkey" PRIMARY KEY ("activity_id","enrollment_id")
);

CREATE TABLE "journal_entries" (
    "id" UUID NOT NULL,
    "enrollment_id" UUID NOT NULL,
    "day" DATE NOT NULL,
    "content" TEXT NOT NULL,
    "reflection" TEXT,
    "status" "journal_status" NOT NULL DEFAULT 'DRAFT',
    "submitted_at" TIMESTAMPTZ(3),
    "reviewed_by_id" UUID,
    "reviewed_at" TIMESTAMPTZ(3),
    "review_comment" TEXT,
    "checked_by_id" UUID,
    "checked_at" TIMESTAMPTZ(3),
    "checked_comment" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "journal_entries_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "documents" (
    "id" UUID NOT NULL,
    "plan_id" UUID NOT NULL,
    "group_id" UUID,
    "requirement_id" UUID,
    "category" "document_category" NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "description" TEXT,
    "storage_key" VARCHAR(200) NOT NULL,
    "original_name" VARCHAR(255) NOT NULL,
    "mime_type" VARCHAR(100) NOT NULL,
    "size_bytes" INTEGER NOT NULL,
    "sha256" CHAR(64) NOT NULL,
    "uploaded_by_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "documents_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "messages" (
    "id" UUID NOT NULL,
    "enrollment_id" UUID,
    "group_id" UUID,
    "author_id" UUID NOT NULL,
    "author_role" "role" NOT NULL,
    "content" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "messages_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "message_reads" (
    "user_id" UUID NOT NULL,
    "thread_id" UUID NOT NULL,
    "read_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "message_reads_pkey" PRIMARY KEY ("user_id","thread_id")
);

CREATE TABLE "plan_directives" (
    "id" UUID NOT NULL,
    "plan_id" UUID NOT NULL,
    "kind" "directive_kind" NOT NULL,
    "content" TEXT NOT NULL,
    "author_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "answer" TEXT,
    "answered_by_id" UUID,
    "answered_at" TIMESTAMPTZ(3),

    CONSTRAINT "plan_directives_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "grade_proposals" (
    "enrollment_id" UUID NOT NULL,
    "plan_id" UUID NOT NULL,
    "grade_level_id" UUID NOT NULL,
    "note" TEXT NOT NULL,
    "proposed_by_id" UUID NOT NULL,
    "proposed_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "grade_proposals_pkey" PRIMARY KEY ("enrollment_id")
);

CREATE INDEX "check_ins_enrollment_id_idx" ON "check_ins"("enrollment_id");

CREATE UNIQUE INDEX "journal_entries_enrollment_id_day_key" ON "journal_entries"("enrollment_id", "day");

CREATE UNIQUE INDEX "documents_storage_key_key" ON "documents"("storage_key");

CREATE INDEX "documents_plan_id_group_id_idx" ON "documents"("plan_id", "group_id");

CREATE INDEX "documents_requirement_id_idx" ON "documents"("requirement_id");

CREATE INDEX "messages_enrollment_id_created_at_idx" ON "messages"("enrollment_id", "created_at");

CREATE INDEX "messages_group_id_created_at_idx" ON "messages"("group_id", "created_at");

CREATE INDEX "plan_directives_plan_id_created_at_idx" ON "plan_directives"("plan_id", "created_at");

CREATE INDEX "grade_proposals_grade_level_id_idx" ON "grade_proposals"("grade_level_id");

CREATE UNIQUE INDEX "grade_proposals_enrollment_id_plan_id_key" ON "grade_proposals"("enrollment_id", "plan_id");

ALTER TABLE "check_ins" ADD CONSTRAINT "check_ins_activity_id_fkey" FOREIGN KEY ("activity_id") REFERENCES "activities"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "check_ins" ADD CONSTRAINT "check_ins_enrollment_id_fkey" FOREIGN KEY ("enrollment_id") REFERENCES "enrollments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "journal_entries" ADD CONSTRAINT "journal_entries_enrollment_id_fkey" FOREIGN KEY ("enrollment_id") REFERENCES "enrollments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "journal_entries" ADD CONSTRAINT "journal_entries_reviewed_by_id_fkey" FOREIGN KEY ("reviewed_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "journal_entries" ADD CONSTRAINT "journal_entries_checked_by_id_fkey" FOREIGN KEY ("checked_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "documents" ADD CONSTRAINT "documents_plan_id_fkey" FOREIGN KEY ("plan_id") REFERENCES "internship_plans"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "documents" ADD CONSTRAINT "documents_group_id_plan_id_fkey" FOREIGN KEY ("group_id", "plan_id") REFERENCES "internship_groups"("id", "plan_id") ON DELETE RESTRICT ON UPDATE RESTRICT;

ALTER TABLE "documents" ADD CONSTRAINT "documents_requirement_id_plan_id_fkey" FOREIGN KEY ("requirement_id", "plan_id") REFERENCES "evidence_requirements"("id", "plan_id") ON DELETE RESTRICT ON UPDATE RESTRICT;

ALTER TABLE "documents" ADD CONSTRAINT "documents_uploaded_by_id_fkey" FOREIGN KEY ("uploaded_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "messages" ADD CONSTRAINT "messages_enrollment_id_fkey" FOREIGN KEY ("enrollment_id") REFERENCES "enrollments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "messages" ADD CONSTRAINT "messages_group_id_fkey" FOREIGN KEY ("group_id") REFERENCES "internship_groups"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "messages" ADD CONSTRAINT "messages_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "message_reads" ADD CONSTRAINT "message_reads_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "plan_directives" ADD CONSTRAINT "plan_directives_plan_id_fkey" FOREIGN KEY ("plan_id") REFERENCES "internship_plans"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "plan_directives" ADD CONSTRAINT "plan_directives_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "plan_directives" ADD CONSTRAINT "plan_directives_answered_by_id_fkey" FOREIGN KEY ("answered_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "grade_proposals" ADD CONSTRAINT "grade_proposals_enrollment_id_plan_id_fkey" FOREIGN KEY ("enrollment_id", "plan_id") REFERENCES "enrollments"("id", "plan_id") ON DELETE RESTRICT ON UPDATE RESTRICT;

ALTER TABLE "grade_proposals" ADD CONSTRAINT "grade_proposals_grade_level_id_plan_id_fkey" FOREIGN KEY ("grade_level_id", "plan_id") REFERENCES "grade_levels"("id", "plan_id") ON DELETE RESTRICT ON UPDATE RESTRICT;

ALTER TABLE "grade_proposals" ADD CONSTRAINT "grade_proposals_proposed_by_id_fkey" FOREIGN KEY ("proposed_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Rules that the Prisma schema cannot express.
ALTER TABLE "internship_plans" ADD CONSTRAINT "plans_semester" CHECK ("semester" BETWEEN 1 AND 3);

ALTER TABLE "journal_entries"
  ADD CONSTRAINT "journal_entries_submitted_at" CHECK ("status" = 'DRAFT' OR "submitted_at" IS NOT NULL),
  ADD CONSTRAINT "journal_entries_review_complete" CHECK (
    "status" NOT IN ('NEEDS_REVISION', 'CONFIRMED') OR ("reviewed_by_id" IS NOT NULL AND "reviewed_at" IS NOT NULL)
  ),
  ADD CONSTRAINT "journal_entries_revision_has_comment" CHECK ("status" <> 'NEEDS_REVISION' OR "review_comment" IS NOT NULL),
  ADD CONSTRAINT "journal_entries_check_complete" CHECK (("checked_by_id" IS NULL) = ("checked_at" IS NULL));

ALTER TABLE "messages" ADD CONSTRAINT "messages_one_thread" CHECK (("enrollment_id" IS NULL) <> ("group_id" IS NULL));
ALTER TABLE "documents" ADD CONSTRAINT "documents_size" CHECK ("size_bytes" > 0);
ALTER TABLE "plan_directives" ADD CONSTRAINT "plan_directives_answer_complete" CHECK (
  ("answer" IS NULL) = ("answered_by_id" IS NULL) AND ("answer" IS NULL) = ("answered_at" IS NULL)
);

-- A system that is already running keeps its own permission matrix, so the grants for the new functions are added to it once.
-- On a new database the table is still empty here and the seed fills in the whole default matrix.
INSERT INTO "role_permissions" ("role", "code")
SELECT new_grant.role::"role", new_grant.code
FROM (VALUES
  ('ADMIN', 'profile.self'), ('MANAGER', 'profile.self'), ('LEADER', 'profile.self'), ('LECTURER', 'profile.self'), ('MENTOR', 'profile.self'), ('STUDENT', 'profile.self'),
  ('ADMIN', 'accounts.view'), ('MANAGER', 'accounts.view'), ('LEADER', 'accounts.view'), ('MANAGER', 'accounts.manage'),
  ('MANAGER', 'directives.view'), ('LEADER', 'directives.view'), ('LEADER', 'directives.write'), ('MANAGER', 'directives.answer'),
  ('MENTOR', 'schedule.manage'), ('STUDENT', 'attendance.check-in'),
  ('MANAGER', 'journal.view'), ('LEADER', 'journal.view'), ('LECTURER', 'journal.view'), ('MENTOR', 'journal.view'), ('STUDENT', 'journal.view'),
  ('STUDENT', 'journal.write'), ('LECTURER', 'journal.review'), ('MENTOR', 'journal.review'),
  ('MANAGER', 'documents.view'), ('LEADER', 'documents.view'), ('LECTURER', 'documents.view'), ('MENTOR', 'documents.view'), ('STUDENT', 'documents.view'),
  ('MANAGER', 'documents.manage'), ('LECTURER', 'documents.manage'), ('MENTOR', 'documents.manage'),
  ('MANAGER', 'proposals.view'), ('LEADER', 'proposals.view'), ('LECTURER', 'proposals.view'), ('LECTURER', 'proposals.write'),
  ('LECTURER', 'reports.view'), ('MENTOR', 'reports.view'), ('MANAGER', 'reports.compare'), ('LEADER', 'reports.compare'),
  ('MANAGER', 'messages.use'), ('LECTURER', 'messages.use'), ('MENTOR', 'messages.use'), ('STUDENT', 'messages.use')
) AS new_grant(role, code)
WHERE EXISTS (SELECT 1 FROM "role_permissions")
ON CONFLICT DO NOTHING;
