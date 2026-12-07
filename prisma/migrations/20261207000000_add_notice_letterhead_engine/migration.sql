-- Step 34 Migration: Institutional Letterhead & Official Printable Notice Engine

CREATE TYPE "LetterheadHeaderStyle" AS ENUM ('CENTERED_CLASSIC', 'LEFT_LOGO_SPLIT', 'CUSTOM_BANNER');

CREATE TABLE "notice_letterhead_configs" (
  "id" TEXT NOT NULL,
  "tenant_id" TEXT NOT NULL,
  "header_style" "LetterheadHeaderStyle" NOT NULL DEFAULT 'CENTERED_CLASSIC',
  "custom_banner_url" TEXT,
  "show_institute_logo" BOOLEAN NOT NULL DEFAULT true,
  "show_eiin_reg" BOOLEAN NOT NULL DEFAULT true,
  "show_address_contact" BOOLEAN NOT NULL DEFAULT true,
  "show_subtitle_motto" BOOLEAN NOT NULL DEFAULT true,
  "show_watermark_logo" BOOLEAN NOT NULL DEFAULT true,
  "show_qr_verification" BOOLEAN NOT NULL DEFAULT true,
  "subtitle_motto" TEXT DEFAULT 'স্থাপিত: ২০০৫ | পাঠদানের অনুমতিপ্রাপ্ত',
  "primary_color" TEXT NOT NULL DEFAULT '#1e3a8a',
  "font_family" TEXT NOT NULL DEFAULT 'Hind Siliguri',
  "memo_prefix" TEXT NOT NULL DEFAULT 'স্মারক নং: EMS/২০২৬/',
  "next_memo_seq" INTEGER NOT NULL DEFAULT 1,
  "date_format" TEXT NOT NULL DEFAULT 'BN',
  "show_principal_signature" BOOLEAN NOT NULL DEFAULT true,
  "principal_signature_url" TEXT,
  "principal_title" TEXT NOT NULL DEFAULT 'অধ্যক্ষ / প্রধান শিক্ষক',
  "show_co_signatory" BOOLEAN NOT NULL DEFAULT false,
  "co_signatory_title" TEXT NOT NULL DEFAULT 'পরীক্ষা নিয়ন্ত্রক / সভাপতি',
  "co_signatory_signature_url" TEXT,
  "footer_text" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "notice_letterhead_configs_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "notices" (
  "id" TEXT NOT NULL,
  "tenant_id" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "category" TEXT NOT NULL DEFAULT 'GENERAL',
  "memo_number" TEXT NOT NULL,
  "publish_date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "body_html" TEXT NOT NULL,
  "attachment_url" TEXT,
  "audiences" JSONB NOT NULL DEFAULT '["PUBLIC","ALL_STUDENTS"]',
  "class_id" TEXT,
  "section_id" TEXT,
  "verify_token" TEXT NOT NULL,
  "is_published" BOOLEAN NOT NULL DEFAULT true,
  "created_by_id" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "notices_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "notice_letterhead_configs_tenant_id_key" ON "notice_letterhead_configs"("tenant_id");
CREATE UNIQUE INDEX "notices_verify_token_key" ON "notices"("verify_token");
CREATE INDEX "notices_tenant_id_category_publish_date_idx" ON "notices"("tenant_id", "category", "publish_date");

ALTER TABLE "notice_letterhead_configs" ADD CONSTRAINT "notice_letterhead_configs_tenant_id_fkey"
  FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "notices" ADD CONSTRAINT "notices_tenant_id_fkey"
  FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
