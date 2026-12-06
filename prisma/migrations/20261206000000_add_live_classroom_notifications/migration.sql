-- Step 32 Migration: Dual-Mode Live Online Classroom & Targeted Student Notifications

CREATE TYPE "LiveClassMode" AS ENUM ('EXTERNAL_LINK', 'IN_APP_BUILT_IN');
CREATE TYPE "LiveClassStatus" AS ENUM ('SCHEDULED', 'LIVE', 'ENDED');

CREATE TABLE "live_class_sessions" (
  "id" TEXT NOT NULL,
  "tenant_id" TEXT NOT NULL,
  "class_id" TEXT NOT NULL,
  "section_id" TEXT,
  "subject_id" TEXT NOT NULL,
  "teacher_id" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "mode" "LiveClassMode" NOT NULL DEFAULT 'IN_APP_BUILT_IN',
  "meeting_url" TEXT,
  "room_slug" TEXT,
  "status" "LiveClassStatus" NOT NULL DEFAULT 'LIVE',
  "scheduled_at" TIMESTAMP(3),
  "started_at" TIMESTAMP(3) DEFAULT CURRENT_TIMESTAMP,
  "ended_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "live_class_sessions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "live_attendance_logs" (
  "id" TEXT NOT NULL,
  "tenant_id" TEXT NOT NULL,
  "session_id" TEXT NOT NULL,
  "student_id" TEXT NOT NULL,
  "joined_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "live_attendance_logs_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "notifications" (
  "id" TEXT NOT NULL,
  "tenant_id" TEXT NOT NULL,
  "user_id" TEXT NOT NULL,
  "student_id" TEXT,
  "class_id" TEXT,
  "section_id" TEXT,
  "session_id" TEXT,
  "type" TEXT NOT NULL DEFAULT 'LIVE_CLASS',
  "title" TEXT NOT NULL,
  "message" TEXT NOT NULL,
  "action_url" TEXT,
  "is_read" BOOLEAN NOT NULL DEFAULT false,
  "read_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "live_class_sessions_tenant_id_class_id_status_idx" ON "live_class_sessions"("tenant_id", "class_id", "status");
CREATE INDEX "live_class_sessions_tenant_id_section_id_status_idx" ON "live_class_sessions"("tenant_id", "section_id", "status");
CREATE UNIQUE INDEX "live_attendance_logs_session_id_student_id_key" ON "live_attendance_logs"("session_id", "student_id");
CREATE INDEX "live_attendance_logs_tenant_id_student_id_idx" ON "live_attendance_logs"("tenant_id", "student_id");
CREATE INDEX "notifications_tenant_id_user_id_is_read_idx" ON "notifications"("tenant_id", "user_id", "is_read");
CREATE INDEX "notifications_session_id_idx" ON "notifications"("session_id");

ALTER TABLE "live_class_sessions" ADD CONSTRAINT "live_class_sessions_tenant_id_fkey"
  FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "live_class_sessions" ADD CONSTRAINT "live_class_sessions_class_id_fkey"
  FOREIGN KEY ("class_id") REFERENCES "academic_classes"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "live_class_sessions" ADD CONSTRAINT "live_class_sessions_section_id_fkey"
  FOREIGN KEY ("section_id") REFERENCES "sections"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "live_class_sessions" ADD CONSTRAINT "live_class_sessions_subject_id_fkey"
  FOREIGN KEY ("subject_id") REFERENCES "subjects"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "live_class_sessions" ADD CONSTRAINT "live_class_sessions_teacher_id_fkey"
  FOREIGN KEY ("teacher_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "live_attendance_logs" ADD CONSTRAINT "live_attendance_logs_tenant_id_fkey"
  FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "live_attendance_logs" ADD CONSTRAINT "live_attendance_logs_session_id_fkey"
  FOREIGN KEY ("session_id") REFERENCES "live_class_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "live_attendance_logs" ADD CONSTRAINT "live_attendance_logs_student_id_fkey"
  FOREIGN KEY ("student_id") REFERENCES "student_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "notifications" ADD CONSTRAINT "notifications_tenant_id_fkey"
  FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_user_id_fkey"
  FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_session_id_fkey"
  FOREIGN KEY ("session_id") REFERENCES "live_class_sessions"("id") ON DELETE SET NULL ON UPDATE CASCADE;
