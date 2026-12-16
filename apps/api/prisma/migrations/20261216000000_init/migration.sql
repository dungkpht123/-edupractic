-- Search ignores case and accents.
CREATE EXTENSION IF NOT EXISTS unaccent;

-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "role" AS ENUM ('ADMIN', 'MANAGER', 'LEADER', 'LECTURER', 'MENTOR', 'STUDENT');

-- CreateEnum
CREATE TYPE "user_status" AS ENUM ('PENDING', 'ACTIVE', 'LOCKED');

-- CreateEnum
CREATE TYPE "gender" AS ENUM ('MALE', 'FEMALE', 'OTHER');

-- CreateEnum
CREATE TYPE "plan_status" AS ENUM ('DRAFT', 'SUBMITTED', 'APPROVED', 'PUBLISHED', 'CLOSED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "reception_status" AS ENUM ('PENDING', 'CONFIRMED', 'DECLINED');

-- CreateEnum
CREATE TYPE "enrollment_status" AS ENUM ('PENDING', 'CONFIRMED', 'COMPLETED', 'NOT_COMPLETED', 'WITHDRAWN');

-- CreateEnum
CREATE TYPE "activity_status" AS ENUM ('PLANNED', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "attendance_status" AS ENUM ('PRESENT', 'EXCUSED', 'ABSENT');

-- CreateEnum
CREATE TYPE "supervisor_kind" AS ENUM ('LECTURER', 'MENTOR');

-- CreateEnum
CREATE TYPE "submission_status" AS ENUM ('SUBMITTED', 'NEEDS_REVISION', 'CONFIRMED', 'RECALLED');

-- CreateEnum
CREATE TYPE "feedback_status" AS ENUM ('DRAFT', 'SENT');

-- CreateEnum
CREATE TYPE "evaluation_status" AS ENUM ('DRAFT', 'SUBMITTED');

-- CreateEnum
CREATE TYPE "result_status" AS ENUM ('AGGREGATED', 'PUBLISHED');

-- CreateEnum
CREATE TYPE "notification_status" AS ENUM ('DRAFT', 'SENT');

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "seq" SERIAL NOT NULL,
    "username" VARCHAR(50) NOT NULL,
    "email" VARCHAR(254),
    "password_hash" TEXT,
    "full_name" VARCHAR(120) NOT NULL,
    "phone" VARCHAR(20),
    "status" "user_status" NOT NULL DEFAULT 'PENDING',
    "must_change_password" BOOLEAN NOT NULL DEFAULT true,
    "failed_login_count" INTEGER NOT NULL DEFAULT 0,
    "locked_until" TIMESTAMPTZ(3),
    "last_login_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_roles" (
    "user_id" UUID NOT NULL,
    "role" "role" NOT NULL,
    "granted_by_id" UUID,
    "granted_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_roles_pkey" PRIMARY KEY ("user_id","role")
);

-- CreateTable
CREATE TABLE "refresh_tokens" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "family_id" UUID NOT NULL,
    "token_hash" CHAR(64) NOT NULL,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "used_at" TIMESTAMPTZ(3),
    "revoked_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "refresh_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "academic_years" (
    "id" UUID NOT NULL,
    "name" VARCHAR(20) NOT NULL,
    "start_date" DATE NOT NULL,
    "end_date" DATE NOT NULL,

    CONSTRAINT "academic_years_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "majors" (
    "id" UUID NOT NULL,
    "code" VARCHAR(20) NOT NULL,
    "name" VARCHAR(150) NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "majors_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "student_classes" (
    "id" UUID NOT NULL,
    "code" VARCHAR(30) NOT NULL,
    "name" VARCHAR(150) NOT NULL,
    "major_id" UUID NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "student_classes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "student_profiles" (
    "user_id" UUID NOT NULL,
    "student_code" VARCHAR(20) NOT NULL,
    "class_id" UUID NOT NULL,
    "date_of_birth" DATE,
    "gender" "gender",

    CONSTRAINT "student_profiles_pkey" PRIMARY KEY ("user_id")
);

-- CreateTable
CREATE TABLE "lecturer_profiles" (
    "user_id" UUID NOT NULL,
    "lecturer_code" VARCHAR(20) NOT NULL,
    "academic_title" VARCHAR(30),

    CONSTRAINT "lecturer_profiles_pkey" PRIMARY KEY ("user_id")
);

-- CreateTable
CREATE TABLE "mentor_profiles" (
    "user_id" UUID NOT NULL,
    "host_school_id" UUID NOT NULL,
    "position" VARCHAR(100),

    CONSTRAINT "mentor_profiles_pkey" PRIMARY KEY ("user_id")
);

-- CreateTable
CREATE TABLE "host_schools" (
    "id" UUID NOT NULL,
    "code" VARCHAR(20) NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "address" VARCHAR(300) NOT NULL,
    "contact_name" VARCHAR(120),
    "contact_phone" VARCHAR(20),
    "contact_email" VARCHAR(254),
    "reception_conditions" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "host_schools_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "internship_plans" (
    "id" UUID NOT NULL,
    "code" VARCHAR(30) NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "academic_year_id" UUID NOT NULL,
    "start_date" DATE NOT NULL,
    "end_date" DATE NOT NULL,
    "objectives" TEXT,
    "content" TEXT,
    "status" "plan_status" NOT NULL DEFAULT 'DRAFT',
    "lecturer_weight" INTEGER,
    "mentor_weight" INTEGER,
    "submitted_by_id" UUID,
    "approved_by_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "internship_plans_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "plan_status_history" (
    "id" UUID NOT NULL,
    "plan_id" UUID NOT NULL,
    "from_status" "plan_status",
    "to_status" "plan_status" NOT NULL,
    "actor_id" UUID NOT NULL,
    "comment" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "plan_status_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "plan_host_schools" (
    "plan_id" UUID NOT NULL,
    "host_school_id" UUID NOT NULL,
    "quota" INTEGER NOT NULL,
    "status" "reception_status" NOT NULL DEFAULT 'PENDING',
    "note" TEXT,
    "confirmed_by_id" UUID,
    "confirmed_at" TIMESTAMPTZ(3),

    CONSTRAINT "plan_host_schools_pkey" PRIMARY KEY ("plan_id","host_school_id")
);

-- CreateTable
CREATE TABLE "delegations" (
    "id" UUID NOT NULL,
    "plan_id" UUID NOT NULL,
    "host_school_id" UUID NOT NULL,
    "code" VARCHAR(20) NOT NULL,

    CONSTRAINT "delegations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "internship_groups" (
    "id" UUID NOT NULL,
    "plan_id" UUID NOT NULL,
    "delegation_id" UUID NOT NULL,
    "name" VARCHAR(50) NOT NULL,
    "lecturer_id" UUID,
    "mentor_id" UUID,

    CONSTRAINT "internship_groups_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "enrollments" (
    "id" UUID NOT NULL,
    "plan_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "group_id" UUID,
    "status" "enrollment_status" NOT NULL DEFAULT 'PENDING',
    "withdrawal_reason" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "enrollments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "activities" (
    "id" UUID NOT NULL,
    "seq" SERIAL NOT NULL,
    "group_id" UUID NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "description" TEXT,
    "location" VARCHAR(200),
    "start_at" TIMESTAMPTZ(3) NOT NULL,
    "end_at" TIMESTAMPTZ(3) NOT NULL,
    "status" "activity_status" NOT NULL DEFAULT 'PLANNED',
    "cancel_reason" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "activities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "attendances" (
    "activity_id" UUID NOT NULL,
    "enrollment_id" UUID NOT NULL,
    "status" "attendance_status" NOT NULL,
    "note" VARCHAR(500),
    "recorded_by_id" UUID NOT NULL,
    "recorded_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "attendances_pkey" PRIMARY KEY ("activity_id","enrollment_id")
);

-- CreateTable
CREATE TABLE "evidence_requirements" (
    "id" UUID NOT NULL,
    "plan_id" UUID NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "description" TEXT,
    "due_at" TIMESTAMPTZ(3) NOT NULL,
    "is_mandatory" BOOLEAN NOT NULL DEFAULT true,
    "reviewer_kind" "supervisor_kind" NOT NULL DEFAULT 'LECTURER',

    CONSTRAINT "evidence_requirements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "submissions" (
    "id" UUID NOT NULL,
    "plan_id" UUID NOT NULL,
    "enrollment_id" UUID NOT NULL,
    "requirement_id" UUID NOT NULL,
    "attempt_no" INTEGER NOT NULL,
    "status" "submission_status" NOT NULL DEFAULT 'SUBMITTED',
    "note" TEXT,
    "submitted_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewed_by_id" UUID,
    "reviewed_at" TIMESTAMPTZ(3),
    "review_comment" TEXT,

    CONSTRAINT "submissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "submission_files" (
    "id" UUID NOT NULL,
    "submission_id" UUID NOT NULL,
    "storage_key" VARCHAR(200) NOT NULL,
    "original_name" VARCHAR(255) NOT NULL,
    "mime_type" VARCHAR(100) NOT NULL,
    "size_bytes" INTEGER NOT NULL,
    "sha256" CHAR(64) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "submission_files_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "feedbacks" (
    "id" UUID NOT NULL,
    "enrollment_id" UUID NOT NULL,
    "activity_id" UUID,
    "author_id" UUID NOT NULL,
    "author_kind" "supervisor_kind" NOT NULL,
    "content" TEXT NOT NULL,
    "status" "feedback_status" NOT NULL DEFAULT 'DRAFT',
    "sent_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "feedbacks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "evaluation_criteria" (
    "id" UUID NOT NULL,
    "plan_id" UUID NOT NULL,
    "evaluator_kind" "supervisor_kind" NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "description" TEXT,
    "max_score" DECIMAL(5,2) NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "evaluation_criteria_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "grade_levels" (
    "id" UUID NOT NULL,
    "plan_id" UUID NOT NULL,
    "label" VARCHAR(50) NOT NULL,
    "min_score" DECIMAL(4,2) NOT NULL,
    "is_passing" BOOLEAN NOT NULL,

    CONSTRAINT "grade_levels_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "evaluations" (
    "id" UUID NOT NULL,
    "plan_id" UUID NOT NULL,
    "enrollment_id" UUID NOT NULL,
    "evaluator_kind" "supervisor_kind" NOT NULL,
    "evaluator_id" UUID NOT NULL,
    "status" "evaluation_status" NOT NULL DEFAULT 'DRAFT',
    "total_score" DECIMAL(4,2),
    "comment" TEXT,
    "submitted_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "evaluations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "evaluation_scores" (
    "evaluation_id" UUID NOT NULL,
    "criterion_id" UUID NOT NULL,
    "plan_id" UUID NOT NULL,
    "evaluator_kind" "supervisor_kind" NOT NULL,
    "score" DECIMAL(5,2) NOT NULL,

    CONSTRAINT "evaluation_scores_pkey" PRIMARY KEY ("evaluation_id","criterion_id")
);

-- CreateTable
CREATE TABLE "enrollment_results" (
    "enrollment_id" UUID NOT NULL,
    "plan_id" UUID NOT NULL,
    "lecturer_score" DECIMAL(4,2),
    "mentor_score" DECIMAL(4,2),
    "final_score" DECIMAL(4,2) NOT NULL,
    "grade_level_id" UUID NOT NULL,
    "status" "result_status" NOT NULL DEFAULT 'AGGREGATED',
    "aggregated_by_id" UUID NOT NULL,
    "aggregated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "published_at" TIMESTAMPTZ(3),

    CONSTRAINT "enrollment_results_pkey" PRIMARY KEY ("enrollment_id")
);

-- CreateTable
CREATE TABLE "notifications" (
    "id" UUID NOT NULL,
    "seq" SERIAL NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "content" TEXT NOT NULL,
    "params" JSONB,
    "sender_id" UUID,
    "target_role" "role",
    "target_plan_id" UUID,
    "target_group_id" UUID,
    "status" "notification_status" NOT NULL DEFAULT 'DRAFT',
    "sent_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notification_recipients" (
    "notification_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "read_at" TIMESTAMPTZ(3),

    CONSTRAINT "notification_recipients_pkey" PRIMARY KEY ("notification_id","user_id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" BIGSERIAL NOT NULL,
    "actor_id" UUID,
    "actor_role" "role",
    "action" VARCHAR(60) NOT NULL,
    "label" TEXT NOT NULL,
    "params" JSONB NOT NULL,
    "plan_id" UUID,
    "entity_type" VARCHAR(40) NOT NULL,
    "entity_id" VARCHAR(80),
    "before" JSONB,
    "after" JSONB,
    "reason" TEXT,
    "ip_address" INET,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_seq_key" ON "users"("seq");

-- CreateIndex
CREATE INDEX "users_status_idx" ON "users"("status");

-- CreateIndex
CREATE INDEX "users_full_name_idx" ON "users"("full_name");

-- CreateIndex
CREATE INDEX "user_roles_role_idx" ON "user_roles"("role");

-- CreateIndex
CREATE UNIQUE INDEX "refresh_tokens_token_hash_key" ON "refresh_tokens"("token_hash");

-- CreateIndex
CREATE INDEX "refresh_tokens_user_id_idx" ON "refresh_tokens"("user_id");

-- CreateIndex
CREATE INDEX "refresh_tokens_family_id_idx" ON "refresh_tokens"("family_id");

-- CreateIndex
CREATE UNIQUE INDEX "academic_years_name_key" ON "academic_years"("name");

-- CreateIndex
CREATE UNIQUE INDEX "majors_code_key" ON "majors"("code");

-- CreateIndex
CREATE UNIQUE INDEX "student_classes_code_key" ON "student_classes"("code");

-- CreateIndex
CREATE INDEX "student_classes_major_id_idx" ON "student_classes"("major_id");

-- CreateIndex
CREATE UNIQUE INDEX "student_profiles_student_code_key" ON "student_profiles"("student_code");

-- CreateIndex
CREATE INDEX "student_profiles_class_id_idx" ON "student_profiles"("class_id");

-- CreateIndex
CREATE UNIQUE INDEX "lecturer_profiles_lecturer_code_key" ON "lecturer_profiles"("lecturer_code");

-- CreateIndex
CREATE INDEX "mentor_profiles_host_school_id_idx" ON "mentor_profiles"("host_school_id");

-- CreateIndex
CREATE UNIQUE INDEX "host_schools_code_key" ON "host_schools"("code");

-- CreateIndex
CREATE INDEX "host_schools_name_idx" ON "host_schools"("name");

-- CreateIndex
CREATE UNIQUE INDEX "internship_plans_code_key" ON "internship_plans"("code");

-- CreateIndex
CREATE INDEX "internship_plans_academic_year_id_idx" ON "internship_plans"("academic_year_id");

-- CreateIndex
CREATE INDEX "internship_plans_status_idx" ON "internship_plans"("status");

-- CreateIndex
CREATE INDEX "plan_status_history_plan_id_created_at_idx" ON "plan_status_history"("plan_id", "created_at");

-- CreateIndex
CREATE INDEX "plan_host_schools_host_school_id_idx" ON "plan_host_schools"("host_school_id");

-- CreateIndex
CREATE INDEX "delegations_plan_id_host_school_id_idx" ON "delegations"("plan_id", "host_school_id");

-- CreateIndex
CREATE UNIQUE INDEX "delegations_plan_id_code_key" ON "delegations"("plan_id", "code");

-- CreateIndex
CREATE UNIQUE INDEX "delegations_id_plan_id_key" ON "delegations"("id", "plan_id");

-- CreateIndex
CREATE INDEX "internship_groups_delegation_id_idx" ON "internship_groups"("delegation_id");

-- CreateIndex
CREATE INDEX "internship_groups_lecturer_id_idx" ON "internship_groups"("lecturer_id");

-- CreateIndex
CREATE INDEX "internship_groups_mentor_id_idx" ON "internship_groups"("mentor_id");

-- CreateIndex
CREATE UNIQUE INDEX "internship_groups_plan_id_name_key" ON "internship_groups"("plan_id", "name");

-- CreateIndex
CREATE UNIQUE INDEX "internship_groups_id_plan_id_key" ON "internship_groups"("id", "plan_id");

-- CreateIndex
CREATE INDEX "enrollments_student_id_idx" ON "enrollments"("student_id");

-- CreateIndex
CREATE INDEX "enrollments_group_id_idx" ON "enrollments"("group_id");

-- CreateIndex
CREATE INDEX "enrollments_plan_id_status_idx" ON "enrollments"("plan_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "enrollments_plan_id_student_id_key" ON "enrollments"("plan_id", "student_id");

-- CreateIndex
CREATE UNIQUE INDEX "enrollments_id_plan_id_key" ON "enrollments"("id", "plan_id");

-- CreateIndex
CREATE UNIQUE INDEX "activities_seq_key" ON "activities"("seq");

-- CreateIndex
CREATE INDEX "activities_group_id_start_at_idx" ON "activities"("group_id", "start_at");

-- CreateIndex
CREATE INDEX "attendances_enrollment_id_idx" ON "attendances"("enrollment_id");

-- CreateIndex
CREATE UNIQUE INDEX "evidence_requirements_plan_id_title_key" ON "evidence_requirements"("plan_id", "title");

-- CreateIndex
CREATE UNIQUE INDEX "evidence_requirements_id_plan_id_key" ON "evidence_requirements"("id", "plan_id");

-- CreateIndex
CREATE INDEX "submissions_requirement_id_status_idx" ON "submissions"("requirement_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "submissions_enrollment_id_requirement_id_attempt_no_key" ON "submissions"("enrollment_id", "requirement_id", "attempt_no");

-- CreateIndex
CREATE UNIQUE INDEX "submission_files_storage_key_key" ON "submission_files"("storage_key");

-- CreateIndex
CREATE INDEX "submission_files_submission_id_idx" ON "submission_files"("submission_id");

-- CreateIndex
CREATE INDEX "feedbacks_enrollment_id_status_idx" ON "feedbacks"("enrollment_id", "status");

-- CreateIndex
CREATE INDEX "feedbacks_author_id_idx" ON "feedbacks"("author_id");

-- CreateIndex
CREATE UNIQUE INDEX "evaluation_criteria_plan_id_evaluator_kind_name_key" ON "evaluation_criteria"("plan_id", "evaluator_kind", "name");

-- CreateIndex
CREATE UNIQUE INDEX "evaluation_criteria_id_plan_id_evaluator_kind_key" ON "evaluation_criteria"("id", "plan_id", "evaluator_kind");

-- CreateIndex
CREATE UNIQUE INDEX "grade_levels_plan_id_label_key" ON "grade_levels"("plan_id", "label");

-- CreateIndex
CREATE UNIQUE INDEX "grade_levels_plan_id_min_score_key" ON "grade_levels"("plan_id", "min_score");

-- CreateIndex
CREATE UNIQUE INDEX "grade_levels_id_plan_id_key" ON "grade_levels"("id", "plan_id");

-- CreateIndex
CREATE INDEX "evaluations_evaluator_id_idx" ON "evaluations"("evaluator_id");

-- CreateIndex
CREATE UNIQUE INDEX "evaluations_enrollment_id_evaluator_kind_key" ON "evaluations"("enrollment_id", "evaluator_kind");

-- CreateIndex
CREATE UNIQUE INDEX "evaluations_id_plan_id_evaluator_kind_key" ON "evaluations"("id", "plan_id", "evaluator_kind");

-- CreateIndex
CREATE INDEX "evaluation_scores_criterion_id_idx" ON "evaluation_scores"("criterion_id");

-- CreateIndex
CREATE INDEX "enrollment_results_plan_id_status_idx" ON "enrollment_results"("plan_id", "status");

-- CreateIndex
CREATE INDEX "enrollment_results_grade_level_id_idx" ON "enrollment_results"("grade_level_id");

-- CreateIndex
CREATE UNIQUE INDEX "enrollment_results_enrollment_id_plan_id_key" ON "enrollment_results"("enrollment_id", "plan_id");

-- CreateIndex
CREATE UNIQUE INDEX "notifications_seq_key" ON "notifications"("seq");

-- CreateIndex
CREATE INDEX "notifications_sender_id_idx" ON "notifications"("sender_id");

-- CreateIndex
CREATE INDEX "notifications_target_plan_id_idx" ON "notifications"("target_plan_id");

-- CreateIndex
CREATE INDEX "notifications_target_group_id_idx" ON "notifications"("target_group_id");

-- CreateIndex
CREATE INDEX "notifications_created_at_idx" ON "notifications"("created_at");

-- CreateIndex
CREATE INDEX "notification_recipients_user_id_read_at_idx" ON "notification_recipients"("user_id", "read_at");

-- CreateIndex
CREATE INDEX "audit_logs_entity_type_entity_id_created_at_idx" ON "audit_logs"("entity_type", "entity_id", "created_at");

-- CreateIndex
CREATE INDEX "audit_logs_actor_id_created_at_idx" ON "audit_logs"("actor_id", "created_at");

-- CreateIndex
CREATE INDEX "audit_logs_plan_id_created_at_idx" ON "audit_logs"("plan_id", "created_at");

-- AddForeignKey
ALTER TABLE "user_roles" ADD CONSTRAINT "user_roles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_roles" ADD CONSTRAINT "user_roles_granted_by_id_fkey" FOREIGN KEY ("granted_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "refresh_tokens" ADD CONSTRAINT "refresh_tokens_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_classes" ADD CONSTRAINT "student_classes_major_id_fkey" FOREIGN KEY ("major_id") REFERENCES "majors"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_profiles" ADD CONSTRAINT "student_profiles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_profiles" ADD CONSTRAINT "student_profiles_class_id_fkey" FOREIGN KEY ("class_id") REFERENCES "student_classes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lecturer_profiles" ADD CONSTRAINT "lecturer_profiles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mentor_profiles" ADD CONSTRAINT "mentor_profiles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mentor_profiles" ADD CONSTRAINT "mentor_profiles_host_school_id_fkey" FOREIGN KEY ("host_school_id") REFERENCES "host_schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "internship_plans" ADD CONSTRAINT "internship_plans_academic_year_id_fkey" FOREIGN KEY ("academic_year_id") REFERENCES "academic_years"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "internship_plans" ADD CONSTRAINT "internship_plans_submitted_by_id_fkey" FOREIGN KEY ("submitted_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "internship_plans" ADD CONSTRAINT "internship_plans_approved_by_id_fkey" FOREIGN KEY ("approved_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "plan_status_history" ADD CONSTRAINT "plan_status_history_plan_id_fkey" FOREIGN KEY ("plan_id") REFERENCES "internship_plans"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "plan_status_history" ADD CONSTRAINT "plan_status_history_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "plan_host_schools" ADD CONSTRAINT "plan_host_schools_plan_id_fkey" FOREIGN KEY ("plan_id") REFERENCES "internship_plans"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "plan_host_schools" ADD CONSTRAINT "plan_host_schools_host_school_id_fkey" FOREIGN KEY ("host_school_id") REFERENCES "host_schools"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "plan_host_schools" ADD CONSTRAINT "plan_host_schools_confirmed_by_id_fkey" FOREIGN KEY ("confirmed_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "delegations" ADD CONSTRAINT "delegations_plan_id_fkey" FOREIGN KEY ("plan_id") REFERENCES "internship_plans"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "delegations" ADD CONSTRAINT "delegations_plan_id_host_school_id_fkey" FOREIGN KEY ("plan_id", "host_school_id") REFERENCES "plan_host_schools"("plan_id", "host_school_id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "internship_groups" ADD CONSTRAINT "internship_groups_plan_id_fkey" FOREIGN KEY ("plan_id") REFERENCES "internship_plans"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "internship_groups" ADD CONSTRAINT "internship_groups_delegation_id_plan_id_fkey" FOREIGN KEY ("delegation_id", "plan_id") REFERENCES "delegations"("id", "plan_id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "internship_groups" ADD CONSTRAINT "internship_groups_lecturer_id_fkey" FOREIGN KEY ("lecturer_id") REFERENCES "lecturer_profiles"("user_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "internship_groups" ADD CONSTRAINT "internship_groups_mentor_id_fkey" FOREIGN KEY ("mentor_id") REFERENCES "mentor_profiles"("user_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "enrollments" ADD CONSTRAINT "enrollments_plan_id_fkey" FOREIGN KEY ("plan_id") REFERENCES "internship_plans"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "enrollments" ADD CONSTRAINT "enrollments_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "student_profiles"("user_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "enrollments" ADD CONSTRAINT "enrollments_group_id_plan_id_fkey" FOREIGN KEY ("group_id", "plan_id") REFERENCES "internship_groups"("id", "plan_id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "activities" ADD CONSTRAINT "activities_group_id_fkey" FOREIGN KEY ("group_id") REFERENCES "internship_groups"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attendances" ADD CONSTRAINT "attendances_activity_id_fkey" FOREIGN KEY ("activity_id") REFERENCES "activities"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attendances" ADD CONSTRAINT "attendances_enrollment_id_fkey" FOREIGN KEY ("enrollment_id") REFERENCES "enrollments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attendances" ADD CONSTRAINT "attendances_recorded_by_id_fkey" FOREIGN KEY ("recorded_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "evidence_requirements" ADD CONSTRAINT "evidence_requirements_plan_id_fkey" FOREIGN KEY ("plan_id") REFERENCES "internship_plans"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "submissions" ADD CONSTRAINT "submissions_enrollment_id_plan_id_fkey" FOREIGN KEY ("enrollment_id", "plan_id") REFERENCES "enrollments"("id", "plan_id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "submissions" ADD CONSTRAINT "submissions_requirement_id_plan_id_fkey" FOREIGN KEY ("requirement_id", "plan_id") REFERENCES "evidence_requirements"("id", "plan_id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "submissions" ADD CONSTRAINT "submissions_reviewed_by_id_fkey" FOREIGN KEY ("reviewed_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "submission_files" ADD CONSTRAINT "submission_files_submission_id_fkey" FOREIGN KEY ("submission_id") REFERENCES "submissions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "feedbacks" ADD CONSTRAINT "feedbacks_enrollment_id_fkey" FOREIGN KEY ("enrollment_id") REFERENCES "enrollments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "feedbacks" ADD CONSTRAINT "feedbacks_activity_id_fkey" FOREIGN KEY ("activity_id") REFERENCES "activities"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "feedbacks" ADD CONSTRAINT "feedbacks_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "evaluation_criteria" ADD CONSTRAINT "evaluation_criteria_plan_id_fkey" FOREIGN KEY ("plan_id") REFERENCES "internship_plans"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "grade_levels" ADD CONSTRAINT "grade_levels_plan_id_fkey" FOREIGN KEY ("plan_id") REFERENCES "internship_plans"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "evaluations" ADD CONSTRAINT "evaluations_enrollment_id_plan_id_fkey" FOREIGN KEY ("enrollment_id", "plan_id") REFERENCES "enrollments"("id", "plan_id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "evaluations" ADD CONSTRAINT "evaluations_evaluator_id_fkey" FOREIGN KEY ("evaluator_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "evaluation_scores" ADD CONSTRAINT "evaluation_scores_evaluation_id_plan_id_evaluator_kind_fkey" FOREIGN KEY ("evaluation_id", "plan_id", "evaluator_kind") REFERENCES "evaluations"("id", "plan_id", "evaluator_kind") ON DELETE CASCADE ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "evaluation_scores" ADD CONSTRAINT "evaluation_scores_criterion_id_plan_id_evaluator_kind_fkey" FOREIGN KEY ("criterion_id", "plan_id", "evaluator_kind") REFERENCES "evaluation_criteria"("id", "plan_id", "evaluator_kind") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "enrollment_results" ADD CONSTRAINT "enrollment_results_enrollment_id_plan_id_fkey" FOREIGN KEY ("enrollment_id", "plan_id") REFERENCES "enrollments"("id", "plan_id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "enrollment_results" ADD CONSTRAINT "enrollment_results_grade_level_id_plan_id_fkey" FOREIGN KEY ("grade_level_id", "plan_id") REFERENCES "grade_levels"("id", "plan_id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "enrollment_results" ADD CONSTRAINT "enrollment_results_aggregated_by_id_fkey" FOREIGN KEY ("aggregated_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_sender_id_fkey" FOREIGN KEY ("sender_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_target_plan_id_fkey" FOREIGN KEY ("target_plan_id") REFERENCES "internship_plans"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_target_group_id_fkey" FOREIGN KEY ("target_group_id") REFERENCES "internship_groups"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notification_recipients" ADD CONSTRAINT "notification_recipients_notification_id_fkey" FOREIGN KEY ("notification_id") REFERENCES "notifications"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notification_recipients" ADD CONSTRAINT "notification_recipients_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- ---------------------------------------------------------------------------
-- Constraints Prisma Schema Language cannot express
-- ---------------------------------------------------------------------------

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
  -- Separation of duties (BR-08) has an exception for administrators,
  -- so it is checked by the API and not here.
  ADD CONSTRAINT plans_approver_recorded CHECK (
    status IN ('DRAFT', 'SUBMITTED') OR approved_by_id IS NOT NULL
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
