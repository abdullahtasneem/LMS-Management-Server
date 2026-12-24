import { relations } from "drizzle-orm/relations";
import { tenants, tenantFeatureOverrides, subscriptionInvoices, users, rolePermissions, teacherProfiles, studentProfiles, branches, academicYears, guardianProfiles, studentGuardians, shifts, academicVersions, academicClasses, sections, subjects, classSubjects, academicDepartments, studentEnrollments, hifzDailyLogs, collegeStudentGroups, attendanceDeviceLogs, feeHeads, feeStructures, classFeeStructures, studentFeeConfigs, studentWaivers, invoices, invoiceItems, paymentTransactions, studentAttendances, expenseCategories, expenseVouchers, staffSalaryProfiles, staffSalarySheets, staffMembers, staffLeaves, staffAttendance, staffAdvanceLoans, communicationConfigs, notificationTemplates, paymentGatewayConfigs, messageLogs, aiGenerations, lmsCourseMaterials, lmsSubmissions, gatePasses, cmsWebsiteConfigs, cmsNotices, cmsGalleries, documentSettings, receiptSettings, communicationLogs, liveClassSessions, liveAttendanceLogs, notifications, noticeLetterheadConfigs, notices, academicSessions, examTerms, studentFeeLedgers, tenantExamConfigs, tenantConfigs, idCardConfigs, subscriptionPlans, auditLogs, superAdmins } from "./schema";

export const tenantFeatureOverridesRelations = relations(tenantFeatureOverrides, ({one}) => ({
	tenant: one(tenants, {
		fields: [tenantFeatureOverrides.tenantId],
		references: [tenants.id]
	}),
}));

export const tenantsRelations = relations(tenants, ({one, many}) => ({
	tenantFeatureOverrides: many(tenantFeatureOverrides),
	subscriptionInvoices: many(subscriptionInvoices),
	users: many(users),
	rolePermissions: many(rolePermissions),
	branches: many(branches),
	academicYears: many(academicYears),
	shifts: many(shifts),
	academicVersions: many(academicVersions),
	academicClasses: many(academicClasses),
	sections: many(sections),
	subjects: many(subjects),
	classSubjects: many(classSubjects),
	studentEnrollments: many(studentEnrollments),
	hifzDailyLogs: many(hifzDailyLogs),
	academicDepartments: many(academicDepartments),
	attendanceDeviceLogs: many(attendanceDeviceLogs),
	feeHeads: many(feeHeads),
	feeStructures: many(feeStructures),
	classFeeStructures: many(classFeeStructures),
	studentFeeConfigs: many(studentFeeConfigs),
	studentWaivers: many(studentWaivers),
	invoices: many(invoices),
	paymentTransactions: many(paymentTransactions),
	studentAttendances: many(studentAttendances),
	expenseCategories: many(expenseCategories),
	expenseVouchers: many(expenseVouchers),
	staffSalaryProfiles: many(staffSalaryProfiles),
	staffSalarySheets: many(staffSalarySheets),
	staffMembers: many(staffMembers),
	staffLeaves: many(staffLeaves),
	staffAttendances: many(staffAttendance),
	staffAdvanceLoans: many(staffAdvanceLoans),
	communicationConfigs: many(communicationConfigs),
	notificationTemplates: many(notificationTemplates),
	paymentGatewayConfigs: many(paymentGatewayConfigs),
	messageLogs: many(messageLogs),
	aiGenerations: many(aiGenerations),
	lmsCourseMaterials: many(lmsCourseMaterials),
	gatePasses: many(gatePasses),
	cmsWebsiteConfigs: many(cmsWebsiteConfigs),
	cmsNotices: many(cmsNotices),
	cmsGalleries: many(cmsGalleries),
	documentSettings: many(documentSettings),
	receiptSettings: many(receiptSettings),
	communicationLogs: many(communicationLogs),
	liveClassSessions: many(liveClassSessions),
	liveAttendanceLogs: many(liveAttendanceLogs),
	notifications: many(notifications),
	noticeLetterheadConfigs: many(noticeLetterheadConfigs),
	notices: many(notices),
	academicSessions: many(academicSessions),
	examTerms: many(examTerms),
	studentFeeLedgers: many(studentFeeLedgers),
	tenantExamConfigs: many(tenantExamConfigs),
	tenantConfigs: many(tenantConfigs),
	idCardConfigs: many(idCardConfigs),
	subscriptionPlan: one(subscriptionPlans, {
		fields: [tenants.planId],
		references: [subscriptionPlans.id]
	}),
	auditLogs: many(auditLogs),
}));

