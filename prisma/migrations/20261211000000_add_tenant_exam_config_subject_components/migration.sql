-- Step 39: TenantExamConfig & Granular Subject Mark Components
DO $$ BEGIN
  CREATE TYPE "MarkingMode" AS ENUM ('SINGLE_TOTAL', 'COMPONENT_BASED');
EXCEPTION WHEN duplicate_object THEN null;
END $$;

ALTER TABLE "subjects"
  ADD COLUMN IF NOT EXISTS "has_cq" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS "cq_full_marks" INTEGER NOT NULL DEFAULT 70,
  ADD COLUMN IF NOT EXISTS "cq_pass_marks" INTEGER NOT NULL DEFAULT 23,
  ADD COLUMN IF NOT EXISTS "has_mcq" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS "mcq_full_marks" INTEGER NOT NULL DEFAULT 30,
  ADD COLUMN IF NOT EXISTS "mcq_pass_marks" INTEGER NOT NULL DEFAULT 10,
  ADD COLUMN IF NOT EXISTS "has_practical" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "practical_full_marks" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "practical_pass_marks" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "has_oral_or_ct" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "oral_full_marks" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "oral_pass_marks" INTEGER NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS "tenant_exam_configs" (
  "id" TEXT NOT NULL,
  "tenant_id" TEXT NOT NULL,
  "marking_mode" "MarkingMode" NOT NULL DEFAULT 'COMPONENT_BASED',
  "enable_cq" BOOLEAN NOT NULL DEFAULT true,
  "enable_mcq" BOOLEAN NOT NULL DEFAULT true,
  "enable_practical" BOOLEAN NOT NULL DEFAULT false,
  "enable_assignment_or_oral" BOOLEAN NOT NULL DEFAULT false,
  "show_absent_checkbox" BOOLEAN NOT NULL DEFAULT true,
  "cq_label_en" TEXT NOT NULL DEFAULT 'CQ / Written',
  "cq_label_bn" TEXT NOT NULL DEFAULT 'রচনামূলক (CQ)',
  "mcq_label_en" TEXT NOT NULL DEFAULT 'MCQ',
  "mcq_label_bn" TEXT NOT NULL DEFAULT 'নৈর্ব্যক্তিক (MCQ)',
  "practical_label_en" TEXT NOT NULL DEFAULT 'Practical',
  "practical_label_bn" TEXT NOT NULL DEFAULT 'ব্যবহারিক (Practical)',
  "oral_label_en" TEXT NOT NULL DEFAULT 'Oral / CT',
  "oral_label_bn" TEXT NOT NULL DEFAULT 'মৌখিক / সি.টি',
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "tenant_exam_configs_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "tenant_exam_configs_tenant_id_key" ON "tenant_exam_configs"("tenant_id");

ALTER TABLE "tenant_exam_configs"
  DROP CONSTRAINT IF EXISTS "tenant_exam_configs_tenant_id_fkey";
ALTER TABLE "tenant_exam_configs"
  ADD CONSTRAINT "tenant_exam_configs_tenant_id_fkey"
  FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
