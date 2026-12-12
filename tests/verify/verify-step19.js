/**
 * Step 19 Verification Suite: Dynamic Role & Feature Access Control Matrix
 * Validates:
 * 1. Granular permission definitions, keys, and strict sensible defaults (Teacher strictly blocked from payroll/fees/accounts)
 * 2. Route guards enforcing HTTP 403 on unauthorized routes (/accounts/payroll, /settings/permissions)
 * 3. Level 2 Dynamic Role Permission Matrix UI & actions (GET, POST update, POST reset)
 * 4. Level 1 Super Admin Tenant Feature Package Gate (Disabling module overrides role privileges)
 * 5. Dynamic Sidebar visibility based on `can(permKey)` and `hasFeature(featureKey)`
 */

process.env.NODE_ENV = 'test';
process.env.DB_DISABLED = 'true';

const http = require('http');
const querystring = require('querystring');
const ejs = require('ejs');
const fs = require('fs');
const path = require('path');

const app = require('./server');
const permissionRepository = require('./src/repositories/permission.repository');
const permissionService = require('./src/services/permission.service');
const tenantRepository = require('./src/repositories/tenant.repository');

const TEST_PORT = 3119;
let server;

function request(method, path, body = null, headers = {}) {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: '127.0.0.1',
      port: TEST_PORT,
      path,
      method,
      headers: {
        Host: 'school.rizexems.com',
        Accept: 'text/html,application/xhtml+xml,application/json',
        ...headers,
      },
    };

    let payload = null;
    if (body) {
      if (typeof body === 'object') {
        if (headers['Content-Type']?.includes('application/x-www-form-urlencoded')) {
          payload = querystring.stringify(body);
        } else {
          options.headers['Content-Type'] = 'application/json';
          payload = JSON.stringify(body);
        }
      } else {
        payload = body;
      }
      options.headers['Content-Length'] = Buffer.byteLength(payload);
    }

    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => {
        data += chunk;
      });
      res.on('end', () => {
        let json = null;
        try {
          json = JSON.parse(data);
        } catch (_) {}
        resolve({
          status: res.statusCode,
          headers: res.headers,
          body: data,
          json,
        });
      });
    });

    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

function extractCookie(headers, cookieName = 'rizex_token') {
  const setCookie = headers['set-cookie'];
  if (!setCookie) return null;
  const cookies = Array.isArray(setCookie) ? setCookie : [setCookie];
  for (const c of cookies) {
    if (c.startsWith(cookieName + '=')) {
      return c.split(';')[0];
    }
  }
  return null;
}

const tests = [];
function test(name, fn) {
  tests.push({ name, fn });
}

let teacherCookie = null;
let adminCookie = null;
let superAdminCookie = null;

// ==========================================
// GROUP 1: REPOSITORY & SENSIBLE DEFAULTS
// ==========================================

test('1. Repository exposes functional permission modules and all keys', () => {
  const modules = permissionRepository.getModules();
  if (!Array.isArray(modules) || modules.length < 9) {
    throw new Error(`Expected at least 9 modules, got ${modules.length}`);
  }
  const keys = permissionRepository.getAllKeys();
  if (!keys.includes('payroll.view') || !keys.includes('payroll.manage')) {
    throw new Error('Missing payroll permission keys');
  }
  if (!keys.includes('fees.collect') || !keys.includes('fees.view')) {
    throw new Error('Missing fees permission keys');
  }
  if (!keys.includes('settings.manage') || !keys.includes('students.view')) {
    throw new Error('Missing settings or student keys');
  }
});