export const subscriptionInvoicesRelations = relations(subscriptionInvoices, ({one}) => ({
	tenant: one(tenants, {
		fields: [subscriptionInvoices.tenantId],
		references: [tenants.id]
	}),
}));

export const usersRelations = relations(users, ({one, many}) => ({
	tenant: one(tenants, {
		fields: [users.tenantId],
		references: [tenants.id]
	}),
	teacherProfiles: many(teacherProfiles),
	studentProfiles: many(studentProfiles),
	guardianProfiles: many(guardianProfiles),
	staffSalaryProfiles: many(staffSalaryProfiles),
	staffMembers: many(staffMembers),
	liveClassSessions: many(liveClassSessions),
	notifications: many(notifications),
	auditLogs: many(auditLogs),
}));

export const rolePermissionsRelations = relations(rolePermissions, ({one}) => ({
	tenant: one(tenants, {
		fields: [rolePermissions.tenantId],
		references: [tenants.id]
	}),
}));

export const teacherProfilesRelations = relations(teacherProfiles, ({one, many}) => ({
	user: one(users, {
		fields: [teacherProfiles.userId],
		references: [users.id]
	}),
	sections: many(sections),
	hifzDailyLogs: many(hifzDailyLogs),
}));

export const studentProfilesRelations = relations(studentProfiles, ({one, many}) => ({
	user: one(users, {
		fields: [studentProfiles.userId],
		references: [users.id]
	}),
	studentGuardians: many(studentGuardians),
	studentEnrollments: many(studentEnrollments),
	hifzDailyLogs: many(hifzDailyLogs),
	collegeStudentGroups: many(collegeStudentGroups),
	attendanceDeviceLogs: many(attendanceDeviceLogs),
	studentFeeConfigs: many(studentFeeConfigs),
	studentWaivers: many(studentWaivers),
	invoices: many(invoices),
	studentAttendances: many(studentAttendances),
	liveAttendanceLogs: many(liveAttendanceLogs),
}));

export const branchesRelations = relations(branches, ({one, many}) => ({
	tenant: one(tenants, {
		fields: [branches.tenantId],
		references: [tenants.id]
	}),
	shifts: many(shifts),
	sections: many(sections),
	studentEnrollments: many(studentEnrollments),
}));

export const academicYearsRelations = relations(academicYears, ({one, many}) => ({
	tenant: one(tenants, {
		fields: [academicYears.tenantId],
		references: [tenants.id]
	}),
	studentEnrollments: many(studentEnrollments),
	hifzDailyLogs: many(hifzDailyLogs),
}));

export const guardianProfilesRelations = relations(guardianProfiles, ({one, many}) => ({
	user: one(users, {
		fields: [guardianProfiles.userId],
		references: [users.id]
	}),
	studentGuardians: many(studentGuardians),
}));

export const studentGuardiansRelations = relations(studentGuardians, ({one}) => ({
	studentProfile: one(studentProfiles, {
		fields: [studentGuardians.studentId],
		references: [studentProfiles.id]
	}),
	guardianProfile: one(guardianProfiles, {
		fields: [studentGuardians.guardianId],
		references: [guardianProfiles.id]
	}),
}));

export const shiftsRelations = relations(shifts, ({one, many}) => ({
	tenant: one(tenants, {
		fields: [shifts.tenantId],
		references: [tenants.id]
	}),
	branch: one(branches, {
		fields: [shifts.branchId],
		references: [branches.id]
	}),
	sections: many(sections),
	studentEnrollments: many(studentEnrollments),
}));

