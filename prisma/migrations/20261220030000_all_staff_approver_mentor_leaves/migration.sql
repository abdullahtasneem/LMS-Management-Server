-- AlterTable
ALTER TABLE "leave_approval_policies"
ADD COLUMN IF NOT EXISTS "primary_approver_staff_id" TEXT,
ADD COLUMN IF NOT EXISTS "escalation_approver_staff_id" TEXT;

-- AlterTable
ALTER TABLE "leave_requests"
ALTER COLUMN "student_id" DROP NOT NULL,
ADD COLUMN IF NOT EXISTS "request_scope" TEXT NOT NULL DEFAULT 'STUDENT',
ADD COLUMN IF NOT EXISTS "staff_id" TEXT,
ADD COLUMN IF NOT EXISTS "mentor_staff_id" TEXT,
ADD COLUMN IF NOT EXISTS "escalated_to_staff_id" TEXT;
