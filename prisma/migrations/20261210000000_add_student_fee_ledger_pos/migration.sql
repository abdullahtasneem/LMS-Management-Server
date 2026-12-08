-- Step 37: BillingFrequency on FeeHead + StudentFeeLedger for Month-Wise Auto-Due Billing & Smart POS
DO $$ BEGIN
  CREATE TYPE "BillingFrequency" AS ENUM ('MONTHLY', 'ONE_TIME', 'PER_EXAM', 'ON_DEMAND');
EXCEPTION WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  CREATE TYPE "LedgerItemStatus" AS ENUM ('UNPAID', 'PARTIAL', 'PAID', 'WAIVED');
EXCEPTION WHEN duplicate_object THEN null;
END $$;

ALTER TABLE "fee_heads"
  ADD COLUMN IF NOT EXISTS "billing_frequency" "BillingFrequency" NOT NULL DEFAULT 'MONTHLY',
  ADD COLUMN IF NOT EXISTS "late_fine_amount" DECIMAL(8, 2) DEFAULT 0.00,
  ADD COLUMN IF NOT EXISTS "late_fine_after_day" INTEGER DEFAULT 10;

CREATE TABLE IF NOT EXISTS "student_fee_ledgers" (
  "id" TEXT NOT NULL,
  "tenant_id" TEXT NOT NULL,
  "student_id" TEXT NOT NULL,
  "academic_session_id" TEXT,
  "fee_head_id" TEXT NOT NULL,
  "exam_term_id" TEXT,
  "billing_frequency" "BillingFrequency" NOT NULL DEFAULT 'MONTHLY',
  "month_index" INTEGER,
  "month_name" TEXT,
  "year" INTEGER NOT NULL DEFAULT 2026,
  "base_amount" DECIMAL(10, 2) NOT NULL,
  "discount_amount" DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  "late_fine" DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  "net_amount" DECIMAL(10, 2) NOT NULL,
  "paid_amount" DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  "due_amount" DECIMAL(10, 2) NOT NULL,
  "status" "LedgerItemStatus" NOT NULL DEFAULT 'UNPAID',
  "receipt_number" TEXT,
  "voided_at" TIMESTAMP(3),
  "void_reason" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "student_fee_ledgers_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "student_fee_ledgers_tenant_id_student_id_year_month_index_idx"
  ON "student_fee_ledgers"("tenant_id", "student_id", "year", "month_index");
CREATE INDEX IF NOT EXISTS "student_fee_ledgers_tenant_id_status_idx"
  ON "student_fee_ledgers"("tenant_id", "status");

ALTER TABLE "student_fee_ledgers"
  DROP CONSTRAINT IF EXISTS "student_fee_ledgers_tenant_id_fkey";
ALTER TABLE "student_fee_ledgers"
  ADD CONSTRAINT "student_fee_ledgers_tenant_id_fkey"
  FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "student_fee_ledgers"
  DROP CONSTRAINT IF EXISTS "student_fee_ledgers_fee_head_id_fkey";
ALTER TABLE "student_fee_ledgers"
  ADD CONSTRAINT "student_fee_ledgers_fee_head_id_fkey"
  FOREIGN KEY ("fee_head_id") REFERENCES "fee_heads"("id") ON DELETE CASCADE ON UPDATE CASCADE;