export const academicVersionsRelations = relations(academicVersions, ({one, many}) => ({
	tenant: one(tenants, {
		fields: [academicVersions.tenantId],
		references: [tenants.id]
	}),
	sections: many(sections),
	studentEnrollments: many(studentEnrollments),
}));

export const academicClassesRelations = relations(academicClasses, ({one, many}) => ({
	tenant: one(tenants, {
		fields: [academicClasses.tenantId],
		references: [tenants.id]
	}),
	sections: many(sections),
	classSubjects: many(classSubjects),
	studentEnrollments: many(studentEnrollments),
	feeStructures: many(feeStructures),
	classFeeStructures: many(classFeeStructures),
	studentAttendances: many(studentAttendances),
	liveClassSessions: many(liveClassSessions),
}));

export const sectionsRelations = relations(sections, ({one, many}) => ({
	tenant: one(tenants, {
		fields: [sections.tenantId],
		references: [tenants.id]
	}),
	academicClass: one(academicClasses, {
		fields: [sections.classId],
		references: [academicClasses.id]
	}),
	branch: one(branches, {
		fields: [sections.branchId],
		references: [branches.id]
	}),
	shift: one(shifts, {
		fields: [sections.shiftId],
		references: [shifts.id]
	}),
	academicVersion: one(academicVersions, {
		fields: [sections.versionId],
		references: [academicVersions.id]
	}),
	teacherProfile: one(teacherProfiles, {
		fields: [sections.classTeacherId],
		references: [teacherProfiles.id]
	}),
	studentEnrollments: many(studentEnrollments),
	studentAttendances: many(studentAttendances),
	liveClassSessions: many(liveClassSessions),
}));

export const subjectsRelations = relations(subjects, ({one, many}) => ({
	tenant: one(tenants, {
		fields: [subjects.tenantId],
		references: [tenants.id]
	}),
	classSubjects: many(classSubjects),
	liveClassSessions: many(liveClassSessions),
}));

export const classSubjectsRelations = relations(classSubjects, ({one}) => ({
	tenant: one(tenants, {
		fields: [classSubjects.tenantId],
		references: [tenants.id]
	}),
	academicClass: one(academicClasses, {
		fields: [classSubjects.classId],
		references: [academicClasses.id]
	}),
	subject: one(subjects, {
		fields: [classSubjects.subjectId],
		references: [subjects.id]
	}),
	academicDepartment: one(academicDepartments, {
		fields: [classSubjects.departmentId],
		references: [academicDepartments.id]
	}),
}));

export const academicDepartmentsRelations = relations(academicDepartments, ({one, many}) => ({
	classSubjects: many(classSubjects),
	studentEnrollments: many(studentEnrollments),
	tenant: one(tenants, {
		fields: [academicDepartments.tenantId],
		references: [tenants.id]
	}),
}));

export const studentEnrollmentsRelations = relations(studentEnrollments, ({one, many}) => ({
	tenant: one(tenants, {
		fields: [studentEnrollments.tenantId],
		references: [tenants.id]
	}),
	studentProfile: one(studentProfiles, {
		fields: [studentEnrollments.studentId],
		references: [studentProfiles.id]
	}),
	academicYear: one(academicYears, {
		fields: [studentEnrollments.academicYearId],
		references: [academicYears.id]
	}),
	branch: one(branches, {
		fields: [studentEnrollments.branchId],
		references: [branches.id]
	}),
	shift: one(shifts, {
		fields: [studentEnrollments.shiftId],
		references: [shifts.id]
	}),
	academicVersion: one(academicVersions, {
		fields: [studentEnrollments.versionId],
		references: [academicVersions.id]
	}),
	academicClass: one(academicClasses, {
		fields: [studentEnrollments.classId],
		references: [academicClasses.id]
	}),
	section: one(sections, {
		fields: [studentEnrollments.sectionId],
		references: [sections.id]
	}),
	academicDepartment: one(academicDepartments, {
		fields: [studentEnrollments.departmentId],
		references: [academicDepartments.id]
	}),
	studentAttendances: many(studentAttendances),
}));

