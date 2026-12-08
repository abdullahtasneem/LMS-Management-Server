-- Step 40: Unified TenantConfig for Centralized Customization & Module Toggles
CREATE TABLE IF NOT EXISTS "tenant_configs" (
  "id" TEXT NOT NULL,
  "tenant_id" TEXT NOT NULL,
  "default_language" TEXT NOT NULL DEFAULT 'BN',
  "default_theme" TEXT NOT NULL DEFAULT 'LIGHT',
  "primary_color" TEXT NOT NULL DEFAULT '#4f46e5',
  "secondary_color" TEXT NOT NULL DEFAULT '#0f172a',
  "logo_url" TEXT,
  "seal_url" TEXT,
  "principal_signature_url" TEXT,
  "terminology_json" JSONB,
  "enable_attendance_biometric" BOOLEAN NOT NULL DEFAULT true,
  "enable_hifz_tracker" BOOLEAN NOT NULL DEFAULT false,
  "enable_online_payments" BOOLEAN NOT NULL DEFAULT true,
  "enable_whatsapp_n8n" BOOLEAN NOT NULL DEFAULT true,
  "enable_sms_gateway" BOOLEAN NOT NULL DEFAULT true,
  "enable_mini_lms" BOOLEAN NOT NULL DEFAULT true,
  "enable_ai_question_gen" BOOLEAN NOT NULL DEFAULT true,
  "enable_otp_gate_pass" BOOLEAN NOT NULL DEFAULT true,
  "enable_public_website" BOOLEAN NOT NULL DEFAULT true,
  "extra_settings_json" JSONB,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "tenant_configs_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "tenant_configs_tenant_id_key" ON "tenant_configs"("tenant_id");

ALTER TABLE "tenant_configs"
  DROP CONSTRAINT IF EXISTS "tenant_configs_tenant_id_fkey";
ALTER TABLE "tenant_configs"
  ADD CONSTRAINT "tenant_configs_tenant_id_fkey"
  FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
