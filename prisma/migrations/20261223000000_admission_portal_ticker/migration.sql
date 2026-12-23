-- Migration: 20261223000000_admission_portal_ticker
-- Adds Notice Ticker fields + Online Admission Campaign & Application tables.

ALTER TABLE "cms_website_configs" ADD COLUMN IF NOT EXISTS "ticker_enabled" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "cms_website_configs" ADD COLUMN IF NOT EXISTS "ticker_speed" TEXT NOT NULL DEFAULT 'NORMAL';

ALTER TABLE "cms_notices" ADD COLUMN IF NOT EXISTS "show_in_ticker" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "cms_notices" ADD COLUMN IF NOT EXISTS "ticker_link_url" TEXT;
ALTER TABLE "cms_notices" ADD COLUMN IF NOT EXISTS "ticker_start_at" TIMESTAMPTZ;
ALTER TABLE "cms_notices" ADD COLUMN IF NOT EXISTS "ticker_expires_at" TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS "admission_campaign_configs" (
  "id" TEXT NOT NULL,
  "tenant_id" TEXT NOT NULL UNIQUE REFERENCES "tenants"("id") ON DELETE CASCADE,
  "is_open" BOOLEAN NOT NULL DEFAULT false,
  "active_session" TEXT NOT NULL DEFAULT '2026',
  "start_date" DATE,
  "end_date" DATE,
  "open_classes_json" JSONB,
  "seat_limits_json" JSONB,
  "admission_fee_amount" DECIMAL(10,2) NOT NULL DEFAULT 500,
  "payment_instructions_en" TEXT,
  "payment_instructions_bn" TEXT,
  "banner_text_en" TEXT,
  "banner_text_bn" TEXT,
  "instructions_en" TEXT,
  "instructions_bn" TEXT,
  "required_docs_json" JSONB,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "admission_applications" (
  "id" TEXT NOT NULL,
  "tenant_id" TEXT NOT NULL REFERENCES "tenants"("id") ON DELETE CASCADE,
  "tracking_id" TEXT NOT NULL,
  "session_label" TEXT NOT NULL DEFAULT '2026',
  "target_class" TEXT NOT NULL,
  "group_or_shift" TEXT,
  "full_name_en" TEXT NOT NULL,
  "full_name_bn" TEXT,
  "date_of_birth" DATE,
  "gender" TEXT NOT NULL DEFAULT 'MALE',
  "religion" TEXT,
  "blood_group" TEXT,
  "birth_cert_number" TEXT NOT NULL,
  "previous_school" TEXT,
  "last_exam_class" TEXT,
  "previous_roll_gpa" TEXT,
  "father_name" TEXT NOT NULL,
  "mother_name" TEXT,
  "guardian_name" TEXT,
  "guardian_phone" TEXT NOT NULL,
  "guardian_email" TEXT,
  "present_address" TEXT,
  "permanent_address" TEXT,
  "documents_json" JSONB,
  "photo_url" TEXT,
  "status" TEXT NOT NULL DEFAULT 'PENDING_VERIFICATION',
  "status_note" TEXT,
  "converted_student_id" TEXT,
  "created_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  "updated_at" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY ("id"),
  UNIQUE ("tenant_id", "tracking_id")
);
CREATE INDEX IF NOT EXISTS "admission_app_bcert_idx" ON "admission_applications"("tenant_id", "session_label", "birth_cert_number");
CREATE INDEX IF NOT EXISTS "admission_app_status_idx" ON "admission_applications"("tenant_id", "status");