export const hifzDailyLogsRelations = relations(hifzDailyLogs, ({one}) => ({
	tenant: one(tenants, {
		fields: [hifzDailyLogs.tenantId],
		references: [tenants.id]
	}),
	studentProfile: one(studentProfiles, {
		fields: [hifzDailyLogs.studentId],
		references: [studentProfiles.id]
	}),
	academicYear: one(academicYears, {
		fields: [hifzDailyLogs.academicYearId],
		references: [academicYears.id]
	}),
	teacherProfile: one(teacherProfiles, {
		fields: [hifzDailyLogs.teacherId],
		references: [teacherProfiles.id]
	}),
}));

export const collegeStudentGroupsRelations = relations(collegeStudentGroups, ({one}) => ({
	studentProfile: one(studentProfiles, {
		fields: [collegeStudentGroups.studentId],
		references: [studentProfiles.id]
	}),
}));

export const attendanceDeviceLogsRelations = relations(attendanceDeviceLogs, ({one}) => ({
	tenant: one(tenants, {
		fields: [attendanceDeviceLogs.tenantId],
		references: [tenants.id]
	}),
	studentProfile: one(studentProfiles, {
		fields: [attendanceDeviceLogs.studentId],
		references: [studentProfiles.id]
	}),
}));

export const feeHeadsRelations = relations(feeHeads, ({one, many}) => ({
	tenant: one(tenants, {
		fields: [feeHeads.tenantId],
		references: [tenants.id]
	}),
	feeStructures: many(feeStructures),
	classFeeStructures: many(classFeeStructures),
	studentFeeConfigs: many(studentFeeConfigs),
	invoiceItems: many(invoiceItems),
	studentFeeLedgers: many(studentFeeLedgers),
}));

export const feeStructuresRelations = relations(feeStructures, ({one}) => ({
	tenant: one(tenants, {
		fields: [feeStructures.tenantId],
		references: [tenants.id]
	}),
	feeHead: one(feeHeads, {
		fields: [feeStructures.feeHeadId],
		references: [feeHeads.id]
	}),
	academicClass: one(academicClasses, {
		fields: [feeStructures.classId],
		references: [academicClasses.id]
	}),
}));

export const classFeeStructuresRelations = relations(classFeeStructures, ({one}) => ({
	tenant: one(tenants, {
		fields: [classFeeStructures.tenantId],
		references: [tenants.id]
	}),
	feeHead: one(feeHeads, {
		fields: [classFeeStructures.feeHeadId],
		references: [feeHeads.id]
	}),
	academicClass: one(academicClasses, {
		fields: [classFeeStructures.classId],
		references: [academicClasses.id]
	}),
}));

export const studentFeeConfigsRelations = relations(studentFeeConfigs, ({one}) => ({
	tenant: one(tenants, {
		fields: [studentFeeConfigs.tenantId],
		references: [tenants.id]
	}),
	studentProfile: one(studentProfiles, {
		fields: [studentFeeConfigs.studentId],
		references: [studentProfiles.id]
	}),
	feeHead: one(feeHeads, {
		fields: [studentFeeConfigs.feeHeadId],
		references: [feeHeads.id]
	}),
}));

export const studentWaiversRelations = relations(studentWaivers, ({one}) => ({
	tenant: one(tenants, {
		fields: [studentWaivers.tenantId],
		references: [tenants.id]
	}),
	studentProfile: one(studentProfiles, {
		fields: [studentWaivers.studentId],
		references: [studentProfiles.id]
	}),
}));

export const invoicesRelations = relations(invoices, ({one, many}) => ({
	tenant: one(tenants, {
		fields: [invoices.tenantId],
		references: [tenants.id]
	}),
	studentProfile: one(studentProfiles, {
		fields: [invoices.studentId],
		references: [studentProfiles.id]
	}),
	invoiceItems: many(invoiceItems),
	paymentTransactions: many(paymentTransactions),
}));

