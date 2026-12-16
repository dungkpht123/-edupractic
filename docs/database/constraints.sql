-- EduPractic - constraints Prisma Schema Language cannot express.
-- In PHASE 2 this file becomes part of the first migration
-- (prisma migrate dev --create-only, then append).

-- ---------------------------------------------------------------------------
-- Case-insensitive uniqueness
-- ---------------------------------------------------------------------------
CREATE UNIQUE INDEX users_username_lower_key ON users (lower(username));
CREATE UNIQUE INDEX users_email_lower_key ON users (lower(email)) WHERE email IS NOT NULL;

-- An account that can log in must have a password.
ALTER TABLE users ADD CONSTRAINT users_active_has_password
  CHECK (status <> 'ACTIVE' OR password_hash IS NOT NULL);

-- ---------------------------------------------------------------------------
-- Plans
-- ---------------------------------------------------------------------------
ALTER TABLE academic_years ADD CONSTRAINT academic_years_dates
  CHECK (end_date > start_date);

ALTER TABLE internship_plans
  ADD CONSTRAINT plans_dates CHECK (end_date >= start_date),
  ADD CONSTRAINT plans_weights CHECK (
    (lecturer_weight IS NULL AND mentor_weight IS NULL)
    OR (lecturer_weight IS NOT NULL AND mentor_weight IS NOT NULL
        AND lecturer_weight BETWEEN 0 AND 100
        AND mentor_weight BETWEEN 0 AND 100
        AND lecturer_weight + mentor_weight = 100)
  ),
  -- Weights are required as soon as the plan leaves DRAFT.
  ADD CONSTRAINT plans_weights_before_submit CHECK (
    status = 'DRAFT' OR lecturer_weight IS NOT NULL
  ),
  ADD CONSTRAINT plans_submitter_recorded CHECK (
    status = 'DRAFT' OR submitted_by_id IS NOT NULL
  ),
  ADD CONSTRAINT plans_approver_recorded CHECK (
    status IN ('DRAFT', 'SUBMITTED') OR approved_by_id IS NOT NULL
  ),
  -- Separation of duties: nobody approves a plan they submitted.
  ADD CONSTRAINT plans_approver_is_not_submitter CHECK (
    approved_by_id IS NULL OR approved_by_id <> submitted_by_id
  );

ALTER TABLE plan_host_schools
  ADD CONSTRAINT plan_host_schools_quota CHECK (quota > 0),
  ADD CONSTRAINT plan_host_schools_confirmation CHECK (
    status <> 'CONFIRMED' OR (confirmed_by_id IS NOT NULL AND confirmed_at IS NOT NULL)
  );

-- ---------------------------------------------------------------------------
-- Enrollments
-- ---------------------------------------------------------------------------
ALTER TABLE enrollments
  ADD CONSTRAINT enrollments_group_needs_confirmation CHECK (
    group_id IS NULL OR status <> 'PENDING'
  ),
  ADD CONSTRAINT enrollments_withdrawal_reason CHECK (
    status <> 'WITHDRAWN' OR length(trim(coalesce(withdrawal_reason, ''))) > 0
  );

-- ---------------------------------------------------------------------------
-- Activities
-- ---------------------------------------------------------------------------
ALTER TABLE activities
  ADD CONSTRAINT activities_dates CHECK (end_at > start_at),
  ADD CONSTRAINT activities_cancel_reason CHECK (
    status <> 'CANCELLED' OR length(trim(coalesce(cancel_reason, ''))) > 0
  );

-- ---------------------------------------------------------------------------
-- Evidence
-- ---------------------------------------------------------------------------
-- At most one live attempt: a new one is possible only after the previous one
-- was returned for revision or recalled.
CREATE UNIQUE INDEX submissions_one_live_attempt
  ON submissions (enrollment_id, requirement_id)
  WHERE status IN ('SUBMITTED', 'CONFIRMED');

