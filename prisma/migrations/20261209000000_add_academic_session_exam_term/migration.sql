-- Step 36: AcademicSession & ExamTerm (Customizable Exam Term / Session Manager)
CREATE TABLE IF NOT EXISTS "academic_sessions" (
  "id" TEXT NOT NULL,
  "tenant_id" TEXT NOT NULL,
  "name_en" TEXT NOT NULL,
  "name_bn" TEXT NOT NULL,
  "start_date" DATE,
  "end_date" DATE,
  "is_current" BOOLEAN NOT NULL DEFAULT false,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "academic_sessions_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "academic_sessions_tenant_id_name_en_key" ON "academic_sessions"("tenant_id", "name_en");
CREATE INDEX IF NOT EXISTS "academic_sessions_tenant_id_is_current_idx" ON "academic_sessions"("tenant_id", "is_current");

ALTER TABLE "academic_sessions"
  DROP CONSTRAINT IF EXISTS "academic_sessions_tenant_id_fkey";
ALTER TABLE "academic_sessions"
  ADD CONSTRAINT "academic_sessions_tenant_id_fkey"
  FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE IF NOT EXISTS "exam_terms" (
  "id" TEXT NOT NULL,
  "tenant_id" TEXT NOT NULL,
  "academic_session_id" TEXT NOT NULL,
  "name_en" TEXT NOT NULL,
  "name_bn" TEXT NOT NULL,
  "short_code" TEXT NOT NULL,
  "exam_type" TEXT NOT NULL DEFAULT 'TERMINAL',
  "weightage_percentage" DECIMAL(5, 2) NOT NULL DEFAULT 100,
  "applicable_class_ids" JSONB,
  "start_date" DATE,
  "end_date" DATE,
  "sort_order" INTEGER NOT NULL DEFAULT 0,
  "status" TEXT NOT NULL DEFAULT 'UPCOMING',
  "is_result_published" BOOLEAN NOT NULL DEFAULT false,
  "is_archived" BOOLEAN NOT NULL DEFAULT false,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "exam_terms_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "exam_terms_tenant_id_academic_session_id_sort_order_idx" ON "exam_terms"("tenant_id", "academic_session_id", "sort_order");

ALTER TABLE "exam_terms"
  DROP CONSTRAINT IF EXISTS "exam_terms_tenant_id_fkey";
ALTER TABLE "exam_terms"
  ADD CONSTRAINT "exam_terms_tenant_id_fkey"
  FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "exam_terms"
  DROP CONSTRAINT IF EXISTS "exam_terms_academic_session_id_fkey";
ALTER TABLE "exam_terms"
  ADD CONSTRAINT "exam_terms_academic_session_id_fkey"
  FOREIGN KEY ("academic_session_id") REFERENCES "academic_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