export const invoiceItemsRelations = relations(invoiceItems, ({one}) => ({
	invoice: one(invoices, {
		fields: [invoiceItems.invoiceId],
		references: [invoices.id]
	}),
	feeHead: one(feeHeads, {
		fields: [invoiceItems.feeHeadId],
		references: [feeHeads.id]
	}),
}));

export const paymentTransactionsRelations = relations(paymentTransactions, ({one}) => ({
	tenant: one(tenants, {
		fields: [paymentTransactions.tenantId],
		references: [tenants.id]
	}),
	invoice: one(invoices, {
		fields: [paymentTransactions.invoiceId],
		references: [invoices.id]
	}),
}));

export const studentAttendancesRelations = relations(studentAttendances, ({one}) => ({
	tenant: one(tenants, {
		fields: [studentAttendances.tenantId],
		references: [tenants.id]
	}),
	studentProfile: one(studentProfiles, {
		fields: [studentAttendances.studentId],
		references: [studentProfiles.id]
	}),
	studentEnrollment: one(studentEnrollments, {
		fields: [studentAttendances.enrollmentId],
		references: [studentEnrollments.id]
	}),
	academicClass: one(academicClasses, {
		fields: [studentAttendances.classId],
		references: [academicClasses.id]
	}),
	section: one(sections, {
		fields: [studentAttendances.sectionId],
		references: [sections.id]
	}),
}));

export const expenseCategoriesRelations = relations(expenseCategories, ({one, many}) => ({
	tenant: one(tenants, {
		fields: [expenseCategories.tenantId],
		references: [tenants.id]
	}),
	expenseVouchers: many(expenseVouchers),
}));

export const expenseVouchersRelations = relations(expenseVouchers, ({one}) => ({
	tenant: one(tenants, {
		fields: [expenseVouchers.tenantId],
		references: [tenants.id]
	}),
	expenseCategory: one(expenseCategories, {
		fields: [expenseVouchers.categoryId],
		references: [expenseCategories.id]
	}),
}));

export const staffSalaryProfilesRelations = relations(staffSalaryProfiles, ({one, many}) => ({
	tenant: one(tenants, {
		fields: [staffSalaryProfiles.tenantId],
		references: [tenants.id]
	}),
	user: one(users, {
		fields: [staffSalaryProfiles.userId],
		references: [users.id]
	}),
	staffSalarySheets: many(staffSalarySheets),
}));

export const staffSalarySheetsRelations = relations(staffSalarySheets, ({one}) => ({
	tenant: one(tenants, {
		fields: [staffSalarySheets.tenantId],
		references: [tenants.id]
	}),
	staffSalaryProfile: one(staffSalaryProfiles, {
		fields: [staffSalarySheets.profileId],
		references: [staffSalaryProfiles.id]
	}),
	staffMember: one(staffMembers, {
		fields: [staffSalarySheets.staffId],
		references: [staffMembers.id]
	}),
}));

export const staffMembersRelations = relations(staffMembers, ({one, many}) => ({
	staffSalarySheets: many(staffSalarySheets),
	tenant: one(tenants, {
		fields: [staffMembers.tenantId],
		references: [tenants.id]
	}),
	user: one(users, {
		fields: [staffMembers.userId],
		references: [users.id]
	}),
	staffLeaves: many(staffLeaves),
	staffAttendances: many(staffAttendance),
	staffAdvanceLoans: many(staffAdvanceLoans),
}));

export const staffLeavesRelations = relations(staffLeaves, ({one}) => ({
	tenant: one(tenants, {
		fields: [staffLeaves.tenantId],
		references: [tenants.id]
	}),
	staffMember: one(staffMembers, {
		fields: [staffLeaves.staffId],
		references: [staffMembers.id]
	}),
}));

