-- Deletes every record loaded by `db:demo-more`: 50 students, 6 lecturers, 9 mentors, 4 plans and their site ratings.
-- Run the WHOLE file at once as the database owner (neondb_owner on Neon). It cannot be undone, so back up first.
-- Everything happens in one transaction. If a sample account is in use by a real plan, PostgreSQL refuses and nothing is deleted.
-- To delete only the site ratings, run only the block marked "RATINGS ONLY" at the end of this file.

BEGIN;

CREATE TEMP TABLE sample_users ON COMMIT DROP AS
  SELECT id FROM users WHERE created_at = '2026-09-14 01:00:00+00' AND email LIKE '%@example.test';
CREATE TEMP TABLE sample_plans ON COMMIT DROP AS
  SELECT id FROM internship_plans WHERE code IN ('DEMO-KT-26C', 'DEMO-KT-26D', 'DEMO-KT-27B', 'DEMO-KT-27C');
CREATE TEMP TABLE sample_groups ON COMMIT DROP AS
  SELECT id FROM internship_groups WHERE plan_id IN (SELECT id FROM sample_plans);
CREATE TEMP TABLE sample_enrollments ON COMMIT DROP AS
  SELECT id FROM enrollments WHERE plan_id IN (SELECT id FROM sample_plans);
-- Notices of the sample plans, and automatic notices that only sample accounts received.
CREATE TEMP TABLE sample_notices ON COMMIT DROP AS
  SELECT n.id FROM notifications n
  WHERE n.target_plan_id IN (SELECT id FROM sample_plans) OR n.target_group_id IN (SELECT id FROM sample_groups) OR n.sender_id IN (SELECT id FROM sample_users)
     OR (n.sender_id IS NULL
         AND EXISTS (SELECT 1 FROM notification_recipients r WHERE r.notification_id = n.id)
         AND NOT EXISTS (SELECT 1 FROM notification_recipients r WHERE r.notification_id = n.id AND r.user_id NOT IN (SELECT id FROM sample_users)));

-- These two tables refuse deletes. The guard is off only inside this transaction and only sample rows go.
ALTER TABLE audit_logs DISABLE TRIGGER audit_logs_append_only;
ALTER TABLE result_versions DISABLE TRIGGER result_versions_append_only;
DELETE FROM audit_logs WHERE actor_id IN (SELECT id FROM sample_users) OR plan_id IN (SELECT id FROM sample_plans);
DELETE FROM result_versions WHERE plan_id IN (SELECT id FROM sample_plans);
ALTER TABLE audit_logs ENABLE TRIGGER audit_logs_append_only;
ALTER TABLE result_versions ENABLE TRIGGER result_versions_append_only;

DELETE FROM site_ratings WHERE user_id IN (SELECT id FROM sample_users);
DELETE FROM notifications WHERE id IN (SELECT id FROM sample_notices);
DELETE FROM notification_recipients WHERE user_id IN (SELECT id FROM sample_users);
DELETE FROM reminder_sends WHERE user_id IN (SELECT id FROM sample_users);
DELETE FROM message_reads WHERE user_id IN (SELECT id FROM sample_users);
DELETE FROM messages WHERE enrollment_id IN (SELECT id FROM sample_enrollments) OR group_id IN (SELECT id FROM sample_groups);

DELETE FROM grade_proposals WHERE plan_id IN (SELECT id FROM sample_plans);
DELETE FROM enrollment_results WHERE plan_id IN (SELECT id FROM sample_plans);
DELETE FROM evaluations WHERE plan_id IN (SELECT id FROM sample_plans);
DELETE FROM feedbacks WHERE enrollment_id IN (SELECT id FROM sample_enrollments);
DELETE FROM journal_entries WHERE enrollment_id IN (SELECT id FROM sample_enrollments);
DELETE FROM submission_files WHERE submission_id IN (SELECT id FROM submissions WHERE plan_id IN (SELECT id FROM sample_plans));
DELETE FROM submissions WHERE plan_id IN (SELECT id FROM sample_plans);
DELETE FROM submission_closures WHERE plan_id IN (SELECT id FROM sample_plans);
DELETE FROM attendances WHERE enrollment_id IN (SELECT id FROM sample_enrollments);
DELETE FROM check_ins WHERE enrollment_id IN (SELECT id FROM sample_enrollments);
-- Homework exists only after the migration 20261229120000_homework.
DO $$
BEGIN
  IF to_regclass('homework') IS NOT NULL THEN
    DELETE FROM homework_files WHERE submission_id IN (SELECT id FROM homework_submissions WHERE enrollment_id IN (SELECT id FROM sample_enrollments));
    DELETE FROM homework_submissions WHERE enrollment_id IN (SELECT id FROM sample_enrollments);
    DELETE FROM homework WHERE activity_id IN (SELECT id FROM activities WHERE group_id IN (SELECT id FROM sample_groups));
  END IF;
END $$;
DELETE FROM activities WHERE group_id IN (SELECT id FROM sample_groups);
DELETE FROM group_memberships WHERE enrollment_id IN (SELECT id FROM sample_enrollments);
DELETE FROM documents WHERE plan_id IN (SELECT id FROM sample_plans);
DELETE FROM enrollments WHERE plan_id IN (SELECT id FROM sample_plans);

DELETE FROM internship_groups WHERE plan_id IN (SELECT id FROM sample_plans);
DELETE FROM delegations WHERE plan_id IN (SELECT id FROM sample_plans);
DELETE FROM plan_host_schools WHERE plan_id IN (SELECT id FROM sample_plans);
DELETE FROM evidence_requirements WHERE plan_id IN (SELECT id FROM sample_plans);
DELETE FROM evaluation_criteria WHERE plan_id IN (SELECT id FROM sample_plans);
DELETE FROM grade_levels WHERE plan_id IN (SELECT id FROM sample_plans);
DELETE FROM plan_directives WHERE plan_id IN (SELECT id FROM sample_plans);
DELETE FROM plan_status_history WHERE plan_id IN (SELECT id FROM sample_plans);
DELETE FROM internship_plans WHERE id IN (SELECT id FROM sample_plans);

DELETE FROM student_profiles WHERE user_id IN (SELECT id FROM sample_users);
DELETE FROM lecturer_profiles WHERE user_id IN (SELECT id FROM sample_users);
DELETE FROM mentor_profiles WHERE user_id IN (SELECT id FROM sample_users);
-- Also removes the roles and login sessions of these accounts.
DELETE FROM users WHERE id IN (SELECT id FROM sample_users);
DELETE FROM student_classes c
  WHERE c.code IN ('64A-SPV', '64A-SPA', '64A-SPL', '65A-SPTH', '65A-SPH', '65A-SPSI', '65A-SPSU', '66A-SPD', '66A-SPV')
    AND NOT EXISTS (SELECT 1 FROM student_profiles s WHERE s.class_id = c.id);

COMMIT;

-- Both numbers must be 0.
SELECT (SELECT count(*) FROM users WHERE created_at = '2026-09-14 01:00:00+00' AND email LIKE '%@example.test') AS sample_accounts_left,
       (SELECT count(*) FROM internship_plans WHERE code IN ('DEMO-KT-26C', 'DEMO-KT-26D', 'DEMO-KT-27B', 'DEMO-KT-27C')) AS sample_plans_left;

-- RATINGS ONLY: keeps the sample accounts, plans and scores. Remove the two dashes in front of each line, then run these lines alone.
-- DELETE FROM site_ratings r USING users u
--   WHERE u.id = r.user_id AND u.created_at = '2026-09-14 01:00:00+00' AND u.email LIKE '%@example.test';
