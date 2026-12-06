-- Step 29 Migration: Tenant-Customizable Multi-Template ID Card Engine (IdCardConfig)

CREATE TYPE "IdCardTemplateType" AS ENUM (
  'TEMPLATE_1_CURVED',
  'TEMPLATE_2_DUAL_WAVE',
  'TEMPLATE_3_STRIPE_BADGE',
  'TEMPLATE_4_BOLD_MINIMAL'
);

CREATE TYPE "IdCardCodeType" AS ENUM (
  'QR_CODE',
  'BARCODE',
  'NONE'
);

CREATE TABLE "id_card_configs" (
  "id" TEXT NOT NULL,
  "tenant_id" TEXT NOT NULL,
  "selected_template" "IdCardTemplateType" NOT NULL DEFAULT 'TEMPLATE_1_CURVED',
  "primary_color" TEXT NOT NULL DEFAULT '#7A2021',
  "secondary_color" TEXT NOT NULL DEFAULT '#0B1B4D',
  "accent_color" TEXT NOT NULL DEFAULT '#C5A059',
  "text_on_primary" TEXT NOT NULL DEFAULT '#FFFFFF',
  "show_institute_logo" BOOLEAN NOT NULL DEFAULT true,
  "show_watermark_logo" BOOLEAN NOT NULL DEFAULT true,
  "show_principal_signature" BOOLEAN NOT NULL DEFAULT true,
  "header_tagline" TEXT DEFAULT 'EIIN: 132450 • DHAKA, BANGLADESH',
  "card_language" TEXT NOT NULL DEFAULT 'BN',
  "institute_logo_url" TEXT,
  "principal_signature_url" TEXT,
  "signatory_title" TEXT NOT NULL DEFAULT 'Principal',
  "signatory_title_bn" TEXT NOT NULL DEFAULT 'অধ্যক্ষ / প্রধান শিক্ষক',
  "academic_session" TEXT NOT NULL DEFAULT '2026 - 2027',
  "validity_date" TEXT NOT NULL DEFAULT '31 Dec 2026',
  "issue_date" TEXT NOT NULL DEFAULT '01 Jan 2026',
  "institute_website" TEXT DEFAULT 'www.rizexems.com',
  "show_photo" BOOLEAN NOT NULL DEFAULT true,
  "code_type" "IdCardCodeType" NOT NULL DEFAULT 'QR_CODE',
  "field_visibility" JSONB NOT NULL DEFAULT '{"roll_or_id":true,"class_or_department":true,"section_or_shift":true,"father_name":true,"mother_name":false,"dob":true,"blood_group":true,"guardian_phone":true,"address":true,"validity_date":true,"issue_date":true,"code_type":"QR_CODE"}',
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "id_card_configs_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "id_card_configs_tenant_id_key" ON "id_card_configs"("tenant_id");

ALTER TABLE "id_card_configs" ADD CONSTRAINT "id_card_configs_tenant_id_fkey"
  FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
