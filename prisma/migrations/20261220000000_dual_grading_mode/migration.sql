-- CreateEnum
DO $$ BEGIN
    CREATE TYPE "GradingMode" AS ENUM ('GPA_LETTER', 'MADRASA_DIVISION');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- AlterTable
ALTER TABLE "tenant_exam_configs"
ADD COLUMN IF NOT EXISTS "grading_mode" "GradingMode" NOT NULL DEFAULT 'GPA_LETTER',
ADD COLUMN IF NOT EXISTS "grading_scale_json" JSONB,
ADD COLUMN IF NOT EXISTS "madrasa_tiers_json" JSONB;
