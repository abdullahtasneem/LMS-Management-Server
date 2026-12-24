import { pgTable, uniqueIndex, foreignKey, text, boolean, jsonb, timestamp, index, numeric, integer, date, pgEnum } from "drizzle-orm/pg-core"
import { sql } from "drizzle-orm"

export const aiGenType = pgEnum("AiGenType", ['QUESTION_PAPER', 'LESSON_PLAN'])
export const aiQuestionCategory = pgEnum("AiQuestionCategory", ['CQ', 'MCQ', 'MADRASA_ARABIC', 'SHORT_LONG', 'LESSON_PLAN'])
export const attendanceMethod = pgEnum("AttendanceMethod", ['MANUAL', 'RFID_CARD', 'BIOMETRIC_FINGERPRINT', 'FACIAL_RECOGNITION', 'WEBHOOK_DEVICE'])
export const attendanceStatus = pgEnum("AttendanceStatus", ['PRESENT', 'ABSENT', 'LATE', 'LEAVE', 'HALF_DAY'])
export const billingCycle = pgEnum("BillingCycle", ['MONTHLY', 'QUARTERLY', 'HALF_YEARLY', 'YEARLY'])
export const billingFrequency = pgEnum("BillingFrequency", ['MONTHLY', 'ONE_TIME', 'PER_EXAM', 'ON_DEMAND'])
export const billingModel = pgEnum("BillingModel", ['FIXED_MONTHLY', 'PER_STUDENT'])
export const bloodGroup = pgEnum("BloodGroup", ['A_POSITIVE', 'A_NEGATIVE', 'B_POSITIVE', 'B_NEGATIVE', 'AB_POSITIVE', 'AB_NEGATIVE', 'O_POSITIVE', 'O_NEGATIVE'])
export const communicationChannel = pgEnum("CommunicationChannel", ['SMS', 'WHATSAPP', 'N8N_WEBHOOK', 'EMAIL'])
export const deliveryStatus = pgEnum("DeliveryStatus", ['PENDING', 'SENT', 'DELIVERED', 'FAILED'])
export const discountType = pgEnum("DiscountType", ['NONE', 'FIXED_AMOUNT', 'PERCENTAGE', 'CUSTOM_FINAL_FEE'])
export const employmentType = pgEnum("EmploymentType", ['PERMANENT', 'PART_TIME', 'CONTRACTUAL', 'PROBATIONARY', 'GUEST'])
export const enrollmentStatus = pgEnum("EnrollmentStatus", ['ACTIVE', 'PROMOTED', 'DETAINED', 'TRANSFERRED', 'GRADUATED', 'DROPPED'])
export const feePeriodicity = pgEnum("FeePeriodicity", ['ONE_TIME', 'MONTHLY', 'TERM_WISE', 'YEARLY'])
export const gatePassStatus = pgEnum("GatePassStatus", ['PENDING_OTP', 'APPROVED', 'REJECTED', 'CANCELLED'])
export const gender = pgEnum("Gender", ['MALE', 'FEMALE', 'OTHER'])
export const idCardCodeType = pgEnum("IdCardCodeType", ['QR_CODE', 'BARCODE', 'NONE'])
export const idCardTemplateType = pgEnum("IdCardTemplateType", ['TEMPLATE_1_CURVED', 'TEMPLATE_2_DUAL_WAVE', 'TEMPLATE_3_STRIPE_BADGE', 'TEMPLATE_4_BOLD_MINIMAL'])
export const instituteType = pgEnum("InstituteType", ['SCHOOL', 'KINDERGARTEN_HIGH_SCHOOL', 'COLLEGE', 'ALIA_MADRASA', 'QAWMI_MADRASA', 'UNIVERSITY'])
export const invoiceStatus = pgEnum("InvoiceStatus", ['PAID', 'UNPAID', 'OVERDUE', 'CANCELLED'])
export const leaveStatus = pgEnum("LeaveStatus", ['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED'])
export const leaveType = pgEnum("LeaveType", ['CASUAL', 'SICK', 'EARNED', 'MATERNITY', 'SPECIAL'])
export const ledgerItemStatus = pgEnum("LedgerItemStatus", ['UNPAID', 'PARTIAL', 'PAID', 'WAIVED'])
export const letterheadHeaderStyle = pgEnum("LetterheadHeaderStyle", ['CENTERED_CLASSIC', 'LEFT_LOGO_SPLIT', 'CUSTOM_BANNER'])
export const liveClassMode = pgEnum("LiveClassMode", ['EXTERNAL_LINK', 'IN_APP_BUILT_IN'])
export const liveClassStatus = pgEnum("LiveClassStatus", ['SCHEDULED', 'LIVE', 'ENDED'])
export const lmsMaterialType = pgEnum("LmsMaterialType", ['PDF_DOCUMENT', 'VIDEO_LINK', 'ASSIGNMENT'])
export const markingMode = pgEnum("MarkingMode", ['SINGLE_TOTAL', 'COMPONENT_BASED'])
export const noticeCategory = pgEnum("NoticeCategory", ['GENERAL', 'EXAM', 'ADMISSION', 'HOLIDAY', 'URGENT'])
export const notificationEventType = pgEnum("NotificationEventType", ['STUDENT_ABSENT', 'FEE_INVOICE_GENERATED', 'FEE_PAYMENT_RECEIVED', 'FEE_DEFAULTER_REMINDER', 'EXAM_RESULT_PUBLISHED', 'CUSTOM_BROADCAST'])
export const paymentMethod = pgEnum("PaymentMethod", ['CASH', 'BKASH', 'NAGAD', 'ROCKET', 'UPAY', 'SSLCOMMERZ', 'BANK_TRANSFER', 'CHEQUE'])
export const paymentStatus = pgEnum("PaymentStatus", ['PENDING', 'SUCCESS', 'FAILED', 'CANCELLED', 'REFUNDED'])
export const payrollStatus = pgEnum("PayrollStatus", ['DRAFT', 'APPROVED', 'DISBURSED', 'HOLD'])
export const smsGatewayProvider = pgEnum("SMSGatewayProvider", ['SSL_WIRELESS', 'BULKSMSBD', 'GREENWEB', 'GENERIC_HTTP', 'SANDBOX'])
export const sabaqRating = pgEnum("SabaqRating", ['MUMTAZ', 'JAYYID_JIDDAN', 'JAYYID', 'MAQBOOL', 'DAIF'])
export const shiftType = pgEnum("ShiftType", ['MORNING', 'DAY', 'EVENING'])
export const staffCategory = pgEnum("StaffCategory", ['TEACHING', 'NON_TEACHING'])
export const staffStatus = pgEnum("StaffStatus", ['ACTIVE', 'ON_LEAVE', 'RESIGNED', 'TERMINATED', 'SUSPENDED'])
export const subjectType = pgEnum("SubjectType", ['COMPULSORY', 'ELECTIVE', 'OPTIONAL', 'ADDITIONAL'])
export const submissionStatus = pgEnum("SubmissionStatus", ['SUBMITTED', 'GRADED', 'RESUBMIT'])
export const subscriptionStatus = pgEnum("SubscriptionStatus", ['TRIAL', 'ACTIVE', 'PAST_DUE', 'SUSPENDED', 'CANCELLED', 'EXPIRED'])
export const userRole = pgEnum("UserRole", ['SUPER_ADMIN', 'INSTITUTE_ADMIN', 'CO_ADMIN', 'OFFICE_STAFF', 'BRANCH_ADMIN', 'TEACHER', 'ACCOUNTANT', 'LIBRARIAN', 'STAFF', 'PARENT', 'STUDENT'])
export const userStatus = pgEnum("UserStatus", ['ACTIVE', 'INACTIVE', 'SUSPENDED'])
export const versionType = pgEnum("VersionType", ['BANGLA', 'ENGLISH_VERSION', 'ENGLISH_MEDIUM', 'ARABIC'])


