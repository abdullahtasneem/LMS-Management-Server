-- Step 35: Extend ExpenseCategory & ExpenseVoucher for 100% Customizable Expense Heads & Printable Vouchers
ALTER TABLE "expense_categories"
  ADD COLUMN IF NOT EXISTS "description" TEXT,
  ADD COLUMN IF NOT EXISTS "monthly_budget_limit" DECIMAL(12, 2),
  ADD COLUMN IF NOT EXISTS "is_active" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS "is_system_locked" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "sort_order" INTEGER NOT NULL DEFAULT 0;

ALTER TABLE "expense_vouchers"
  ADD COLUMN IF NOT EXISTS "reference_no" TEXT,
  ADD COLUMN IF NOT EXISTS "attachment_url" TEXT,
  ADD COLUMN IF NOT EXISTS "prepared_by" TEXT,
  ADD COLUMN IF NOT EXISTS "approved_by" TEXT,
  ADD COLUMN IF NOT EXISTS "verify_token" TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS "expense_vouchers_verify_token_key" ON "expense_vouchers"("verify_token");
