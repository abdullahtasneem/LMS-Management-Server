/**
 * Verification Test Suite for Step 21:
 * Institute Staff & Sub-Admin User Management Module
 * Tests:
 * 1. Constant & Role Registrations (CO_ADMIN, OFFICE_STAFF)
 * 2. Default Permissions & Granular User-Level Overrides
 * 3. User Repository Staff Queries, Creation, Mutation & Status Toggle
 * 4. Strict Anti-Escalation Guards (SUPER_ADMIN creation prevention, Co-Admin limits)
 * 5. HTTP Endpoints (/admin/staff-users, /admin/staff-users/json, toggle-status, delete)
 * 6. Tenant Boundary Isolation & View Rendering
 */

const http = require('http');
const { USER_ROLES } = require('./src/config/constants');
const { ROLES, getRoleDashboardUrl } = require('./src/middlewares/rbac.middleware');
const permissionRepository = require('./src/repositories/permission.repository');
const permissionService = require('./src/services/permission.service');
const userRepository = require('./src/repositories/user.repository');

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
  console.log('🚀 Starting Step 21 Verification: Institute Staff User Management');
  console.log('============================================================\n');

  // TEST 1: Role constants
  console.log('--- Test Group 1: Role Constants & Redirection ---');
  assert(USER_ROLES.CO_ADMIN === 'CO_ADMIN', 'USER_ROLES contains CO_ADMIN');
  assert(USER_ROLES.OFFICE_STAFF === 'OFFICE_STAFF', 'USER_ROLES contains OFFICE_STAFF');
  assert(ROLES.CO_ADMIN === 'CO_ADMIN', 'rbac ROLES contains CO_ADMIN');
  assert(ROLES.OFFICE_STAFF === 'OFFICE_STAFF', 'rbac ROLES contains OFFICE_STAFF');
  assert(getRoleDashboardUrl({ role: 'CO_ADMIN' }) === '/admin', 'CO_ADMIN redirects to /admin dashboard');
  assert(getRoleDashboardUrl({ role: 'OFFICE_STAFF' }) === '/admin', 'OFFICE_STAFF redirects to /admin dashboard');

  // TEST 2: Role default permissions
  console.log('\n--- Test Group 2: Role Default Permissions ---');
  const coAdminDefaults = permissionRepository.getDefaults('CO_ADMIN');
  assert(coAdminDefaults['students.view'] === true, 'CO_ADMIN has students.view by default');
  assert(coAdminDefaults['fees.collect'] === true, 'CO_ADMIN has fees.collect by default');
  assert(coAdminDefaults['settings.manage'] === true, 'CO_ADMIN has settings.manage by default');

  const officeStaffDefaults = permissionRepository.getDefaults('OFFICE_STAFF');
  assert(officeStaffDefaults['students.create'] === true, 'OFFICE_STAFF has students.create (Admissions) by default');
  assert(officeStaffDefaults['fees.collect'] === true, 'OFFICE_STAFF has fees.collect by default');
  assert(officeStaffDefaults['payroll.view'] === false, 'OFFICE_STAFF strictly lacks payroll.view by default');
  assert(officeStaffDefaults['settings.manage'] === false, 'OFFICE_STAFF strictly lacks settings.manage by default');

  // TEST 3: User repository staff listing
  console.log('\n--- Test Group 3: Staff Queries & Seed Accounts ---');
  const staffList = await userRepository.listStaffByTenant('ten-school-001');
  assert(Array.isArray(staffList), 'listStaffByTenant returns an array');
  assert(staffList.length >= 4, `Staff list contains at least 4 staff accounts (found: ${staffList.length})`);

  const coadminUser = staffList.find((u) => u.role === 'CO_ADMIN');
  assert(Boolean(coadminUser), 'Seed user coadmin exists in school tenant');
  assert(coadminUser.username === 'coadmin', 'Co-Admin username is "coadmin"');

  const operatorUser = staffList.find((u) => u.role === 'OFFICE_STAFF');
  assert(Boolean(operatorUser), 'Seed user operator exists in school tenant');
  assert(operatorUser.designation.includes('Computer Operator'), 'Operator designation set properly');

  // TEST 4: Anti-Escalation Security Checks
  console.log('\n--- Test Group 4: Anti-Escalation Security Enforcement ---');
  let escalationBlocked = false;
  try {
    await userRepository.createStaffMember('ten-school-001', {
      fullName: 'Hacker User',
      role: 'SUPER_ADMIN',
      email: 'hacker@rizex.io',
    });
  } catch (err) {
    escalationBlocked = true;
    assert(err.message.includes('SUPER_ADMIN'), 'Strictly prevents creating SUPER_ADMIN account');
  }
  assert(escalationBlocked, 'Escalation to SUPER_ADMIN was rejected');

  let coadminSubCreationBlocked = false;
  try {
    await userRepository.createStaffMember('ten-school-001', {
      fullName: 'Second Sub Admin',
      role: 'CO_ADMIN',
      email: 'sub2@school.com',
    }, 'CO_ADMIN');
  } catch (err) {
    coadminSubCreationBlocked = true;
    assert(err.message.includes('সাব-অ্যাডমিন'), 'Strictly prevents CO_ADMIN from creating another CO_ADMIN');
  }
  assert(coadminSubCreationBlocked, 'Co-Admin creation by Co-Admin was rejected');

  // TEST 5: Creating and customizing staff user with granular custom permissions
  console.log('\n--- Test Group 5: Staff Creation with Granular Custom Permissions ---');
  const testStaffEmail = `clerk_${Date.now()}@school.rizexems.com`;
  const createdClerk = await userRepository.createStaffMember('ten-school-001', {
    fullName: 'Jahirul Islam',
    fullNameBn: 'জহিরুল ইসলাম',
    designation: 'Fee Collection Clerk',
    gender: 'MALE',
    email: testStaffEmail,
    phone: '01899999999',
    role: 'OFFICE_STAFF',
    password: 'clerk_password_123',
    status: 'ACTIVE',
    customPermissions: {
      'fees.collect': true,
      'fees.view': true,
      'students.view': true,
      'students.create': false, // Explicitly denied for this specific clerk!
      'payroll.view': false,
    },
  });

  assert(createdClerk.id.startsWith('usr-'), 'Clerk created with valid ID prefix');
  assert(createdClerk.fullName === 'Jahirul Islam', 'Clerk full name stored');
  assert(createdClerk.customPermissions['students.create'] === false, 'Clerk has explicit custom permission override');

  // TEST 6: User-level permission evaluation
  console.log('\n--- Test Group 6: Granular User-Level Permission Gate ---');
  const canCollectFees = await permissionService.can('ten-school-001', createdClerk, 'fees.collect');
  assert(canCollectFees === true, 'Clerk can collect fees (permission: fees.collect)');

  const canCreateStudents = await permissionService.can('ten-school-001', createdClerk, 'students.create');
  assert(canCreateStudents === false, 'Clerk cannot admit students due to user-level override (students.create = false)');

  const canViewPayroll = await permissionService.can('ten-school-001', createdClerk, 'payroll.view');
  assert(canViewPayroll === false, 'Clerk cannot view payroll (payroll.view = false)');

  const syncCanCollect = permissionService.canSync('ten-school-001', createdClerk, 'fees.collect');
  assert(syncCanCollect === true, 'canSync reflects user-level custom permission (fees.collect)');

  const syncCanCreate = permissionService.canSync('ten-school-001', createdClerk, 'students.create');
  assert(syncCanCreate === false, 'canSync honors user-level override denial (students.create)');

  // TEST 7: Status Toggling & Inactive Account Check
  console.log('\n--- Test Group 7: Status Toggling & Account Inactivation ---');
  const toggledUser = await userRepository.toggleStaffStatus(createdClerk.id, 'ten-school-001');
  assert(toggledUser.status === 'INACTIVE', 'User status successfully toggled to INACTIVE');

  // Reactivate
  const reactivatedUser = await userRepository.toggleStaffStatus(createdClerk.id, 'ten-school-001');
  assert(reactivatedUser.status === 'ACTIVE', 'User status successfully reactivated to ACTIVE');

  // TEST 8: Live HTTP Server Endpoints
  console.log('\n--- Test Group 8: HTTP Endpoints (/admin/staff-users) ---');
  const port = process.env.PORT || 3000;
  const jwt = require('jsonwebtoken');
  const JWT_SECRET = process.env.JWT_SECRET || 'rizex-jwt-token-secret-production-grade-salt-key';

  const adminToken = jwt.sign(
    {
      userId: 'usr-admin-01',
      role: 'INSTITUTE_ADMIN',
      tenantId: 'ten-school-001',
    },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
  const authCookie = `rizex_token=${adminToken}; rizex_tenant=school`;

  // GET /admin/staff-users
  const pageRes = await makeRequest({
    hostname: 'localhost',
    port,
    path: '/admin/staff-users',
    method: 'GET',
    headers: {
      'Host': 'school.rizexems.com',
      'Accept': 'text/html',
      'Cookie': authCookie,
    },
  });
  assert(pageRes.statusCode === 200, `GET /admin/staff-users returned HTTP ${pageRes.statusCode}`);
  assert(pageRes.body.includes('অফিস স্টাফ ও সাব-অ্যাডমিন ব্যবস্থাপনা'), 'HTML view rendered Bengali header');
  assert(pageRes.body.includes('staffModal'), 'Native <dialog id="staffModal"> present in HTML');
  assert(pageRes.body.includes('staffUserManager'), 'Alpine.js component data binding present');

  // GET /admin/staff-users/json
  const jsonRes = await makeRequest({
    hostname: 'localhost',
    port,
    path: '/admin/staff-users/json',
    method: 'GET',
    headers: {
      'Host': 'school.rizexems.com',
      'Accept': 'application/json',
      'Cookie': authCookie,
    },
  });
  assert(jsonRes.statusCode === 200, `GET /admin/staff-users/json returned HTTP ${jsonRes.statusCode}`);
  const jsonData = JSON.parse(jsonRes.body);
  assert(jsonData.success === true, 'JSON response has success: true');
  assert(Array.isArray(jsonData.data), 'JSON response data is an array of staff');

  // POST /admin/staff-users (HTTP Create API)
  const apiStaffPayload = {
    fullName: 'Kamrul Hasan',
    designation: 'Assistant Accountant',
    role: 'ACCOUNTANT',
    email: `kamrul_${Date.now()}@school.rizexems.com`,
    phone: '01755555555',
    password: 'securePass123',
    gender: 'MALE',
    status: 'ACTIVE',
    customPermissions: {
      'fees.collect': true,
      'accounts.view': true,
      'payroll.view': false,
    },
  };

  const createRes = await makeRequest({
    hostname: 'localhost',
    port,
    path: '/admin/staff-users',
    method: 'POST',
    headers: {
      'Host': 'school.rizexems.com',
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      'Cookie': authCookie,
    },
  }, apiStaffPayload);

  assert(createRes.statusCode === 201, `POST /admin/staff-users created user (HTTP ${createRes.statusCode})`);
  const createData = JSON.parse(createRes.body);
  assert(createData.success === true, 'Create response has success: true');
  assert(createData.user.fullName === 'Kamrul Hasan', 'Created staff has matching full name');
  const createdId = createData.user.id;

  // Anti-escalation via HTTP
  const hackerPayload = {
    fullName: 'Infiltrator',
    role: 'SUPER_ADMIN',
    email: 'hacker@rizex.com',
  };
  const hackerRes = await makeRequest({
    hostname: 'localhost',
    port,
    path: '/admin/staff-users',
    method: 'POST',
    headers: {
      'Host': 'school.rizexems.com',
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      'Cookie': authCookie,
    },
  }, hackerPayload);
  assert(hackerRes.statusCode === 400 || hackerRes.statusCode === 403, `HTTP Anti-escalation blocked SUPER_ADMIN with HTTP ${hackerRes.statusCode}`);

  // POST /admin/staff-users/:id/toggle-status
  const toggleRes = await makeRequest({
    hostname: 'localhost',
    port,
    path: `/admin/staff-users/${createdId}/toggle-status`,
    method: 'POST',
    headers: {
      'Host': 'school.rizexems.com',
      'Accept': 'application/json',
      'Cookie': authCookie,
    },
  });
  assert(toggleRes.statusCode === 200, `Toggle status returned HTTP ${toggleRes.statusCode}`);
  const toggleData = JSON.parse(toggleRes.body);
  assert(toggleData.status === 'INACTIVE', 'Toggle API changed status to INACTIVE');

  // PUT /admin/staff-users/:id (Update details)
  const updateRes = await makeRequest({
    hostname: 'localhost',
    port,
    path: `/admin/staff-users/${createdId}`,
    method: 'PUT',
    headers: {
      'Host': 'school.rizexems.com',
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      'Cookie': authCookie,
    },
  }, {
    fullName: 'Kamrul Hasan (Promoted)',
    designation: 'Senior Accountant',
    customPermissions: { 'payroll.view': true },
  });
  assert(updateRes.statusCode === 200, `PUT /admin/staff-users/:id returned HTTP ${updateRes.statusCode}`);
  const updateData = JSON.parse(updateRes.body);
  assert(updateData.user.fullName === 'Kamrul Hasan (Promoted)', 'User name updated via API');
  assert(updateData.user.customPermissions['payroll.view'] === true, 'User permissions updated via API');

  // DELETE /admin/staff-users/:id
  const deleteRes = await makeRequest({
    hostname: 'localhost',
    port,
    path: `/admin/staff-users/${createdId}`,
    method: 'DELETE',
    headers: {
      'Host': 'school.rizexems.com',
      'Accept': 'application/json',
      'Cookie': authCookie,
    },
  });
  assert(deleteRes.statusCode === 200, `DELETE /admin/staff-users/:id returned HTTP ${deleteRes.statusCode}`);

  // Clean up test clerk
  await userRepository.deleteStaffUser(createdClerk.id, 'ten-school-001');

  console.log('\n============================================================');
  console.log(`🎉 ALL ${passedTests}/${totalTests} TESTS PASSED SUCCESSFULLY!`);
  console.log('============================================================\n');
}

runTests().catch((err) => {
  console.error('\n❌ TEST RUN FAILED:', err);
  process.exit(1);
});