export const tenantFeatureOverrides = pgTable("tenant_feature_overrides", {
	id: text().primaryKey().notNull(),
	tenantId: text().notNull(),
	featureKey: text().notNull(),
	isEnabled: boolean().default(true).notNull(),
	config: jsonb(),
	createdAt: timestamp({ precision: 3, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	updatedAt: timestamp({ precision: 3, mode: 'string' }).notNull(),
}, (table) => [
	uniqueIndex("tenant_feature_overrides_tenantId_featureKey_key").using("btree", table.tenantId.asc().nullsLast().op("text_ops"), table.featureKey.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.tenantId],
			foreignColumns: [tenants.id],
			name: "tenant_feature_overrides_tenantId_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
]);

export const subscriptionInvoices = pgTable("subscription_invoices", {
	id: text().primaryKey().notNull(),
	tenantId: text().notNull(),
	invoiceNumber: text().notNull(),
	amount: numeric({ precision: 12, scale:  2 }).notNull(),
	taxAmount: numeric({ precision: 12, scale:  2 }).default('0.00').notNull(),
	totalAmount: numeric({ precision: 12, scale:  2 }).notNull(),
	currency: text().default('BDT').notNull(),
	billingPeriod: text().notNull(),
	status: invoiceStatus().default('UNPAID').notNull(),
	paymentMethod: text(),
	transactionId: text(),
	dueDate: timestamp({ precision: 3, mode: 'string' }).notNull(),
	paidAt: timestamp({ precision: 3, mode: 'string' }),
	notes: text(),
	createdAt: timestamp({ precision: 3, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	updatedAt: timestamp({ precision: 3, mode: 'string' }).notNull(),
}, (table) => [
	uniqueIndex("subscription_invoices_invoiceNumber_key").using("btree", table.invoiceNumber.asc().nullsLast().op("text_ops")),
	index("subscription_invoices_status_idx").using("btree", table.status.asc().nullsLast().op("enum_ops")),
	index("subscription_invoices_tenantId_idx").using("btree", table.tenantId.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.tenantId],
			foreignColumns: [tenants.id],
			name: "subscription_invoices_tenantId_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
]);

export const users = pgTable("users", {
	id: text().primaryKey().notNull(),
	tenantId: text(),
	email: text(),
	username: text().notNull(),
	phone: text(),
	passwordHash: text().notNull(),
	fullName: text().notNull(),
	fullNameBn: text(),
	designation: text(),
	gender: gender().default('MALE'),
	customPermissions: jsonb(),
	role: userRole().notNull(),
	status: userStatus().default('ACTIVE').notNull(),
	avatarUrl: text(),
	twoFactorEnabled: boolean().default(false).notNull(),
	lastLoginAt: timestamp({ precision: 3, mode: 'string' }),
	lastLoginIp: text(),
	createdAt: timestamp({ precision: 3, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	updatedAt: timestamp({ precision: 3, mode: 'string' }).notNull(),
}, (table) => [
	uniqueIndex("users_tenantId_email_key").using("btree", table.tenantId.asc().nullsLast().op("text_ops"), table.email.asc().nullsLast().op("text_ops")),
	uniqueIndex("users_tenantId_phone_key").using("btree", table.tenantId.asc().nullsLast().op("text_ops"), table.phone.asc().nullsLast().op("text_ops")),
	index("users_tenantId_role_idx").using("btree", table.tenantId.asc().nullsLast().op("enum_ops"), table.role.asc().nullsLast().op("enum_ops")),
	uniqueIndex("users_tenantId_username_key").using("btree", table.tenantId.asc().nullsLast().op("text_ops"), table.username.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.tenantId],
			foreignColumns: [tenants.id],
			name: "users_tenantId_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
]);

export const rolePermissions = pgTable("role_permissions", {
	id: text().primaryKey().notNull(),
	tenantId: text().notNull(),
	role: userRole().notNull(),
	permissionKey: text().notNull(),
	isGranted: boolean().default(false).notNull(),
	createdAt: timestamp({ precision: 3, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	updatedAt: timestamp({ precision: 3, mode: 'string' }).notNull(),
}, (table) => [
	index("role_permissions_tenantId_role_idx").using("btree", table.tenantId.asc().nullsLast().op("text_ops"), table.role.asc().nullsLast().op("text_ops")),
	uniqueIndex("role_permissions_tenantId_role_permissionKey_key").using("btree", table.tenantId.asc().nullsLast().op("text_ops"), table.role.asc().nullsLast().op("text_ops"), table.permissionKey.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.tenantId],
			foreignColumns: [tenants.id],
			name: "role_permissions_tenantId_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
]);

export const teacherProfiles = pgTable("teacher_profiles", {
	id: text().primaryKey().notNull(),
	userId: text().notNull(),
	teacherIdCode: text(),
	designation: text().notNull(),
	designationBn: text(),
	qualification: text(),
	joiningDate: timestamp({ precision: 3, mode: 'string' }),
	nationalId: text(),
	bloodGroup: bloodGroup(),
	gender: gender().default('MALE').notNull(),
	emergencyContact: text(),
	basicSalary: numeric({ precision: 12, scale:  2 }),
	isClassTeacher: boolean().default(false).notNull(),
	createdAt: timestamp({ precision: 3, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	updatedAt: timestamp({ precision: 3, mode: 'string' }).notNull(),
}, (table) => [
	uniqueIndex("teacher_profiles_userId_key").using("btree", table.userId.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "teacher_profiles_userId_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
]);

export const permissions = pgTable("permissions", {
	id: text().primaryKey().notNull(),
	name: text().notNull(),
	displayName: text().notNull(),
	module: text().notNull(),
	description: text(),
}, (table) => [
	uniqueIndex("permissions_name_key").using("btree", table.name.asc().nullsLast().op("text_ops")),
]);

export const studentProfiles = pgTable("student_profiles", {
	id: text().primaryKey().notNull(),
	userId: text().notNull(),
	studentIdCode: text().notNull(),
	dateOfBirth: timestamp({ precision: 3, mode: 'string' }).notNull(),
	gender: gender().notNull(),
	bloodGroup: bloodGroup(),
	birthRegNumber: text(),
	nationality: text().default('Bangladeshi').notNull(),
	religion: text().default('Islam').notNull(),
	emergencyPhone: text(),
	presentAddress: text().notNull(),
	permanentAddress: text(),
	rfidCardNumber: text(),
	biometricId: text(),
	previousSchool: text(),
	studentEmail: text(),
	avatarUrl: text(),
	createdAt: timestamp({ precision: 3, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	updatedAt: timestamp({ precision: 3, mode: 'string' }).notNull(),
}, (table) => [
	uniqueIndex("student_profiles_userId_key").using("btree", table.userId.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "student_profiles_userId_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
]);

export const superAdmins = pgTable("super_admins", {
	id: text().primaryKey().notNull(),
	email: text().notNull(),
	username: text().notNull(),
	passwordHash: text().notNull(),
	fullName: text().notNull(),
	phoneNumber: text(),
	avatarUrl: text(),
	role: userRole().default('SUPER_ADMIN').notNull(),
	status: userStatus().default('ACTIVE').notNull(),
	lastLoginAt: timestamp({ precision: 3, mode: 'string' }),
	createdAt: timestamp({ precision: 3, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	updatedAt: timestamp({ precision: 3, mode: 'string' }).notNull(),
}, (table) => [
	uniqueIndex("super_admins_email_key").using("btree", table.email.asc().nullsLast().op("text_ops")),
	uniqueIndex("super_admins_username_key").using("btree", table.username.asc().nullsLast().op("text_ops")),
]);

export const subscriptionPlans = pgTable("subscription_plans", {
	id: text().primaryKey().notNull(),
	name: text().notNull(),
	code: text().notNull(),
	description: text(),
	pricePerMonth: numeric({ precision: 12, scale:  2 }).notNull(),
	pricePerYear: numeric({ precision: 12, scale:  2 }).notNull(),
	currency: text().default('BDT').notNull(),
	maxStudents: integer().default(500).notNull(),
	maxBranches: integer().default(1).notNull(),
	maxTeachers: integer().default(30).notNull(),
	// TODO: failed to parse database type 'InstituteType"[]'
	allowedTypes: unknown("allowedTypes").array(),
	features: jsonb().notNull(),
	isActive: boolean().default(true).notNull(),
	createdAt: timestamp({ precision: 3, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	updatedAt: timestamp({ precision: 3, mode: 'string' }).notNull(),
}, (table) => [
	uniqueIndex("subscription_plans_code_key").using("btree", table.code.asc().nullsLast().op("text_ops")),
	uniqueIndex("subscription_plans_name_key").using("btree", table.name.asc().nullsLast().op("text_ops")),
]);

export const branches = pgTable("branches", {
	id: text().primaryKey().notNull(),
	tenantId: text().notNull(),
	name: text().notNull(),
	nameBn: text(),
	code: text().notNull(),
	isMain: boolean().default(false).notNull(),
	phone: text(),
	email: text(),
	address: text(),
	createdAt: timestamp({ precision: 3, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	updatedAt: timestamp({ precision: 3, mode: 'string' }).notNull(),
}, (table) => [
	uniqueIndex("branches_tenantId_code_key").using("btree", table.tenantId.asc().nullsLast().op("text_ops"), table.code.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.tenantId],
			foreignColumns: [tenants.id],
			name: "branches_tenantId_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
]);

export const academicYears = pgTable("academic_years", {
	id: text().primaryKey().notNull(),
	tenantId: text().notNull(),
	name: text().notNull(),
	nameBn: text(),
	startDate: timestamp({ precision: 3, mode: 'string' }).notNull(),
	endDate: timestamp({ precision: 3, mode: 'string' }).notNull(),
	isCurrent: boolean().default(false).notNull(),
	createdAt: timestamp({ precision: 3, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	updatedAt: timestamp({ precision: 3, mode: 'string' }).notNull(),
}, (table) => [
	index("academic_years_tenantId_isCurrent_idx").using("btree", table.tenantId.asc().nullsLast().op("text_ops"), table.isCurrent.asc().nullsLast().op("text_ops")),
	uniqueIndex("academic_years_tenantId_name_key").using("btree", table.tenantId.asc().nullsLast().op("text_ops"), table.name.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.tenantId],
			foreignColumns: [tenants.id],
			name: "academic_years_tenantId_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
]);

export const guardianProfiles = pgTable("guardian_profiles", {
	id: text().primaryKey().notNull(),
	userId: text().notNull(),
	relationship: text().notNull(),
	guardianEmail: text(),
	fatherName: text(),
	fatherNameBn: text(),
	fatherNid: text(),
	fatherProfession: text(),
	fatherPhone: text(),
	motherName: text(),
	motherNameBn: text(),
	motherNid: text(),
	motherProfession: text(),
	motherPhone: text(),
	monthlyIncome: numeric({ precision: 12, scale:  2 }),
	createdAt: timestamp({ precision: 3, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	updatedAt: timestamp({ precision: 3, mode: 'string' }).notNull(),
}, (table) => [
	uniqueIndex("guardian_profiles_userId_key").using("btree", table.userId.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "guardian_profiles_userId_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
]);

export const studentGuardians = pgTable("student_guardians", {
	id: text().primaryKey().notNull(),
	studentId: text().notNull(),
	guardianId: text().notNull(),
	isPrimary: boolean().default(true).notNull(),
	isEmergencyAlert: boolean().default(true).notNull(),
}, (table) => [
	uniqueIndex("student_guardians_studentId_guardianId_key").using("btree", table.studentId.asc().nullsLast().op("text_ops"), table.guardianId.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.studentId],
			foreignColumns: [studentProfiles.id],
			name: "student_guardians_studentId_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
	foreignKey({
			columns: [table.guardianId],
			foreignColumns: [guardianProfiles.id],
			name: "student_guardians_guardianId_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
]);

export const shifts = pgTable("shifts", {
	id: text().primaryKey().notNull(),
	tenantId: text().notNull(),
	branchId: text(),
	type: shiftType().default('DAY').notNull(),
	name: text().notNull(),
	nameBn: text(),
	startTime: text().notNull(),
	endTime: text().notNull(),
	createdAt: timestamp({ precision: 3, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	updatedAt: timestamp({ precision: 3, mode: 'string' }).notNull(),
}, (table) => [
	uniqueIndex("shifts_tenantId_name_key").using("btree", table.tenantId.asc().nullsLast().op("text_ops"), table.name.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.tenantId],
			foreignColumns: [tenants.id],
			name: "shifts_tenantId_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
	foreignKey({
			columns: [table.branchId],
			foreignColumns: [branches.id],
			name: "shifts_branchId_fkey"
		}).onUpdate("cascade").onDelete("set null"),
]);

export const academicVersions = pgTable("academic_versions", {
	id: text().primaryKey().notNull(),
	tenantId: text().notNull(),
	type: versionType().default('BANGLA').notNull(),
	name: text().notNull(),
	nameBn: text(),
	createdAt: timestamp({ precision: 3, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	updatedAt: timestamp({ precision: 3, mode: 'string' }).notNull(),
}, (table) => [
	uniqueIndex("academic_versions_tenantId_name_key").using("btree", table.tenantId.asc().nullsLast().op("text_ops"), table.name.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.tenantId],
			foreignColumns: [tenants.id],
			name: "academic_versions_tenantId_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
]);

export const academicClasses = pgTable("academic_classes", {
	id: text().primaryKey().notNull(),
	tenantId: text().notNull(),
	name: text().notNull(),
	nameBn: text(),
	numericLevel: integer().notNull(),
	code: text().notNull(),
	description: text(),
	isCollegeLevel: boolean().default(false).notNull(),
	isQawmiMarhala: boolean().default(false).notNull(),
	isHifzClass: boolean().default(false).notNull(),
	createdAt: timestamp({ precision: 3, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	updatedAt: timestamp({ precision: 3, mode: 'string' }).notNull(),
}, (table) => [
	uniqueIndex("academic_classes_tenantId_code_key").using("btree", table.tenantId.asc().nullsLast().op("text_ops"), table.code.asc().nullsLast().op("text_ops")),
	index("academic_classes_tenantId_numericLevel_idx").using("btree", table.tenantId.asc().nullsLast().op("text_ops"), table.numericLevel.asc().nullsLast().op("int4_ops")),
	foreignKey({
			columns: [table.tenantId],
			foreignColumns: [tenants.id],
			name: "academic_classes_tenantId_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
]);

export const sections = pgTable("sections", {
	id: text().primaryKey().notNull(),
	tenantId: text().notNull(),
	classId: text().notNull(),
	branchId: text().notNull(),
	shiftId: text().notNull(),
	versionId: text().notNull(),
	name: text().notNull(),
	nameBn: text(),
	capacity: integer().default(50).notNull(),
	roomNo: text(),
	classTeacherId: text(),
	createdAt: timestamp({ precision: 3, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	updatedAt: timestamp({ precision: 3, mode: 'string' }).notNull(),
}, (table) => [
	uniqueIndex("sections_tenantId_classId_branchId_shiftId_versionId_name_key").using("btree", table.tenantId.asc().nullsLast().op("text_ops"), table.classId.asc().nullsLast().op("text_ops"), table.branchId.asc().nullsLast().op("text_ops"), table.shiftId.asc().nullsLast().op("text_ops"), table.versionId.asc().nullsLast().op("text_ops"), table.name.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.tenantId],
			foreignColumns: [tenants.id],
			name: "sections_tenantId_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
	foreignKey({
			columns: [table.classId],
			foreignColumns: [academicClasses.id],
			name: "sections_classId_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
	foreignKey({
			columns: [table.branchId],
			foreignColumns: [branches.id],
			name: "sections_branchId_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
	foreignKey({
			columns: [table.shiftId],
			foreignColumns: [shifts.id],
			name: "sections_shiftId_fkey"
		}).onUpdate("cascade").onDelete("restrict"),
	foreignKey({
			columns: [table.versionId],
			foreignColumns: [academicVersions.id],
			name: "sections_versionId_fkey"
		}).onUpdate("cascade").onDelete("restrict"),
	foreignKey({
			columns: [table.classTeacherId],
			foreignColumns: [teacherProfiles.id],
			name: "sections_classTeacherId_fkey"
		}).onUpdate("cascade").onDelete("set null"),
]);

export const subjects = pgTable("subjects", {
	id: text().primaryKey().notNull(),
	tenantId: text().notNull(),
	name: text().notNull(),
	nameBn: text(),
	code: text().notNull(),
	type: subjectType().default('COMPULSORY').notNull(),
	fullMarks: integer().default(100).notNull(),
	passMarks: integer().default(33).notNull(),
	theoryMarks: integer().default(70),
	mcqMarks: integer().default(30),
	practicalMarks: integer().default(0),
	hasCq: boolean("has_cq").default(true).notNull(),
	cqFullMarks: integer("cq_full_marks").default(70).notNull(),
	cqPassMarks: integer("cq_pass_marks").default(23).notNull(),
	hasMcq: boolean("has_mcq").default(true).notNull(),
	mcqFullMarks: integer("mcq_full_marks").default(30).notNull(),
	mcqPassMarks: integer("mcq_pass_marks").default(10).notNull(),
	hasPractical: boolean("has_practical").default(false).notNull(),
	practicalFullMarks: integer("practical_full_marks").default(0).notNull(),
	practicalPassMarks: integer("practical_pass_marks").default(0).notNull(),
	hasOralOrCt: boolean("has_oral_or_ct").default(false).notNull(),
	oralFullMarks: integer("oral_full_marks").default(0).notNull(),
	oralPassMarks: integer("oral_pass_marks").default(0).notNull(),
	credits: numeric({ precision: 4, scale:  2 }).default('3.0'),
	createdAt: timestamp({ precision: 3, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	updatedAt: timestamp({ precision: 3, mode: 'string' }).notNull(),
}, (table) => [
	uniqueIndex("subjects_tenantId_code_key").using("btree", table.tenantId.asc().nullsLast().op("text_ops"), table.code.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.tenantId],
			foreignColumns: [tenants.id],
			name: "subjects_tenantId_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
]);

export const classSubjects = pgTable("class_subjects", {
	id: text().primaryKey().notNull(),
	tenantId: text().notNull(),
	classId: text().notNull(),
	subjectId: text().notNull(),
	departmentId: text(),
	isOptional: boolean().default(false).notNull(),
	createdAt: timestamp({ precision: 3, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	updatedAt: timestamp({ precision: 3, mode: 'string' }).notNull(),
}, (table) => [
	uniqueIndex("class_subjects_tenantId_classId_subjectId_departmentId_key").using("btree", table.tenantId.asc().nullsLast().op("text_ops"), table.classId.asc().nullsLast().op("text_ops"), table.subjectId.asc().nullsLast().op("text_ops"), table.departmentId.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.tenantId],
			foreignColumns: [tenants.id],
			name: "class_subjects_tenantId_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
	foreignKey({
			columns: [table.classId],
			foreignColumns: [academicClasses.id],
			name: "class_subjects_classId_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
	foreignKey({
			columns: [table.subjectId],
			foreignColumns: [subjects.id],
			name: "class_subjects_subjectId_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
	foreignKey({
			columns: [table.departmentId],
			foreignColumns: [academicDepartments.id],
			name: "class_subjects_departmentId_fkey"
		}).onUpdate("cascade").onDelete("set null"),
]);

export const studentEnrollments = pgTable("student_enrollments", {
	id: text().primaryKey().notNull(),
	tenantId: text().notNull(),
	studentId: text().notNull(),
	academicYearId: text().notNull(),
	branchId: text().notNull(),
	shiftId: text().notNull(),
	versionId: text().notNull(),
	classId: text().notNull(),
	sectionId: text().notNull(),
	departmentId: text(),
	rollNumber: integer().notNull(),
	status: enrollmentStatus().default('ACTIVE').notNull(),
	enrollmentDate: timestamp({ precision: 3, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	createdAt: timestamp({ precision: 3, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	updatedAt: timestamp({ precision: 3, mode: 'string' }).notNull(),
}, (table) => [
	uniqueIndex("student_enrollments_tenantId_academicYearId_classId_section_key").using("btree", table.tenantId.asc().nullsLast().op("int4_ops"), table.academicYearId.asc().nullsLast().op("text_ops"), table.classId.asc().nullsLast().op("int4_ops"), table.sectionId.asc().nullsLast().op("text_ops"), table.rollNumber.asc().nullsLast().op("int4_ops")),
	index("student_enrollments_tenantId_academicYearId_studentId_idx").using("btree", table.tenantId.asc().nullsLast().op("text_ops"), table.academicYearId.asc().nullsLast().op("text_ops"), table.studentId.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.tenantId],
			foreignColumns: [tenants.id],
			name: "student_enrollments_tenantId_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
	foreignKey({
			columns: [table.studentId],
			foreignColumns: [studentProfiles.id],
			name: "student_enrollments_studentId_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
	foreignKey({
			columns: [table.academicYearId],
			foreignColumns: [academicYears.id],
			name: "student_enrollments_academicYearId_fkey"
		}).onUpdate("cascade").onDelete("restrict"),
	foreignKey({
			columns: [table.branchId],
			foreignColumns: [branches.id],
			name: "student_enrollments_branchId_fkey"
		}).onUpdate("cascade").onDelete("restrict"),
	foreignKey({
			columns: [table.shiftId],
			foreignColumns: [shifts.id],
			name: "student_enrollments_shiftId_fkey"
		}).onUpdate("cascade").onDelete("restrict"),
	foreignKey({
			columns: [table.versionId],
			foreignColumns: [academicVersions.id],
			name: "student_enrollments_versionId_fkey"
		}).onUpdate("cascade").onDelete("restrict"),
	foreignKey({
			columns: [table.classId],
			foreignColumns: [academicClasses.id],
			name: "student_enrollments_classId_fkey"
		}).onUpdate("cascade").onDelete("restrict"),
	foreignKey({
			columns: [table.sectionId],
			foreignColumns: [sections.id],
			name: "student_enrollments_sectionId_fkey"
		}).onUpdate("cascade").onDelete("restrict"),
	foreignKey({
			columns: [table.departmentId],
			foreignColumns: [academicDepartments.id],
			name: "student_enrollments_departmentId_fkey"
		}).onUpdate("cascade").onDelete("set null"),
]);

export const hifzDailyLogs = pgTable("hifz_daily_logs", {
	id: text().primaryKey().notNull(),
	tenantId: text().notNull(),
	studentId: text().notNull(),
	academicYearId: text().notNull(),
	teacherId: text().notNull(),
	date: date().default(sql`CURRENT_TIMESTAMP`).notNull(),
	sabaqPara: integer(),
	sabaqPageNumber: integer(),
	sabaqLinesCount: integer(),
	sabaqRating: sabaqRating().default('JAYYID'),
	sabqiPara: integer(),
	sabqiPagesCount: integer(),
	sabqiRating: sabaqRating().default('JAYYID'),
	manzilParaNumber: integer(),
	manzilQuarter: text(),
	manzilRating: sabaqRating().default('JAYYID'),
	remarks: text(),
	isParentNotified: boolean().default(false).notNull(),
	createdAt: timestamp({ precision: 3, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	updatedAt: timestamp({ precision: 3, mode: 'string' }).notNull(),
}, (table) => [
	index("hifz_daily_logs_tenantId_studentId_date_idx").using("btree", table.tenantId.asc().nullsLast().op("date_ops"), table.studentId.asc().nullsLast().op("date_ops"), table.date.asc().nullsLast().op("date_ops")),
	foreignKey({
			columns: [table.tenantId],
			foreignColumns: [tenants.id],
			name: "hifz_daily_logs_tenantId_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
	foreignKey({
			columns: [table.studentId],
			foreignColumns: [studentProfiles.id],
			name: "hifz_daily_logs_studentId_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
	foreignKey({
			columns: [table.academicYearId],
			foreignColumns: [academicYears.id],
			name: "hifz_daily_logs_academicYearId_fkey"
		}).onUpdate("cascade").onDelete("restrict"),
	foreignKey({
			columns: [table.teacherId],
			foreignColumns: [teacherProfiles.id],
			name: "hifz_daily_logs_teacherId_fkey"
		}).onUpdate("cascade").onDelete("restrict"),
]);

export const collegeStudentGroups = pgTable("college_student_groups", {
	id: text().primaryKey().notNull(),
	studentId: text().notNull(),
	stream: text().notNull(),
	compulsoryElectiveIds: jsonb().notNull(),
	fourthSubjectId: text(),
	createdAt: timestamp({ precision: 3, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	updatedAt: timestamp({ precision: 3, mode: 'string' }).notNull(),
}, (table) => [
	uniqueIndex("college_student_groups_studentId_key").using("btree", table.studentId.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.studentId],
			foreignColumns: [studentProfiles.id],
			name: "college_student_groups_studentId_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
]);

export const academicDepartments = pgTable("academic_departments", {
	id: text().primaryKey().notNull(),
	tenantId: text().notNull(),
	name: text().notNull(),
	nameBn: text(),
	code: text().notNull(),
	createdAt: timestamp({ precision: 3, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	updatedAt: timestamp({ precision: 3, mode: 'string' }).notNull(),
}, (table) => [
	uniqueIndex("academic_departments_tenantId_code_key").using("btree", table.tenantId.asc().nullsLast().op("text_ops"), table.code.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.tenantId],
			foreignColumns: [tenants.id],
			name: "academic_departments_tenantId_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
]);

export const attendanceDeviceLogs = pgTable("attendance_device_logs", {
	id: text().primaryKey().notNull(),
	tenantId: text().notNull(),
	studentId: text(),
	deviceSn: text().notNull(),
	userDeviceCode: text().notNull(),
	punchTime: timestamp({ precision: 3, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	punchType: text().default('CHECK_IN'),
	rawPayload: jsonb(),
	isProcessed: boolean().default(false).notNull(),
	processStatus: text(),
	createdAt: timestamp({ precision: 3, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
}, (table) => [
	index("attendance_device_logs_tenantId_punchTime_idx").using("btree", table.tenantId.asc().nullsLast().op("text_ops"), table.punchTime.asc().nullsLast().op("text_ops")),
	index("attendance_device_logs_tenantId_userDeviceCode_idx").using("btree", table.tenantId.asc().nullsLast().op("text_ops"), table.userDeviceCode.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.tenantId],
			foreignColumns: [tenants.id],
			name: "attendance_device_logs_tenantId_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
	foreignKey({
			columns: [table.studentId],
			foreignColumns: [studentProfiles.id],
			name: "attendance_device_logs_studentId_fkey"
		}).onUpdate("cascade").onDelete("set null"),
]);

export const feeHeads = pgTable("fee_heads", {
	id: text().primaryKey().notNull(),
	tenantId: text().notNull(),
	name: text().notNull(),
	nameBn: text(),
	code: text().notNull(),
	periodicity: feePeriodicity().default('MONTHLY').notNull(),
	billingFrequency: billingFrequency("billing_frequency").default('MONTHLY').notNull(),
	lateFineAmount: numeric("late_fine_amount", { precision: 8, scale:  2 }).default('0.00'),
	lateFineAfterDay: integer("late_fine_after_day").default(10),
	isMandatory: boolean().default(true).notNull(),
	description: text(),
	createdAt: timestamp({ precision: 3, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	updatedAt: timestamp({ precision: 3, mode: 'string' }).notNull(),
}, (table) => [
	uniqueIndex("fee_heads_tenantId_code_key").using("btree", table.tenantId.asc().nullsLast().op("text_ops"), table.code.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.tenantId],
			foreignColumns: [tenants.id],
			name: "fee_heads_tenantId_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
]);

export const feeStructures = pgTable("fee_structures", {
	id: text().primaryKey().notNull(),
	tenantId: text().notNull(),
	feeHeadId: text().notNull(),
	classId: text(),
	amount: numeric({ precision: 10, scale:  2 }).notNull(),
	lateFeeDaily: numeric({ precision: 8, scale:  2 }).default('0.00'),
	gracePeriodDays: integer().default(10),
	createdAt: timestamp({ precision: 3, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	updatedAt: timestamp({ precision: 3, mode: 'string' }).notNull(),
}, (table) => [
	uniqueIndex("fee_structures_tenantId_feeHeadId_classId_key").using("btree", table.tenantId.asc().nullsLast().op("text_ops"), table.feeHeadId.asc().nullsLast().op("text_ops"), table.classId.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.tenantId],
			foreignColumns: [tenants.id],
			name: "fee_structures_tenantId_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
	foreignKey({
			columns: [table.feeHeadId],
			foreignColumns: [feeHeads.id],
			name: "fee_structures_feeHeadId_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
	foreignKey({
			columns: [table.classId],
			foreignColumns: [academicClasses.id],
			name: "fee_structures_classId_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
]);

export const classFeeStructures = pgTable("class_fee_structures", {
	id: text().primaryKey().notNull(),
	tenantId: text().notNull(),
	feeHeadId: text().notNull(),
	classId: text().notNull(),
	className: text(),
	classNameBn: text(),
	amount: numeric({ precision: 10, scale:  2 }).notNull(),
	lateFeeDaily: numeric({ precision: 8, scale:  2 }).default('0.00'),
	gracePeriodDays: integer().default(10),
	academicYear: text().default('2026'),
	isActive: boolean().default(true).notNull(),
	description: text(),
	createdAt: timestamp({ precision: 3, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	updatedAt: timestamp({ precision: 3, mode: 'string' }).notNull(),
}, (table) => [
	index("class_fee_structures_tenantId_classId_idx").using("btree", table.tenantId.asc().nullsLast().op("text_ops"), table.classId.asc().nullsLast().op("text_ops")),
	uniqueIndex("class_fee_structures_tenantId_feeHeadId_classId_key").using("btree", table.tenantId.asc().nullsLast().op("text_ops"), table.feeHeadId.asc().nullsLast().op("text_ops"), table.classId.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.tenantId],
			foreignColumns: [tenants.id],
			name: "class_fee_structures_tenantId_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
	foreignKey({
			columns: [table.feeHeadId],
			foreignColumns: [feeHeads.id],
			name: "class_fee_structures_feeHeadId_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
	foreignKey({
			columns: [table.classId],
			foreignColumns: [academicClasses.id],
			name: "class_fee_structures_classId_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
]);

export const studentFeeConfigs = pgTable("student_fee_configs", {
	id: text().primaryKey().notNull(),
	tenantId: text().notNull(),
	studentId: text().notNull(),
	feeHeadId: text().notNull(),
	discountType: discountType().default('NONE').notNull(),
	amount: numeric({ precision: 10, scale:  2 }).default('0.00').notNull(),
	academicYear: text().default('2026'),
	isActive: boolean().default(true).notNull(),
	remarks: text(),
	createdAt: timestamp({ precision: 3, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	updatedAt: timestamp({ precision: 3, mode: 'string' }).notNull(),
}, (table) => [
	uniqueIndex("student_fee_configs_tenantId_studentId_feeHeadId_key").using("btree", table.tenantId.asc().nullsLast().op("text_ops"), table.studentId.asc().nullsLast().op("text_ops"), table.feeHeadId.asc().nullsLast().op("text_ops")),
	index("student_fee_configs_tenantId_studentId_idx").using("btree", table.tenantId.asc().nullsLast().op("text_ops"), table.studentId.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.tenantId],
			foreignColumns: [tenants.id],
			name: "student_fee_configs_tenantId_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
	foreignKey({
			columns: [table.studentId],
			foreignColumns: [studentProfiles.id],
			name: "student_fee_configs_studentId_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
	foreignKey({
			columns: [table.feeHeadId],
			foreignColumns: [feeHeads.id],
			name: "student_fee_configs_feeHeadId_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
]);

export const studentWaivers = pgTable("student_waivers", {
	id: text().primaryKey().notNull(),
	tenantId: text().notNull(),
	studentId: text().notNull(),
	title: text().notNull(),
	titleBn: text(),
	percentage: numeric({ precision: 5, scale:  2 }),
	fixedAmount: numeric({ precision: 10, scale:  2 }),
	reason: text(),
	isActive: boolean().default(true).notNull(),
	createdAt: timestamp({ precision: 3, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	updatedAt: timestamp({ precision: 3, mode: 'string' }).notNull(),
}, (table) => [
	index("student_waivers_tenantId_studentId_idx").using("btree", table.tenantId.asc().nullsLast().op("text_ops"), table.studentId.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.tenantId],
			foreignColumns: [tenants.id],
			name: "student_waivers_tenantId_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
	foreignKey({
			columns: [table.studentId],
			foreignColumns: [studentProfiles.id],
			name: "student_waivers_studentId_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
]);

export const invoices = pgTable("invoices", {
	id: text().primaryKey().notNull(),
	tenantId: text().notNull(),
	studentId: text().notNull(),
	invoiceNumber: text().notNull(),
	title: text().notNull(),
	titleBn: text(),
	month: integer(),
	year: integer().notNull(),
	dueDate: date().notNull(),
	subtotal: numeric({ precision: 10, scale:  2 }).notNull(),
	waiverAmount: numeric({ precision: 10, scale:  2 }).default('0.00').notNull(),
	lateFee: numeric({ precision: 10, scale:  2 }).default('0.00').notNull(),
	totalAmount: numeric({ precision: 10, scale:  2 }).notNull(),
	paidAmount: numeric({ precision: 10, scale:  2 }).default('0.00').notNull(),
	dueBalance: numeric({ precision: 10, scale:  2 }).notNull(),
	status: invoiceStatus().default('UNPAID').notNull(),
	createdAt: timestamp({ precision: 3, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	updatedAt: timestamp({ precision: 3, mode: 'string' }).notNull(),
}, (table) => [
	uniqueIndex("invoices_tenantId_invoiceNumber_key").using("btree", table.tenantId.asc().nullsLast().op("text_ops"), table.invoiceNumber.asc().nullsLast().op("text_ops")),
	index("invoices_tenantId_studentId_status_idx").using("btree", table.tenantId.asc().nullsLast().op("text_ops"), table.studentId.asc().nullsLast().op("text_ops"), table.status.asc().nullsLast().op("text_ops")),
	index("invoices_tenantId_year_month_idx").using("btree", table.tenantId.asc().nullsLast().op("int4_ops"), table.year.asc().nullsLast().op("text_ops"), table.month.asc().nullsLast().op("int4_ops")),
	foreignKey({
			columns: [table.tenantId],
			foreignColumns: [tenants.id],
			name: "invoices_tenantId_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
	foreignKey({
			columns: [table.studentId],
			foreignColumns: [studentProfiles.id],
			name: "invoices_studentId_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
]);

export const invoiceItems = pgTable("invoice_items", {
	id: text().primaryKey().notNull(),
	invoiceId: text().notNull(),
	feeHeadId: text(),
	title: text().notNull(),
	amount: numeric({ precision: 10, scale:  2 }).notNull(),
	createdAt: timestamp({ precision: 3, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
}, (table) => [
	foreignKey({
			columns: [table.invoiceId],
			foreignColumns: [invoices.id],
			name: "invoice_items_invoiceId_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
	foreignKey({
			columns: [table.feeHeadId],
			foreignColumns: [feeHeads.id],
			name: "invoice_items_feeHeadId_fkey"
		}).onUpdate("cascade").onDelete("set null"),
]);

export const paymentTransactions = pgTable("payment_transactions", {
	id: text().primaryKey().notNull(),
	tenantId: text().notNull(),
	invoiceId: text().notNull(),
	receiptNumber: text().notNull(),
	amount: numeric({ precision: 10, scale:  2 }).notNull(),
	method: paymentMethod().default('CASH').notNull(),
	status: paymentStatus().default('SUCCESS').notNull(),
	gatewayTrxId: text(),
	gatewayPaymentId: text(),
	payerAccount: text(),
	rawGatewayResponse: jsonb(),
	receivedById: text(),
	notes: text(),
	paidAt: timestamp({ precision: 3, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	createdAt: timestamp({ precision: 3, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
}, (table) => [
	index("payment_transactions_tenantId_invoiceId_idx").using("btree", table.tenantId.asc().nullsLast().op("text_ops"), table.invoiceId.asc().nullsLast().op("text_ops")),
	index("payment_transactions_tenantId_method_status_idx").using("btree", table.tenantId.asc().nullsLast().op("text_ops"), table.method.asc().nullsLast().op("text_ops"), table.status.asc().nullsLast().op("text_ops")),
	uniqueIndex("payment_transactions_tenantId_receiptNumber_key").using("btree", table.tenantId.asc().nullsLast().op("text_ops"), table.receiptNumber.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.tenantId],
			foreignColumns: [tenants.id],
			name: "payment_transactions_tenantId_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
	foreignKey({
			columns: [table.invoiceId],
			foreignColumns: [invoices.id],
			name: "payment_transactions_invoiceId_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
]);

export const studentAttendances = pgTable("student_attendances", {
	id: text().primaryKey().notNull(),
	tenantId: text().notNull(),
	studentId: text().notNull(),
	enrollmentId: text(),
	classId: text().notNull(),
	sectionId: text().notNull(),
	date: date().notNull(),
	status: attendanceStatus().default('PRESENT').notNull(),
	method: attendanceMethod().default('MANUAL').notNull(),
	inTime: timestamp({ precision: 3, mode: 'string' }),
	outTime: timestamp({ precision: 3, mode: 'string' }),
	remarks: text(),
	recordedById: text(),
	createdAt: timestamp({ precision: 3, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	updatedAt: timestamp({ precision: 3, mode: 'string' }).notNull(),
}, (table) => [
	index("student_attendances_tenantId_classId_sectionId_date_idx").using("btree", table.tenantId.asc().nullsLast().op("date_ops"), table.classId.asc().nullsLast().op("date_ops"), table.sectionId.asc().nullsLast().op("date_ops"), table.date.asc().nullsLast().op("date_ops")),
	index("student_attendances_tenantId_date_status_idx").using("btree", table.tenantId.asc().nullsLast().op("date_ops"), table.date.asc().nullsLast().op("date_ops"), table.status.asc().nullsLast().op("date_ops")),
	uniqueIndex("student_attendances_tenantId_studentId_date_key").using("btree", table.tenantId.asc().nullsLast().op("date_ops"), table.studentId.asc().nullsLast().op("date_ops"), table.date.asc().nullsLast().op("date_ops")),
	foreignKey({
			columns: [table.tenantId],
			foreignColumns: [tenants.id],
			name: "student_attendances_tenantId_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
	foreignKey({
			columns: [table.studentId],
			foreignColumns: [studentProfiles.id],
			name: "student_attendances_studentId_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
	foreignKey({
			columns: [table.enrollmentId],
			foreignColumns: [studentEnrollments.id],
			name: "student_attendances_enrollmentId_fkey"
		}).onUpdate("cascade").onDelete("set null"),
	foreignKey({
			columns: [table.classId],
			foreignColumns: [academicClasses.id],
			name: "student_attendances_classId_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
	foreignKey({
			columns: [table.sectionId],
			foreignColumns: [sections.id],
			name: "student_attendances_sectionId_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
]);

export const expenseCategories = pgTable("expense_categories", {
	id: text().primaryKey().notNull(),
	tenantId: text().notNull(),
	name: text().notNull(),
	nameBn: text(),
	code: text().notNull(),
	description: text(),
	monthlyBudgetLimit: numeric("monthly_budget_limit", { precision: 12, scale:  2 }),
	isActive: boolean("is_active").default(true).notNull(),
	isSystemLocked: boolean("is_system_locked").default(false).notNull(),
	sortOrder: integer("sort_order").default(0).notNull(),
	createdAt: timestamp({ precision: 3, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	updatedAt: timestamp({ precision: 3, mode: 'string' }).notNull(),
}, (table) => [
	uniqueIndex("expense_categories_tenantId_code_key").using("btree", table.tenantId.asc().nullsLast().op("text_ops"), table.code.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.tenantId],
			foreignColumns: [tenants.id],
			name: "expense_categories_tenantId_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
]);

export const expenseVouchers = pgTable("expense_vouchers", {
	id: text().primaryKey().notNull(),
	tenantId: text().notNull(),
	categoryId: text().notNull(),
	voucherNumber: text().notNull(),
	title: text().notNull(),
	titleBn: text(),
	amount: numeric({ precision: 10, scale:  2 }).notNull(),
	paymentMethod: paymentMethod().default('CASH').notNull(),
	payeeName: text(),
	voucherDate: date().notNull(),
	notes: text(),
	referenceNo: text("reference_no"),
	attachmentUrl: text("attachment_url"),
	preparedBy: text("prepared_by"),
	approvedById: text(),
	approvedBy: text("approved_by"),
	verifyToken: text("verify_token"),
	createdAt: timestamp({ precision: 3, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	updatedAt: timestamp({ precision: 3, mode: 'string' }).notNull(),
}, (table) => [
	index("expense_vouchers_tenantId_voucherDate_idx").using("btree", table.tenantId.asc().nullsLast().op("text_ops"), table.voucherDate.asc().nullsLast().op("date_ops")),
	uniqueIndex("expense_vouchers_tenantId_voucherNumber_key").using("btree", table.tenantId.asc().nullsLast().op("text_ops"), table.voucherNumber.asc().nullsLast().op("text_ops")),
	uniqueIndex("expense_vouchers_verify_token_key").using("btree", table.verifyToken.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.tenantId],
			foreignColumns: [tenants.id],
			name: "expense_vouchers_tenantId_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
	foreignKey({
			columns: [table.categoryId],
			foreignColumns: [expenseCategories.id],
			name: "expense_vouchers_categoryId_fkey"
		}).onUpdate("cascade").onDelete("restrict"),
]);

export const staffSalaryProfiles = pgTable("staff_salary_profiles", {
	id: text().primaryKey().notNull(),
	tenantId: text().notNull(),
	userId: text().notNull(),
	basicSalary: numeric({ precision: 10, scale:  2 }).notNull(),
	houseRent: numeric({ precision: 10, scale:  2 }).default('0.00'),
	medicalAllowance: numeric({ precision: 10, scale:  2 }).default('0.00'),
	transportAllowance: numeric({ precision: 10, scale:  2 }).default('0.00'),
	specialAllowance: numeric({ precision: 10, scale:  2 }).default('0.00'),
	bankName: text(),
	bankAccountNo: text(),
	mobileBankingType: text(),
	mobileBankingNo: text(),
	createdAt: timestamp({ precision: 3, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	updatedAt: timestamp({ precision: 3, mode: 'string' }).notNull(),
}, (table) => [
	uniqueIndex("staff_salary_profiles_tenantId_userId_key").using("btree", table.tenantId.asc().nullsLast().op("text_ops"), table.userId.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.tenantId],
			foreignColumns: [tenants.id],
			name: "staff_salary_profiles_tenantId_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
	foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "staff_salary_profiles_userId_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
]);

export const staffSalarySheets = pgTable("staff_salary_sheets", {
	id: text().primaryKey().notNull(),
	tenantId: text().notNull(),
	profileId: text().notNull(),
	staffId: text(),
	month: integer().notNull(),
	year: integer().notNull(),
	salaryMonthYear: text().notNull(),
	baseEarnings: numeric({ precision: 10, scale:  2 }).notNull(),
	allowancesTotal: numeric({ precision: 10, scale:  2 }).notNull(),
	grossSalary: numeric({ precision: 10, scale:  2 }).notNull(),
	totalDaysInMonth: integer().default(30).notNull(),
	absentDaysCount: integer().default(0).notNull(),
	lateDaysCount: integer().default(0).notNull(),
	attendanceDeduction: numeric({ precision: 10, scale:  2 }).default('0.00').notNull(),
	advanceLoanDeduction: numeric({ precision: 10, scale:  2 }).default('0.00').notNull(),
	totalDeductions: numeric({ precision: 10, scale:  2 }).default('0.00').notNull(),
	netPayable: numeric({ precision: 10, scale:  2 }).notNull(),
	status: payrollStatus().default('DRAFT').notNull(),
	paymentMethod: paymentMethod().default('BANK_TRANSFER'),
	disbursedAt: timestamp({ precision: 3, mode: 'string' }),
	payslipNumber: text().notNull(),
	createdAt: timestamp({ precision: 3, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	updatedAt: timestamp({ precision: 3, mode: 'string' }).notNull(),
}, (table) => [
	uniqueIndex("staff_salary_sheets_tenantId_profileId_salaryMonthYear_key").using("btree", table.tenantId.asc().nullsLast().op("text_ops"), table.profileId.asc().nullsLast().op("text_ops"), table.salaryMonthYear.asc().nullsLast().op("text_ops")),
	index("staff_salary_sheets_tenantId_salaryMonthYear_status_idx").using("btree", table.tenantId.asc().nullsLast().op("enum_ops"), table.salaryMonthYear.asc().nullsLast().op("enum_ops"), table.status.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.tenantId],
			foreignColumns: [tenants.id],
			name: "staff_salary_sheets_tenantId_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
	foreignKey({
			columns: [table.profileId],
			foreignColumns: [staffSalaryProfiles.id],
			name: "staff_salary_sheets_profileId_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
	foreignKey({
			columns: [table.staffId],
			foreignColumns: [staffMembers.id],
			name: "staff_salary_sheets_staffId_fkey"
		}).onUpdate("cascade").onDelete("set null"),
]);

export const staffMembers = pgTable("staff_members", {
	id: text().primaryKey().notNull(),
	tenantId: text().notNull(),
	employeeId: text().notNull(),
	category: staffCategory().default('TEACHING').notNull(),
	fullName: text().notNull(),
	fullNameBn: text(),
	designation: text().notNull(),
	designationBn: text(),
	department: text(),
	gender: gender().default('MALE').notNull(),
	phone: text(),
	email: text(),
	nidNumber: text(),
	bloodGroup: bloodGroup(),
	presentAddress: text(),
	permanentAddress: text(),
	joiningDate: timestamp({ precision: 3, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	employmentType: employmentType().default('PERMANENT').notNull(),
	status: staffStatus().default('ACTIVE').notNull(),
	photoUrl: text(),
	deviceCode: text(),
	verifyToken: text(),
	basicSalary: numeric({ precision: 10, scale:  2 }).default('0.00').notNull(),
	houseRent: numeric({ precision: 10, scale:  2 }).default('0.00'),
	medicalAllowance: numeric({ precision: 10, scale:  2 }).default('0.00'),
	transportAllowance: numeric({ precision: 10, scale:  2 }).default('0.00'),
	specialAllowance: numeric({ precision: 10, scale:  2 }).default('0.00'),
	bankName: text(),
	bankAccountNo: text(),
	mobileBankingType: text(),
	mobileBankingNo: text(),
	hasSystemAccess: boolean().default(false).notNull(),
	userId: text(),
	customPermissions: jsonb(),
	createdAt: timestamp({ precision: 3, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	updatedAt: timestamp({ precision: 3, mode: 'string' }).notNull(),
}, (table) => [
	index("staff_members_tenantId_category_status_idx").using("btree", table.tenantId.asc().nullsLast().op("enum_ops"), table.category.asc().nullsLast().op("enum_ops"), table.status.asc().nullsLast().op("text_ops")),
	uniqueIndex("staff_members_tenantId_employeeId_key").using("btree", table.tenantId.asc().nullsLast().op("text_ops"), table.employeeId.asc().nullsLast().op("text_ops")),
	uniqueIndex("staff_members_userId_key").using("btree", table.userId.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.tenantId],
			foreignColumns: [tenants.id],
			name: "staff_members_tenantId_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
	foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "staff_members_userId_fkey"
		}).onUpdate("cascade").onDelete("set null"),
]);

export const staffLeaves = pgTable("staff_leaves", {
	id: text().primaryKey().notNull(),
	tenantId: text().notNull(),
	staffId: text().notNull(),
	leaveType: leaveType().default('CASUAL').notNull(),
	startDate: timestamp({ precision: 3, mode: 'string' }).notNull(),
	endDate: timestamp({ precision: 3, mode: 'string' }).notNull(),
	totalDays: integer().default(1).notNull(),
	reason: text().notNull(),
	status: leaveStatus().default('PENDING').notNull(),
	appliedAt: timestamp({ precision: 3, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	approvedBy: text(),
	approvedAt: timestamp({ precision: 3, mode: 'string' }),
	adminRemarks: text(),
}, (table) => [
	index("staff_leaves_tenantId_staffId_status_idx").using("btree", table.tenantId.asc().nullsLast().op("text_ops"), table.staffId.asc().nullsLast().op("text_ops"), table.status.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.tenantId],
			foreignColumns: [tenants.id],
			name: "staff_leaves_tenantId_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
	foreignKey({
			columns: [table.staffId],
			foreignColumns: [staffMembers.id],
			name: "staff_leaves_staffId_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
]);

export const staffAttendance = pgTable("staff_attendance", {
	id: text().primaryKey().notNull(),
	tenantId: text().notNull(),
	staffId: text().notNull(),
	date: text().notNull(),
	status: attendanceStatus().default('PRESENT').notNull(),
	checkInTime: timestamp({ precision: 3, mode: 'string' }),
	checkOutTime: timestamp({ precision: 3, mode: 'string' }),
	method: attendanceMethod().default('MANUAL').notNull(),
	deviceSn: text(),
	remarks: text(),
	createdAt: timestamp({ precision: 3, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
}, (table) => [
	index("staff_attendance_tenantId_date_status_idx").using("btree", table.tenantId.asc().nullsLast().op("text_ops"), table.date.asc().nullsLast().op("text_ops"), table.status.asc().nullsLast().op("text_ops")),
	uniqueIndex("staff_attendance_tenantId_staffId_date_key").using("btree", table.tenantId.asc().nullsLast().op("text_ops"), table.staffId.asc().nullsLast().op("text_ops"), table.date.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.tenantId],
			foreignColumns: [tenants.id],
			name: "staff_attendance_tenantId_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
	foreignKey({
			columns: [table.staffId],
			foreignColumns: [staffMembers.id],
			name: "staff_attendance_staffId_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
]);

export const staffAdvanceLoans = pgTable("staff_advance_loans", {
	id: text().primaryKey().notNull(),
	tenantId: text().notNull(),
	staffId: text().notNull(),
	amount: numeric({ precision: 10, scale:  2 }).notNull(),
	reason: text().notNull(),
	monthlyInstallment: numeric({ precision: 10, scale:  2 }).notNull(),
	totalPaid: numeric({ precision: 10, scale:  2 }).default('0.00').notNull(),
	status: text().default('ACTIVE').notNull(),
	disbursedDate: timestamp({ precision: 3, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
}, (table) => [
	index("staff_advance_loans_tenantId_staffId_status_idx").using("btree", table.tenantId.asc().nullsLast().op("text_ops"), table.staffId.asc().nullsLast().op("text_ops"), table.status.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.tenantId],
			foreignColumns: [tenants.id],
			name: "staff_advance_loans_tenantId_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
	foreignKey({
			columns: [table.staffId],
			foreignColumns: [staffMembers.id],
			name: "staff_advance_loans_staffId_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
]);

export const communicationConfigs = pgTable("communication_configs", {
	id: text().primaryKey().notNull(),
	tenantId: text().notNull(),
	smsProvider: smsGatewayProvider().default('SANDBOX').notNull(),
	smsEnabled: boolean().default(true).notNull(),
	smsSenderId: text(),
	smsApiKeyEncrypted: text(),
	smsUsernameEncrypted: text(),
	smsPasswordEncrypted: text(),
	smsBalance: numeric({ precision: 10, scale:  2 }).default('1000.00').notNull(),
	whatsappEnabled: boolean().default(false).notNull(),
	whatsappProvider: text().default('META_CLOUD').notNull(),
	whatsappPhoneId: text(),
	whatsappWabaId: text(),
	whatsappTokenEncrypted: text(),
	whatsappN8NWebhookUrl: text(),
	n8NEnabled: boolean().default(true).notNull(),
	n8NBaseWebhookUrl: text(),
	n8NWebhookSecret: text(),
	n8NEventUrls: jsonb(),
	createdAt: timestamp({ precision: 3, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	updatedAt: timestamp({ precision: 3, mode: 'string' }).notNull(),
}, (table) => [
	uniqueIndex("communication_configs_tenantId_key").using("btree", table.tenantId.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.tenantId],
			foreignColumns: [tenants.id],
			name: "communication_configs_tenantId_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
]);

export const notificationTemplates = pgTable("notification_templates", {
	id: text().primaryKey().notNull(),
	tenantId: text().notNull(),
	eventType: notificationEventType().notNull(),
	channel: communicationChannel().default('SMS').notNull(),
	name: text().notNull(),
	templateBn: text().notNull(),
	templateEn: text().notNull(),
	variables: text().array(),
	isActive: boolean().default(true).notNull(),
	createdAt: timestamp({ precision: 3, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	updatedAt: timestamp({ precision: 3, mode: 'string' }).notNull(),
}, (table) => [
	uniqueIndex("notification_templates_tenantId_eventType_channel_key").using("btree", table.tenantId.asc().nullsLast().op("text_ops"), table.eventType.asc().nullsLast().op("text_ops"), table.channel.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.tenantId],
			foreignColumns: [tenants.id],
			name: "notification_templates_tenantId_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
]);

export const paymentGatewayConfigs = pgTable("payment_gateway_configs", {
	id: text().primaryKey().notNull(),
	tenantId: text().notNull(),
	gateway: paymentMethod().notNull(),
	isEnabled: boolean().default(false).notNull(),
	isSandbox: boolean().default(true).notNull(),
	merchantId: text(),
	appKeyEncrypted: text(),
	appSecretEncrypted: text(),
	usernameEncrypted: text(),
	passwordEncrypted: text(),
	extraConfig: jsonb(),
	createdAt: timestamp({ precision: 3, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	updatedAt: timestamp({ precision: 3, mode: 'string' }).notNull(),
}, (table) => [
	uniqueIndex("payment_gateway_configs_tenantId_gateway_key").using("btree", table.tenantId.asc().nullsLast().op("text_ops"), table.gateway.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.tenantId],
			foreignColumns: [tenants.id],
			name: "payment_gateway_configs_tenantId_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
]);

export const messageLogs = pgTable("message_logs", {
	id: text().primaryKey().notNull(),
	tenantId: text().notNull(),
	channel: communicationChannel().notNull(),
	provider: text().notNull(),
	recipient: text().notNull(),
	studentName: text(),
	eventType: text().default('CUSTOM_BROADCAST').notNull(),
	messageBody: text().notNull(),
	pdfUrl: text(),
	status: text().default('SENT').notNull(),
	responseCode: text(),
	providerResponse: jsonb(),
	errorMessage: text(),
	timestamp: timestamp({ precision: 3, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
}, (table) => [
	index("message_logs_tenantId_channel_timestamp_idx").using("btree", table.tenantId.asc().nullsLast().op("text_ops"), table.channel.asc().nullsLast().op("text_ops"), table.timestamp.asc().nullsLast().op("text_ops")),
	index("message_logs_tenantId_recipient_idx").using("btree", table.tenantId.asc().nullsLast().op("text_ops"), table.recipient.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.tenantId],
			foreignColumns: [tenants.id],
			name: "message_logs_tenantId_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
]);

export const aiGenerations = pgTable("ai_generations", {
	id: text().primaryKey().notNull(),
	tenantId: text().notNull(),
	type: aiGenType().default('QUESTION_PAPER').notNull(),
	title: text().notNull(),
	classLevel: text().notNull(),
	subject: text().notNull(),
	chapterTopic: text().notNull(),
	questionCategory: aiQuestionCategory().default('CQ').notNull(),
	curriculum: text().default('NCTB_BANGLA').notNull(),
	difficulty: text().default('MEDIUM').notNull(),
	totalMarks: integer().default(100).notNull(),
	durationMinutes: integer().default(150).notNull(),
	promptUsed: text().notNull(),
	generatedContent: jsonb().notNull(),
	formattedHtml: text(),
	isArchived: boolean().default(false).notNull(),
	createdAt: timestamp({ precision: 3, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	updatedAt: timestamp({ precision: 3, mode: 'string' }).notNull(),
}, (table) => [
	index("ai_generations_tenantId_type_idx").using("btree", table.tenantId.asc().nullsLast().op("text_ops"), table.type.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.tenantId],
			foreignColumns: [tenants.id],
			name: "ai_generations_tenantId_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
]);

export const lmsCourseMaterials = pgTable("lms_course_materials", {
	id: text().primaryKey().notNull(),
	tenantId: text().notNull(),
	title: text().notNull(),
	description: text().notNull(),
	materialType: lmsMaterialType().default('PDF_DOCUMENT').notNull(),
	className: text().notNull(),
	subjectName: text().notNull(),
	fileUrl: text(),
	youtubeUrl: text(),
	dueDate: timestamp({ precision: 3, mode: 'string' }),
	maxMarks: integer().default(20),
	teacherName: text().default('Class Teacher').notNull(),
	createdAt: timestamp({ precision: 3, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	updatedAt: timestamp({ precision: 3, mode: 'string' }).notNull(),
}, (table) => [
	index("lms_course_materials_tenantId_className_subjectName_idx").using("btree", table.tenantId.asc().nullsLast().op("text_ops"), table.className.asc().nullsLast().op("text_ops"), table.subjectName.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.tenantId],
			foreignColumns: [tenants.id],
			name: "lms_course_materials_tenantId_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
]);

export const lmsSubmissions = pgTable("lms_submissions", {
	id: text().primaryKey().notNull(),
	materialId: text().notNull(),
	studentIdCode: text().notNull(),
	studentName: text().notNull(),
	submissionText: text(),
	attachmentUrl: text(),
	status: submissionStatus().default('SUBMITTED').notNull(),
	marksObtained: numeric({ precision: 5, scale:  2 }),
	teacherFeedback: text(),
	submittedAt: timestamp({ precision: 3, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	gradedAt: timestamp({ precision: 3, mode: 'string' }),
}, (table) => [
	index("lms_submissions_materialId_studentIdCode_idx").using("btree", table.materialId.asc().nullsLast().op("text_ops"), table.studentIdCode.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.materialId],
			foreignColumns: [lmsCourseMaterials.id],
			name: "lms_submissions_materialId_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
]);

export const gatePasses = pgTable("gate_passes", {
	id: text().primaryKey().notNull(),
	tenantId: text().notNull(),
	passNumber: text().notNull(),
	studentIdCode: text().notNull(),
	studentName: text().notNull(),
	className: text().notNull(),
	rollNumber: text(),
	guardianName: text().notNull(),
	guardianPhone: text().notNull(),
	reason: text().notNull(),
	reasonNotes: text(),
	pickupPersonName: text(),
	otpCode: text().notNull(),
	otpExpiresAt: timestamp({ precision: 3, mode: 'string' }).notNull(),
	isVerified: boolean().default(false).notNull(),
	status: gatePassStatus().default('PENDING_OTP').notNull(),
	exitTimestamp: timestamp({ precision: 3, mode: 'string' }),
	verifiedBy: text(),
	qrCodeUrl: text(),
	createdAt: timestamp({ precision: 3, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	updatedAt: timestamp({ precision: 3, mode: 'string' }).notNull(),
}, (table) => [
	uniqueIndex("gate_passes_passNumber_key").using("btree", table.passNumber.asc().nullsLast().op("text_ops")),
	index("gate_passes_studentIdCode_idx").using("btree", table.studentIdCode.asc().nullsLast().op("text_ops")),
	index("gate_passes_tenantId_status_createdAt_idx").using("btree", table.tenantId.asc().nullsLast().op("timestamp_ops"), table.status.asc().nullsLast().op("timestamp_ops"), table.createdAt.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.tenantId],
			foreignColumns: [tenants.id],
			name: "gate_passes_tenantId_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
]);

export const cmsWebsiteConfigs = pgTable("cms_website_configs", {
	id: text().primaryKey().notNull(),
	tenantId: text().notNull(),
	heroTitle: text().notNull(),
	heroSubtitle: text().notNull(),
	heroImageUrl: text(),
	aboutTitle: text().default('About Our Institute').notNull(),
	aboutText: text().notNull(),
	principalName: text().default('Principal / Headmaster').notNull(),
	principalDesignation: text().default('Principal & Secretary').notNull(),
	principalMessage: text().notNull(),
	principalPhotoUrl: text(),
	statsStudents: text().default('1,500+').notNull(),
	statsTeachers: text().default('45+').notNull(),
	statsPassRate: text().default('99.4%').notNull(),
	statsCampusAcre: text().default('4.2 Acres').notNull(),
	contactEmail: text(),
	contactPhone: text(),
	contactAddress: text(),
	facebookUrl: text(),
	youtubeUrl: text(),
	primaryColor: text().default('#1e3a8a').notNull(),
	accentColor: text().default('#0d9488').notNull(),
	createdAt: timestamp({ precision: 3, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	updatedAt: timestamp({ precision: 3, mode: 'string' }).notNull(),
}, (table) => [
	uniqueIndex("cms_website_configs_tenantId_key").using("btree", table.tenantId.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.tenantId],
			foreignColumns: [tenants.id],
			name: "cms_website_configs_tenantId_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
]);

export const cmsNotices = pgTable("cms_notices", {
	id: text().primaryKey().notNull(),
	tenantId: text().notNull(),
	title: text().notNull(),
	content: text().notNull(),
	category: noticeCategory().default('GENERAL').notNull(),
	attachmentUrl: text(),
	isPinned: boolean().default(false).notNull(),
	publishedAt: timestamp({ precision: 3, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	createdAt: timestamp({ precision: 3, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	updatedAt: timestamp({ precision: 3, mode: 'string' }).notNull(),
}, (table) => [
	index("cms_notices_tenantId_category_publishedAt_idx").using("btree", table.tenantId.asc().nullsLast().op("text_ops"), table.category.asc().nullsLast().op("text_ops"), table.publishedAt.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.tenantId],
			foreignColumns: [tenants.id],
			name: "cms_notices_tenantId_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
]);

export const cmsGalleries = pgTable("cms_galleries", {
	id: text().primaryKey().notNull(),
	tenantId: text().notNull(),
	title: text().notNull(),
	category: text().default('Campus').notNull(),
	imageUrl: text().notNull(),
	caption: text(),
	displayOrder: integer().default(0).notNull(),
	createdAt: timestamp({ precision: 3, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	updatedAt: timestamp({ precision: 3, mode: 'string' }).notNull(),
}, (table) => [
	index("cms_galleries_tenantId_category_idx").using("btree", table.tenantId.asc().nullsLast().op("text_ops"), table.category.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.tenantId],
			foreignColumns: [tenants.id],
			name: "cms_galleries_tenantId_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
]);

export const documentSettings = pgTable("document_settings", {
	id: text().primaryKey().notNull(),
	tenantId: text().notNull(),
	showPhotoIdCard: boolean().default(true).notNull(),
	showPhotoAdmitCard: boolean().default(true).notNull(),
	showPhotoMarksheet: boolean().default(false).notNull(),
	showPhotoStudentList: boolean().default(false).notNull(),
	languageIdCard: text().default('BILINGUAL').notNull(),
	languageAdmitCard: text().default('BILINGUAL').notNull(),
	languageTestimonial: text().default('BANGLA').notNull(),
	languageReceipt: text().default('BILINGUAL').notNull(),
	idCardTemplate: text().default('TEMPLATE_1').notNull(),
	idCardPrimaryColor: text().default('#4f46e5').notNull(),
	idCardSecondaryColor: text().default('#1e1b4b').notNull(),
	idCardValidityYears: integer().default(1).notNull(),
	idCardValidityText: text().default('২০২৫-২০২৬ শিক্ষাবর্ষ পর্যন্ত কার্যকর (Valid until Dec 2026)'),
	idCardInstructions: text(),
	principalSignatureUrl: text(),
	instituteSealUrl: text(),
	signatoryTitle: text().default('Principal / Head').notNull(),
	signatoryTitleBn: text().default('অধ্যক্ষ / প্রধান শিক্ষক').notNull(),
	createdAt: timestamp({ precision: 3, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	updatedAt: timestamp({ precision: 3, mode: 'string' }).notNull(),
}, (table) => [
	uniqueIndex("document_settings_tenantId_key").using("btree", table.tenantId.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.tenantId],
			foreignColumns: [tenants.id],
			name: "document_settings_tenantId_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
]);

export const receiptSettings = pgTable("receipt_settings", {
	id: text().primaryKey().notNull(),
	tenantId: text().notNull(),
	paperSize: text().default('THERMAL_80MM').notNull(),
	showStudentPhoto: boolean().default(false).notNull(),
	showGuardianName: boolean().default(true).notNull(),
	showClassRoll: boolean().default(true).notNull(),
	showPreviousDue: boolean().default(true).notNull(),
	showPaymentMethod: boolean().default(true).notNull(),
	showCollectedBy: boolean().default(true).notNull(),
	showQrCode: boolean().default(true).notNull(),
	enableDualCopy: boolean().default(true).notNull(),
	customFooterNote: text().default('Paid fees are non-refundable / জমাকৃত ফি কোনো অবস্থাতেই অফেরতযোগ্য নয়।'),
	customNote: text().default('ধন্যবাদ! সফটওয়্যার পরিচালনায় RizeX EduCloud.'),
	principalSignatureUrl: text(),
	cashierSignatureUrl: text(),
	instituteSealUrl: text(),
	signatoryTitle: text().default('Accountant / Cashier').notNull(),
	signatoryTitleBn: text().default('হিসাবরক্ষক / ক্যাশিয়ার').notNull(),
	createdAt: timestamp({ precision: 3, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	updatedAt: timestamp({ precision: 3, mode: 'string' }).notNull(),
}, (table) => [
	uniqueIndex("receipt_settings_tenantId_key").using("btree", table.tenantId.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.tenantId],
			foreignColumns: [tenants.id],
			name: "receipt_settings_tenantId_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
]);

export const communicationLogs = pgTable("communication_logs", {
	id: text().primaryKey().notNull(),
	tenantId: text().notNull(),
	channel: communicationChannel().notNull(),
	provider: text(),
	eventType: notificationEventType().notNull(),
	recipient: text().notNull(),
	messageBody: text().notNull(),
	status: deliveryStatus().default('SENT').notNull(),
	responseCode: text(),
	rawResponse: jsonb(),
	errorMessage: text(),
	sentAt: timestamp({ precision: 3, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
}, (table) => [
	index("communication_logs_tenantId_eventType_sentAt_idx").using("btree", table.tenantId.asc().nullsLast().op("text_ops"), table.eventType.asc().nullsLast().op("text_ops"), table.sentAt.asc().nullsLast().op("text_ops")),
	index("communication_logs_tenantId_recipient_idx").using("btree", table.tenantId.asc().nullsLast().op("text_ops"), table.recipient.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.tenantId],
			foreignColumns: [tenants.id],
			name: "communication_logs_tenantId_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
]);

export const liveClassSessions = pgTable("live_class_sessions", {
	id: text().primaryKey().notNull(),
	tenantId: text("tenant_id").notNull(),
	classId: text("class_id").notNull(),
	sectionId: text("section_id"),
	subjectId: text("subject_id").notNull(),
	teacherId: text("teacher_id").notNull(),
	title: text().notNull(),
	mode: liveClassMode().default('IN_APP_BUILT_IN').notNull(),
	meetingUrl: text("meeting_url"),
	roomSlug: text("room_slug"),
	status: liveClassStatus().default('LIVE').notNull(),
	scheduledAt: timestamp("scheduled_at", { precision: 3, mode: 'string' }),
	startedAt: timestamp("started_at", { precision: 3, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
	endedAt: timestamp("ended_at", { precision: 3, mode: 'string' }),
	createdAt: timestamp("created_at", { precision: 3, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	updatedAt: timestamp("updated_at", { precision: 3, mode: 'string' }).notNull(),
}, (table) => [
	index("live_class_sessions_tenant_id_class_id_status_idx").using("btree", table.tenantId.asc().nullsLast().op("text_ops"), table.classId.asc().nullsLast().op("text_ops"), table.status.asc().nullsLast().op("text_ops")),
	index("live_class_sessions_tenant_id_section_id_status_idx").using("btree", table.tenantId.asc().nullsLast().op("text_ops"), table.sectionId.asc().nullsLast().op("text_ops"), table.status.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.tenantId],
			foreignColumns: [tenants.id],
			name: "live_class_sessions_tenant_id_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
	foreignKey({
			columns: [table.classId],
			foreignColumns: [academicClasses.id],
			name: "live_class_sessions_class_id_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
	foreignKey({
			columns: [table.sectionId],
			foreignColumns: [sections.id],
			name: "live_class_sessions_section_id_fkey"
		}).onUpdate("cascade").onDelete("set null"),
	foreignKey({
			columns: [table.subjectId],
			foreignColumns: [subjects.id],
			name: "live_class_sessions_subject_id_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
	foreignKey({
			columns: [table.teacherId],
			foreignColumns: [users.id],
			name: "live_class_sessions_teacher_id_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
]);

export const liveAttendanceLogs = pgTable("live_attendance_logs", {
	id: text().primaryKey().notNull(),
	tenantId: text("tenant_id").notNull(),
	sessionId: text("session_id").notNull(),
	studentId: text("student_id").notNull(),
	joinedAt: timestamp("joined_at", { precision: 3, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
}, (table) => [
	uniqueIndex("live_attendance_logs_session_id_student_id_key").using("btree", table.sessionId.asc().nullsLast().op("text_ops"), table.studentId.asc().nullsLast().op("text_ops")),
	index("live_attendance_logs_tenant_id_student_id_idx").using("btree", table.tenantId.asc().nullsLast().op("text_ops"), table.studentId.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.tenantId],
			foreignColumns: [tenants.id],
			name: "live_attendance_logs_tenant_id_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
	foreignKey({
			columns: [table.sessionId],
			foreignColumns: [liveClassSessions.id],
			name: "live_attendance_logs_session_id_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
	foreignKey({
			columns: [table.studentId],
			foreignColumns: [studentProfiles.id],
			name: "live_attendance_logs_student_id_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
]);

export const notifications = pgTable("notifications", {
	id: text().primaryKey().notNull(),
	tenantId: text("tenant_id").notNull(),
	userId: text("user_id").notNull(),
	studentId: text("student_id"),
	classId: text("class_id"),
	sectionId: text("section_id"),
	sessionId: text("session_id"),
	type: text().default('LIVE_CLASS').notNull(),
	title: text().notNull(),
	message: text().notNull(),
	actionUrl: text("action_url"),
	isRead: boolean("is_read").default(false).notNull(),
	readAt: timestamp("read_at", { precision: 3, mode: 'string' }),
	createdAt: timestamp("created_at", { precision: 3, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
}, (table) => [
	index("notifications_session_id_idx").using("btree", table.sessionId.asc().nullsLast().op("text_ops")),
	index("notifications_tenant_id_user_id_is_read_idx").using("btree", table.tenantId.asc().nullsLast().op("bool_ops"), table.userId.asc().nullsLast().op("text_ops"), table.isRead.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.tenantId],
			foreignColumns: [tenants.id],
			name: "notifications_tenant_id_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
	foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "notifications_user_id_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
	foreignKey({
			columns: [table.sessionId],
			foreignColumns: [liveClassSessions.id],
			name: "notifications_session_id_fkey"
		}).onUpdate("cascade").onDelete("set null"),
]);

export const noticeLetterheadConfigs = pgTable("notice_letterhead_configs", {
	id: text().primaryKey().notNull(),
	tenantId: text("tenant_id").notNull(),
	headerStyle: letterheadHeaderStyle("header_style").default('CENTERED_CLASSIC').notNull(),
	customBannerUrl: text("custom_banner_url"),
	showInstituteLogo: boolean("show_institute_logo").default(true).notNull(),
	showEiinReg: boolean("show_eiin_reg").default(true).notNull(),
	showAddressContact: boolean("show_address_contact").default(true).notNull(),
	showSubtitleMotto: boolean("show_subtitle_motto").default(true).notNull(),
	showWatermarkLogo: boolean("show_watermark_logo").default(true).notNull(),
	showQrVerification: boolean("show_qr_verification").default(true).notNull(),
	subtitleMotto: text("subtitle_motto").default('স্থাপিত: ২০০৫ | পাঠদানের অনুমতিপ্রাপ্ত'),
	primaryColor: text("primary_color").default('#1e3a8a').notNull(),
	fontFamily: text("font_family").default('Hind Siliguri').notNull(),
	memoPrefix: text("memo_prefix").default('স্মারক নং: EMS/২০২৬/').notNull(),
	nextMemoSeq: integer("next_memo_seq").default(1).notNull(),
	dateFormat: text("date_format").default('BN').notNull(),
	showPrincipalSignature: boolean("show_principal_signature").default(true).notNull(),
	principalSignatureUrl: text("principal_signature_url"),
	principalTitle: text("principal_title").default('অধ্যক্ষ / প্রধান শিক্ষক').notNull(),
	showCoSignatory: boolean("show_co_signatory").default(false).notNull(),
	coSignatoryTitle: text("co_signatory_title").default('পরীক্ষা নিয়ন্ত্রক / সভাপতি').notNull(),
	coSignatorySignatureUrl: text("co_signatory_signature_url"),
	footerText: text("footer_text"),
	createdAt: timestamp("created_at", { precision: 3, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	updatedAt: timestamp("updated_at", { precision: 3, mode: 'string' }).notNull(),
}, (table) => [
	uniqueIndex("notice_letterhead_configs_tenant_id_key").using("btree", table.tenantId.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.tenantId],
			foreignColumns: [tenants.id],
			name: "notice_letterhead_configs_tenant_id_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
]);

export const notices = pgTable("notices", {
	id: text().primaryKey().notNull(),
	tenantId: text("tenant_id").notNull(),
	title: text().notNull(),
	category: text().default('GENERAL').notNull(),
	memoNumber: text("memo_number").notNull(),
	publishDate: timestamp("publish_date", { precision: 3, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	bodyHtml: text("body_html").notNull(),
	attachmentUrl: text("attachment_url"),
	audiences: jsonb().default(["PUBLIC","ALL_STUDENTS"]).notNull(),
	classId: text("class_id"),
	sectionId: text("section_id"),
	verifyToken: text("verify_token").notNull(),
	isPublished: boolean("is_published").default(true).notNull(),
	createdById: text("created_by_id"),
	createdAt: timestamp("created_at", { precision: 3, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	updatedAt: timestamp("updated_at", { precision: 3, mode: 'string' }).notNull(),
}, (table) => [
	index("notices_tenant_id_category_publish_date_idx").using("btree", table.tenantId.asc().nullsLast().op("timestamp_ops"), table.category.asc().nullsLast().op("text_ops"), table.publishDate.asc().nullsLast().op("timestamp_ops")),
	uniqueIndex("notices_verify_token_key").using("btree", table.verifyToken.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.tenantId],
			foreignColumns: [tenants.id],
			name: "notices_tenant_id_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
]);

export const academicSessions = pgTable("academic_sessions", {
	id: text().primaryKey().notNull(),
	tenantId: text("tenant_id").notNull(),
	nameEn: text("name_en").notNull(),
	nameBn: text("name_bn").notNull(),
	startDate: date("start_date"),
	endDate: date("end_date"),
	isCurrent: boolean("is_current").default(false).notNull(),
	createdAt: timestamp("created_at", { precision: 3, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	updatedAt: timestamp("updated_at", { precision: 3, mode: 'string' }).notNull(),
}, (table) => [
	index("academic_sessions_tenant_id_is_current_idx").using("btree", table.tenantId.asc().nullsLast().op("text_ops"), table.isCurrent.asc().nullsLast().op("text_ops")),
	uniqueIndex("academic_sessions_tenant_id_name_en_key").using("btree", table.tenantId.asc().nullsLast().op("text_ops"), table.nameEn.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.tenantId],
			foreignColumns: [tenants.id],
			name: "academic_sessions_tenant_id_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
]);

export const examTerms = pgTable("exam_terms", {
	id: text().primaryKey().notNull(),
	tenantId: text("tenant_id").notNull(),
	academicSessionId: text("academic_session_id").notNull(),
	nameEn: text("name_en").notNull(),
	nameBn: text("name_bn").notNull(),
	shortCode: text("short_code").notNull(),
	examType: text("exam_type").default('TERMINAL').notNull(),
	weightagePercentage: numeric("weightage_percentage", { precision: 5, scale:  2 }).default('100').notNull(),
	applicableClassIds: jsonb("applicable_class_ids"),
	startDate: date("start_date"),
	endDate: date("end_date"),
	sortOrder: integer("sort_order").default(0).notNull(),
	status: text().default('UPCOMING').notNull(),
	isResultPublished: boolean("is_result_published").default(false).notNull(),
	isArchived: boolean("is_archived").default(false).notNull(),
	createdAt: timestamp("created_at", { precision: 3, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	updatedAt: timestamp("updated_at", { precision: 3, mode: 'string' }).notNull(),
}, (table) => [
	index("exam_terms_tenant_id_academic_session_id_sort_order_idx").using("btree", table.tenantId.asc().nullsLast().op("int4_ops"), table.academicSessionId.asc().nullsLast().op("int4_ops"), table.sortOrder.asc().nullsLast().op("int4_ops")),
	foreignKey({
			columns: [table.tenantId],
			foreignColumns: [tenants.id],
			name: "exam_terms_tenant_id_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
	foreignKey({
			columns: [table.academicSessionId],
			foreignColumns: [academicSessions.id],
			name: "exam_terms_academic_session_id_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
]);

export const studentFeeLedgers = pgTable("student_fee_ledgers", {
	id: text().primaryKey().notNull(),
	tenantId: text("tenant_id").notNull(),
	studentId: text("student_id").notNull(),
	academicSessionId: text("academic_session_id"),
	feeHeadId: text("fee_head_id").notNull(),
	examTermId: text("exam_term_id"),
	billingFrequency: billingFrequency("billing_frequency").default('MONTHLY').notNull(),
	monthIndex: integer("month_index"),
	monthName: text("month_name"),
	year: integer().default(2026).notNull(),
	baseAmount: numeric("base_amount", { precision: 10, scale:  2 }).notNull(),
	discountAmount: numeric("discount_amount", { precision: 10, scale:  2 }).default('0.00').notNull(),
	lateFine: numeric("late_fine", { precision: 10, scale:  2 }).default('0.00').notNull(),
	netAmount: numeric("net_amount", { precision: 10, scale:  2 }).notNull(),
	paidAmount: numeric("paid_amount", { precision: 10, scale:  2 }).default('0.00').notNull(),
	dueAmount: numeric("due_amount", { precision: 10, scale:  2 }).notNull(),
	status: ledgerItemStatus().default('UNPAID').notNull(),
	receiptNumber: text("receipt_number"),
	voidedAt: timestamp("voided_at", { precision: 3, mode: 'string' }),
	voidReason: text("void_reason"),
	createdAt: timestamp("created_at", { precision: 3, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	updatedAt: timestamp("updated_at", { precision: 3, mode: 'string' }).notNull(),
}, (table) => [
	index("student_fee_ledgers_tenant_id_status_idx").using("btree", table.tenantId.asc().nullsLast().op("text_ops"), table.status.asc().nullsLast().op("enum_ops")),
	index("student_fee_ledgers_tenant_id_student_id_year_month_index_idx").using("btree", table.tenantId.asc().nullsLast().op("text_ops"), table.studentId.asc().nullsLast().op("text_ops"), table.year.asc().nullsLast().op("int4_ops"), table.monthIndex.asc().nullsLast().op("int4_ops")),
	foreignKey({
			columns: [table.tenantId],
			foreignColumns: [tenants.id],
			name: "student_fee_ledgers_tenant_id_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
	foreignKey({
			columns: [table.feeHeadId],
			foreignColumns: [feeHeads.id],
			name: "student_fee_ledgers_fee_head_id_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
]);

export const tenantExamConfigs = pgTable("tenant_exam_configs", {
	id: text().primaryKey().notNull(),
	tenantId: text("tenant_id").notNull(),
	markingMode: markingMode("marking_mode").default('COMPONENT_BASED').notNull(),
	enableCq: boolean("enable_cq").default(true).notNull(),
	enableMcq: boolean("enable_mcq").default(true).notNull(),
	enablePractical: boolean("enable_practical").default(false).notNull(),
	enableAssignmentOrOral: boolean("enable_assignment_or_oral").default(false).notNull(),
	showAbsentCheckbox: boolean("show_absent_checkbox").default(true).notNull(),
	cqLabelEn: text("cq_label_en").default('CQ / Written').notNull(),
	cqLabelBn: text("cq_label_bn").default('রচনামূলক (CQ)').notNull(),
	mcqLabelEn: text("mcq_label_en").default('MCQ').notNull(),
	mcqLabelBn: text("mcq_label_bn").default('নৈর্ব্যক্তিক (MCQ)').notNull(),
	practicalLabelEn: text("practical_label_en").default('Practical').notNull(),
	practicalLabelBn: text("practical_label_bn").default('ব্যবহারিক (Practical)').notNull(),
	oralLabelEn: text("oral_label_en").default('Oral / CT').notNull(),
	oralLabelBn: text("oral_label_bn").default('মৌখিক / সি.টি').notNull(),
	createdAt: timestamp("created_at", { precision: 3, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	updatedAt: timestamp("updated_at", { precision: 3, mode: 'string' }).notNull(),
}, (table) => [
	uniqueIndex("tenant_exam_configs_tenant_id_key").using("btree", table.tenantId.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.tenantId],
			foreignColumns: [tenants.id],
			name: "tenant_exam_configs_tenant_id_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
]);

export const tenantConfigs = pgTable("tenant_configs", {
	id: text().primaryKey().notNull(),
	tenantId: text("tenant_id").notNull(),
	defaultLanguage: text("default_language").default('BN').notNull(),
	defaultTheme: text("default_theme").default('LIGHT').notNull(),
	primaryColor: text("primary_color").default('#4f46e5').notNull(),
	secondaryColor: text("secondary_color").default('#0f172a').notNull(),
	logoUrl: text("logo_url"),
	sealUrl: text("seal_url"),
	principalSignatureUrl: text("principal_signature_url"),
	terminologyJson: jsonb("terminology_json"),
	enableAttendanceBiometric: boolean("enable_attendance_biometric").default(true).notNull(),
	enableHifzTracker: boolean("enable_hifz_tracker").default(false).notNull(),
	enableOnlinePayments: boolean("enable_online_payments").default(true).notNull(),
	enableWhatsappN8N: boolean("enable_whatsapp_n8n").default(true).notNull(),
	enableSmsGateway: boolean("enable_sms_gateway").default(true).notNull(),
	enableMiniLms: boolean("enable_mini_lms").default(true).notNull(),
	enableAiQuestionGen: boolean("enable_ai_question_gen").default(true).notNull(),
	enableOtpGatePass: boolean("enable_otp_gate_pass").default(true).notNull(),
	enablePublicWebsite: boolean("enable_public_website").default(true).notNull(),
	extraSettingsJson: jsonb("extra_settings_json"),
	createdAt: timestamp("created_at", { precision: 3, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	updatedAt: timestamp("updated_at", { precision: 3, mode: 'string' }).notNull(),
}, (table) => [
	uniqueIndex("tenant_configs_tenant_id_key").using("btree", table.tenantId.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.tenantId],
			foreignColumns: [tenants.id],
			name: "tenant_configs_tenant_id_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
]);

export const idCardConfigs = pgTable("id_card_configs", {
	id: text().primaryKey().notNull(),
	tenantId: text("tenant_id").notNull(),
	selectedTemplate: idCardTemplateType("selected_template").default('TEMPLATE_1_CURVED').notNull(),
	primaryColor: text("primary_color").default('#7A2021').notNull(),
	secondaryColor: text("secondary_color").default('#0B1B4D').notNull(),
	accentColor: text("accent_color").default('#C5A059').notNull(),
	textOnPrimary: text("text_on_primary").default('#FFFFFF').notNull(),
	showInstituteLogo: boolean("show_institute_logo").default(true).notNull(),
	showWatermarkLogo: boolean("show_watermark_logo").default(true).notNull(),
	showPrincipalSignature: boolean("show_principal_signature").default(true).notNull(),
	headerTagline: text("header_tagline").default('EIIN: 132450 • DHAKA, BANGLADESH'),
	cardLanguage: text("card_language").default('BN').notNull(),
	instituteLogoUrl: text("institute_logo_url"),
	principalSignatureUrl: text("principal_signature_url"),
	signatoryTitle: text("signatory_title").default('Principal').notNull(),
	signatoryTitleBn: text("signatory_title_bn").default('অধ্যক্ষ / প্রধান শিক্ষক').notNull(),
	academicSession: text("academic_session").default('2026 - 2027').notNull(),
	validityDate: text("validity_date").default('31 Dec 2026').notNull(),
	issueDate: text("issue_date").default('01 Jan 2026').notNull(),
	instituteWebsite: text("institute_website").default('www.rizexems.com'),
	showPhoto: boolean("show_photo").default(true).notNull(),
	codeType: idCardCodeType("code_type").default('QR_CODE').notNull(),
	fieldVisibility: jsonb("field_visibility").default({"dob":true,"address":true,"code_type":"QR_CODE","issue_date":true,"roll_or_id":true,"blood_group":true,"father_name":true,"mother_name":false,"validity_date":true,"guardian_phone":true,"section_or_shift":true,"class_or_department":true}).notNull(),
	createdAt: timestamp("created_at", { precision: 3, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	updatedAt: timestamp("updated_at", { precision: 3, mode: 'string' }).notNull(),
}, (table) => [
	uniqueIndex("id_card_configs_tenant_id_key").using("btree", table.tenantId.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.tenantId],
			foreignColumns: [tenants.id],
			name: "id_card_configs_tenant_id_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
]);

export const tenants = pgTable("tenants", {
	id: text().primaryKey().notNull(),
	name: text().notNull(),
	nameBn: text(),
	subdomain: text().notNull(),
	customDomain: text(),
	code: text().notNull(),
	instituteType: instituteType().default('SCHOOL').notNull(),
	isTypeLocked: boolean().default(true).notNull(),
	email: text().notNull(),
	phone: text().notNull(),
	alternativePhone: text(),
	website: text(),
	eiinNumber: text(),
	collegeCode: text(),
	madrasaCode: text(),
	universityCode: text(),
	affiliationBoard: text(),
	logoUrl: text(),
	faviconUrl: text(),
	primaryColor: text().default('#4f46e5').notNull(),
	secondaryColor: text().default('#0f172a').notNull(),
	timezone: text().default('Asia/Dhaka').notNull(),
	currency: text().default('BDT').notNull(),
	localeDefault: text().default('bn').notNull(),
	addressLine1: text().notNull(),
	addressLine2: text(),
	thanaUpazila: text(),
	district: text(),
	division: text(),
	postalCode: text(),
	subscriptionStatus: subscriptionStatus().default('TRIAL').notNull(),
	billingModel: billingModel().default('FIXED_MONTHLY').notNull(),
	maxStudentsLimit: integer().default(0).notNull(),
	fixedMonthlyRate: numeric({ precision: 12, scale:  2 }),
	perStudentRate: numeric({ precision: 10, scale:  2 }),
	planId: text(),
	billingCycle: billingCycle().default('MONTHLY').notNull(),
	rentAmount: numeric({ precision: 12, scale:  2 }),
	subscriptionStartDate: timestamp({ precision: 3, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`),
	subscriptionEndsAt: timestamp({ precision: 3, mode: 'string' }),
	subscriptionExpiryDate: timestamp({ precision: 3, mode: 'string' }),
	trialEndsAt: timestamp({ precision: 3, mode: 'string' }),
	gracePeriodDays: integer().default(7).notNull(),
	isSuspended: boolean().default(false).notNull(),
	suspensionReason: text(),
	settings: jsonb().default({}).notNull(),
	createdAt: timestamp({ precision: 3, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
	updatedAt: timestamp({ precision: 3, mode: 'string' }).notNull(),
}, (table) => [
	uniqueIndex("tenants_code_key").using("btree", table.code.asc().nullsLast().op("text_ops")),
	index("tenants_customDomain_idx").using("btree", table.customDomain.asc().nullsLast().op("text_ops")),
	uniqueIndex("tenants_customDomain_key").using("btree", table.customDomain.asc().nullsLast().op("text_ops")),
	index("tenants_instituteType_idx").using("btree", table.instituteType.asc().nullsLast().op("enum_ops")),
	index("tenants_subdomain_idx").using("btree", table.subdomain.asc().nullsLast().op("text_ops")),
	uniqueIndex("tenants_subdomain_key").using("btree", table.subdomain.asc().nullsLast().op("text_ops")),
	index("tenants_subscriptionStatus_idx").using("btree", table.subscriptionStatus.asc().nullsLast().op("enum_ops")),
	foreignKey({
			columns: [table.planId],
			foreignColumns: [subscriptionPlans.id],
			name: "tenants_planId_fkey"
		}).onUpdate("cascade").onDelete("set null"),
]);

export const auditLogs = pgTable("audit_logs", {
	id: text().primaryKey().notNull(),
	tenantId: text(),
	userId: text(),
	superAdminId: text(),
	action: text().notNull(),
	entityName: text().notNull(),
	entityId: text(),
	oldValues: jsonb(),
	newValues: jsonb(),
	ipAddress: text(),
	userAgent: text(),
	createdAt: timestamp({ precision: 3, mode: 'string' }).default(sql`CURRENT_TIMESTAMP`).notNull(),
}, (table) => [
	index("audit_logs_action_idx").using("btree", table.action.asc().nullsLast().op("text_ops")),
	index("audit_logs_tenantId_createdAt_idx").using("btree", table.tenantId.asc().nullsLast().op("text_ops"), table.createdAt.asc().nullsLast().op("text_ops")),
	foreignKey({
			columns: [table.tenantId],
			foreignColumns: [tenants.id],
			name: "audit_logs_tenantId_fkey"
		}).onUpdate("cascade").onDelete("cascade"),
	foreignKey({
			columns: [table.userId],
			foreignColumns: [users.id],
			name: "audit_logs_userId_fkey"
		}).onUpdate("cascade").onDelete("set null"),
	foreignKey({
			columns: [table.superAdminId],
			foreignColumns: [superAdmins.id],
			name: "audit_logs_superAdminId_fkey"
		}).onUpdate("cascade").onDelete("set null"),
]);
