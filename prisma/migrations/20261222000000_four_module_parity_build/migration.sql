-- Migration: 20261222000000_four_module_parity_build
-- Adds Routine Studio, Syllabus & Curriculum, Exams & Seat Plan, and ExamMark/ResultLock tables.

ALTER TABLE "exam_terms" ADD COLUMN IF NOT EXISTS "is_result_locked" BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS "routine_period_templates" (
  "id" TEXT NOT NULL,
  "tenant_id" TEXT NOT NULL REFERENCES "tenants"("id") ON DELETE CASCADE,
  "shift_name" TEXT NOT NULL DEFAULT 'DAY',
  "class_id" TEXT,
  "period_key" TEXT NOT NULL,
  "label" TEXT NOT NULL,
  "start_time" TEXT NOT NULL,
  "end_time" TEXT NOT NULL,
  "is_break" BOOLEAN NOT NULL DEFAULT false,
  "sort_order" INTEGER NOT NULL DEFAULT 0,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "routine_period_templates_idx" ON "routine_period_templates"("tenant_id", "shift_name", "class_id", "sort_order");

CREATE TABLE IF NOT EXISTS "routine_slots" (
  "id" TEXT NOT NULL,
  "tenant_id" TEXT NOT NULL REFERENCES "tenants"("id") ON DELETE CASCADE,
  "session_label" TEXT NOT NULL DEFAULT '2026-2027',
  "calendar_year" INTEGER NOT NULL DEFAULT 2026,
  "month_number" INTEGER NOT NULL DEFAULT 1,
  "week_number" INTEGER NOT NULL DEFAULT 1,
  "scope" TEXT NOT NULL DEFAULT 'ALL_WEEKS',
  "class_key" TEXT NOT NULL,
  "section_key" TEXT NOT NULL DEFAULT 'A',
  "shift_key" TEXT NOT NULL DEFAULT 'DAY',
  "day_of_week" TEXT NOT NULL,
  "period_key" TEXT NOT NULL,
  "start_time" TEXT NOT NULL,
  "end_time" TEXT NOT NULL,
  "subject_name" TEXT,
  "subject_code" TEXT,
  "teacher_staff_id" TEXT,
  "teacher_name" TEXT,
  "room_no" TEXT,
  "topic" TEXT,
  "is_break" BOOLEAN NOT NULL DEFAULT false,
  "is_holiday" BOOLEAN NOT NULL DEFAULT false,
  "holiday_title" TEXT,
  "is_published" BOOLEAN NOT NULL DEFAULT false,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "routine_slots_filter_idx" ON "routine_slots"("tenant_id", "session_label", "class_key", "section_key", "shift_key");
CREATE INDEX IF NOT EXISTS "routine_slots_day_idx" ON "routine_slots"("tenant_id", "day_of_week", "period_key");

CREATE TABLE IF NOT EXISTS "universal_routine_rows" (
  "id" TEXT NOT NULL,
  "tenant_id" TEXT NOT NULL REFERENCES "tenants"("id") ON DELETE CASCADE,
  "class_title" TEXT NOT NULL,
  "assembly_note" TEXT,
  "slots_json" JSONB NOT NULL,
  "notes" TEXT,
  "sort_order" INTEGER NOT NULL DEFAULT 0,
  "is_published" BOOLEAN NOT NULL DEFAULT false,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "universal_routine_rows_idx" ON "universal_routine_rows"("tenant_id", "sort_order");

CREATE TABLE IF NOT EXISTS "universal_duty_rosters" (
  "id" TEXT NOT NULL,
  "tenant_id" TEXT NOT NULL REFERENCES "tenants"("id") ON DELETE CASCADE,
  "day_of_week" TEXT NOT NULL,
  "assembly_teacher" TEXT,
  "assembly_banner" TEXT,
  "supervisors_json" JSONB NOT NULL,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY ("id"),
  UNIQUE ("tenant_id", "day_of_week")
);

CREATE TABLE IF NOT EXISTS "institute_holidays" (
  "id" TEXT NOT NULL,
  "tenant_id" TEXT NOT NULL REFERENCES "tenants"("id") ON DELETE CASCADE,
  "calendar_year" INTEGER NOT NULL,
  "title_en" TEXT NOT NULL,
  "title_bn" TEXT NOT NULL,
  "category" TEXT NOT NULL DEFAULT 'NATIONAL',
  "start_date" DATE NOT NULL,
  "end_date" DATE,
  "is_govt" BOOLEAN NOT NULL DEFAULT true,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "institute_holidays_idx" ON "institute_holidays"("tenant_id", "calendar_year", "category");

CREATE TABLE IF NOT EXISTS "syllabus_plans" (
  "id" TEXT NOT NULL,
  "tenant_id" TEXT NOT NULL REFERENCES "tenants"("id") ON DELETE CASCADE,
  "academic_year" TEXT NOT NULL DEFAULT '2026-2027',
  "class_key" TEXT NOT NULL,
  "group_stream" TEXT NOT NULL DEFAULT 'General',
  "exam_term_label" TEXT NOT NULL DEFAULT 'Annual',
  "title_en" TEXT NOT NULL,
  "title_bn" TEXT NOT NULL,
  "target_date" DATE,
  "is_locked" BOOLEAN NOT NULL DEFAULT false,
  "is_published" BOOLEAN NOT NULL DEFAULT false,
  "version_number" INTEGER NOT NULL DEFAULT 1,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "syllabus_plans_idx" ON "syllabus_plans"("tenant_id", "academic_year", "class_key");

CREATE TABLE IF NOT EXISTS "syllabus_subjects" (
  "id" TEXT NOT NULL,
  "tenant_id" TEXT NOT NULL,
  "syllabus_plan_id" TEXT NOT NULL REFERENCES "syllabus_plans"("id") ON DELETE CASCADE,
  "subject_code" TEXT NOT NULL,
  "subject_name_en" TEXT NOT NULL,
  "subject_name_bn" TEXT NOT NULL,
  "full_marks" INTEGER NOT NULL DEFAULT 100,
  "cq_marks" INTEGER NOT NULL DEFAULT 70,
  "mcq_marks" INTEGER NOT NULL DEFAULT 30,
  "practical_marks" INTEGER NOT NULL DEFAULT 0,
  "pass_marks" INTEGER NOT NULL DEFAULT 33,
  "teacher_staff_id" TEXT,
  "teacher_name" TEXT,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "syllabus_subjects_idx" ON "syllabus_subjects"("tenant_id", "syllabus_plan_id");

CREATE TABLE IF NOT EXISTS "syllabus_chapters" (
  "id" TEXT NOT NULL,
  "tenant_id" TEXT NOT NULL,
  "syllabus_subject_id" TEXT NOT NULL REFERENCES "syllabus_subjects"("id") ON DELETE CASCADE,
  "title_en" TEXT NOT NULL,
  "title_bn" TEXT NOT NULL,
  "sub_topics_count" INTEGER NOT NULL DEFAULT 3,
  "bloom_level" TEXT NOT NULL DEFAULT 'UNDERSTAND',
  "assessment_type" TEXT NOT NULL DEFAULT 'WRITTEN',
  "weight_percent" INTEGER NOT NULL DEFAULT 10,
  "priority" TEXT NOT NULL DEFAULT 'MEDIUM',
  "target_month" INTEGER NOT NULL DEFAULT 1,
  "target_week" INTEGER NOT NULL DEFAULT 1,
  "allocated_periods" INTEGER NOT NULL DEFAULT 6,
  "completed_periods" INTEGER NOT NULL DEFAULT 0,
  "is_completed" BOOLEAN NOT NULL DEFAULT false,
  "completed_at" TIMESTAMPTZ,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "syllabus_chapters_idx" ON "syllabus_chapters"("tenant_id", "syllabus_subject_id", "target_month");

CREATE TABLE IF NOT EXISTS "syllabus_resources" (
  "id" TEXT NOT NULL,
  "tenant_id" TEXT NOT NULL,
  "syllabus_plan_id" TEXT NOT NULL REFERENCES "syllabus_plans"("id") ON DELETE CASCADE,
  "title_en" TEXT NOT NULL,
  "title_bn" TEXT,
  "resource_type" TEXT NOT NULL DEFAULT 'PDF',
  "file_url" TEXT NOT NULL,
  "file_size_bytes" INTEGER,
  "uploaded_by" TEXT,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "syllabus_audit_logs" (
  "id" TEXT NOT NULL,
  "tenant_id" TEXT NOT NULL,
  "syllabus_plan_id" TEXT NOT NULL REFERENCES "syllabus_plans"("id") ON DELETE CASCADE,
  "action" TEXT NOT NULL,
  "summary" TEXT NOT NULL,
  "actor_name" TEXT,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "exam_halls" (
  "id" TEXT NOT NULL,
  "tenant_id" TEXT NOT NULL REFERENCES "tenants"("id") ON DELETE CASCADE,
  "name" TEXT NOT NULL,
  "code" TEXT NOT NULL,
  "building" TEXT,
  "floor_no" TEXT,
  "rows_count" INTEGER NOT NULL DEFAULT 5,
  "cols_count" INTEGER NOT NULL DEFAULT 4,
  "seats_per_bench" INTEGER NOT NULL DEFAULT 2,
  "anti_copy_sets" INTEGER NOT NULL DEFAULT 4,
  "has_cctv" BOOLEAN NOT NULL DEFAULT false,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY ("id"),
  UNIQUE ("tenant_id", "code")
);

CREATE TABLE IF NOT EXISTS "exam_schedule_slots" (
  "id" TEXT NOT NULL,
  "tenant_id" TEXT NOT NULL REFERENCES "tenants"("id") ON DELETE CASCADE,
  "exam_id" TEXT NOT NULL,
  "class_key" TEXT NOT NULL,
  "section_key" TEXT,
  "subject_code" TEXT NOT NULL,
  "subject_name" TEXT NOT NULL,
  "paper" TEXT NOT NULL DEFAULT 'COMBINED',
  "group_stream" TEXT NOT NULL DEFAULT 'COMPULSORY',
  "exam_date" DATE NOT NULL,
  "start_time" TEXT NOT NULL,
  "end_time" TEXT NOT NULL,
  "cq_marks" INTEGER NOT NULL DEFAULT 70,
  "mcq_marks" INTEGER NOT NULL DEFAULT 30,
  "practical_marks" INTEGER NOT NULL DEFAULT 0,
  "hall_id" TEXT,
  "hall_name" TEXT,
  "invigilator_staff_id" TEXT,
  "invigilator_name" TEXT,
  "duty_role" TEXT NOT NULL DEFAULT 'INVIGILATOR',
  "duty_status" TEXT NOT NULL DEFAULT 'ASSIGNED',
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "exam_schedule_slots_idx" ON "exam_schedule_slots"("tenant_id", "exam_id", "exam_date");

CREATE TABLE IF NOT EXISTS "exam_incidents" (
  "id" TEXT NOT NULL,
  "tenant_id" TEXT NOT NULL REFERENCES "tenants"("id") ON DELETE CASCADE,
  "exam_id" TEXT NOT NULL,
  "roll_number" TEXT NOT NULL,
  "candidate_name" TEXT NOT NULL,
  "hall_name" TEXT,
  "incident_type" TEXT NOT NULL,
  "description" TEXT NOT NULL,
  "action_taken" TEXT,
  "recorded_by_name" TEXT,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "exam_incidents_idx" ON "exam_incidents"("tenant_id", "exam_id");

CREATE TABLE IF NOT EXISTS "exam_seat_plans" (
  "id" TEXT NOT NULL,
  "tenant_id" TEXT NOT NULL REFERENCES "tenants"("id") ON DELETE CASCADE,
  "exam_id" TEXT NOT NULL,
  "exam_title" TEXT NOT NULL,
  "class_key" TEXT NOT NULL,
  "section_key" TEXT,
  "academic_year" TEXT NOT NULL DEFAULT '2026',
  "strategy" TEXT NOT NULL DEFAULT 'COLUMN_TOP_DOWN',
  "set_pattern" TEXT NOT NULL DEFAULT 'CHECKERBOARD',
  "set_count" INTEGER NOT NULL DEFAULT 4,
  "gender_filter" TEXT NOT NULL DEFAULT 'ALL',
  "gender_rule" TEXT NOT NULL DEFAULT 'MIXED',
  "allocations_json" JSONB NOT NULL,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "exam_seat_plans_idx" ON "exam_seat_plans"("tenant_id", "exam_id", "class_key");

CREATE TABLE IF NOT EXISTS "exam_marks" (
  "id" TEXT NOT NULL,
  "tenant_id" TEXT NOT NULL REFERENCES "tenants"("id") ON DELETE CASCADE,
  "exam_id" TEXT NOT NULL,
  "student_id" TEXT NOT NULL,
  "subject_id" TEXT NOT NULL,
  "is_absent" BOOLEAN NOT NULL DEFAULT false,
  "cq_marks" DECIMAL(6,2) NOT NULL DEFAULT 0,
  "mcq_marks" DECIMAL(6,2) NOT NULL DEFAULT 0,
  "practical_marks" DECIMAL(6,2) NOT NULL DEFAULT 0,
  "oral_marks" DECIMAL(6,2) NOT NULL DEFAULT 0,
  "total_marks" DECIMAL(6,2) NOT NULL DEFAULT 0,
  "grade" TEXT,
  "grade_point" DECIMAL(4,2),
  "remarks" TEXT,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY ("id"),
  UNIQUE ("tenant_id", "exam_id", "student_id", "subject_id")
);
CREATE INDEX IF NOT EXISTS "exam_marks_idx" ON "exam_marks"("tenant_id", "exam_id");
