-- CreateEnum
DO $$ BEGIN
    CREATE TYPE "LeaveRequestStatus" AS ENUM ('DRAFT', 'PENDING_TEACHER', 'ESCALATED_PENDING', 'APPROVED', 'REJECTED', 'CANCELLED');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- CreateTable
CREATE TABLE IF NOT EXISTS "leave_approval_policies" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "class_id" TEXT,
    "department_id" TEXT,
    "max_direct_hours" DOUBLE PRECISION NOT NULL DEFAULT 6,
    "max_direct_days" DOUBLE PRECISION,
    "allow_teacher_direct_approve" BOOLEAN NOT NULL DEFAULT true,
    "escalation_target_role" TEXT NOT NULL DEFAULT 'INSTITUTE_ADMIN',
    "approver_staff_id" TEXT,
    "approver_user_id" TEXT,
    "fallback_role" TEXT NOT NULL DEFAULT 'CO_ADMIN',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "leave_approval_policies_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "leave_approval_policies_tenant_id_class_id_department_id_idx"
ON "leave_approval_policies"("tenant_id", "class_id", "department_id");

-- CreateTable
CREATE TABLE IF NOT EXISTS "leave_requests" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "student_id" TEXT NOT NULL,
    "class_id" TEXT,
    "section_id" TEXT,
    "submitted_by_user_id" TEXT,
    "submitted_by_role" TEXT,
    "start_at" TIMESTAMP(3) NOT NULL,
    "end_at" TIMESTAMP(3) NOT NULL,
    "duration_hours" DOUBLE PRECISION NOT NULL,
    "duration_days" DOUBLE PRECISION NOT NULL,
    "reason" TEXT NOT NULL,
    "attachment_url" TEXT,
    "status" "LeaveRequestStatus" NOT NULL DEFAULT 'PENDING_TEACHER',
    "policy_id" TEXT,
    "approved_by_user_id" TEXT,
    "approved_by_role" TEXT,
    "escalated_to_user_id" TEXT,
    "escalated_to_role" TEXT,
    "rejection_reason" TEXT,
    "decided_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "leave_requests_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "leave_requests_tenant_id_status_idx" ON "leave_requests"("tenant_id", "status");
CREATE INDEX IF NOT EXISTS "leave_requests_tenant_id_student_id_idx" ON "leave_requests"("tenant_id", "student_id");

-- CreateTable
CREATE TABLE IF NOT EXISTS "leave_approval_logs" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "leave_request_id" TEXT NOT NULL,
    "actor_user_id" TEXT,
    "actor_role" TEXT,
    "action" TEXT NOT NULL,
    "from_status" "LeaveRequestStatus",
    "to_status" "LeaveRequestStatus" NOT NULL,
    "note" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "leave_approval_logs_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "leave_approval_logs_tenant_id_leave_request_id_idx" ON "leave_approval_logs"("tenant_id", "leave_request_id");

DO $$ BEGIN
    ALTER TABLE "leave_approval_logs"
    ADD CONSTRAINT "leave_approval_logs_leave_request_id_fkey"
    FOREIGN KEY ("leave_request_id") REFERENCES "leave_requests"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;