test('2. Teacher role has strict sensible defaults (payroll, fees, accounts, settings = false)', () => {
  const teacherDefaults = permissionRepository.getDefaults('TEACHER');

  // Forbidden
  if (teacherDefaults['payroll.view'] !== false) throw new Error('Teacher should not have payroll.view');
  if (teacherDefaults['payroll.manage'] !== false) throw new Error('Teacher should not have payroll.manage');
  if (teacherDefaults['fees.view'] !== false) throw new Error('Teacher should not have fees.view');
  if (teacherDefaults['fees.collect'] !== false) throw new Error('Teacher should not have fees.collect');
  if (teacherDefaults['accounts.view'] !== false) throw new Error('Teacher should not have accounts.view');
  if (teacherDefaults['settings.manage'] !== false) throw new Error('Teacher should not have settings.manage');

  // Allowed
  if (teacherDefaults['students.view'] !== true) throw new Error('Teacher should have students.view');
  if (teacherDefaults['attendance.mark'] !== true) throw new Error('Teacher should have attendance.mark');
  if (teacherDefaults['exams.marks_entry'] !== true) throw new Error('Teacher should have exams.marks_entry');
  if (teacherDefaults['lms.view'] !== true) throw new Error('Teacher should have lms.view');
});

test('3. Accountant role has financial privileges granted by default', () => {
  const acctDefaults = permissionRepository.getDefaults('ACCOUNTANT');
  if (acctDefaults['fees.collect'] !== true) throw new Error('Accountant should have fees.collect');
  if (acctDefaults['payroll.view'] !== true) throw new Error('Accountant should have payroll.view');
  if (acctDefaults['accounts.manage'] !== true) throw new Error('Accountant should have accounts.manage');
  if (acctDefaults['academic.manage'] !== false) throw new Error('Accountant should not have academic.manage');
});

// ==========================================
// GROUP 2: AUTHENTICATION SETUP
// ==========================================

test('4. Log in as TEACHER and obtain session cookie', async () => {
  const res = await request('POST', '/auth/login?tenant=school', {
    identifier: 'teacher',
    password: 'teacher123',
  });
  if (res.status !== 200) throw new Error(`Expected 200, got ${res.status}`);
  teacherCookie = extractCookie(res.headers);
  if (!teacherCookie) throw new Error('Failed to extract teacher cookie');
});

test('5. Log in as INSTITUTE_ADMIN and obtain session cookie', async () => {
  const res = await request('POST', '/auth/login?tenant=school', {
    identifier: 'admin',
    password: 'admin123',
  });
  if (res.status !== 200) throw new Error(`Expected 200, got ${res.status}`);
  adminCookie = extractCookie(res.headers);
  if (!adminCookie) throw new Error('Failed to extract admin cookie');
});

test('6. Log in as SUPER_ADMIN and obtain session cookie', async () => {
  const res = await request('POST', '/auth/login', {
    identifier: 'superadmin',
    password: 'admin123',
  });
  if (res.status !== 200) throw new Error(`Expected 200, got ${res.status}`);
  superAdminCookie = extractCookie(res.headers);
  if (!superAdminCookie) throw new Error('Failed to extract superadmin cookie');
});

// ==========================================
// GROUP 3: ROUTE GUARDS & 403 ENFORCEMENT
// ==========================================

test('7. Teacher attempting GET /accounts/payroll is BLOCKED with HTTP 403', async () => {
  const res = await request('GET', '/accounts/payroll', null, {
    Cookie: teacherCookie,
  });
  if (res.status !== 403) throw new Error(`Expected status 403, got ${res.status}`);
  if (!res.body.includes('403') && !res.body.includes('প্রবেশাধিকার সংরক্ষিত')) {
    throw new Error('Expected 403 error page');
  }
});

test('8. Teacher attempting POST /accounts/payroll/generate receives 403 Forbidden', async () => {
  const res = await request('POST', '/accounts/payroll/generate', {}, {
    Cookie: teacherCookie,
    Accept: 'application/json',
  });
  if (res.status !== 403) throw new Error(`Expected 403, got ${res.status}`);
  if (res.json && res.json.code !== 'FORBIDDEN') {
    throw new Error(`Expected FORBIDDEN code, got: ${JSON.stringify(res.json)}`);
  }
});

test('9. Teacher attempting GET /settings/permissions receives 403 Forbidden', async () => {
  const res = await request('GET', '/settings/permissions', null, {
    Cookie: teacherCookie,
  });
  if (res.status !== 403) throw new Error(`Expected 403, got ${res.status}`);
});