export const staffAttendanceRelations = relations(staffAttendance, ({one}) => ({
	tenant: one(tenants, {
		fields: [staffAttendance.tenantId],
		references: [tenants.id]
	}),
	staffMember: one(staffMembers, {
		fields: [staffAttendance.staffId],
		references: [staffMembers.id]
	}),
}));

export const staffAdvanceLoansRelations = relations(staffAdvanceLoans, ({one}) => ({
	tenant: one(tenants, {
		fields: [staffAdvanceLoans.tenantId],
		references: [tenants.id]
	}),
	staffMember: one(staffMembers, {
		fields: [staffAdvanceLoans.staffId],
		references: [staffMembers.id]
	}),
}));

export const communicationConfigsRelations = relations(communicationConfigs, ({one}) => ({
	tenant: one(tenants, {
		fields: [communicationConfigs.tenantId],
		references: [tenants.id]
	}),
}));

export const notificationTemplatesRelations = relations(notificationTemplates, ({one}) => ({
	tenant: one(tenants, {
		fields: [notificationTemplates.tenantId],
		references: [tenants.id]
	}),
}));

export const paymentGatewayConfigsRelations = relations(paymentGatewayConfigs, ({one}) => ({
	tenant: one(tenants, {
		fields: [paymentGatewayConfigs.tenantId],
		references: [tenants.id]
	}),
}));

export const messageLogsRelations = relations(messageLogs, ({one}) => ({
	tenant: one(tenants, {
		fields: [messageLogs.tenantId],
		references: [tenants.id]
	}),
}));

export const aiGenerationsRelations = relations(aiGenerations, ({one}) => ({
	tenant: one(tenants, {
		fields: [aiGenerations.tenantId],
		references: [tenants.id]
	}),
}));

export const lmsCourseMaterialsRelations = relations(lmsCourseMaterials, ({one, many}) => ({
	tenant: one(tenants, {
		fields: [lmsCourseMaterials.tenantId],
		references: [tenants.id]
	}),
	lmsSubmissions: many(lmsSubmissions),
}));

export const lmsSubmissionsRelations = relations(lmsSubmissions, ({one}) => ({
	lmsCourseMaterial: one(lmsCourseMaterials, {
		fields: [lmsSubmissions.materialId],
		references: [lmsCourseMaterials.id]
	}),
}));

export const gatePassesRelations = relations(gatePasses, ({one}) => ({
	tenant: one(tenants, {
		fields: [gatePasses.tenantId],
		references: [tenants.id]
	}),
}));

export const cmsWebsiteConfigsRelations = relations(cmsWebsiteConfigs, ({one}) => ({
	tenant: one(tenants, {
		fields: [cmsWebsiteConfigs.tenantId],
		references: [tenants.id]
	}),
}));

export const cmsNoticesRelations = relations(cmsNotices, ({one}) => ({
	tenant: one(tenants, {
		fields: [cmsNotices.tenantId],
		references: [tenants.id]
	}),
}));

export const cmsGalleriesRelations = relations(cmsGalleries, ({one}) => ({
	tenant: one(tenants, {
		fields: [cmsGalleries.tenantId],
		references: [tenants.id]
	}),
}));

export const documentSettingsRelations = relations(documentSettings, ({one}) => ({
	tenant: one(tenants, {
		fields: [documentSettings.tenantId],
		references: [tenants.id]
	}),
}));

export const receiptSettingsRelations = relations(receiptSettings, ({one}) => ({
	tenant: one(tenants, {
		fields: [receiptSettings.tenantId],
		references: [tenants.id]
	}),
}));

export const communicationLogsRelations = relations(communicationLogs, ({one}) => ({
	tenant: one(tenants, {
		fields: [communicationLogs.tenantId],
		references: [tenants.id]
	}),
}));

