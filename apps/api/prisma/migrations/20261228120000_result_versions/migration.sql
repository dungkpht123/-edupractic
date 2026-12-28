-- Keeps every published result that is reopened, exactly as the student saw it.

CREATE TABLE "result_versions" (
    "id" UUID NOT NULL,
    "enrollment_id" UUID NOT NULL,
    "plan_id" UUID NOT NULL,
    "lecturer_score" DECIMAL(4,2),
    "mentor_score" DECIMAL(4,2),
    "final_score" DECIMAL(4,2) NOT NULL,
    "grade_level_id" UUID NOT NULL,
    "outcome" "enrollment_status" NOT NULL,
    "published_at" TIMESTAMPTZ(3) NOT NULL,
    "reopened_by_id" UUID NOT NULL,
    "reopened_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reason" TEXT NOT NULL,

    CONSTRAINT "result_versions_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "result_versions_enrollment_id_reopened_at_idx" ON "result_versions"("enrollment_id", "reopened_at");

ALTER TABLE "result_versions" ADD CONSTRAINT "result_versions_enrollment_id_plan_id_fkey" FOREIGN KEY ("enrollment_id", "plan_id") REFERENCES "enrollments"("id", "plan_id") ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE "result_versions" ADD CONSTRAINT "result_versions_grade_level_id_plan_id_fkey" FOREIGN KEY ("grade_level_id", "plan_id") REFERENCES "grade_levels"("id", "plan_id") ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE "result_versions" ADD CONSTRAINT "result_versions_reopened_by_id_fkey" FOREIGN KEY ("reopened_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE FUNCTION reject_result_version_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'result_versions is append-only' USING ERRCODE = 'insufficient_privilege';
END $$;

CREATE TRIGGER result_versions_append_only
  BEFORE UPDATE OR DELETE ON result_versions
  FOR EACH ROW EXECUTE FUNCTION reject_result_version_change();

CREATE TRIGGER result_versions_no_truncate
  BEFORE TRUNCATE ON result_versions
  FOR EACH STATEMENT EXECUTE FUNCTION reject_result_version_change();