test('10. Teacher can successfully access allowed routes (GET /attendance, GET /lms)', async () => {
  const resAtt = await request('GET', '/attendance', null, { Cookie: teacherCookie });
  if (resAtt.status !== 200) throw new Error(`Expected 200 on /attendance, got ${resAtt.status}`);

  const resLms = await request('GET', '/lms', null, { Cookie: teacherCookie });
  if (resLms.status !== 200) throw new Error(`Expected 200 on /lms, got ${resLms.status}`);
});

// ==========================================
// GROUP 4: DYNAMIC ROLE PERMISSION MATRIX
// ==========================================

test('11. Institute Admin can view GET /settings/permissions (HTTP 200)', async () => {
  const res = await request('GET', '/settings/permissions', null, {
    Cookie: adminCookie,
  });
  if (res.status !== 200) throw new Error(`Expected 200, got ${res.status}`);
  if (!res.body.includes('ডাইনামিক রোল ও ফিচার পারমিশন মেট্রিক্স')) {
    throw new Error('Missing title in permission matrix view');
  }
});

test('12. Institute Admin grants payroll.view to TEACHER; Teacher now accesses /accounts/payroll (HTTP 200)', async () => {
  // 1. Fetch current matrix
  const matrixData = await permissionService.getMatrixData('ten-school-001');
  const updatedMatrix = { ...matrixData.matrix };
  updatedMatrix.TEACHER = {
    ...(updatedMatrix.TEACHER || {}),
    'payroll.view': true,
  };

  // 2. Submit batch update as Admin
  const resUpdate = await request('POST', '/settings/permissions', { permissions: updatedMatrix }, {
    Cookie: adminCookie,
    Accept: 'application/json',
  });
  if (resUpdate.status !== 200) throw new Error(`Expected 200 on update, got ${resUpdate.status}`);

  // 3. Teacher accesses /accounts/payroll now
  const resPayroll = await request('GET', '/accounts/payroll', null, {
    Cookie: teacherCookie,
  });
  if (resPayroll.status !== 200) {
    throw new Error(`Expected 200 after granting permission, got ${resPayroll.status}`);
  }
  if (!resPayroll.body.includes('বেতন') && !resPayroll.body.includes('Payroll')) {
    throw new Error('Expected payroll view content');
  }
});

test('13. Institute Admin resets permissions to defaults; Teacher is blocked again (HTTP 403)', async () => {
  const resReset = await request('POST', '/settings/permissions/reset', {}, {
    Cookie: adminCookie,
    Accept: 'application/json',
  });
  if (resReset.status !== 200) throw new Error(`Expected 200 on reset, got ${resReset.status}`);

  const resPayroll = await request('GET', '/accounts/payroll', null, {
    Cookie: teacherCookie,
  });
  if (resPayroll.status !== 403) {
    throw new Error(`Expected 403 after reset, got ${resPayroll.status}`);
  }
});

// ==========================================
// GROUP 5: LEVEL 1 SUPER ADMIN TENANT FEATURE GATE
// ==========================================

test('14. Super Admin disables MODULE_STAFF_PAYROLL on tenant; Admin is blocked from /accounts/payroll', async () => {
  // 1. Disable module via Super Admin API
  const resFeature = await request('POST', '/super-admin/tenants/ten-school-001/features', {
    features: { MODULE_STAFF_PAYROLL: false },
  }, {
    Cookie: superAdminCookie,
    Accept: 'application/json',
  });
  if (resFeature.status !== 200) throw new Error(`Expected 200 on feature toggle, got ${resFeature.status}`);

  // 2. Institute Admin tries accessing /accounts/payroll -> Must be BLOCKED with 403
  const resAdminPayroll = await request('GET', '/accounts/payroll', null, {
    Cookie: adminCookie,
  });
  if (resAdminPayroll.status !== 403) {
    throw new Error(`Expected 403 when module is disabled at tenant level, got ${resAdminPayroll.status}`);
  }

  // 3. Re-enable MODULE_STAFF_PAYROLL via Super Admin API
  const resRestore = await request('POST', '/super-admin/tenants/ten-school-001/features', {
    features: { MODULE_STAFF_PAYROLL: true },
  }, {
    Cookie: superAdminCookie,
    Accept: 'application/json',
  });
  if (resRestore.status !== 200) throw new Error(`Expected 200 on restore, got ${resRestore.status}`);

  // 4. Admin accesses /accounts/payroll -> Restored to 200 OK
  const resRestoredPayroll = await request('GET', '/accounts/payroll', null, {
    Cookie: adminCookie,
  });
  if (resRestoredPayroll.status !== 200) {
    throw new Error(`Expected 200 after re-enabling module, got ${resRestoredPayroll.status}`);
  }
});

