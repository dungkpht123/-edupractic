-- A result the lecturer keeps back for now, always with a reason the office can read.
ALTER TYPE "result_status" ADD VALUE 'HELD' BEFORE 'PUBLISHED';
ALTER TABLE "enrollment_results" ADD COLUMN "hold_reason" TEXT;
-- Compared as text, because a new enum value cannot be used in the transaction that adds it.
ALTER TABLE enrollment_results ADD CONSTRAINT enrollment_results_hold_reason CHECK (
  (status::text = 'HELD') = (hold_reason IS NOT NULL)
);

-- An edited permission matrix is stored in full, so it needs the change as well. An empty table means the defaults.
INSERT INTO role_permissions (role, code)
  SELECT role::"role", 'results.publish' FROM (VALUES ('MANAGER'), ('LECTURER')) AS granted (role)
  WHERE EXISTS (SELECT 1 FROM role_permissions)
  ON CONFLICT DO NOTHING;
DELETE FROM role_permissions WHERE code IN ('proposals.view', 'proposals.write');
