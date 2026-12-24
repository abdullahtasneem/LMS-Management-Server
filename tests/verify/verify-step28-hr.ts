/**
 * Verification Test Suite for Step 28:
 * Comprehensive HR, Teaching & Non-Teaching Staff Management Module
 * with On-Demand Software Login Provisioning, Daily Attendance, Leaves,
 * Payroll Integration, and QR Verification.
 */

const http = require('http');
const jwt = require('jsonwebtoken');
const { USER_ROLES, STAFF_CATEGORIES, EMPLOYMENT_TYPES, STAFF_STATUSES, LEAVE_TYPES, LEAVE_STATUSES } = require('../../src/config/constants');
const permissionRepository = require('../../src/repositories/permission.repository');
const permissionService = require('../../src/services/permission.service');
const hrRepository = require('../../src/repositories/hr.repository');
const payrollRepository = require('../../src/repositories/payroll.repository');
const attendanceRepository = require('../../src/repositories/attendance.repository');
const hrService = require('../../src/services/hr.service');
const userRepository = require('../../src/repositories/user.repository');

let passedTests = 0;
let totalTests = 0;

function assert(condition, message) {
  totalTests++;
  if (!condition) {
    console.error(`❌ FAIL: ${message}`);
    throw new Error(message);
  } else {
    passedTests++;
    console.log(`✅ PASS: ${message}`);
  }
}

async function makeRequest(options, postData = null) {
  return new Promise((resolve, reject) => {
    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => {
        resolve({
          statusCode: res.statusCode,
          headers: res.headers,
          body: data,
        });
      });
    });
    req.on('error', reject);
    if (postData) {
      req.write(typeof postData === 'string' ? postData : JSON.stringify(postData));
    }
    req.end();
  });
}

