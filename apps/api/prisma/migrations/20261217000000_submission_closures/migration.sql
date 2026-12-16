-- The lecturer can stop taking files for one item from their own group, and open it again.

CREATE TABLE "submission_closures" (
    "group_id" UUID NOT NULL,
    "requirement_id" UUID NOT NULL,
    "plan_id" UUID NOT NULL,
    "closed_by_id" UUID NOT NULL,
    "closed_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "submission_closures_pkey" PRIMARY KEY ("group_id","requirement_id")
);

CREATE INDEX "submission_closures_plan_id_idx" ON "submission_closures"("plan_id");

ALTER TABLE "submission_closures" ADD CONSTRAINT "submission_closures_group_id_plan_id_fkey" FOREIGN KEY ("group_id", "plan_id") REFERENCES "internship_groups"("id", "plan_id") ON DELETE CASCADE ON UPDATE RESTRICT;

ALTER TABLE "submission_closures" ADD CONSTRAINT "submission_closures_requirement_id_plan_id_fkey" FOREIGN KEY ("requirement_id", "plan_id") REFERENCES "evidence_requirements"("id", "plan_id") ON DELETE CASCADE ON UPDATE RESTRICT;

ALTER TABLE "submission_closures" ADD CONSTRAINT "submission_closures_closed_by_id_fkey" FOREIGN KEY ("closed_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- An empty table means the built-in defaults, so only an edited or seeded matrix needs the new permission.
INSERT INTO "role_permissions" ("role", "code")
SELECT 'LECTURER', 'evidence.close'
WHERE EXISTS (SELECT 1 FROM "role_permissions")
ON CONFLICT DO NOTHING;