export const liveClassSessionsRelations = relations(liveClassSessions, ({one, many}) => ({
	tenant: one(tenants, {
		fields: [liveClassSessions.tenantId],
		references: [tenants.id]
	}),
	academicClass: one(academicClasses, {
		fields: [liveClassSessions.classId],
		references: [academicClasses.id]
	}),
	section: one(sections, {
		fields: [liveClassSessions.sectionId],
		references: [sections.id]
	}),
	subject: one(subjects, {
		fields: [liveClassSessions.subjectId],
		references: [subjects.id]
	}),
	user: one(users, {
		fields: [liveClassSessions.teacherId],
		references: [users.id]
	}),
	liveAttendanceLogs: many(liveAttendanceLogs),
	notifications: many(notifications),
}));

export const liveAttendanceLogsRelations = relations(liveAttendanceLogs, ({one}) => ({
	tenant: one(tenants, {
		fields: [liveAttendanceLogs.tenantId],
		references: [tenants.id]
	}),
	liveClassSession: one(liveClassSessions, {
		fields: [liveAttendanceLogs.sessionId],
		references: [liveClassSessions.id]
	}),
	studentProfile: one(studentProfiles, {
		fields: [liveAttendanceLogs.studentId],
		references: [studentProfiles.id]
	}),
}));

export const notificationsRelations = relations(notifications, ({one}) => ({
	tenant: one(tenants, {
		fields: [notifications.tenantId],
		references: [tenants.id]
	}),
	user: one(users, {
		fields: [notifications.userId],
		references: [users.id]
	}),
	liveClassSession: one(liveClassSessions, {
		fields: [notifications.sessionId],
		references: [liveClassSessions.id]
	}),
}));

export const noticeLetterheadConfigsRelations = relations(noticeLetterheadConfigs, ({one}) => ({
	tenant: one(tenants, {
		fields: [noticeLetterheadConfigs.tenantId],
		references: [tenants.id]
	}),
}));

export const noticesRelations = relations(notices, ({one}) => ({
	tenant: one(tenants, {
		fields: [notices.tenantId],
		references: [tenants.id]
	}),
}));

export const academicSessionsRelations = relations(academicSessions, ({one, many}) => ({
	tenant: one(tenants, {
		fields: [academicSessions.tenantId],
		references: [tenants.id]
	}),
	examTerms: many(examTerms),
}));

export const examTermsRelations = relations(examTerms, ({one}) => ({
	tenant: one(tenants, {
		fields: [examTerms.tenantId],
		references: [tenants.id]
	}),
	academicSession: one(academicSessions, {
		fields: [examTerms.academicSessionId],
		references: [academicSessions.id]
	}),
}));

export const studentFeeLedgersRelations = relations(studentFeeLedgers, ({one}) => ({
	tenant: one(tenants, {
		fields: [studentFeeLedgers.tenantId],
		references: [tenants.id]
	}),
	feeHead: one(feeHeads, {
		fields: [studentFeeLedgers.feeHeadId],
		references: [feeHeads.id]
	}),
}));

export const tenantExamConfigsRelations = relations(tenantExamConfigs, ({one}) => ({
	tenant: one(tenants, {
		fields: [tenantExamConfigs.tenantId],
		references: [tenants.id]
	}),
}));

export const tenantConfigsRelations = relations(tenantConfigs, ({one}) => ({
	tenant: one(tenants, {
		fields: [tenantConfigs.tenantId],
		references: [tenants.id]
	}),
}));

export const idCardConfigsRelations = relations(idCardConfigs, ({one}) => ({
	tenant: one(tenants, {
		fields: [idCardConfigs.tenantId],
		references: [tenants.id]
	}),
}));

export const subscriptionPlansRelations = relations(subscriptionPlans, ({many}) => ({
	tenants: many(tenants),
}));

export const auditLogsRelations = relations(auditLogs, ({one}) => ({
	tenant: one(tenants, {
		fields: [auditLogs.tenantId],
		references: [tenants.id]
	}),
	user: one(users, {
		fields: [auditLogs.userId],
		references: [users.id]
	}),
	superAdmin: one(superAdmins, {
		fields: [auditLogs.superAdminId],
		references: [superAdmins.id]
	}),
}));

export const superAdminsRelations = relations(superAdmins, ({many}) => ({
	auditLogs: many(auditLogs),
}));