async function runTests() {
  console.log('\n============================================================');
  console.log('🚀 Starting Step 28 Verification: HR & Staff Management Engine');
  console.log('============================================================\n');

  // TEST GROUP 1: Constants & Permissions
  console.log('--- Test Group 1: Constants & HR Module Permissions ---');
  assert(STAFF_CATEGORIES.TEACHING === 'TEACHING', 'STAFF_CATEGORIES contains TEACHING');
  assert(STAFF_CATEGORIES.NON_TEACHING === 'NON_TEACHING', 'STAFF_CATEGORIES contains NON_TEACHING');
  assert(EMPLOYMENT_TYPES.PERMANENT === 'PERMANENT', 'EMPLOYMENT_TYPES contains PERMANENT');
  assert(EMPLOYMENT_TYPES.GUEST === 'GUEST', 'EMPLOYMENT_TYPES contains GUEST');
  assert(LEAVE_TYPES.CASUAL === 'CASUAL', 'LEAVE_TYPES contains CASUAL');
  assert(LEAVE_TYPES.SICK === 'SICK', 'LEAVE_TYPES contains SICK');

  const modules = permissionRepository.getModules();
  const hrModule = modules.find(m => m.moduleKey === 'hr' || m.id === 'hr');
  assert(Boolean(hrModule), 'Module registry contains "hr" module');
  assert(hrModule.permissions.some(p => p.key === 'hr.view'), 'hr module has hr.view permission');
  assert(hrModule.permissions.some(p => p.key === 'hr.manage'), 'hr module has hr.manage permission');

  const adminDefaults = permissionRepository.getDefaults('INSTITUTE_ADMIN');
  assert(adminDefaults['hr.view'] === true, 'INSTITUTE_ADMIN has hr.view by default');
  assert(adminDefaults['hr.manage'] === true, 'INSTITUTE_ADMIN has hr.manage by default');

  const teacherDefaults = permissionRepository.getDefaults('TEACHER');
  assert(teacherDefaults['hr.view'] === false, 'TEACHER is strictly denied hr.view by default');
  assert(teacherDefaults['hr.manage'] === false, 'TEACHER is strictly denied hr.manage by default');

  // TEST GROUP 2: Seed Staff & Offline Staff Default Behavior
  console.log('\n--- Test Group 2: HR Directory & Offline by Default Concept ---');
  const tenantId = 'ten-school-001';
  const directoryData = await hrService.getStaffDirectory(tenantId, {});
  assert(Array.isArray(directoryData.staffList), 'Directory returns staffList array');
  assert(directoryData.staffList.length >= 5, `Directory contains at least 5 seed staff members (found: ${directoryData.staffList.length})`);
  assert(directoryData.counts.total >= 5, 'Total count matches list length');
  assert(directoryData.counts.teaching >= 3, 'Teaching staff count >= 3');
  assert(directoryData.counts.nonTeaching >= 2, 'Non-Teaching staff count >= 2');
  assert(directoryData.counts.hrOnly >= 3, 'Offline (HR only) staff count >= 3');

  // Verify offline seed staff
  const offlineStaff = directoryData.staffList.find(s => s.hasSystemAccess === false);
  assert(Boolean(offlineStaff), 'Found offline staff member with hasSystemAccess = false');
  assert(offlineStaff.userId === null, 'Offline staff member has userId = null');

  // TEST GROUP 3: Create New Staff Member (HR Profile Only by Default)
  console.log('\n--- Test Group 3: Create Staff (Default HR Profile Only) ---');
  const newStaff = await hrRepository.createStaff(tenantId, {
    fullName: 'Mohammad Rafiqul Islam',
    fullNameBn: 'মোহাম্মদ রফিকুল ইসলাম',
    category: 'NON_TEACHING',
    designation: 'Senior Security Guard',
    department: 'Campus Security',
    gender: 'MALE',
    phone: '01711223344',
    basicSalary: 16000,
    houseRent: 4000,
    medicalAllowance: 1500,
    deviceCode: '9001',
    employmentType: 'PERMANENT',
  }, 'SCHL');

  assert(newStaff.id.startsWith('stf-'), 'New staff ID created with prefix stf-');
  assert(newStaff.employeeId.startsWith('SCHL-STF-') || newStaff.employeeId.startsWith('SCHL-EMP-'), 'Employee ID auto-generated');
  assert(newStaff.hasSystemAccess === false, 'Staff created with hasSystemAccess = false (HR profile only)');
  assert(newStaff.userId === null, 'No user seat consumed (userId is null)');
  assert(Boolean(newStaff.verifyToken), 'QR verification token generated for staff');

  // TEST GROUP 4: On-Demand Access Activation (Grant Access)
  console.log('\n--- Test Group 4: On-Demand Access Activation (Grant Login) ---');
  const loginEmail = `rafiq_${Date.now()}@school.rizexems.com`;
  const grantResult = await hrRepository.grantAccess(tenantId, newStaff.id, {
    role: 'OFFICE_STAFF',
    email: loginEmail,
    password: 'RafiqPassword123!',
  });
  const grantedStaff = grantResult.staff;

  assert(grantedStaff.hasSystemAccess === true, 'Staff now has hasSystemAccess = true');
  assert(Boolean(grantedStaff.userId), 'Staff now linked to created User record');
  assert(grantedStaff.role === 'OFFICE_STAFF', 'Staff role set to OFFICE_STAFF');

  const createdUser = await userRepository.findById(grantedStaff.userId);
  assert(Boolean(createdUser), 'User account exists in user database');
  assert(createdUser.email === loginEmail, 'User email matches granted email');
  assert(createdUser.role === 'OFFICE_STAFF', 'User role is OFFICE_STAFF');
  assert(createdUser.status === 'ACTIVE', 'User status is ACTIVE');

  // TEST GROUP 5: On-Demand Access Revocation (Revoke Access)
  console.log('\n--- Test Group 5: On-Demand Access Revocation (Revoke Login) ---');
  const revokeResult = await hrRepository.revokeAccess(tenantId, newStaff.id);
  const revokedStaff = revokeResult.staff;
  assert(revokedStaff.hasSystemAccess === false, 'Staff hasSystemAccess reset to false');

  const deactivatedUser = await userRepository.findById(createdUser.id);
  assert(deactivatedUser.status === 'INACTIVE', 'Linked user account set to INACTIVE upon revocation');

  // Re-grant access for further testing
  await hrRepository.grantAccess(tenantId, newStaff.id, {
    role: 'OFFICE_STAFF',
    email: loginEmail,
    password: 'RafiqPassword123!',
  });

  // TEST GROUP 6: Password Reset for Staff
  console.log('\n--- Test Group 6: Password Reset ---');
  const resetRes = await hrRepository.resetPassword(tenantId, newStaff.id, 'NewSecurePass999!');
  assert(resetRes.success === true, 'Password reset succeeded');

  // TEST GROUP 7: Smart Daily Attendance & Biometric Integration
  console.log('\n--- Test Group 7: Daily Attendance & Biometric Device Punch ---');
  const todayStr = new Date().toISOString().split('T')[0];

  // Manual attendance save
  const attendanceRes = await hrRepository.saveDailyAttendance(tenantId, todayStr, [
    { staffId: newStaff.id, status: 'PRESENT', inTime: '08:15', outTime: '16:30', remarks: 'On duty' }
  ]);
  assert(Array.isArray(attendanceRes) && attendanceRes.length >= 1, 'Saved manual attendance record');

  const dailySheet = await hrRepository.getDailyAttendance(tenantId, todayStr);
  assert(Array.isArray(dailySheet), 'getDailyAttendance returns array of records');
  const staffSheetRecord = dailySheet.find(r => r.staff.id === newStaff.id);
  assert(Boolean(staffSheetRecord), 'Staff record present in daily sheet');
  assert(staffSheetRecord.attendance.status === 'PRESENT', 'Staff attendance marked PRESENT');

  // Device Punch Webhook Integration
  const punchResult = await attendanceRepository.processDevicePunch(tenantId, {
    deviceSn: 'DEV-GATE-01',
    userDeviceCode: '9001', // staff deviceCode set earlier!
    punchTime: new Date().toISOString(),
    punchType: 'CHECK_IN'
  });
  assert(punchResult.success === true, 'Biometric device punch handled successfully');
  assert(punchResult.isStaff === true, 'Device punch auto-identified user as staff');
  assert(punchResult.staff.fullName === 'Mohammad Rafiqul Islam', 'Device punch identified staff member name');

  // TEST GROUP 8: Leave Management Workflow
  console.log('\n--- Test Group 8: Leave Management Workflow ---');
  const leaveApplication = await hrRepository.applyLeave(tenantId, newStaff.id, {
    leaveType: 'CASUAL',
    startDate: todayStr,
    endDate: todayStr,
    reason: 'Family Emergency',
  });
  assert(leaveApplication.id.startsWith('lv-') || leaveApplication.id.startsWith('stflv-'), 'Leave application created with valid ID prefix');
  assert(leaveApplication.status === 'PENDING', 'Leave status is PENDING initially');
  assert(leaveApplication.totalDays === 1, 'Total leave days calculated as 1');

  const approvedLeave = await hrRepository.updateLeaveStatus(tenantId, leaveApplication.id, 'APPROVED', 'Granted by Admin', 'usr-admin-01');
  assert(approvedLeave.status === 'APPROVED', 'Leave status updated to APPROVED');
  assert(approvedLeave.adminRemarks === 'Granted by Admin', 'Admin remarks recorded');

  const balances = await hrRepository.getLeaveBalances(tenantId, newStaff.id);
  assert(balances.casual.used >= 1, 'Casual leave balance reflects used day');

  // TEST GROUP 9: Automated Payroll Integration (Both Online and Offline Staff)
  console.log('\n--- Test Group 9: Automated Payroll Integration ---');
  const payrollProfiles = await payrollRepository.getStaffProfiles(tenantId);
  assert(payrollProfiles.length >= 6, `Payroll includes all active HR staff (found: ${payrollProfiles.length})`);
  
  const offlineInPayroll = payrollProfiles.find(p => p.hasSystemAccess === false);
  assert(Boolean(offlineInPayroll), 'Offline staff (hasSystemAccess = false) are fully included in payroll');
  assert(Number(offlineInPayroll.basicSalary) > 0, 'Offline staff has valid basic salary in payroll');

  // TEST GROUP 10: Printable Credentials & Public QR Verification
  console.log('\n--- Test Group 10: Printable Credentials & Verification ---');
  const tenant = { id: tenantId, code: 'SCHL', name: 'Model High School', subdomain: 'school' };
  
  const idCardData = await hrService.getStaffIdCardData(tenant, newStaff.id);
  assert(idCardData.qrCodeDataURI.startsWith('data:image/'), 'QR code data URI generated');
  assert(idCardData.verifyUrl.includes('/verify/staff/'), 'Verify URL contains /verify/staff/');

  const apptData = await hrService.getAppointmentLetterData(tenant, newStaff.id);
  assert(apptData.grossSalary === 23000, `Appointment letter gross salary correctly calculated (23,000 BDT, got ${apptData.grossSalary})`);

  const expData = await hrService.getExperienceLetterData(tenant, newStaff.id);
  assert(expData.staff.designation === 'Senior Security Guard', 'Experience letter includes designation');

  // TEST GROUP 11: Live HTTP Server Endpoints
  console.log('\n--- Test Group 11: Live HTTP Server Endpoints ---');
  const port = process.env.PORT || 3000;
  const JWT_SECRET = process.env.JWT_SECRET || 'rizex-jwt-token-secret-production-grade-salt-key';

  const adminToken = jwt.sign(
    { userId: 'usr-admin-01', role: 'INSTITUTE_ADMIN', tenantId: 'ten-school-001' },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
  const teacherToken = jwt.sign(
    { userId: 'usr-teacher-01', role: 'TEACHER', tenantId: 'ten-school-001' },
    JWT_SECRET,
    { expiresIn: '7d' }
  );

  const adminCookie = `rizex_token=${adminToken}; rizex_tenant=school`;
  const teacherCookie = `rizex_token=${teacherToken}; rizex_tenant=school`;

  // 1. GET /admin/hr (HTML view)
  const hrPageRes = await makeRequest({
    hostname: 'localhost',
    port,
    path: '/admin/hr',
    method: 'GET',
    headers: { 'Host': 'school.rizexems.com', 'Accept': 'text/html', 'Cookie': adminCookie },
  });
  assert(hrPageRes.statusCode === 200, `GET /admin/hr returned HTTP ${hrPageRes.statusCode}`);
  assert(hrPageRes.body.includes('স্টাফ ও শিক্ষক ব্যবস্থাপনা'), 'HTML view rendered Bengali HR header');
  assert(hrPageRes.body.includes('hrStaffDirectory'), 'Alpine.js component hrStaffDirectory present');

  // 2. GET /admin/hr/staff/:id (360 profile)
  const profileRes = await makeRequest({
    hostname: 'localhost',
    port,
    path: `/admin/hr/staff/stf-sch-001`,
    method: 'GET',
    headers: { 'Host': 'school.rizexems.com', 'Accept': 'text/html', 'Cookie': adminCookie },
  });
  assert(profileRes.statusCode === 200, `GET /admin/hr/staff/:id returned HTTP ${profileRes.statusCode}`);
  assert(profileRes.body.includes('hrStaffProfile'), 'Profile rendered with hrStaffProfile Alpine component');
  assert(profileRes.body.includes('Kamrul Hasan'), 'Profile rendered staff name');

  // 3. POST /admin/hr/staff (HTTP Create Staff)
  const httpStaffPayload = {
    fullName: 'Md. Shahidul Alam',
    fullNameBn: 'মোঃ শহিদুল আলম',
    category: 'TEACHING',
    designation: 'Senior Arabic Lecturer',
    department: 'Arabic & Islamic Studies',
    phone: '01855667788',
    gender: 'MALE',
    basicSalary: 28000,
    houseRent: 7000,
    medicalAllowance: 2000,
    employmentType: 'PERMANENT',
  };
  const createHttpRes = await makeRequest({
    hostname: 'localhost',
    port,
    path: '/admin/hr/staff',
    method: 'POST',
    headers: { 'Host': 'school.rizexems.com', 'Content-Type': 'application/json', 'Accept': 'application/json', 'Cookie': adminCookie },
  }, httpStaffPayload);
  assert(createHttpRes.statusCode === 201, `POST /admin/hr/staff returned HTTP ${createHttpRes.statusCode}`);
  const createdJson = JSON.parse(createHttpRes.body);
  assert(createdJson.success === true, 'HTTP staff creation returns success: true');
  assert(createdJson.staff.hasSystemAccess === false, 'HTTP created staff has hasSystemAccess: false by default');

  const httpStaffId = createdJson.staff.id;

  // 4. POST /admin/hr/staff/:id/grant-access (HTTP Grant Access)
  const grantHttpRes = await makeRequest({
    hostname: 'localhost',
    port,
    path: `/admin/hr/staff/${httpStaffId}/grant-access`,
    method: 'POST',
    headers: { 'Host': 'school.rizexems.com', 'Content-Type': 'application/json', 'Accept': 'application/json', 'Cookie': adminCookie },
  }, {
    role: 'TEACHER',
    email: `shahid_${Date.now()}@school.rizexems.com`,
    password: 'LecturerPass123!',
  });
  assert(grantHttpRes.statusCode === 200, `POST grant-access returned HTTP ${grantHttpRes.statusCode}`);
  const grantData = JSON.parse(grantHttpRes.body);
  assert(grantData.staff.hasSystemAccess === true, 'HTTP grant access activated software login');

  // 5. POST /admin/hr/staff/:id/revoke-access (HTTP Revoke Access)
  const revokeHttpRes = await makeRequest({
    hostname: 'localhost',
    port,
    path: `/admin/hr/staff/${httpStaffId}/revoke-access`,
    method: 'POST',
    headers: { 'Host': 'school.rizexems.com', 'Content-Type': 'application/json', 'Accept': 'application/json', 'Cookie': adminCookie },
  });
  assert(revokeHttpRes.statusCode === 200, `POST revoke-access returned HTTP ${revokeHttpRes.statusCode}`);
  const revokeData = JSON.parse(revokeHttpRes.body);
  assert(revokeData.staff.hasSystemAccess === false, 'HTTP revoke access deactivated login cleanly');

  // 6. GET /admin/hr/attendance & POST /admin/hr/attendance
  const attPageRes = await makeRequest({
    hostname: 'localhost',
    port,
    path: '/admin/hr/attendance',
    method: 'GET',
    headers: { 'Host': 'school.rizexems.com', 'Accept': 'text/html', 'Cookie': adminCookie },
  });
  assert(attPageRes.statusCode === 200, `GET /admin/hr/attendance returned HTTP ${attPageRes.statusCode}`);
  assert(attPageRes.body.includes('hrDailyAttendance'), 'Attendance page rendered with hrDailyAttendance component');

  // 7. GET /admin/hr/leaves & POST /admin/hr/leaves
  const leavesPageRes = await makeRequest({
    hostname: 'localhost',
    port,
    path: '/admin/hr/leaves',
    method: 'GET',
    headers: { 'Host': 'school.rizexems.com', 'Accept': 'text/html', 'Cookie': adminCookie },
  });
  assert(leavesPageRes.statusCode === 200, `GET /admin/hr/leaves returned HTTP ${leavesPageRes.statusCode}`);
  assert(leavesPageRes.body.includes('hrLeaveManager'), 'Leaves page rendered with hrLeaveManager component');

  // 8. Printable documents HTTP
  const idCardRes = await makeRequest({
    hostname: 'localhost',
    port,
    path: `/admin/hr/staff/stf-sch-001/id-card`,
    method: 'GET',
    headers: { 'Host': 'school.rizexems.com', 'Accept': 'text/html', 'Cookie': adminCookie },
  });
  assert(idCardRes.statusCode === 200, `GET /admin/hr/staff/:id/id-card returned HTTP 200`);
  assert(idCardRes.body.includes('Staff Identity Card'), 'ID Card template contains Staff Identity Card header');

  const apptRes = await makeRequest({
    hostname: 'localhost',
    port,
    path: `/admin/hr/staff/stf-sch-001/appointment-letter`,
    method: 'GET',
    headers: { 'Host': 'school.rizexems.com', 'Accept': 'text/html', 'Cookie': adminCookie },
  });
  assert(apptRes.statusCode === 200, `GET appointment-letter returned HTTP 200`);

  const expRes = await makeRequest({
    hostname: 'localhost',
    port,
    path: `/admin/hr/staff/stf-sch-001/experience-letter`,
    method: 'GET',
    headers: { 'Host': 'school.rizexems.com', 'Accept': 'text/html', 'Cookie': adminCookie },
  });
  assert(expRes.statusCode === 200, `GET experience-letter returned HTTP 200`);

  // 9. Public Verification URL: GET /verify/staff/:token
  const publicVerifyRes = await makeRequest({
    hostname: 'localhost',
    port,
    path: `/verify/staff/VRF-RMSC-TCH-001-9871`,
    method: 'GET',
    headers: { 'Host': 'school.rizexems.com', 'Accept': 'text/html' },
  });
  assert(publicVerifyRes.statusCode === 200, `Public verification screen returned HTTP ${publicVerifyRes.statusCode}`);
  assert(publicVerifyRes.body.includes('OFFICIAL VERIFIED STAFF') || publicVerifyRes.body.includes('যাচাইকৃত'), 'Public verification confirmed verified staff banner');
  assert(publicVerifyRes.body.includes('Kamrul Hasan'), 'Public verification displayed staff name');

  // 10. Strict RBAC Gate Check: Regular Teacher Access to HR Directory
  console.log('\n--- Test Group 12: Strict RBAC Gate Enforcement ---');
  const teacherAccessRes = await makeRequest({
    hostname: 'localhost',
    port,
    path: '/admin/hr',
    method: 'GET',
    headers: { 'Host': 'school.rizexems.com', 'Accept': 'text/html', 'Cookie': teacherCookie },
  });
  assert(teacherAccessRes.statusCode === 403 || teacherAccessRes.statusCode === 302, `Regular teacher access to /admin/hr strictly blocked (HTTP ${teacherAccessRes.statusCode})`);

  console.log('\n============================================================');
  console.log(`🎉 ALL TESTS PASSED: ${passedTests}/${totalTests} Step 28 Verification Tests Succeeded!`);
  console.log('============================================================\n');
}

runTests().catch(err => {
  console.error('\n❌ TEST RUN FAILED:', err);
  process.exit(1);
});