// ==========================================
// GROUP 6: DYNAMIC SIDEBAR VISIBILITY
// ==========================================

test('15. Sidebar hides /accounts/payroll for Teacher and shows it for Institute Admin', async () => {
  const sidebarPath = path.join(__dirname, 'src/views/partials/sidebar.ejs');
  const sidebarTpl = fs.readFileSync(sidebarPath, 'utf8');

  // Teacher context
  const tenant = await tenantRepository.findById('ten-school-001');
  const teacherUser = { role: 'TEACHER', fullName: 'Nazmul Teacher' };
  const teacherHtml = ejs.render(sidebarTpl, {
    tenant,
    locale: 'bn',
    currentUser: teacherUser,
    __: (k) => k,
    can: (key) => permissionService.canSync(tenant, 'TEACHER', key, tenant.plan?.features || {}),
    hasFeature: (feat) => Boolean(tenant.plan?.features?.[feat] ?? true),
  });

  if (teacherHtml.includes('/accounts/payroll')) {
    throw new Error('Sidebar should NOT contain /accounts/payroll link for Teacher');
  }
  if (teacherHtml.includes('/settings/permissions')) {
    throw new Error('Sidebar should NOT contain /settings/permissions link for Teacher');
  }

  // Admin context
  const adminUser = { role: 'INSTITUTE_ADMIN', fullName: 'School Admin' };
  const adminHtml = ejs.render(sidebarTpl, {
    tenant,
    locale: 'bn',
    currentUser: adminUser,
    __: (k) => k,
    can: (key) => permissionService.canSync(tenant, 'INSTITUTE_ADMIN', key, tenant.plan?.features || {}),
    hasFeature: (feat) => Boolean(tenant.plan?.features?.[feat] ?? true),
  });

  if (!adminHtml.includes('/accounts/payroll')) {
    throw new Error('Sidebar SHOULD contain /accounts/payroll link for Institute Admin');
  }
  if (!adminHtml.includes('/settings/permissions')) {
    throw new Error('Sidebar SHOULD contain /settings/permissions link for Institute Admin');
  }
});

// ==========================================
// RUNNER
// ==========================================

async function run() {
  console.log(`\n🚀 Starting Step 19 Automated Verification Suite on Port ${TEST_PORT}...\n`);

  server = app.listen(TEST_PORT);

  await new Promise((r) => setTimeout(r, 500));

  let passCount = 0;
  let failCount = 0;

  for (const t of tests) {
    try {
      await t.fn();
      console.log(`  ✅ ${t.name}`);
      passCount++;
    } catch (err) {
      console.error(`  ❌ ${t.name}`);
      console.error(`     Error: ${err.message}`);
      failCount++;
    }
  }

  server.close();

  console.log(`\n=======================================================`);
  console.log(`  Tests Passed: ${passCount} / ${tests.length}`);
  console.log(`  Tests Failed: ${failCount}`);
  console.log(`=======================================================\n`);

  if (failCount > 0) {
    process.exit(1);
  } else {
    process.exit(0);
  }
}

run().catch((err) => {
  console.error('Fatal Test Runner Error:', err);
  if (server) server.close();
  process.exit(1);
});
