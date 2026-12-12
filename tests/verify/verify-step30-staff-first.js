/**
 * Step 30 Verification Suite: Staff-First Single Source of Truth Architecture
 * Validates:
 * 1. Orphan-user-to-staff auto-sync migration & idempotency across all tenants
 * 2. Super Admin Tenant Provisioning simultaneously creates Primary INSTITUTE_ADMIN StaffMember
 * 3. Unified Staff Directory (/admin/hr/staff) with Role Badges, Filter Tabs & Manage Role & Access
 * 4. Removal of standalone orphan creation UI (/admin/staff-users redirects to HR directory)
 * 5. Immediate Session/JWT invalidation + login block message when hasSystemAccess = false
 * 6. Primary INSTITUTE_ADMIN self-revocation protection
 */

process.env.NODE_ENV = 'test';
process.env.DB_DISABLED = 'true';

const assert = require('assert');
const http = require('http');
const jwt = require('jsonwebtoken');

const userRepository = require('./src/repositories/user.repository');
const hrRepository = require('./src/repositories/hr.repository');
const tenantService = require('./src/services/tenant.service');
const staffSyncService = require('./src/services/staffSync.service');
const { ACCESS_REVOKED_MSG } = require('./src/middlewares/auth.middleware');

const JWT_SECRET = process.env.JWT_SECRET || 'rizex-jwt-token-secret-production-grade-salt-key';
const TEST_PORT = 3130;
let app;
let server;
let passed = 0;
let failed = 0;

async function itAsync(desc, fn) {
  try {
    await fn();
    console.log(`  ✅ PASS: ${desc}`);
    passed++;
  } catch (err) {
    console.error(`  ❌ FAIL: ${desc}:`, err.message);
    failed++;
  }
}

