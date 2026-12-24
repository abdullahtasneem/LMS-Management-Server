-- Current sql file was generated after introspecting the database
-- If you want to run this migration please uncomment this code before executing migrations
/*
CREATE TYPE "public"."AiGenType" AS ENUM('QUESTION_PAPER', 'LESSON_PLAN');--> statement-breakpoint
CREATE TYPE "public"."AiQuestionCategory" AS ENUM('CQ', 'MCQ', 'MADRASA_ARABIC', 'SHORT_LONG', 'LESSON_PLAN');--> statement-breakpoint
CREATE TYPE "public"."AttendanceMethod" AS ENUM('MANUAL', 'RFID_CARD', 'BIOMETRIC_FINGERPRINT', 'FACIAL_RECOGNITION', 'WEBHOOK_DEVICE');--> statement-breakpoint
CREATE TYPE "public"."AttendanceStatus" AS ENUM('PRESENT', 'ABSENT', 'LATE', 'LEAVE', 'HALF_DAY');--> statement-breakpoint
CREATE TYPE "public"."BillingCycle" AS ENUM('MONTHLY', 'QUARTERLY', 'HALF_YEARLY', 'YEARLY');--> statement-breakpoint
CREATE TYPE "public"."BillingFrequency" AS ENUM('MONTHLY', 'ONE_TIME', 'PER_EXAM', 'ON_DEMAND');--> statement-breakpoint
CREATE TYPE "public"."BillingModel" AS ENUM('FIXED_MONTHLY', 'PER_STUDENT');--> statement-breakpoint
CREATE TYPE "public"."BloodGroup" AS ENUM('A_POSITIVE', 'A_NEGATIVE', 'B_POSITIVE', 'B_NEGATIVE', 'AB_POSITIVE', 'AB_NEGATIVE', 'O_POSITIVE', 'O_NEGATIVE');--> statement-breakpoint
CREATE TYPE "public"."CommunicationChannel" AS ENUM('SMS', 'WHATSAPP', 'N8N_WEBHOOK', 'EMAIL');--> statement-breakpoint
CREATE TYPE "public"."DeliveryStatus" AS ENUM('PENDING', 'SENT', 'DELIVERED', 'FAILED');--> statement-breakpoint
CREATE TYPE "public"."DiscountType" AS ENUM('NONE', 'FIXED_AMOUNT', 'PERCENTAGE', 'CUSTOM_FINAL_FEE');--> statement-breakpoint
CREATE TYPE "public"."EmploymentType" AS ENUM('PERMANENT', 'PART_TIME', 'CONTRACTUAL', 'PROBATIONARY', 'GUEST');--> statement-breakpoint
CREATE TYPE "public"."EnrollmentStatus" AS ENUM('ACTIVE', 'PROMOTED', 'DETAINED', 'TRANSFERRED', 'GRADUATED', 'DROPPED');--> statement-breakpoint
CREATE TYPE "public"."FeePeriodicity" AS ENUM('ONE_TIME', 'MONTHLY', 'TERM_WISE', 'YEARLY');--> statement-breakpoint
CREATE TYPE "public"."GatePassStatus" AS ENUM('PENDING_OTP', 'APPROVED', 'REJECTED', 'CANCELLED');--> statement-breakpoint
CREATE TYPE "public"."Gender" AS ENUM('MALE', 'FEMALE', 'OTHER');--> statement-breakpoint
CREATE TYPE "public"."IdCardCodeType" AS ENUM('QR_CODE', 'BARCODE', 'NONE');--> statement-breakpoint
CREATE TYPE "public"."IdCardTemplateType" AS ENUM('TEMPLATE_1_CURVED', 'TEMPLATE_2_DUAL_WAVE', 'TEMPLATE_3_STRIPE_BADGE', 'TEMPLATE_4_BOLD_MINIMAL');--> statement-breakpoint
CREATE TYPE "public"."InstituteType" AS ENUM('SCHOOL', 'KINDERGARTEN_HIGH_SCHOOL', 'COLLEGE', 'ALIA_MADRASA', 'QAWMI_MADRASA', 'UNIVERSITY');--> statement-breakpoint
CREATE TYPE "public"."InvoiceStatus" AS ENUM('PAID', 'UNPAID', 'OVERDUE', 'CANCELLED');--> statement-breakpoint
CREATE TYPE "public"."LeaveStatus" AS ENUM('PENDING', 'APPROVED', 'REJECTED', 'CANCELLED');--> statement-breakpoint
CREATE TYPE "public"."LeaveType" AS ENUM('CASUAL', 'SICK', 'EARNED', 'MATERNITY', 'SPECIAL');--> statement-breakpoint
CREATE TYPE "public"."LedgerItemStatus" AS ENUM('UNPAID', 'PARTIAL', 'PAID', 'WAIVED');--> statement-breakpoint
CREATE TYPE "public"."LetterheadHeaderStyle" AS ENUM('CENTERED_CLASSIC', 'LEFT_LOGO_SPLIT', 'CUSTOM_BANNER');--> statement-breakpoint
CREATE TYPE "public"."LiveClassMode" AS ENUM('EXTERNAL_LINK', 'IN_APP_BUILT_IN');--> statement-breakpoint
CREATE TYPE "public"."LiveClassStatus" AS ENUM('SCHEDULED', 'LIVE', 'ENDED');--> statement-breakpoint
CREATE TYPE "public"."LmsMaterialType" AS ENUM('PDF_DOCUMENT', 'VIDEO_LINK', 'ASSIGNMENT');--> statement-breakpoint
CREATE TYPE "public"."MarkingMode" AS ENUM('SINGLE_TOTAL', 'COMPONENT_BASED');--> statement-breakpoint
CREATE TYPE "public"."NoticeCategory" AS ENUM('GENERAL', 'EXAM', 'ADMISSION', 'HOLIDAY', 'URGENT');--> statement-breakpoint
CREATE TYPE "public"."NotificationEventType" AS ENUM('STUDENT_ABSENT', 'FEE_INVOICE_GENERATED', 'FEE_PAYMENT_RECEIVED', 'FEE_DEFAULTER_REMINDER', 'EXAM_RESULT_PUBLISHED', 'CUSTOM_BROADCAST');--> statement-breakpoint
CREATE TYPE "public"."PaymentMethod" AS ENUM('CASH', 'BKASH', 'NAGAD', 'ROCKET', 'UPAY', 'SSLCOMMERZ', 'BANK_TRANSFER', 'CHEQUE');--> statement-breakpoint
CREATE TYPE "public"."PaymentStatus" AS ENUM('PENDING', 'SUCCESS', 'FAILED', 'CANCELLED', 'REFUNDED');--> statement-breakpoint
CREATE TYPE "public"."PayrollStatus" AS ENUM('DRAFT', 'APPROVED', 'DISBURSED', 'HOLD');--> statement-breakpoint
CREATE TYPE "public"."SMSGatewayProvider" AS ENUM('SSL_WIRELESS', 'BULKSMSBD', 'GREENWEB', 'GENERIC_HTTP', 'SANDBOX');--> statement-breakpoint
CREATE TYPE "public"."SabaqRating" AS ENUM('MUMTAZ', 'JAYYID_JIDDAN', 'JAYYID', 'MAQBOOL', 'DAIF');--> statement-breakpoint
CREATE TYPE "public"."ShiftType" AS ENUM('MORNING', 'DAY', 'EVENING');--> statement-breakpoint
CREATE TYPE "public"."StaffCategory" AS ENUM('TEACHING', 'NON_TEACHING');--> statement-breakpoint
CREATE TYPE "public"."StaffStatus" AS ENUM('ACTIVE', 'ON_LEAVE', 'RESIGNED', 'TERMINATED', 'SUSPENDED');--> statement-breakpoint
CREATE TYPE "public"."SubjectType" AS ENUM('COMPULSORY', 'ELECTIVE', 'OPTIONAL', 'ADDITIONAL');--> statement-breakpoint
CREATE TYPE "public"."SubmissionStatus" AS ENUM('SUBMITTED', 'GRADED', 'RESUBMIT');--> statement-breakpoint
CREATE TYPE "public"."SubscriptionStatus" AS ENUM('TRIAL', 'ACTIVE', 'PAST_DUE', 'SUSPENDED', 'CANCELLED', 'EXPIRED');--> statement-breakpoint
CREATE TYPE "public"."UserRole" AS ENUM('SUPER_ADMIN', 'INSTITUTE_ADMIN', 'CO_ADMIN', 'OFFICE_STAFF', 'BRANCH_ADMIN', 'TEACHER', 'ACCOUNTANT', 'LIBRARIAN', 'STAFF', 'PARENT', 'STUDENT');--> statement-breakpoint
CREATE TYPE "public"."UserStatus" AS ENUM('ACTIVE', 'INACTIVE', 'SUSPENDED');--> statement-breakpoint
CREATE TYPE "public"."VersionType" AS ENUM('BANGLA', 'ENGLISH_VERSION', 'ENGLISH_MEDIUM', 'ARABIC');--> statement-breakpoint
CREATE TABLE "tenant_feature_overrides" (
	"id" text PRIMARY KEY NOT NULL,
	"tenantId" text NOT NULL,
	"featureKey" text NOT NULL,
	"isEnabled" boolean DEFAULT true NOT NULL,
	"config" jsonb,
	"createdAt" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updatedAt" timestamp(3) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "subscription_invoices" (
	"id" text PRIMARY KEY NOT NULL,
	"tenantId" text NOT NULL,
	"invoiceNumber" text NOT NULL,
	"amount" numeric(12, 2) NOT NULL,
	"taxAmount" numeric(12, 2) DEFAULT '0.00' NOT NULL,
	"totalAmount" numeric(12, 2) NOT NULL,
	"currency" text DEFAULT 'BDT' NOT NULL,
	"billingPeriod" text NOT NULL,
	"status" "InvoiceStatus" DEFAULT 'UNPAID' NOT NULL,
	"paymentMethod" text,
	"transactionId" text,
	"dueDate" timestamp(3) NOT NULL,
	"paidAt" timestamp(3),
	"notes" text,
	"createdAt" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updatedAt" timestamp(3) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" text PRIMARY KEY NOT NULL,
	"tenantId" text,
	"email" text,
	"username" text NOT NULL,
	"phone" text,
	"passwordHash" text NOT NULL,
	"fullName" text NOT NULL,
	"fullNameBn" text,
	"designation" text,
	"gender" "Gender" DEFAULT 'MALE',
	"customPermissions" jsonb,
	"role" "UserRole" NOT NULL,
	"status" "UserStatus" DEFAULT 'ACTIVE' NOT NULL,
	"avatarUrl" text,
	"twoFactorEnabled" boolean DEFAULT false NOT NULL,
	"lastLoginAt" timestamp(3),
	"lastLoginIp" text,
	"createdAt" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updatedAt" timestamp(3) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "role_permissions" (
	"id" text PRIMARY KEY NOT NULL,
	"tenantId" text NOT NULL,
	"role" "UserRole" NOT NULL,
	"permissionKey" text NOT NULL,
	"isGranted" boolean DEFAULT false NOT NULL,
	"createdAt" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updatedAt" timestamp(3) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "teacher_profiles" (
	"id" text PRIMARY KEY NOT NULL,
	"userId" text NOT NULL,
	"teacherIdCode" text,
	"designation" text NOT NULL,
	"designationBn" text,
	"qualification" text,
	"joiningDate" timestamp(3),
	"nationalId" text,
	"bloodGroup" "BloodGroup",
	"gender" "Gender" DEFAULT 'MALE' NOT NULL,
	"emergencyContact" text,
	"basicSalary" numeric(12, 2),
	"isClassTeacher" boolean DEFAULT false NOT NULL,
	"createdAt" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updatedAt" timestamp(3) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "permissions" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"displayName" text NOT NULL,
	"module" text NOT NULL,
	"description" text
);
--> statement-breakpoint
CREATE TABLE "student_profiles" (
	"id" text PRIMARY KEY NOT NULL,
	"userId" text NOT NULL,
	"studentIdCode" text NOT NULL,
	"dateOfBirth" timestamp(3) NOT NULL,
	"gender" "Gender" NOT NULL,
	"bloodGroup" "BloodGroup",
	"birthRegNumber" text,
	"nationality" text DEFAULT 'Bangladeshi' NOT NULL,
	"religion" text DEFAULT 'Islam' NOT NULL,
	"emergencyPhone" text,
	"presentAddress" text NOT NULL,
	"permanentAddress" text,
	"rfidCardNumber" text,
	"biometricId" text,
	"previousSchool" text,
	"studentEmail" text,
	"avatarUrl" text,
	"createdAt" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updatedAt" timestamp(3) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "super_admins" (
	"id" text PRIMARY KEY NOT NULL,
	"email" text NOT NULL,
	"username" text NOT NULL,
	"passwordHash" text NOT NULL,
	"fullName" text NOT NULL,
	"phoneNumber" text,
	"avatarUrl" text,
	"role" "UserRole" DEFAULT 'SUPER_ADMIN' NOT NULL,
	"status" "UserStatus" DEFAULT 'ACTIVE' NOT NULL,
	"lastLoginAt" timestamp(3),
	"createdAt" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updatedAt" timestamp(3) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "subscription_plans" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"code" text NOT NULL,
	"description" text,
	"pricePerMonth" numeric(12, 2) NOT NULL,
	"pricePerYear" numeric(12, 2) NOT NULL,
	"currency" text DEFAULT 'BDT' NOT NULL,
	"maxStudents" integer DEFAULT 500 NOT NULL,
	"maxBranches" integer DEFAULT 1 NOT NULL,
	"maxTeachers" integer DEFAULT 30 NOT NULL,
	"allowedTypes" "InstituteType""[],
	"features" jsonb NOT NULL,
	"isActive" boolean DEFAULT true NOT NULL,
	"createdAt" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updatedAt" timestamp(3) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "branches" (
	"id" text PRIMARY KEY NOT NULL,
	"tenantId" text NOT NULL,
	"name" text NOT NULL,
	"nameBn" text,
	"code" text NOT NULL,
	"isMain" boolean DEFAULT false NOT NULL,
	"phone" text,
	"email" text,
	"address" text,
	"createdAt" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updatedAt" timestamp(3) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "academic_years" (
	"id" text PRIMARY KEY NOT NULL,
	"tenantId" text NOT NULL,
	"name" text NOT NULL,
	"nameBn" text,
	"startDate" timestamp(3) NOT NULL,
	"endDate" timestamp(3) NOT NULL,
	"isCurrent" boolean DEFAULT false NOT NULL,
	"createdAt" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updatedAt" timestamp(3) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "guardian_profiles" (
	"id" text PRIMARY KEY NOT NULL,
	"userId" text NOT NULL,
	"relationship" text NOT NULL,
	"guardianEmail" text,
	"fatherName" text,
	"fatherNameBn" text,
	"fatherNid" text,
	"fatherProfession" text,
	"fatherPhone" text,
	"motherName" text,
	"motherNameBn" text,
	"motherNid" text,
	"motherProfession" text,
	"motherPhone" text,
	"monthlyIncome" numeric(12, 2),
	"createdAt" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updatedAt" timestamp(3) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "student_guardians" (
	"id" text PRIMARY KEY NOT NULL,
	"studentId" text NOT NULL,
	"guardianId" text NOT NULL,
	"isPrimary" boolean DEFAULT true NOT NULL,
	"isEmergencyAlert" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE "shifts" (
	"id" text PRIMARY KEY NOT NULL,
	"tenantId" text NOT NULL,
	"branchId" text,
	"type" "ShiftType" DEFAULT 'DAY' NOT NULL,
	"name" text NOT NULL,
	"nameBn" text,
	"startTime" text NOT NULL,
	"endTime" text NOT NULL,
	"createdAt" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updatedAt" timestamp(3) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "academic_versions" (
	"id" text PRIMARY KEY NOT NULL,
	"tenantId" text NOT NULL,
	"type" "VersionType" DEFAULT 'BANGLA' NOT NULL,
	"name" text NOT NULL,
	"nameBn" text,
	"createdAt" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updatedAt" timestamp(3) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "academic_classes" (
	"id" text PRIMARY KEY NOT NULL,
	"tenantId" text NOT NULL,
	"name" text NOT NULL,
	"nameBn" text,
	"numericLevel" integer NOT NULL,
	"code" text NOT NULL,
	"description" text,
	"isCollegeLevel" boolean DEFAULT false NOT NULL,
	"isQawmiMarhala" boolean DEFAULT false NOT NULL,
	"isHifzClass" boolean DEFAULT false NOT NULL,
	"createdAt" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updatedAt" timestamp(3) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sections" (
	"id" text PRIMARY KEY NOT NULL,
	"tenantId" text NOT NULL,
	"classId" text NOT NULL,
	"branchId" text NOT NULL,
	"shiftId" text NOT NULL,
	"versionId" text NOT NULL,
	"name" text NOT NULL,
	"nameBn" text,
	"capacity" integer DEFAULT 50 NOT NULL,
	"roomNo" text,
	"classTeacherId" text,
	"createdAt" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updatedAt" timestamp(3) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "subjects" (
	"id" text PRIMARY KEY NOT NULL,
	"tenantId" text NOT NULL,
	"name" text NOT NULL,
	"nameBn" text,
	"code" text NOT NULL,
	"type" "SubjectType" DEFAULT 'COMPULSORY' NOT NULL,
	"fullMarks" integer DEFAULT 100 NOT NULL,
	"passMarks" integer DEFAULT 33 NOT NULL,
	"theoryMarks" integer DEFAULT 70,
	"mcqMarks" integer DEFAULT 30,
	"practicalMarks" integer DEFAULT 0,
	"has_cq" boolean DEFAULT true NOT NULL,
	"cq_full_marks" integer DEFAULT 70 NOT NULL,
	"cq_pass_marks" integer DEFAULT 23 NOT NULL,
	"has_mcq" boolean DEFAULT true NOT NULL,
	"mcq_full_marks" integer DEFAULT 30 NOT NULL,
	"mcq_pass_marks" integer DEFAULT 10 NOT NULL,
	"has_practical" boolean DEFAULT false NOT NULL,
	"practical_full_marks" integer DEFAULT 0 NOT NULL,
	"practical_pass_marks" integer DEFAULT 0 NOT NULL,
	"has_oral_or_ct" boolean DEFAULT false NOT NULL,
	"oral_full_marks" integer DEFAULT 0 NOT NULL,
	"oral_pass_marks" integer DEFAULT 0 NOT NULL,
	"credits" numeric(4, 2) DEFAULT '3.0',
	"createdAt" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updatedAt" timestamp(3) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "class_subjects" (
	"id" text PRIMARY KEY NOT NULL,
	"tenantId" text NOT NULL,
	"classId" text NOT NULL,
	"subjectId" text NOT NULL,
	"departmentId" text,
	"isOptional" boolean DEFAULT false NOT NULL,
	"createdAt" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updatedAt" timestamp(3) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "student_enrollments" (
	"id" text PRIMARY KEY NOT NULL,
	"tenantId" text NOT NULL,
	"studentId" text NOT NULL,
	"academicYearId" text NOT NULL,
	"branchId" text NOT NULL,
	"shiftId" text NOT NULL,
	"versionId" text NOT NULL,
	"classId" text NOT NULL,
	"sectionId" text NOT NULL,
	"departmentId" text,
	"rollNumber" integer NOT NULL,
	"status" "EnrollmentStatus" DEFAULT 'ACTIVE' NOT NULL,
	"enrollmentDate" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"createdAt" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updatedAt" timestamp(3) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "hifz_daily_logs" (
	"id" text PRIMARY KEY NOT NULL,
	"tenantId" text NOT NULL,
	"studentId" text NOT NULL,
	"academicYearId" text NOT NULL,
	"teacherId" text NOT NULL,
	"date" date DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"sabaqPara" integer,
	"sabaqPageNumber" integer,
	"sabaqLinesCount" integer,
	"sabaqRating" "SabaqRating" DEFAULT 'JAYYID',
	"sabqiPara" integer,
	"sabqiPagesCount" integer,
	"sabqiRating" "SabaqRating" DEFAULT 'JAYYID',
	"manzilParaNumber" integer,
	"manzilQuarter" text,
	"manzilRating" "SabaqRating" DEFAULT 'JAYYID',
	"remarks" text,
	"isParentNotified" boolean DEFAULT false NOT NULL,
	"createdAt" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updatedAt" timestamp(3) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "college_student_groups" (
	"id" text PRIMARY KEY NOT NULL,
	"studentId" text NOT NULL,
	"stream" text NOT NULL,
	"compulsoryElectiveIds" jsonb NOT NULL,
	"fourthSubjectId" text,
	"createdAt" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updatedAt" timestamp(3) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "academic_departments" (
	"id" text PRIMARY KEY NOT NULL,
	"tenantId" text NOT NULL,
	"name" text NOT NULL,
	"nameBn" text,
	"code" text NOT NULL,
	"createdAt" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updatedAt" timestamp(3) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "attendance_device_logs" (
	"id" text PRIMARY KEY NOT NULL,
	"tenantId" text NOT NULL,
	"studentId" text,
	"deviceSn" text NOT NULL,
	"userDeviceCode" text NOT NULL,
	"punchTime" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"punchType" text DEFAULT 'CHECK_IN',
	"rawPayload" jsonb,
	"isProcessed" boolean DEFAULT false NOT NULL,
	"processStatus" text,
	"createdAt" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "fee_heads" (
	"id" text PRIMARY KEY NOT NULL,
	"tenantId" text NOT NULL,
	"name" text NOT NULL,
	"nameBn" text,
	"code" text NOT NULL,
	"periodicity" "FeePeriodicity" DEFAULT 'MONTHLY' NOT NULL,
	"billing_frequency" "BillingFrequency" DEFAULT 'MONTHLY' NOT NULL,
	"late_fine_amount" numeric(8, 2) DEFAULT '0.00',
	"late_fine_after_day" integer DEFAULT 10,
	"isMandatory" boolean DEFAULT true NOT NULL,
	"description" text,
	"createdAt" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updatedAt" timestamp(3) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "fee_structures" (
	"id" text PRIMARY KEY NOT NULL,
	"tenantId" text NOT NULL,
	"feeHeadId" text NOT NULL,
	"classId" text,
	"amount" numeric(10, 2) NOT NULL,
	"lateFeeDaily" numeric(8, 2) DEFAULT '0.00',
	"gracePeriodDays" integer DEFAULT 10,
	"createdAt" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updatedAt" timestamp(3) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "class_fee_structures" (
	"id" text PRIMARY KEY NOT NULL,
	"tenantId" text NOT NULL,
	"feeHeadId" text NOT NULL,
	"classId" text NOT NULL,
	"className" text,
	"classNameBn" text,
	"amount" numeric(10, 2) NOT NULL,
	"lateFeeDaily" numeric(8, 2) DEFAULT '0.00',
	"gracePeriodDays" integer DEFAULT 10,
	"academicYear" text DEFAULT '2026',
	"isActive" boolean DEFAULT true NOT NULL,
	"description" text,
	"createdAt" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updatedAt" timestamp(3) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "student_fee_configs" (
	"id" text PRIMARY KEY NOT NULL,
	"tenantId" text NOT NULL,
	"studentId" text NOT NULL,
	"feeHeadId" text NOT NULL,
	"discountType" "DiscountType" DEFAULT 'NONE' NOT NULL,
	"amount" numeric(10, 2) DEFAULT '0.00' NOT NULL,
	"academicYear" text DEFAULT '2026',
	"isActive" boolean DEFAULT true NOT NULL,
	"remarks" text,
	"createdAt" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updatedAt" timestamp(3) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "student_waivers" (
	"id" text PRIMARY KEY NOT NULL,
	"tenantId" text NOT NULL,
	"studentId" text NOT NULL,
	"title" text NOT NULL,
	"titleBn" text,
	"percentage" numeric(5, 2),
	"fixedAmount" numeric(10, 2),
	"reason" text,
	"isActive" boolean DEFAULT true NOT NULL,
	"createdAt" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updatedAt" timestamp(3) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "invoices" (
	"id" text PRIMARY KEY NOT NULL,
	"tenantId" text NOT NULL,
	"studentId" text NOT NULL,
	"invoiceNumber" text NOT NULL,
	"title" text NOT NULL,
	"titleBn" text,
	"month" integer,
	"year" integer NOT NULL,
	"dueDate" date NOT NULL,
	"subtotal" numeric(10, 2) NOT NULL,
	"waiverAmount" numeric(10, 2) DEFAULT '0.00' NOT NULL,
	"lateFee" numeric(10, 2) DEFAULT '0.00' NOT NULL,
	"totalAmount" numeric(10, 2) NOT NULL,
	"paidAmount" numeric(10, 2) DEFAULT '0.00' NOT NULL,
	"dueBalance" numeric(10, 2) NOT NULL,
	"status" "InvoiceStatus" DEFAULT 'UNPAID' NOT NULL,
	"createdAt" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updatedAt" timestamp(3) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "invoice_items" (
	"id" text PRIMARY KEY NOT NULL,
	"invoiceId" text NOT NULL,
	"feeHeadId" text,
	"title" text NOT NULL,
	"amount" numeric(10, 2) NOT NULL,
	"createdAt" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "payment_transactions" (
	"id" text PRIMARY KEY NOT NULL,
	"tenantId" text NOT NULL,
	"invoiceId" text NOT NULL,
	"receiptNumber" text NOT NULL,
	"amount" numeric(10, 2) NOT NULL,
	"method" "PaymentMethod" DEFAULT 'CASH' NOT NULL,
	"status" "PaymentStatus" DEFAULT 'SUCCESS' NOT NULL,
	"gatewayTrxId" text,
	"gatewayPaymentId" text,
	"payerAccount" text,
	"rawGatewayResponse" jsonb,
	"receivedById" text,
	"notes" text,
	"paidAt" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"createdAt" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "student_attendances" (
	"id" text PRIMARY KEY NOT NULL,
	"tenantId" text NOT NULL,
	"studentId" text NOT NULL,
	"enrollmentId" text,
	"classId" text NOT NULL,
	"sectionId" text NOT NULL,
	"date" date NOT NULL,
	"status" "AttendanceStatus" DEFAULT 'PRESENT' NOT NULL,
	"method" "AttendanceMethod" DEFAULT 'MANUAL' NOT NULL,
	"inTime" timestamp(3),
	"outTime" timestamp(3),
	"remarks" text,
	"recordedById" text,
	"createdAt" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updatedAt" timestamp(3) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "expense_categories" (
	"id" text PRIMARY KEY NOT NULL,
	"tenantId" text NOT NULL,
	"name" text NOT NULL,
	"nameBn" text,
	"code" text NOT NULL,
	"description" text,
	"monthly_budget_limit" numeric(12, 2),
	"is_active" boolean DEFAULT true NOT NULL,
	"is_system_locked" boolean DEFAULT false NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"createdAt" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updatedAt" timestamp(3) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "expense_vouchers" (
	"id" text PRIMARY KEY NOT NULL,
	"tenantId" text NOT NULL,
	"categoryId" text NOT NULL,
	"voucherNumber" text NOT NULL,
	"title" text NOT NULL,
	"titleBn" text,
	"amount" numeric(10, 2) NOT NULL,
	"paymentMethod" "PaymentMethod" DEFAULT 'CASH' NOT NULL,
	"payeeName" text,
	"voucherDate" date NOT NULL,
	"notes" text,
	"reference_no" text,
	"attachment_url" text,
	"prepared_by" text,
	"approvedById" text,
	"approved_by" text,
	"verify_token" text,
	"createdAt" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updatedAt" timestamp(3) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "staff_salary_profiles" (
	"id" text PRIMARY KEY NOT NULL,
	"tenantId" text NOT NULL,
	"userId" text NOT NULL,
	"basicSalary" numeric(10, 2) NOT NULL,
	"houseRent" numeric(10, 2) DEFAULT '0.00',
	"medicalAllowance" numeric(10, 2) DEFAULT '0.00',
	"transportAllowance" numeric(10, 2) DEFAULT '0.00',
	"specialAllowance" numeric(10, 2) DEFAULT '0.00',
	"bankName" text,
	"bankAccountNo" text,
	"mobileBankingType" text,
	"mobileBankingNo" text,
	"createdAt" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updatedAt" timestamp(3) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "staff_salary_sheets" (
	"id" text PRIMARY KEY NOT NULL,
	"tenantId" text NOT NULL,
	"profileId" text NOT NULL,
	"staffId" text,
	"month" integer NOT NULL,
	"year" integer NOT NULL,
	"salaryMonthYear" text NOT NULL,
	"baseEarnings" numeric(10, 2) NOT NULL,
	"allowancesTotal" numeric(10, 2) NOT NULL,
	"grossSalary" numeric(10, 2) NOT NULL,
	"totalDaysInMonth" integer DEFAULT 30 NOT NULL,
	"absentDaysCount" integer DEFAULT 0 NOT NULL,
	"lateDaysCount" integer DEFAULT 0 NOT NULL,
	"attendanceDeduction" numeric(10, 2) DEFAULT '0.00' NOT NULL,
	"advanceLoanDeduction" numeric(10, 2) DEFAULT '0.00' NOT NULL,
	"totalDeductions" numeric(10, 2) DEFAULT '0.00' NOT NULL,
	"netPayable" numeric(10, 2) NOT NULL,
	"status" "PayrollStatus" DEFAULT 'DRAFT' NOT NULL,
	"paymentMethod" "PaymentMethod" DEFAULT 'BANK_TRANSFER',
	"disbursedAt" timestamp(3),
	"payslipNumber" text NOT NULL,
	"createdAt" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updatedAt" timestamp(3) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "staff_members" (
	"id" text PRIMARY KEY NOT NULL,
	"tenantId" text NOT NULL,
	"employeeId" text NOT NULL,
	"category" "StaffCategory" DEFAULT 'TEACHING' NOT NULL,
	"fullName" text NOT NULL,
	"fullNameBn" text,
	"designation" text NOT NULL,
	"designationBn" text,
	"department" text,
	"gender" "Gender" DEFAULT 'MALE' NOT NULL,
	"phone" text,
	"email" text,
	"nidNumber" text,
	"bloodGroup" "BloodGroup",
	"presentAddress" text,
	"permanentAddress" text,
	"joiningDate" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"employmentType" "EmploymentType" DEFAULT 'PERMANENT' NOT NULL,
	"status" "StaffStatus" DEFAULT 'ACTIVE' NOT NULL,
	"photoUrl" text,
	"deviceCode" text,
	"verifyToken" text,
	"basicSalary" numeric(10, 2) DEFAULT '0.00' NOT NULL,
	"houseRent" numeric(10, 2) DEFAULT '0.00',
	"medicalAllowance" numeric(10, 2) DEFAULT '0.00',
	"transportAllowance" numeric(10, 2) DEFAULT '0.00',
	"specialAllowance" numeric(10, 2) DEFAULT '0.00',
	"bankName" text,
	"bankAccountNo" text,
	"mobileBankingType" text,
	"mobileBankingNo" text,
	"hasSystemAccess" boolean DEFAULT false NOT NULL,
	"userId" text,
	"customPermissions" jsonb,
	"createdAt" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updatedAt" timestamp(3) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "staff_leaves" (
	"id" text PRIMARY KEY NOT NULL,
	"tenantId" text NOT NULL,
	"staffId" text NOT NULL,
	"leaveType" "LeaveType" DEFAULT 'CASUAL' NOT NULL,
	"startDate" timestamp(3) NOT NULL,
	"endDate" timestamp(3) NOT NULL,
	"totalDays" integer DEFAULT 1 NOT NULL,
	"reason" text NOT NULL,
	"status" "LeaveStatus" DEFAULT 'PENDING' NOT NULL,
	"appliedAt" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"approvedBy" text,
	"approvedAt" timestamp(3),
	"adminRemarks" text
);
--> statement-breakpoint
CREATE TABLE "staff_attendance" (
	"id" text PRIMARY KEY NOT NULL,
	"tenantId" text NOT NULL,
	"staffId" text NOT NULL,
	"date" text NOT NULL,
	"status" "AttendanceStatus" DEFAULT 'PRESENT' NOT NULL,
	"checkInTime" timestamp(3),
	"checkOutTime" timestamp(3),
	"method" "AttendanceMethod" DEFAULT 'MANUAL' NOT NULL,
	"deviceSn" text,
	"remarks" text,
	"createdAt" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "staff_advance_loans" (
	"id" text PRIMARY KEY NOT NULL,
	"tenantId" text NOT NULL,
	"staffId" text NOT NULL,
	"amount" numeric(10, 2) NOT NULL,
	"reason" text NOT NULL,
	"monthlyInstallment" numeric(10, 2) NOT NULL,
	"totalPaid" numeric(10, 2) DEFAULT '0.00' NOT NULL,
	"status" text DEFAULT 'ACTIVE' NOT NULL,
	"disbursedDate" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "communication_configs" (
	"id" text PRIMARY KEY NOT NULL,
	"tenantId" text NOT NULL,
	"smsProvider" "SMSGatewayProvider" DEFAULT 'SANDBOX' NOT NULL,
	"smsEnabled" boolean DEFAULT true NOT NULL,
	"smsSenderId" text,
	"smsApiKeyEncrypted" text,
	"smsUsernameEncrypted" text,
	"smsPasswordEncrypted" text,
	"smsBalance" numeric(10, 2) DEFAULT '1000.00' NOT NULL,
	"whatsappEnabled" boolean DEFAULT false NOT NULL,
	"whatsappProvider" text DEFAULT 'META_CLOUD' NOT NULL,
	"whatsappPhoneId" text,
	"whatsappWabaId" text,
	"whatsappTokenEncrypted" text,
	"whatsappN8nWebhookUrl" text,
	"n8nEnabled" boolean DEFAULT true NOT NULL,
	"n8nBaseWebhookUrl" text,
	"n8nWebhookSecret" text,
	"n8nEventUrls" jsonb,
	"createdAt" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updatedAt" timestamp(3) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "notification_templates" (
	"id" text PRIMARY KEY NOT NULL,
	"tenantId" text NOT NULL,
	"eventType" "NotificationEventType" NOT NULL,
	"channel" "CommunicationChannel" DEFAULT 'SMS' NOT NULL,
	"name" text NOT NULL,
	"templateBn" text NOT NULL,
	"templateEn" text NOT NULL,
	"variables" text[],
	"isActive" boolean DEFAULT true NOT NULL,
	"createdAt" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updatedAt" timestamp(3) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "payment_gateway_configs" (
	"id" text PRIMARY KEY NOT NULL,
	"tenantId" text NOT NULL,
	"gateway" "PaymentMethod" NOT NULL,
	"isEnabled" boolean DEFAULT false NOT NULL,
	"isSandbox" boolean DEFAULT true NOT NULL,
	"merchantId" text,
	"appKeyEncrypted" text,
	"appSecretEncrypted" text,
	"usernameEncrypted" text,
	"passwordEncrypted" text,
	"extraConfig" jsonb,
	"createdAt" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updatedAt" timestamp(3) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "message_logs" (
	"id" text PRIMARY KEY NOT NULL,
	"tenantId" text NOT NULL,
	"channel" "CommunicationChannel" NOT NULL,
	"provider" text NOT NULL,
	"recipient" text NOT NULL,
	"studentName" text,
	"eventType" text DEFAULT 'CUSTOM_BROADCAST' NOT NULL,
	"messageBody" text NOT NULL,
	"pdfUrl" text,
	"status" text DEFAULT 'SENT' NOT NULL,
	"responseCode" text,
	"providerResponse" jsonb,
	"errorMessage" text,
	"timestamp" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ai_generations" (
	"id" text PRIMARY KEY NOT NULL,
	"tenantId" text NOT NULL,
	"type" "AiGenType" DEFAULT 'QUESTION_PAPER' NOT NULL,
	"title" text NOT NULL,
	"classLevel" text NOT NULL,
	"subject" text NOT NULL,
	"chapterTopic" text NOT NULL,
	"questionCategory" "AiQuestionCategory" DEFAULT 'CQ' NOT NULL,
	"curriculum" text DEFAULT 'NCTB_BANGLA' NOT NULL,
	"difficulty" text DEFAULT 'MEDIUM' NOT NULL,
	"totalMarks" integer DEFAULT 100 NOT NULL,
	"durationMinutes" integer DEFAULT 150 NOT NULL,
	"promptUsed" text NOT NULL,
	"generatedContent" jsonb NOT NULL,
	"formattedHtml" text,
	"isArchived" boolean DEFAULT false NOT NULL,
	"createdAt" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updatedAt" timestamp(3) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "lms_course_materials" (
	"id" text PRIMARY KEY NOT NULL,
	"tenantId" text NOT NULL,
	"title" text NOT NULL,
	"description" text NOT NULL,
	"materialType" "LmsMaterialType" DEFAULT 'PDF_DOCUMENT' NOT NULL,
	"className" text NOT NULL,
	"subjectName" text NOT NULL,
	"fileUrl" text,
	"youtubeUrl" text,
	"dueDate" timestamp(3),
	"maxMarks" integer DEFAULT 20,
	"teacherName" text DEFAULT 'Class Teacher' NOT NULL,
	"createdAt" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updatedAt" timestamp(3) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "lms_submissions" (
	"id" text PRIMARY KEY NOT NULL,
	"materialId" text NOT NULL,
	"studentIdCode" text NOT NULL,
	"studentName" text NOT NULL,
	"submissionText" text,
	"attachmentUrl" text,
	"status" "SubmissionStatus" DEFAULT 'SUBMITTED' NOT NULL,
	"marksObtained" numeric(5, 2),
	"teacherFeedback" text,
	"submittedAt" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"gradedAt" timestamp(3)
);
--> statement-breakpoint
CREATE TABLE "gate_passes" (
	"id" text PRIMARY KEY NOT NULL,
	"tenantId" text NOT NULL,
	"passNumber" text NOT NULL,
	"studentIdCode" text NOT NULL,
	"studentName" text NOT NULL,
	"className" text NOT NULL,
	"rollNumber" text,
	"guardianName" text NOT NULL,
	"guardianPhone" text NOT NULL,
	"reason" text NOT NULL,
	"reasonNotes" text,
	"pickupPersonName" text,
	"otpCode" text NOT NULL,
	"otpExpiresAt" timestamp(3) NOT NULL,
	"isVerified" boolean DEFAULT false NOT NULL,
	"status" "GatePassStatus" DEFAULT 'PENDING_OTP' NOT NULL,
	"exitTimestamp" timestamp(3),
	"verifiedBy" text,
	"qrCodeUrl" text,
	"createdAt" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updatedAt" timestamp(3) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "cms_website_configs" (
	"id" text PRIMARY KEY NOT NULL,
	"tenantId" text NOT NULL,
	"heroTitle" text NOT NULL,
	"heroSubtitle" text NOT NULL,
	"heroImageUrl" text,
	"aboutTitle" text DEFAULT 'About Our Institute' NOT NULL,
	"aboutText" text NOT NULL,
	"principalName" text DEFAULT 'Principal / Headmaster' NOT NULL,
	"principalDesignation" text DEFAULT 'Principal & Secretary' NOT NULL,
	"principalMessage" text NOT NULL,
	"principalPhotoUrl" text,
	"statsStudents" text DEFAULT '1,500+' NOT NULL,
	"statsTeachers" text DEFAULT '45+' NOT NULL,
	"statsPassRate" text DEFAULT '99.4%' NOT NULL,
	"statsCampusAcre" text DEFAULT '4.2 Acres' NOT NULL,
	"contactEmail" text,
	"contactPhone" text,
	"contactAddress" text,
	"facebookUrl" text,
	"youtubeUrl" text,
	"primaryColor" text DEFAULT '#1e3a8a' NOT NULL,
	"accentColor" text DEFAULT '#0d9488' NOT NULL,
	"createdAt" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updatedAt" timestamp(3) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "cms_notices" (
	"id" text PRIMARY KEY NOT NULL,
	"tenantId" text NOT NULL,
	"title" text NOT NULL,
	"content" text NOT NULL,
	"category" "NoticeCategory" DEFAULT 'GENERAL' NOT NULL,
	"attachmentUrl" text,
	"isPinned" boolean DEFAULT false NOT NULL,
	"publishedAt" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"createdAt" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updatedAt" timestamp(3) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "cms_galleries" (
	"id" text PRIMARY KEY NOT NULL,
	"tenantId" text NOT NULL,
	"title" text NOT NULL,
	"category" text DEFAULT 'Campus' NOT NULL,
	"imageUrl" text NOT NULL,
	"caption" text,
	"displayOrder" integer DEFAULT 0 NOT NULL,
	"createdAt" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updatedAt" timestamp(3) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "document_settings" (
	"id" text PRIMARY KEY NOT NULL,
	"tenantId" text NOT NULL,
	"showPhotoIdCard" boolean DEFAULT true NOT NULL,
	"showPhotoAdmitCard" boolean DEFAULT true NOT NULL,
	"showPhotoMarksheet" boolean DEFAULT false NOT NULL,
	"showPhotoStudentList" boolean DEFAULT false NOT NULL,
	"languageIdCard" text DEFAULT 'BILINGUAL' NOT NULL,
	"languageAdmitCard" text DEFAULT 'BILINGUAL' NOT NULL,
	"languageTestimonial" text DEFAULT 'BANGLA' NOT NULL,
	"languageReceipt" text DEFAULT 'BILINGUAL' NOT NULL,
	"idCardTemplate" text DEFAULT 'TEMPLATE_1' NOT NULL,
	"idCardPrimaryColor" text DEFAULT '#4f46e5' NOT NULL,
	"idCardSecondaryColor" text DEFAULT '#1e1b4b' NOT NULL,
	"idCardValidityYears" integer DEFAULT 1 NOT NULL,
	"idCardValidityText" text DEFAULT '২০২৫-২০২৬ শিক্ষাবর্ষ পর্যন্ত কার্যকর (Valid until Dec 2026)',
	"idCardInstructions" text,
	"principalSignatureUrl" text,
	"instituteSealUrl" text,
	"signatoryTitle" text DEFAULT 'Principal / Head' NOT NULL,
	"signatoryTitleBn" text DEFAULT 'অধ্যক্ষ / প্রধান শিক্ষক' NOT NULL,
	"createdAt" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updatedAt" timestamp(3) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "receipt_settings" (
	"id" text PRIMARY KEY NOT NULL,
	"tenantId" text NOT NULL,
	"paperSize" text DEFAULT 'THERMAL_80MM' NOT NULL,
	"showStudentPhoto" boolean DEFAULT false NOT NULL,
	"showGuardianName" boolean DEFAULT true NOT NULL,
	"showClassRoll" boolean DEFAULT true NOT NULL,
	"showPreviousDue" boolean DEFAULT true NOT NULL,
	"showPaymentMethod" boolean DEFAULT true NOT NULL,
	"showCollectedBy" boolean DEFAULT true NOT NULL,
	"showQrCode" boolean DEFAULT true NOT NULL,
	"enableDualCopy" boolean DEFAULT true NOT NULL,
	"customFooterNote" text DEFAULT 'Paid fees are non-refundable / জমাকৃত ফি কোনো অবস্থাতেই অফেরতযোগ্য নয়।',
	"customNote" text DEFAULT 'ধন্যবাদ! সফটওয়্যার পরিচালনায় RizeX EduCloud.',
	"principalSignatureUrl" text,
	"cashierSignatureUrl" text,
	"instituteSealUrl" text,
	"signatoryTitle" text DEFAULT 'Accountant / Cashier' NOT NULL,
	"signatoryTitleBn" text DEFAULT 'হিসাবরক্ষক / ক্যাশিয়ার' NOT NULL,
	"createdAt" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updatedAt" timestamp(3) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "communication_logs" (
	"id" text PRIMARY KEY NOT NULL,
	"tenantId" text NOT NULL,
	"channel" "CommunicationChannel" NOT NULL,
	"provider" text,
	"eventType" "NotificationEventType" NOT NULL,
	"recipient" text NOT NULL,
	"messageBody" text NOT NULL,
	"status" "DeliveryStatus" DEFAULT 'SENT' NOT NULL,
	"responseCode" text,
	"rawResponse" jsonb,
	"errorMessage" text,
	"sentAt" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "live_class_sessions" (
	"id" text PRIMARY KEY NOT NULL,
	"tenant_id" text NOT NULL,
	"class_id" text NOT NULL,
	"section_id" text,
	"subject_id" text NOT NULL,
	"teacher_id" text NOT NULL,
	"title" text NOT NULL,
	"mode" "LiveClassMode" DEFAULT 'IN_APP_BUILT_IN' NOT NULL,
	"meeting_url" text,
	"room_slug" text,
	"status" "LiveClassStatus" DEFAULT 'LIVE' NOT NULL,
	"scheduled_at" timestamp(3),
	"started_at" timestamp(3) DEFAULT CURRENT_TIMESTAMP,
	"ended_at" timestamp(3),
	"created_at" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp(3) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "live_attendance_logs" (
	"id" text PRIMARY KEY NOT NULL,
	"tenant_id" text NOT NULL,
	"session_id" text NOT NULL,
	"student_id" text NOT NULL,
	"joined_at" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "notifications" (
	"id" text PRIMARY KEY NOT NULL,
	"tenant_id" text NOT NULL,
	"user_id" text NOT NULL,
	"student_id" text,
	"class_id" text,
	"section_id" text,
	"session_id" text,
	"type" text DEFAULT 'LIVE_CLASS' NOT NULL,
	"title" text NOT NULL,
	"message" text NOT NULL,
	"action_url" text,
	"is_read" boolean DEFAULT false NOT NULL,
	"read_at" timestamp(3),
	"created_at" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE "notice_letterhead_configs" (
	"id" text PRIMARY KEY NOT NULL,
	"tenant_id" text NOT NULL,
	"header_style" "LetterheadHeaderStyle" DEFAULT 'CENTERED_CLASSIC' NOT NULL,
	"custom_banner_url" text,
	"show_institute_logo" boolean DEFAULT true NOT NULL,
	"show_eiin_reg" boolean DEFAULT true NOT NULL,
	"show_address_contact" boolean DEFAULT true NOT NULL,
	"show_subtitle_motto" boolean DEFAULT true NOT NULL,
	"show_watermark_logo" boolean DEFAULT true NOT NULL,
	"show_qr_verification" boolean DEFAULT true NOT NULL,
	"subtitle_motto" text DEFAULT 'স্থাপিত: ২০০৫ | পাঠদানের অনুমতিপ্রাপ্ত',
	"primary_color" text DEFAULT '#1e3a8a' NOT NULL,
	"font_family" text DEFAULT 'Hind Siliguri' NOT NULL,
	"memo_prefix" text DEFAULT 'স্মারক নং: EMS/২০২৬/' NOT NULL,
	"next_memo_seq" integer DEFAULT 1 NOT NULL,
	"date_format" text DEFAULT 'BN' NOT NULL,
	"show_principal_signature" boolean DEFAULT true NOT NULL,
	"principal_signature_url" text,
	"principal_title" text DEFAULT 'অধ্যক্ষ / প্রধান শিক্ষক' NOT NULL,
	"show_co_signatory" boolean DEFAULT false NOT NULL,
	"co_signatory_title" text DEFAULT 'পরীক্ষা নিয়ন্ত্রক / সভাপতি' NOT NULL,
	"co_signatory_signature_url" text,
	"footer_text" text,
	"created_at" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp(3) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "notices" (
	"id" text PRIMARY KEY NOT NULL,
	"tenant_id" text NOT NULL,
	"title" text NOT NULL,
	"category" text DEFAULT 'GENERAL' NOT NULL,
	"memo_number" text NOT NULL,
	"publish_date" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"body_html" text NOT NULL,
	"attachment_url" text,
	"audiences" jsonb DEFAULT '["PUBLIC","ALL_STUDENTS"]'::jsonb NOT NULL,
	"class_id" text,
	"section_id" text,
	"verify_token" text NOT NULL,
	"is_published" boolean DEFAULT true NOT NULL,
	"created_by_id" text,
	"created_at" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp(3) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "academic_sessions" (
	"id" text PRIMARY KEY NOT NULL,
	"tenant_id" text NOT NULL,
	"name_en" text NOT NULL,
	"name_bn" text NOT NULL,
	"start_date" date,
	"end_date" date,
	"is_current" boolean DEFAULT false NOT NULL,
	"created_at" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp(3) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "exam_terms" (
	"id" text PRIMARY KEY NOT NULL,
	"tenant_id" text NOT NULL,
	"academic_session_id" text NOT NULL,
	"name_en" text NOT NULL,
	"name_bn" text NOT NULL,
	"short_code" text NOT NULL,
	"exam_type" text DEFAULT 'TERMINAL' NOT NULL,
	"weightage_percentage" numeric(5, 2) DEFAULT '100' NOT NULL,
	"applicable_class_ids" jsonb,
	"start_date" date,
	"end_date" date,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"status" text DEFAULT 'UPCOMING' NOT NULL,
	"is_result_published" boolean DEFAULT false NOT NULL,
	"is_archived" boolean DEFAULT false NOT NULL,
	"created_at" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp(3) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "student_fee_ledgers" (
	"id" text PRIMARY KEY NOT NULL,
	"tenant_id" text NOT NULL,
	"student_id" text NOT NULL,
	"academic_session_id" text,
	"fee_head_id" text NOT NULL,
	"exam_term_id" text,
	"billing_frequency" "BillingFrequency" DEFAULT 'MONTHLY' NOT NULL,
	"month_index" integer,
	"month_name" text,
	"year" integer DEFAULT 2026 NOT NULL,
	"base_amount" numeric(10, 2) NOT NULL,
	"discount_amount" numeric(10, 2) DEFAULT '0.00' NOT NULL,
	"late_fine" numeric(10, 2) DEFAULT '0.00' NOT NULL,
	"net_amount" numeric(10, 2) NOT NULL,
	"paid_amount" numeric(10, 2) DEFAULT '0.00' NOT NULL,
	"due_amount" numeric(10, 2) NOT NULL,
	"status" "LedgerItemStatus" DEFAULT 'UNPAID' NOT NULL,
	"receipt_number" text,
	"voided_at" timestamp(3),
	"void_reason" text,
	"created_at" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp(3) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tenant_exam_configs" (
	"id" text PRIMARY KEY NOT NULL,
	"tenant_id" text NOT NULL,
	"marking_mode" "MarkingMode" DEFAULT 'COMPONENT_BASED' NOT NULL,
	"enable_cq" boolean DEFAULT true NOT NULL,
	"enable_mcq" boolean DEFAULT true NOT NULL,
	"enable_practical" boolean DEFAULT false NOT NULL,
	"enable_assignment_or_oral" boolean DEFAULT false NOT NULL,
	"show_absent_checkbox" boolean DEFAULT true NOT NULL,
	"cq_label_en" text DEFAULT 'CQ / Written' NOT NULL,
	"cq_label_bn" text DEFAULT 'রচনামূলক (CQ)' NOT NULL,
	"mcq_label_en" text DEFAULT 'MCQ' NOT NULL,
	"mcq_label_bn" text DEFAULT 'নৈর্ব্যক্তিক (MCQ)' NOT NULL,
	"practical_label_en" text DEFAULT 'Practical' NOT NULL,
	"practical_label_bn" text DEFAULT 'ব্যবহারিক (Practical)' NOT NULL,
	"oral_label_en" text DEFAULT 'Oral / CT' NOT NULL,
	"oral_label_bn" text DEFAULT 'মৌখিক / সি.টি' NOT NULL,
	"created_at" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp(3) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tenant_configs" (
	"id" text PRIMARY KEY NOT NULL,
	"tenant_id" text NOT NULL,
	"default_language" text DEFAULT 'BN' NOT NULL,
	"default_theme" text DEFAULT 'LIGHT' NOT NULL,
	"primary_color" text DEFAULT '#4f46e5' NOT NULL,
	"secondary_color" text DEFAULT '#0f172a' NOT NULL,
	"logo_url" text,
	"seal_url" text,
	"principal_signature_url" text,
	"terminology_json" jsonb,
	"enable_attendance_biometric" boolean DEFAULT true NOT NULL,
	"enable_hifz_tracker" boolean DEFAULT false NOT NULL,
	"enable_online_payments" boolean DEFAULT true NOT NULL,
	"enable_whatsapp_n8n" boolean DEFAULT true NOT NULL,
	"enable_sms_gateway" boolean DEFAULT true NOT NULL,
	"enable_mini_lms" boolean DEFAULT true NOT NULL,
	"enable_ai_question_gen" boolean DEFAULT true NOT NULL,
	"enable_otp_gate_pass" boolean DEFAULT true NOT NULL,
	"enable_public_website" boolean DEFAULT true NOT NULL,
	"extra_settings_json" jsonb,
	"created_at" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp(3) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "id_card_configs" (
	"id" text PRIMARY KEY NOT NULL,
	"tenant_id" text NOT NULL,
	"selected_template" "IdCardTemplateType" DEFAULT 'TEMPLATE_1_CURVED' NOT NULL,
	"primary_color" text DEFAULT '#7A2021' NOT NULL,
	"secondary_color" text DEFAULT '#0B1B4D' NOT NULL,
	"accent_color" text DEFAULT '#C5A059' NOT NULL,
	"text_on_primary" text DEFAULT '#FFFFFF' NOT NULL,
	"show_institute_logo" boolean DEFAULT true NOT NULL,
	"show_watermark_logo" boolean DEFAULT true NOT NULL,
	"show_principal_signature" boolean DEFAULT true NOT NULL,
	"header_tagline" text DEFAULT 'EIIN: 132450 • DHAKA, BANGLADESH',
	"card_language" text DEFAULT 'BN' NOT NULL,
	"institute_logo_url" text,
	"principal_signature_url" text,
	"signatory_title" text DEFAULT 'Principal' NOT NULL,
	"signatory_title_bn" text DEFAULT 'অধ্যক্ষ / প্রধান শিক্ষক' NOT NULL,
	"academic_session" text DEFAULT '2026 - 2027' NOT NULL,
	"validity_date" text DEFAULT '31 Dec 2026' NOT NULL,
	"issue_date" text DEFAULT '01 Jan 2026' NOT NULL,
	"institute_website" text DEFAULT 'www.rizexems.com',
	"show_photo" boolean DEFAULT true NOT NULL,
	"code_type" "IdCardCodeType" DEFAULT 'QR_CODE' NOT NULL,
	"field_visibility" jsonb DEFAULT '{"dob":true,"address":true,"code_type":"QR_CODE","issue_date":true,"roll_or_id":true,"blood_group":true,"father_name":true,"mother_name":false,"validity_date":true,"guardian_phone":true,"section_or_shift":true,"class_or_department":true}'::jsonb NOT NULL,
	"created_at" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp(3) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tenants" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"nameBn" text,
	"subdomain" text NOT NULL,
	"customDomain" text,
	"code" text NOT NULL,
	"instituteType" "InstituteType" DEFAULT 'SCHOOL' NOT NULL,
	"isTypeLocked" boolean DEFAULT true NOT NULL,
	"email" text NOT NULL,
	"phone" text NOT NULL,
	"alternativePhone" text,
	"website" text,
	"eiinNumber" text,
	"collegeCode" text,
	"madrasaCode" text,
	"universityCode" text,
	"affiliationBoard" text,
	"logoUrl" text,
	"faviconUrl" text,
	"primaryColor" text DEFAULT '#4f46e5' NOT NULL,
	"secondaryColor" text DEFAULT '#0f172a' NOT NULL,
	"timezone" text DEFAULT 'Asia/Dhaka' NOT NULL,
	"currency" text DEFAULT 'BDT' NOT NULL,
	"localeDefault" text DEFAULT 'bn' NOT NULL,
	"addressLine1" text NOT NULL,
	"addressLine2" text,
	"thanaUpazila" text,
	"district" text,
	"division" text,
	"postalCode" text,
	"subscriptionStatus" "SubscriptionStatus" DEFAULT 'TRIAL' NOT NULL,
	"billingModel" "BillingModel" DEFAULT 'FIXED_MONTHLY' NOT NULL,
	"maxStudentsLimit" integer DEFAULT 0 NOT NULL,
	"fixedMonthlyRate" numeric(12, 2),
	"perStudentRate" numeric(10, 2),
	"planId" text,
	"billingCycle" "BillingCycle" DEFAULT 'MONTHLY' NOT NULL,
	"rentAmount" numeric(12, 2),
	"subscriptionStartDate" timestamp(3) DEFAULT CURRENT_TIMESTAMP,
	"subscriptionEndsAt" timestamp(3),
	"subscriptionExpiryDate" timestamp(3),
	"trialEndsAt" timestamp(3),
	"gracePeriodDays" integer DEFAULT 7 NOT NULL,
	"isSuspended" boolean DEFAULT false NOT NULL,
	"suspensionReason" text,
	"settings" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"createdAt" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updatedAt" timestamp(3) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "audit_logs" (
	"id" text PRIMARY KEY NOT NULL,
	"tenantId" text,
	"userId" text,
	"superAdminId" text,
	"action" text NOT NULL,
	"entityName" text NOT NULL,
	"entityId" text,
	"oldValues" jsonb,
	"newValues" jsonb,
	"ipAddress" text,
	"userAgent" text,
	"createdAt" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
ALTER TABLE "tenant_feature_overrides" ADD CONSTRAINT "tenant_feature_overrides_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "subscription_invoices" ADD CONSTRAINT "subscription_invoices_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "teacher_profiles" ADD CONSTRAINT "teacher_profiles_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "student_profiles" ADD CONSTRAINT "student_profiles_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "branches" ADD CONSTRAINT "branches_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "academic_years" ADD CONSTRAINT "academic_years_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "guardian_profiles" ADD CONSTRAINT "guardian_profiles_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "student_guardians" ADD CONSTRAINT "student_guardians_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "public"."student_profiles"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "student_guardians" ADD CONSTRAINT "student_guardians_guardianId_fkey" FOREIGN KEY ("guardianId") REFERENCES "public"."guardian_profiles"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "shifts" ADD CONSTRAINT "shifts_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "shifts" ADD CONSTRAINT "shifts_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "public"."branches"("id") ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "academic_versions" ADD CONSTRAINT "academic_versions_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "academic_classes" ADD CONSTRAINT "academic_classes_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "sections" ADD CONSTRAINT "sections_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "sections" ADD CONSTRAINT "sections_classId_fkey" FOREIGN KEY ("classId") REFERENCES "public"."academic_classes"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "sections" ADD CONSTRAINT "sections_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "public"."branches"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "sections" ADD CONSTRAINT "sections_shiftId_fkey" FOREIGN KEY ("shiftId") REFERENCES "public"."shifts"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "sections" ADD CONSTRAINT "sections_versionId_fkey" FOREIGN KEY ("versionId") REFERENCES "public"."academic_versions"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "sections" ADD CONSTRAINT "sections_classTeacherId_fkey" FOREIGN KEY ("classTeacherId") REFERENCES "public"."teacher_profiles"("id") ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "subjects" ADD CONSTRAINT "subjects_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "class_subjects" ADD CONSTRAINT "class_subjects_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "class_subjects" ADD CONSTRAINT "class_subjects_classId_fkey" FOREIGN KEY ("classId") REFERENCES "public"."academic_classes"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "class_subjects" ADD CONSTRAINT "class_subjects_subjectId_fkey" FOREIGN KEY ("subjectId") REFERENCES "public"."subjects"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "class_subjects" ADD CONSTRAINT "class_subjects_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "public"."academic_departments"("id") ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "student_enrollments" ADD CONSTRAINT "student_enrollments_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "student_enrollments" ADD CONSTRAINT "student_enrollments_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "public"."student_profiles"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "student_enrollments" ADD CONSTRAINT "student_enrollments_academicYearId_fkey" FOREIGN KEY ("academicYearId") REFERENCES "public"."academic_years"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "student_enrollments" ADD CONSTRAINT "student_enrollments_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "public"."branches"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "student_enrollments" ADD CONSTRAINT "student_enrollments_shiftId_fkey" FOREIGN KEY ("shiftId") REFERENCES "public"."shifts"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "student_enrollments" ADD CONSTRAINT "student_enrollments_versionId_fkey" FOREIGN KEY ("versionId") REFERENCES "public"."academic_versions"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "student_enrollments" ADD CONSTRAINT "student_enrollments_classId_fkey" FOREIGN KEY ("classId") REFERENCES "public"."academic_classes"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "student_enrollments" ADD CONSTRAINT "student_enrollments_sectionId_fkey" FOREIGN KEY ("sectionId") REFERENCES "public"."sections"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "student_enrollments" ADD CONSTRAINT "student_enrollments_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "public"."academic_departments"("id") ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "hifz_daily_logs" ADD CONSTRAINT "hifz_daily_logs_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "hifz_daily_logs" ADD CONSTRAINT "hifz_daily_logs_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "public"."student_profiles"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "hifz_daily_logs" ADD CONSTRAINT "hifz_daily_logs_academicYearId_fkey" FOREIGN KEY ("academicYearId") REFERENCES "public"."academic_years"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "hifz_daily_logs" ADD CONSTRAINT "hifz_daily_logs_teacherId_fkey" FOREIGN KEY ("teacherId") REFERENCES "public"."teacher_profiles"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "college_student_groups" ADD CONSTRAINT "college_student_groups_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "public"."student_profiles"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "academic_departments" ADD CONSTRAINT "academic_departments_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "attendance_device_logs" ADD CONSTRAINT "attendance_device_logs_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "attendance_device_logs" ADD CONSTRAINT "attendance_device_logs_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "public"."student_profiles"("id") ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "fee_heads" ADD CONSTRAINT "fee_heads_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "fee_structures" ADD CONSTRAINT "fee_structures_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "fee_structures" ADD CONSTRAINT "fee_structures_feeHeadId_fkey" FOREIGN KEY ("feeHeadId") REFERENCES "public"."fee_heads"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "fee_structures" ADD CONSTRAINT "fee_structures_classId_fkey" FOREIGN KEY ("classId") REFERENCES "public"."academic_classes"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "class_fee_structures" ADD CONSTRAINT "class_fee_structures_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "class_fee_structures" ADD CONSTRAINT "class_fee_structures_feeHeadId_fkey" FOREIGN KEY ("feeHeadId") REFERENCES "public"."fee_heads"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "class_fee_structures" ADD CONSTRAINT "class_fee_structures_classId_fkey" FOREIGN KEY ("classId") REFERENCES "public"."academic_classes"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "student_fee_configs" ADD CONSTRAINT "student_fee_configs_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "student_fee_configs" ADD CONSTRAINT "student_fee_configs_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "public"."student_profiles"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "student_fee_configs" ADD CONSTRAINT "student_fee_configs_feeHeadId_fkey" FOREIGN KEY ("feeHeadId") REFERENCES "public"."fee_heads"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "student_waivers" ADD CONSTRAINT "student_waivers_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "student_waivers" ADD CONSTRAINT "student_waivers_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "public"."student_profiles"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "invoices" ADD CONSTRAINT "invoices_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "public"."student_profiles"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "invoice_items" ADD CONSTRAINT "invoice_items_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "public"."invoices"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "invoice_items" ADD CONSTRAINT "invoice_items_feeHeadId_fkey" FOREIGN KEY ("feeHeadId") REFERENCES "public"."fee_heads"("id") ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "payment_transactions" ADD CONSTRAINT "payment_transactions_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "payment_transactions" ADD CONSTRAINT "payment_transactions_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "public"."invoices"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "student_attendances" ADD CONSTRAINT "student_attendances_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "student_attendances" ADD CONSTRAINT "student_attendances_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "public"."student_profiles"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "student_attendances" ADD CONSTRAINT "student_attendances_enrollmentId_fkey" FOREIGN KEY ("enrollmentId") REFERENCES "public"."student_enrollments"("id") ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "student_attendances" ADD CONSTRAINT "student_attendances_classId_fkey" FOREIGN KEY ("classId") REFERENCES "public"."academic_classes"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "student_attendances" ADD CONSTRAINT "student_attendances_sectionId_fkey" FOREIGN KEY ("sectionId") REFERENCES "public"."sections"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "expense_categories" ADD CONSTRAINT "expense_categories_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "expense_vouchers" ADD CONSTRAINT "expense_vouchers_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "expense_vouchers" ADD CONSTRAINT "expense_vouchers_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "public"."expense_categories"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "staff_salary_profiles" ADD CONSTRAINT "staff_salary_profiles_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "staff_salary_profiles" ADD CONSTRAINT "staff_salary_profiles_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "staff_salary_sheets" ADD CONSTRAINT "staff_salary_sheets_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "staff_salary_sheets" ADD CONSTRAINT "staff_salary_sheets_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "public"."staff_salary_profiles"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "staff_salary_sheets" ADD CONSTRAINT "staff_salary_sheets_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "public"."staff_members"("id") ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "staff_members" ADD CONSTRAINT "staff_members_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "staff_members" ADD CONSTRAINT "staff_members_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "staff_leaves" ADD CONSTRAINT "staff_leaves_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "staff_leaves" ADD CONSTRAINT "staff_leaves_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "public"."staff_members"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "staff_attendance" ADD CONSTRAINT "staff_attendance_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "staff_attendance" ADD CONSTRAINT "staff_attendance_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "public"."staff_members"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "staff_advance_loans" ADD CONSTRAINT "staff_advance_loans_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "staff_advance_loans" ADD CONSTRAINT "staff_advance_loans_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "public"."staff_members"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "communication_configs" ADD CONSTRAINT "communication_configs_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "notification_templates" ADD CONSTRAINT "notification_templates_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "payment_gateway_configs" ADD CONSTRAINT "payment_gateway_configs_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "message_logs" ADD CONSTRAINT "message_logs_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "ai_generations" ADD CONSTRAINT "ai_generations_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "lms_course_materials" ADD CONSTRAINT "lms_course_materials_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "lms_submissions" ADD CONSTRAINT "lms_submissions_materialId_fkey" FOREIGN KEY ("materialId") REFERENCES "public"."lms_course_materials"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "gate_passes" ADD CONSTRAINT "gate_passes_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "cms_website_configs" ADD CONSTRAINT "cms_website_configs_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "cms_notices" ADD CONSTRAINT "cms_notices_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "cms_galleries" ADD CONSTRAINT "cms_galleries_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "document_settings" ADD CONSTRAINT "document_settings_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "receipt_settings" ADD CONSTRAINT "receipt_settings_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "communication_logs" ADD CONSTRAINT "communication_logs_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "live_class_sessions" ADD CONSTRAINT "live_class_sessions_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "live_class_sessions" ADD CONSTRAINT "live_class_sessions_class_id_fkey" FOREIGN KEY ("class_id") REFERENCES "public"."academic_classes"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "live_class_sessions" ADD CONSTRAINT "live_class_sessions_section_id_fkey" FOREIGN KEY ("section_id") REFERENCES "public"."sections"("id") ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "live_class_sessions" ADD CONSTRAINT "live_class_sessions_subject_id_fkey" FOREIGN KEY ("subject_id") REFERENCES "public"."subjects"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "live_class_sessions" ADD CONSTRAINT "live_class_sessions_teacher_id_fkey" FOREIGN KEY ("teacher_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "live_attendance_logs" ADD CONSTRAINT "live_attendance_logs_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "live_attendance_logs" ADD CONSTRAINT "live_attendance_logs_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "public"."live_class_sessions"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "live_attendance_logs" ADD CONSTRAINT "live_attendance_logs_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."student_profiles"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "public"."live_class_sessions"("id") ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "notice_letterhead_configs" ADD CONSTRAINT "notice_letterhead_configs_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "notices" ADD CONSTRAINT "notices_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "academic_sessions" ADD CONSTRAINT "academic_sessions_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "exam_terms" ADD CONSTRAINT "exam_terms_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "exam_terms" ADD CONSTRAINT "exam_terms_academic_session_id_fkey" FOREIGN KEY ("academic_session_id") REFERENCES "public"."academic_sessions"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "student_fee_ledgers" ADD CONSTRAINT "student_fee_ledgers_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "student_fee_ledgers" ADD CONSTRAINT "student_fee_ledgers_fee_head_id_fkey" FOREIGN KEY ("fee_head_id") REFERENCES "public"."fee_heads"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "tenant_exam_configs" ADD CONSTRAINT "tenant_exam_configs_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "tenant_configs" ADD CONSTRAINT "tenant_configs_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "id_card_configs" ADD CONSTRAINT "id_card_configs_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "tenants" ADD CONSTRAINT "tenants_planId_fkey" FOREIGN KEY ("planId") REFERENCES "public"."subscription_plans"("id") ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_userId_fkey" FOREIGN KEY ("userId") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_superAdminId_fkey" FOREIGN KEY ("superAdminId") REFERENCES "public"."super_admins"("id") ON DELETE set null ON UPDATE cascade;--> statement-breakpoint
CREATE UNIQUE INDEX "tenant_feature_overrides_tenantId_featureKey_key" ON "tenant_feature_overrides" USING btree ("tenantId" text_ops,"featureKey" text_ops);--> statement-breakpoint
CREATE UNIQUE INDEX "subscription_invoices_invoiceNumber_key" ON "subscription_invoices" USING btree ("invoiceNumber" text_ops);--> statement-breakpoint
CREATE INDEX "subscription_invoices_status_idx" ON "subscription_invoices" USING btree ("status" enum_ops);--> statement-breakpoint
CREATE INDEX "subscription_invoices_tenantId_idx" ON "subscription_invoices" USING btree ("tenantId" text_ops);--> statement-breakpoint
CREATE UNIQUE INDEX "users_tenantId_email_key" ON "users" USING btree ("tenantId" text_ops,"email" text_ops);--> statement-breakpoint
CREATE UNIQUE INDEX "users_tenantId_phone_key" ON "users" USING btree ("tenantId" text_ops,"phone" text_ops);--> statement-breakpoint
CREATE INDEX "users_tenantId_role_idx" ON "users" USING btree ("tenantId" enum_ops,"role" enum_ops);--> statement-breakpoint
CREATE UNIQUE INDEX "users_tenantId_username_key" ON "users" USING btree ("tenantId" text_ops,"username" text_ops);--> statement-breakpoint
CREATE INDEX "role_permissions_tenantId_role_idx" ON "role_permissions" USING btree ("tenantId" text_ops,"role" text_ops);--> statement-breakpoint
CREATE UNIQUE INDEX "role_permissions_tenantId_role_permissionKey_key" ON "role_permissions" USING btree ("tenantId" text_ops,"role" text_ops,"permissionKey" text_ops);--> statement-breakpoint
CREATE UNIQUE INDEX "teacher_profiles_userId_key" ON "teacher_profiles" USING btree ("userId" text_ops);--> statement-breakpoint
CREATE UNIQUE INDEX "permissions_name_key" ON "permissions" USING btree ("name" text_ops);--> statement-breakpoint
CREATE UNIQUE INDEX "student_profiles_userId_key" ON "student_profiles" USING btree ("userId" text_ops);--> statement-breakpoint
CREATE UNIQUE INDEX "super_admins_email_key" ON "super_admins" USING btree ("email" text_ops);--> statement-breakpoint
CREATE UNIQUE INDEX "super_admins_username_key" ON "super_admins" USING btree ("username" text_ops);--> statement-breakpoint
CREATE UNIQUE INDEX "subscription_plans_code_key" ON "subscription_plans" USING btree ("code" text_ops);--> statement-breakpoint
CREATE UNIQUE INDEX "subscription_plans_name_key" ON "subscription_plans" USING btree ("name" text_ops);--> statement-breakpoint
CREATE UNIQUE INDEX "branches_tenantId_code_key" ON "branches" USING btree ("tenantId" text_ops,"code" text_ops);--> statement-breakpoint
CREATE INDEX "academic_years_tenantId_isCurrent_idx" ON "academic_years" USING btree ("tenantId" text_ops,"isCurrent" text_ops);--> statement-breakpoint
CREATE UNIQUE INDEX "academic_years_tenantId_name_key" ON "academic_years" USING btree ("tenantId" text_ops,"name" text_ops);--> statement-breakpoint
CREATE UNIQUE INDEX "guardian_profiles_userId_key" ON "guardian_profiles" USING btree ("userId" text_ops);--> statement-breakpoint
CREATE UNIQUE INDEX "student_guardians_studentId_guardianId_key" ON "student_guardians" USING btree ("studentId" text_ops,"guardianId" text_ops);--> statement-breakpoint
CREATE UNIQUE INDEX "shifts_tenantId_name_key" ON "shifts" USING btree ("tenantId" text_ops,"name" text_ops);--> statement-breakpoint
CREATE UNIQUE INDEX "academic_versions_tenantId_name_key" ON "academic_versions" USING btree ("tenantId" text_ops,"name" text_ops);--> statement-breakpoint
CREATE UNIQUE INDEX "academic_classes_tenantId_code_key" ON "academic_classes" USING btree ("tenantId" text_ops,"code" text_ops);--> statement-breakpoint
CREATE INDEX "academic_classes_tenantId_numericLevel_idx" ON "academic_classes" USING btree ("tenantId" text_ops,"numericLevel" int4_ops);--> statement-breakpoint
CREATE UNIQUE INDEX "sections_tenantId_classId_branchId_shiftId_versionId_name_key" ON "sections" USING btree ("tenantId" text_ops,"classId" text_ops,"branchId" text_ops,"shiftId" text_ops,"versionId" text_ops,"name" text_ops);--> statement-breakpoint
CREATE UNIQUE INDEX "subjects_tenantId_code_key" ON "subjects" USING btree ("tenantId" text_ops,"code" text_ops);--> statement-breakpoint
CREATE UNIQUE INDEX "class_subjects_tenantId_classId_subjectId_departmentId_key" ON "class_subjects" USING btree ("tenantId" text_ops,"classId" text_ops,"subjectId" text_ops,"departmentId" text_ops);--> statement-breakpoint
CREATE UNIQUE INDEX "student_enrollments_tenantId_academicYearId_classId_section_key" ON "student_enrollments" USING btree ("tenantId" int4_ops,"academicYearId" text_ops,"classId" int4_ops,"sectionId" text_ops,"rollNumber" int4_ops);--> statement-breakpoint
CREATE INDEX "student_enrollments_tenantId_academicYearId_studentId_idx" ON "student_enrollments" USING btree ("tenantId" text_ops,"academicYearId" text_ops,"studentId" text_ops);--> statement-breakpoint
CREATE INDEX "hifz_daily_logs_tenantId_studentId_date_idx" ON "hifz_daily_logs" USING btree ("tenantId" date_ops,"studentId" date_ops,"date" date_ops);--> statement-breakpoint
CREATE UNIQUE INDEX "college_student_groups_studentId_key" ON "college_student_groups" USING btree ("studentId" text_ops);--> statement-breakpoint
CREATE UNIQUE INDEX "academic_departments_tenantId_code_key" ON "academic_departments" USING btree ("tenantId" text_ops,"code" text_ops);--> statement-breakpoint
CREATE INDEX "attendance_device_logs_tenantId_punchTime_idx" ON "attendance_device_logs" USING btree ("tenantId" text_ops,"punchTime" text_ops);--> statement-breakpoint
CREATE INDEX "attendance_device_logs_tenantId_userDeviceCode_idx" ON "attendance_device_logs" USING btree ("tenantId" text_ops,"userDeviceCode" text_ops);--> statement-breakpoint
CREATE UNIQUE INDEX "fee_heads_tenantId_code_key" ON "fee_heads" USING btree ("tenantId" text_ops,"code" text_ops);--> statement-breakpoint
CREATE UNIQUE INDEX "fee_structures_tenantId_feeHeadId_classId_key" ON "fee_structures" USING btree ("tenantId" text_ops,"feeHeadId" text_ops,"classId" text_ops);--> statement-breakpoint
CREATE INDEX "class_fee_structures_tenantId_classId_idx" ON "class_fee_structures" USING btree ("tenantId" text_ops,"classId" text_ops);--> statement-breakpoint
CREATE UNIQUE INDEX "class_fee_structures_tenantId_feeHeadId_classId_key" ON "class_fee_structures" USING btree ("tenantId" text_ops,"feeHeadId" text_ops,"classId" text_ops);--> statement-breakpoint
CREATE UNIQUE INDEX "student_fee_configs_tenantId_studentId_feeHeadId_key" ON "student_fee_configs" USING btree ("tenantId" text_ops,"studentId" text_ops,"feeHeadId" text_ops);--> statement-breakpoint
CREATE INDEX "student_fee_configs_tenantId_studentId_idx" ON "student_fee_configs" USING btree ("tenantId" text_ops,"studentId" text_ops);--> statement-breakpoint
CREATE INDEX "student_waivers_tenantId_studentId_idx" ON "student_waivers" USING btree ("tenantId" text_ops,"studentId" text_ops);--> statement-breakpoint
CREATE UNIQUE INDEX "invoices_tenantId_invoiceNumber_key" ON "invoices" USING btree ("tenantId" text_ops,"invoiceNumber" text_ops);--> statement-breakpoint
CREATE INDEX "invoices_tenantId_studentId_status_idx" ON "invoices" USING btree ("tenantId" text_ops,"studentId" text_ops,"status" text_ops);--> statement-breakpoint
CREATE INDEX "invoices_tenantId_year_month_idx" ON "invoices" USING btree ("tenantId" int4_ops,"year" text_ops,"month" int4_ops);--> statement-breakpoint
CREATE INDEX "payment_transactions_tenantId_invoiceId_idx" ON "payment_transactions" USING btree ("tenantId" text_ops,"invoiceId" text_ops);--> statement-breakpoint
CREATE INDEX "payment_transactions_tenantId_method_status_idx" ON "payment_transactions" USING btree ("tenantId" text_ops,"method" text_ops,"status" text_ops);--> statement-breakpoint
CREATE UNIQUE INDEX "payment_transactions_tenantId_receiptNumber_key" ON "payment_transactions" USING btree ("tenantId" text_ops,"receiptNumber" text_ops);--> statement-breakpoint
CREATE INDEX "student_attendances_tenantId_classId_sectionId_date_idx" ON "student_attendances" USING btree ("tenantId" date_ops,"classId" date_ops,"sectionId" date_ops,"date" date_ops);--> statement-breakpoint
CREATE INDEX "student_attendances_tenantId_date_status_idx" ON "student_attendances" USING btree ("tenantId" date_ops,"date" date_ops,"status" date_ops);--> statement-breakpoint
CREATE UNIQUE INDEX "student_attendances_tenantId_studentId_date_key" ON "student_attendances" USING btree ("tenantId" date_ops,"studentId" date_ops,"date" date_ops);--> statement-breakpoint
CREATE UNIQUE INDEX "expense_categories_tenantId_code_key" ON "expense_categories" USING btree ("tenantId" text_ops,"code" text_ops);--> statement-breakpoint
CREATE INDEX "expense_vouchers_tenantId_voucherDate_idx" ON "expense_vouchers" USING btree ("tenantId" text_ops,"voucherDate" date_ops);--> statement-breakpoint
CREATE UNIQUE INDEX "expense_vouchers_tenantId_voucherNumber_key" ON "expense_vouchers" USING btree ("tenantId" text_ops,"voucherNumber" text_ops);--> statement-breakpoint
CREATE UNIQUE INDEX "expense_vouchers_verify_token_key" ON "expense_vouchers" USING btree ("verify_token" text_ops);--> statement-breakpoint
CREATE UNIQUE INDEX "staff_salary_profiles_tenantId_userId_key" ON "staff_salary_profiles" USING btree ("tenantId" text_ops,"userId" text_ops);--> statement-breakpoint
CREATE UNIQUE INDEX "staff_salary_sheets_tenantId_profileId_salaryMonthYear_key" ON "staff_salary_sheets" USING btree ("tenantId" text_ops,"profileId" text_ops,"salaryMonthYear" text_ops);--> statement-breakpoint
CREATE INDEX "staff_salary_sheets_tenantId_salaryMonthYear_status_idx" ON "staff_salary_sheets" USING btree ("tenantId" enum_ops,"salaryMonthYear" enum_ops,"status" text_ops);--> statement-breakpoint
CREATE INDEX "staff_members_tenantId_category_status_idx" ON "staff_members" USING btree ("tenantId" enum_ops,"category" enum_ops,"status" text_ops);--> statement-breakpoint
CREATE UNIQUE INDEX "staff_members_tenantId_employeeId_key" ON "staff_members" USING btree ("tenantId" text_ops,"employeeId" text_ops);--> statement-breakpoint
CREATE UNIQUE INDEX "staff_members_userId_key" ON "staff_members" USING btree ("userId" text_ops);--> statement-breakpoint
CREATE INDEX "staff_leaves_tenantId_staffId_status_idx" ON "staff_leaves" USING btree ("tenantId" text_ops,"staffId" text_ops,"status" text_ops);--> statement-breakpoint
CREATE INDEX "staff_attendance_tenantId_date_status_idx" ON "staff_attendance" USING btree ("tenantId" text_ops,"date" text_ops,"status" text_ops);--> statement-breakpoint
CREATE UNIQUE INDEX "staff_attendance_tenantId_staffId_date_key" ON "staff_attendance" USING btree ("tenantId" text_ops,"staffId" text_ops,"date" text_ops);--> statement-breakpoint
CREATE INDEX "staff_advance_loans_tenantId_staffId_status_idx" ON "staff_advance_loans" USING btree ("tenantId" text_ops,"staffId" text_ops,"status" text_ops);--> statement-breakpoint
CREATE UNIQUE INDEX "communication_configs_tenantId_key" ON "communication_configs" USING btree ("tenantId" text_ops);--> statement-breakpoint
CREATE UNIQUE INDEX "notification_templates_tenantId_eventType_channel_key" ON "notification_templates" USING btree ("tenantId" text_ops,"eventType" text_ops,"channel" text_ops);--> statement-breakpoint
CREATE UNIQUE INDEX "payment_gateway_configs_tenantId_gateway_key" ON "payment_gateway_configs" USING btree ("tenantId" text_ops,"gateway" text_ops);--> statement-breakpoint
CREATE INDEX "message_logs_tenantId_channel_timestamp_idx" ON "message_logs" USING btree ("tenantId" text_ops,"channel" text_ops,"timestamp" text_ops);--> statement-breakpoint
CREATE INDEX "message_logs_tenantId_recipient_idx" ON "message_logs" USING btree ("tenantId" text_ops,"recipient" text_ops);--> statement-breakpoint
CREATE INDEX "ai_generations_tenantId_type_idx" ON "ai_generations" USING btree ("tenantId" text_ops,"type" text_ops);--> statement-breakpoint
CREATE INDEX "lms_course_materials_tenantId_className_subjectName_idx" ON "lms_course_materials" USING btree ("tenantId" text_ops,"className" text_ops,"subjectName" text_ops);--> statement-breakpoint
CREATE INDEX "lms_submissions_materialId_studentIdCode_idx" ON "lms_submissions" USING btree ("materialId" text_ops,"studentIdCode" text_ops);--> statement-breakpoint
CREATE UNIQUE INDEX "gate_passes_passNumber_key" ON "gate_passes" USING btree ("passNumber" text_ops);--> statement-breakpoint
CREATE INDEX "gate_passes_studentIdCode_idx" ON "gate_passes" USING btree ("studentIdCode" text_ops);--> statement-breakpoint
CREATE INDEX "gate_passes_tenantId_status_createdAt_idx" ON "gate_passes" USING btree ("tenantId" timestamp_ops,"status" timestamp_ops,"createdAt" text_ops);--> statement-breakpoint
CREATE UNIQUE INDEX "cms_website_configs_tenantId_key" ON "cms_website_configs" USING btree ("tenantId" text_ops);--> statement-breakpoint
CREATE INDEX "cms_notices_tenantId_category_publishedAt_idx" ON "cms_notices" USING btree ("tenantId" text_ops,"category" text_ops,"publishedAt" text_ops);--> statement-breakpoint
CREATE INDEX "cms_galleries_tenantId_category_idx" ON "cms_galleries" USING btree ("tenantId" text_ops,"category" text_ops);--> statement-breakpoint
CREATE UNIQUE INDEX "document_settings_tenantId_key" ON "document_settings" USING btree ("tenantId" text_ops);--> statement-breakpoint
CREATE UNIQUE INDEX "receipt_settings_tenantId_key" ON "receipt_settings" USING btree ("tenantId" text_ops);--> statement-breakpoint
CREATE INDEX "communication_logs_tenantId_eventType_sentAt_idx" ON "communication_logs" USING btree ("tenantId" text_ops,"eventType" text_ops,"sentAt" text_ops);--> statement-breakpoint
CREATE INDEX "communication_logs_tenantId_recipient_idx" ON "communication_logs" USING btree ("tenantId" text_ops,"recipient" text_ops);--> statement-breakpoint
CREATE INDEX "live_class_sessions_tenant_id_class_id_status_idx" ON "live_class_sessions" USING btree ("tenant_id" text_ops,"class_id" text_ops,"status" text_ops);--> statement-breakpoint
CREATE INDEX "live_class_sessions_tenant_id_section_id_status_idx" ON "live_class_sessions" USING btree ("tenant_id" text_ops,"section_id" text_ops,"status" text_ops);--> statement-breakpoint
CREATE UNIQUE INDEX "live_attendance_logs_session_id_student_id_key" ON "live_attendance_logs" USING btree ("session_id" text_ops,"student_id" text_ops);--> statement-breakpoint
CREATE INDEX "live_attendance_logs_tenant_id_student_id_idx" ON "live_attendance_logs" USING btree ("tenant_id" text_ops,"student_id" text_ops);--> statement-breakpoint
CREATE INDEX "notifications_session_id_idx" ON "notifications" USING btree ("session_id" text_ops);--> statement-breakpoint
CREATE INDEX "notifications_tenant_id_user_id_is_read_idx" ON "notifications" USING btree ("tenant_id" bool_ops,"user_id" text_ops,"is_read" text_ops);--> statement-breakpoint
CREATE UNIQUE INDEX "notice_letterhead_configs_tenant_id_key" ON "notice_letterhead_configs" USING btree ("tenant_id" text_ops);--> statement-breakpoint
CREATE INDEX "notices_tenant_id_category_publish_date_idx" ON "notices" USING btree ("tenant_id" timestamp_ops,"category" text_ops,"publish_date" timestamp_ops);--> statement-breakpoint
CREATE UNIQUE INDEX "notices_verify_token_key" ON "notices" USING btree ("verify_token" text_ops);--> statement-breakpoint
CREATE INDEX "academic_sessions_tenant_id_is_current_idx" ON "academic_sessions" USING btree ("tenant_id" text_ops,"is_current" text_ops);--> statement-breakpoint
CREATE UNIQUE INDEX "academic_sessions_tenant_id_name_en_key" ON "academic_sessions" USING btree ("tenant_id" text_ops,"name_en" text_ops);--> statement-breakpoint
CREATE INDEX "exam_terms_tenant_id_academic_session_id_sort_order_idx" ON "exam_terms" USING btree ("tenant_id" int4_ops,"academic_session_id" int4_ops,"sort_order" int4_ops);--> statement-breakpoint
CREATE INDEX "student_fee_ledgers_tenant_id_status_idx" ON "student_fee_ledgers" USING btree ("tenant_id" text_ops,"status" enum_ops);--> statement-breakpoint
CREATE INDEX "student_fee_ledgers_tenant_id_student_id_year_month_index_idx" ON "student_fee_ledgers" USING btree ("tenant_id" text_ops,"student_id" text_ops,"year" int4_ops,"month_index" int4_ops);--> statement-breakpoint
CREATE UNIQUE INDEX "tenant_exam_configs_tenant_id_key" ON "tenant_exam_configs" USING btree ("tenant_id" text_ops);--> statement-breakpoint
CREATE UNIQUE INDEX "tenant_configs_tenant_id_key" ON "tenant_configs" USING btree ("tenant_id" text_ops);--> statement-breakpoint
CREATE UNIQUE INDEX "id_card_configs_tenant_id_key" ON "id_card_configs" USING btree ("tenant_id" text_ops);--> statement-breakpoint
CREATE UNIQUE INDEX "tenants_code_key" ON "tenants" USING btree ("code" text_ops);--> statement-breakpoint
CREATE INDEX "tenants_customDomain_idx" ON "tenants" USING btree ("customDomain" text_ops);--> statement-breakpoint
CREATE UNIQUE INDEX "tenants_customDomain_key" ON "tenants" USING btree ("customDomain" text_ops);--> statement-breakpoint
CREATE INDEX "tenants_instituteType_idx" ON "tenants" USING btree ("instituteType" enum_ops);--> statement-breakpoint
CREATE INDEX "tenants_subdomain_idx" ON "tenants" USING btree ("subdomain" text_ops);--> statement-breakpoint
CREATE UNIQUE INDEX "tenants_subdomain_key" ON "tenants" USING btree ("subdomain" text_ops);--> statement-breakpoint
CREATE INDEX "tenants_subscriptionStatus_idx" ON "tenants" USING btree ("subscriptionStatus" enum_ops);--> statement-breakpoint
CREATE INDEX "audit_logs_action_idx" ON "audit_logs" USING btree ("action" text_ops);--> statement-breakpoint
CREATE INDEX "audit_logs_tenantId_createdAt_idx" ON "audit_logs" USING btree ("tenantId" text_ops,"createdAt" text_ops);
*/