ALTER TABLE submissions
  ADD CONSTRAINT submissions_attempt_no CHECK (attempt_no > 0),
  ADD CONSTRAINT submissions_review_complete CHECK (
    (status IN ('SUBMITTED', 'RECALLED') AND reviewed_by_id IS NULL AND reviewed_at IS NULL)
    OR (status IN ('NEEDS_REVISION', 'CONFIRMED') AND reviewed_by_id IS NOT NULL AND reviewed_at IS NOT NULL)
  ),
  ADD CONSTRAINT submissions_revision_has_comment CHECK (
    status <> 'NEEDS_REVISION' OR length(trim(coalesce(review_comment, ''))) > 0
  );

ALTER TABLE submission_files ADD CONSTRAINT submission_files_size CHECK (size_bytes > 0);

-- ---------------------------------------------------------------------------
-- Feedback
-- ---------------------------------------------------------------------------
ALTER TABLE feedbacks ADD CONSTRAINT feedbacks_sent_at
  CHECK ((status = 'SENT') = (sent_at IS NOT NULL));

-- ---------------------------------------------------------------------------
-- Evaluation and results
-- ---------------------------------------------------------------------------
ALTER TABLE evaluation_criteria ADD CONSTRAINT evaluation_criteria_max_score CHECK (max_score > 0);
ALTER TABLE grade_levels ADD CONSTRAINT grade_levels_min_score CHECK (min_score BETWEEN 0 AND 10);
ALTER TABLE evaluation_scores ADD CONSTRAINT evaluation_scores_not_negative CHECK (score >= 0);

ALTER TABLE evaluations ADD CONSTRAINT evaluations_submitted_complete CHECK (
  (status = 'DRAFT' AND submitted_at IS NULL AND total_score IS NULL)
  -- IS NOT NULL is required: a CHECK that evaluates to NULL passes.
  OR (status = 'SUBMITTED' AND submitted_at IS NOT NULL
      AND total_score IS NOT NULL AND total_score BETWEEN 0 AND 10)
);

ALTER TABLE enrollment_results
  ADD CONSTRAINT enrollment_results_scores CHECK (
    final_score BETWEEN 0 AND 10
    AND (lecturer_score IS NULL OR lecturer_score BETWEEN 0 AND 10)
    AND (mentor_score IS NULL OR mentor_score BETWEEN 0 AND 10)
    AND (lecturer_score IS NOT NULL OR mentor_score IS NOT NULL)
  ),
  ADD CONSTRAINT enrollment_results_published_at CHECK (
    (status = 'PUBLISHED') = (published_at IS NOT NULL)
  );

-- A score above the criterion maximum spans two tables, so it needs a trigger.
CREATE FUNCTION check_evaluation_score_max() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.score > (SELECT max_score FROM evaluation_criteria WHERE id = NEW.criterion_id) THEN
    RAISE EXCEPTION 'score exceeds criterion maximum'
      USING ERRCODE = 'check_violation', CONSTRAINT = 'evaluation_scores_within_max';
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER evaluation_scores_within_max
  BEFORE INSERT OR UPDATE ON evaluation_scores
  FOR EACH ROW EXECUTE FUNCTION check_evaluation_score_max();

-- ---------------------------------------------------------------------------
-- Notifications
-- ---------------------------------------------------------------------------
ALTER TABLE notifications ADD CONSTRAINT notifications_sent_at
  CHECK ((status = 'SENT') = (sent_at IS NOT NULL));

-- ---------------------------------------------------------------------------
-- Audit log is append-only
-- ---------------------------------------------------------------------------
CREATE FUNCTION reject_audit_log_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'audit_logs is append-only' USING ERRCODE = 'insufficient_privilege';
END $$;

CREATE TRIGGER audit_logs_append_only
  BEFORE UPDATE OR DELETE ON audit_logs
  FOR EACH ROW EXECUTE FUNCTION reject_audit_log_change();

CREATE TRIGGER audit_logs_no_truncate
  BEFORE TRUNCATE ON audit_logs
  FOR EACH STATEMENT EXECUTE FUNCTION reject_audit_log_change();