function makeRequest(method, path, body = null, headers = {}) {
  return new Promise((resolve, reject) => {
    const defaultHeaders = {
      Host: 'school.rizexems.com',
      Accept: 'application/json, text/html',
      ...headers,
    };
    let payload = body;
    if (body && typeof body === 'object') {
      defaultHeaders['Content-Type'] = 'application/json';
      payload = JSON.stringify(body);
    }

    const req = http.request(
      {
        hostname: '127.0.0.1',
        port: TEST_PORT,
        path,
        method,
        headers: defaultHeaders,
      },
      (res) => {
        let data = '';
        res.on('data', (chunk) => (data += chunk));
        res.on('end', () => {
          let json = null;
          try {
            json = JSON.parse(data);
          } catch (e) {
            // HTML response
          }
          resolve({ status: res.statusCode, headers: res.headers, body: data, json });
        });
      }
    );

    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

async function runTests() {
  console.log('\n====================================================================');
  console.log('🛡️ Starting Step 30 Verification: Staff-First Single Source of Truth');
  console.log('====================================================================\n');

  console.log('--- Group 1: Orphan-User-to-Staff Auto-Sync Migration ---');

  await itAsync('Should detect and auto-sync an artificial orphan CO_ADMIN user into StaffMember', async () => {
    const orphanEmail = `orphan_coadmin_${Date.now()}@school.rizexems.com`;
    const orphanUser = await userRepository.createUser({
      tenantId: 'ten-school-001',
      username: `orphan_${Date.now()}`,
      email: orphanEmail,
      phone: '01799001122',
      fullName: 'Orphan Sub Admin',
      role: 'CO_ADMIN',
      password: 'password123',
      status: 'ACTIVE',
    });

    // Ensure no StaffMember linked before sync
    assert.strictEqual(await hrRepository.findByUserId(orphanUser.id), null);

    const syncRes = await staffSyncService.syncAllOrphanInternalUsers();
    assert.ok(syncRes.syncedCount >= 1);
    assert.ok(syncRes.syncedUserIds.includes(orphanUser.id));

    const linkedStaff = await hrRepository.findByUserId(orphanUser.id);
    assert.ok(linkedStaff, 'Orphan user now has a linked StaffMember HR record');
    assert.strictEqual(linkedStaff.hasSystemAccess, true);
    assert.strictEqual(linkedStaff.role, 'CO_ADMIN');
  });

  await itAsync('Should be idempotent on subsequent sync runs (0 remaining orphans)', async () => {
    const secondRun = await staffSyncService.syncAllOrphanInternalUsers();
    assert.strictEqual(secondRun.syncedCount, 0);

    // Every internal user in ten-school-001 must now exist in StaffMember
    const schoolInternalUsers = userRepository
      .getAllUsers()
      .filter((u) => u.tenantId === 'ten-school-001' && staffSyncService.isInternalRole(u.role));

    for (const u of schoolInternalUsers) {
      const staff = await hrRepository.findByUserId(u.id);
      assert.ok(staff, `Internal user ${u.username} (${u.role}) missing StaffMember record`);
    }
  });

  console.log('\n--- Group 2: Super Admin Tenant Provisioning Atomic Staff Sync ---');

  await itAsync('Should create Tenant + Primary INSTITUTE_ADMIN User + StaffMember simultaneously', async () => {
    const sub = `modelacademy${Date.now().toString().slice(-4)}`;
    const { tenant, adminUser, adminStaff } = await tenantService.provisionTenant({
      name: 'Model High Academy',
      subdomain: sub,
      code: 'MHA',
      instituteType: 'SCHOOL',
      adminFullName: 'Dr. Ashraful Alam',
      adminEmail: `principal@${sub}.edu.bd`,
      adminPhone: '01711889900',
      adminPassword: 'SecurePassword123',
    });

    assert.ok(tenant.id);
    assert.strictEqual(adminUser.role, 'INSTITUTE_ADMIN');
    assert.ok(adminStaff, 'Primary admin StaffMember was created simultaneously');
    assert.strictEqual(adminStaff.tenantId, tenant.id);
    assert.strictEqual(adminStaff.category, 'NON_TEACHING');
    assert.strictEqual(adminStaff.designation, 'Principal / Institute Admin');
    assert.strictEqual(adminStaff.hasSystemAccess, true);
    assert.strictEqual(adminStaff.userId, adminUser.id);
  });

  console.log('\n--- Group 3: Unified Staff & Role UI + Live HTTP Revocation Guards ---');

  app = require('./server');
  await new Promise((resolve) => {
    server = app.listen(TEST_PORT, () => {
      console.log(`  🌐 Test server listening on http://127.0.0.1:${TEST_PORT}`);
      resolve();
    });
  });

  const adminUser = await userRepository.findById('usr-admin-01');
  const adminToken = jwt.sign(
    { userId: adminUser.id, role: adminUser.role, tenantId: adminUser.tenantId, tokenVersion: adminUser.tokenVersion || 0 },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
  const adminHeaders = {
    Authorization: `Bearer ${adminToken}`,
    Accept: 'application/json',
  };

  await itAsync('GET /admin/staff-users (Browser HTML) redirects to /admin/hr/staff?tab=ADMINS (no standalone orphan UI)', async () => {
    const res = await makeRequest('GET', '/admin/staff-users', null, {
      Accept: 'text/html',
      Cookie: `rizex_token=${adminToken}`,
    });
    assert.strictEqual(res.status, 302);
    assert.ok(res.headers.location.includes('/admin/hr/staff'));
  });

  await itAsync('GET /admin/hr/staff renders unified Role Badges, Filter Tabs & Manage Role & Access modal', async () => {
    const res = await makeRequest('GET', '/admin/hr/staff', null, {
      Accept: 'text/html',
      Cookie: `rizex_token=${adminToken}`,
    });
    assert.strictEqual(res.status, 200);
    assert.ok(res.body.includes('Manage Role & Access'));
    assert.ok(res.body.includes('অ্যাডমিন ও সাব-অ্যাডমিন'));
    assert.ok(res.body.includes('লগইন সক্রিয়'));
    assert.ok(res.body.includes('লগইন বন্ধ'));
    assert.ok(res.body.includes('No Login Access'));
  });

  let createdSubAdminStaff = null;

  await itAsync('Add New Staff with Enable Software Login Access Now creates StaffMember + Sub-Admin (CO_ADMIN) in sync', async () => {
    const res = await makeRequest(
      'POST',
      '/admin/hr/staff',
      {
        fullName: 'Tareq Aziz',
        fullNameBn: 'তারেক আজিজ',
        category: 'NON_TEACHING',
        designation: 'Assistant Head & Operator',
        phone: '01888112233',
        email: `tareq_${Date.now()}@school.rizexems.com`,
        basicSalary: 28000,
        grantLoginNow: true,
        role: 'CO_ADMIN',
        password: 'subadminPass123',
        customPermissions: { 'students.view': true, 'fees.collect': true },
      },
      adminHeaders
    );
    assert.strictEqual(res.status, 201);
    assert.strictEqual(res.json.success, true);
    assert.strictEqual(res.json.staff.hasSystemAccess, true);
    assert.strictEqual(res.json.staff.role, 'CO_ADMIN');
    assert.ok(res.json.staff.userId);
    createdSubAdminStaff = res.json.staff;
  });

  await itAsync('Primary INSTITUTE_ADMIN cannot accidentally revoke their own login access', async () => {
    const primaryAdminStaff = await hrRepository.findByUserId('usr-admin-01');
    assert.ok(primaryAdminStaff);

    const res = await makeRequest(
      'POST',
      `/admin/hr/staff/${primaryAdminStaff.id}/manage-access`,
      { hasSystemAccess: false },
      adminHeaders
    );
    assert.strictEqual(res.status, 400);
    assert.strictEqual(res.json.success, false);
    assert.ok(res.json.error.includes('নিজের') || res.json.error.includes('প্রাথমিক'));
  });

  let subAdminJwtBeforeRevoke = null;

  await itAsync('Newly created Sub-Admin can log in and access protected route when hasSystemAccess = true', async () => {
    const loginRes = await makeRequest('POST', '/login', {
      identifier: createdSubAdminStaff.email,
      password: 'subadminPass123',
    }, { Accept: 'application/json' });

    assert.strictEqual(loginRes.status, 200);
    assert.strictEqual(loginRes.json.success, true);
    assert.ok(loginRes.json.token);
    subAdminJwtBeforeRevoke = loginRes.json.token;

    const apiCheck = await makeRequest('GET', '/admin/hr/staff', null, {
      Authorization: `Bearer ${subAdminJwtBeforeRevoke}`,
      Accept: 'application/json',
    });
    assert.strictEqual(apiCheck.status, 200);
  });

  await itAsync('Turning OFF hasSystemAccess invalidates active JWT/session immediately & blocks new logins with clear message', async () => {
    const revokeRes = await makeRequest(
      'POST',
      `/admin/hr/staff/${createdSubAdminStaff.id}/manage-access`,
      { hasSystemAccess: false },
      adminHeaders
    );
    assert.strictEqual(revokeRes.status, 200);
    assert.strictEqual(revokeRes.json.staff.hasSystemAccess, false);

    // 1. Existing active JWT issued BEFORE revocation is immediately rejected!
    const staleJwtCheck = await makeRequest('GET', '/admin/hr/staff', null, {
      Authorization: `Bearer ${subAdminJwtBeforeRevoke}`,
      Accept: 'application/json',
    });
    assert.strictEqual(staleJwtCheck.status, 401);
    assert.strictEqual(staleJwtCheck.json.code, 'ACCESS_REVOKED');
    assert.strictEqual(staleJwtCheck.json.message, ACCESS_REVOKED_MSG);

    // 2. Fresh login attempt is strictly blocked with clear message
    const blockedLogin = await makeRequest('POST', '/login', {
      identifier: createdSubAdminStaff.email,
      password: 'subadminPass123',
    }, { Accept: 'application/json' });
    assert.strictEqual(blockedLogin.status, 403);
    assert.strictEqual(blockedLogin.json.code, 'ACCESS_REVOKED');
    assert.strictEqual(blockedLogin.json.message, ACCESS_REVOKED_MSG);

    // 3. HR / Payroll record remains 100% intact
    const hrStillExists = await hrRepository.findById('ten-school-001', createdSubAdminStaff.id);
    assert.ok(hrStillExists);
    assert.strictEqual(hrStillExists.basicSalary, 28000);
    assert.strictEqual(hrStillExists.hasSystemAccess, false);
  });

  await itAsync('Re-enabling hasSystemAccess allows login again seamlessly with updated role', async () => {
    const restoreRes = await makeRequest(
      'POST',
      `/admin/hr/staff/${createdSubAdminStaff.id}/manage-access`,
      {
        hasSystemAccess: true,
        role: 'ACCOUNTANT',
        email: createdSubAdminStaff.email,
      },
      adminHeaders
    );
    assert.strictEqual(restoreRes.status, 200);
    assert.strictEqual(restoreRes.json.staff.hasSystemAccess, true);
    assert.strictEqual(restoreRes.json.staff.role, 'ACCOUNTANT');

    const restoredLogin = await makeRequest('POST', '/login', {
      identifier: createdSubAdminStaff.email,
      password: 'subadminPass123',
    }, { Accept: 'application/json' });
    assert.strictEqual(restoredLogin.status, 200);
    assert.strictEqual(restoredLogin.json.success, true);
    assert.strictEqual(restoredLogin.json.user.role, 'ACCOUNTANT');
  });

  if (server) server.close();

  console.log('\n====================================================================');
  console.log(`📊 Step 30 Results: ${passed} Passed, ${failed} Failed`);
  console.log('====================================================================\n');

  if (failed > 0) process.exit(1);
}

runTests().catch((err) => {
  console.error('❌ FATAL ERROR:', err);
  if (server) server.close();
  process.exit(1);
});
