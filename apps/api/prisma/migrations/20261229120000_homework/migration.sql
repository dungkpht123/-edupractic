-- Work after a session: given by a supervisor, handed in by students, reviewed by the side that gave it.

-- CreateTable
CREATE TABLE "homework" (
    "id" UUID NOT NULL,
    "activity_id" UUID NOT NULL,
    "given_by" "supervisor_kind" NOT NULL,
    "created_by_id" UUID NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "instructions" TEXT,
    "link_url" VARCHAR(1000),
    "due_at" TIMESTAMPTZ(3) NOT NULL,
    "storage_key" VARCHAR(200),
    "original_name" VARCHAR(255),
    "mime_type" VARCHAR(100),
    "size_bytes" INTEGER,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "homework_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "homework_submissions" (
    "id" UUID NOT NULL,
    "homework_id" UUID NOT NULL,
    "enrollment_id" UUID NOT NULL,
    "attempt_no" INTEGER NOT NULL,
    "status" "submission_status" NOT NULL DEFAULT 'SUBMITTED',
    "link_url" VARCHAR(1000),
    "note" TEXT,
    "submitted_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewed_by_id" UUID,
    "reviewed_at" TIMESTAMPTZ(3),
    "review_comment" TEXT,

    CONSTRAINT "homework_submissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "homework_files" (
    "id" UUID NOT NULL,
    "submission_id" UUID NOT NULL,
    "storage_key" VARCHAR(200) NOT NULL,
    "original_name" VARCHAR(255) NOT NULL,
    "mime_type" VARCHAR(100) NOT NULL,
    "size_bytes" INTEGER NOT NULL,

    CONSTRAINT "homework_files_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "homework_storage_key_key" ON "homework"("storage_key");

-- CreateIndex
CREATE INDEX "homework_activity_id_idx" ON "homework"("activity_id");

-- CreateIndex
CREATE INDEX "homework_due_at_idx" ON "homework"("due_at");

-- CreateIndex
CREATE INDEX "homework_submissions_enrollment_id_idx" ON "homework_submissions"("enrollment_id");

-- CreateIndex
CREATE UNIQUE INDEX "homework_submissions_homework_id_enrollment_id_attempt_no_key" ON "homework_submissions"("homework_id", "enrollment_id", "attempt_no");

-- CreateIndex
CREATE UNIQUE INDEX "homework_files_storage_key_key" ON "homework_files"("storage_key");

-- CreateIndex
CREATE INDEX "homework_files_submission_id_idx" ON "homework_files"("submission_id");

-- AddForeignKey
ALTER TABLE "homework" ADD CONSTRAINT "homework_activity_id_fkey" FOREIGN KEY ("activity_id") REFERENCES "activities"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "homework" ADD CONSTRAINT "homework_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "homework_submissions" ADD CONSTRAINT "homework_submissions_homework_id_fkey" FOREIGN KEY ("homework_id") REFERENCES "homework"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "homework_submissions" ADD CONSTRAINT "homework_submissions_enrollment_id_fkey" FOREIGN KEY ("enrollment_id") REFERENCES "enrollments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "homework_submissions" ADD CONSTRAINT "homework_submissions_reviewed_by_id_fkey" FOREIGN KEY ("reviewed_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "homework_files" ADD CONSTRAINT "homework_files_submission_id_fkey" FOREIGN KEY ("submission_id") REFERENCES "homework_submissions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Rules that the Prisma schema cannot express.
ALTER TABLE homework ADD CONSTRAINT homework_file_complete CHECK (
  (storage_key IS NULL) = (original_name IS NULL) AND (storage_key IS NULL) = (mime_type IS NULL) AND (storage_key IS NULL) = (size_bytes IS NULL)
);
-- At most one attempt that waits for review or has passed.
CREATE UNIQUE INDEX homework_submissions_one_live_attempt
  ON homework_submissions (homework_id, enrollment_id)
  WHERE status IN ('SUBMITTED', 'CONFIRMED');
ALTER TABLE homework_submissions
  ADD CONSTRAINT homework_submissions_attempt_no CHECK (attempt_no > 0),
  ADD CONSTRAINT homework_submissions_review_complete CHECK (
    (status IN ('SUBMITTED', 'RECALLED') AND reviewed_by_id IS NULL AND reviewed_at IS NULL)
    OR (status IN ('NEEDS_REVISION', 'CONFIRMED') AND reviewed_by_id IS NOT NULL AND reviewed_at IS NOT NULL)
  ),
  ADD CONSTRAINT homework_submissions_revision_has_comment CHECK (
    status <> 'NEEDS_REVISION' OR length(trim(coalesce(review_comment, ''))) > 0
  );
ALTER TABLE homework_files ADD CONSTRAINT homework_files_size CHECK (size_bytes > 0);

-- An edited permission matrix is stored in full, so it needs the new functions as well. An empty table means the defaults.
INSERT INTO role_permissions (role, code)
SELECT granted.role::"role", granted.code
FROM (VALUES
  ('MANAGER', 'homework.view'), ('LEADER', 'homework.view'), ('LECTURER', 'homework.view'), ('MENTOR', 'homework.view'), ('STUDENT', 'homework.view'),
  ('MANAGER', 'homework.staff'), ('LEADER', 'homework.staff'), ('LECTURER', 'homework.staff'), ('MENTOR', 'homework.staff'),
  ('LECTURER', 'homework.give'), ('MENTOR', 'homework.give'), ('LECTURER', 'homework.stats'), ('STUDENT', 'homework.submit')
) AS granted (role, code)
WHERE EXISTS (SELECT 1 FROM role_permissions)
ON CONFLICT DO NOTHING;
