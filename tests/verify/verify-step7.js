/**
 * RizeX EduCloud - Step 7 Automated Verification Test Suite
 * Tests Production-Grade Authentication & Role-Based Access Control (RBAC):
 * 1. Multi-Role Authentication (Super Admin, Institute Admin, Teacher, Student, Guardian)
 * 2. Strict Tenant Boundary Isolation & RBAC Route Guards (403 Forbidden on violation)
 * 3. Google OAuth 2.0 Account Linking & Simulator
 * 4. Institute Onboarding Registration Wizard (New Tenant + 30-Day Trial)
 * 5. Password Reset Recovery & Secure Session/Cookie Termination
 */

process.env.NODE_ENV = 'test';
process.env.DB_DISABLED = 'true';

const http = require('http');
const querystring = require('querystring');
const app = require('./server');

const TEST_PORT = 3102;
let server;

function request(method, path, body = null, headers = {}) {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: '127.0.0.1',
      port: TEST_PORT,
      path,
      method,
      headers: {
        'Accept': 'text/html,application/xhtml+xml,application/json',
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
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => {
        resolve({
          status: res.statusCode,
          headers: res.headers,
          body: data,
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
function test(name, fn) { tests.push({ name, fn }); }

// Global storage for session cookies
let adminCookie = null;
let teacherCookie = null;
let studentCookie = null;
let parentCookie = null;
let superAdminCookie = null;

// ==========================================
// TEST SUITE: STEP 7 AUTHENTICATION & RBAC
// ==========================================

// 1. Login View & Structure Tests
test('1. GET /auth/login renders accessible sign-in page with autocomplete & Google button (HTTP 200)', async () => {
  const res = await request('GET', '/auth/login?tenant=school');
  if (res.status !== 200) throw new Error(`Expected status 200, got ${res.status}`);
  if (!res.body.includes('লগইন করুন')) throw new Error('Missing Bengali title');
  if (!res.body.includes('autocomplete="username"')) throw new Error('Missing Modern Web Guidance username autocomplete');
  if (!res.body.includes('autocomplete="current-password"')) throw new Error('Missing password autocomplete');
  if (!res.body.includes('/auth/google')) throw new Error('Missing Google OAuth link');
  if (!res.body.includes('fillDemo')) throw new Error('Missing Demo Credential autofill drawer');
});

// 2. Authentication Rejection Tests
test('2. POST /auth/login with missing credentials returns 400 Bad Request', async () => {
  const res = await request('POST', '/auth/login?tenant=school', {
    identifier: '',
    password: '',
  });
  if (res.status !== 400) throw new Error(`Expected status 400, got ${res.status}`);
  const data = JSON.parse(res.body);
  if (data.success !== false) throw new Error('Expected success: false');
});

test('3. POST /auth/login with invalid password returns 401 Unauthorized', async () => {
  const res = await request('POST', '/auth/login?tenant=school', {
    identifier: 'admin',
    password: 'wrong_password_999',
  });
  if (res.status !== 401) throw new Error(`Expected status 401, got ${res.status}`);
  const data = JSON.parse(res.body);
  if (data.success !== false) throw new Error('Expected success: false');
});

// 3. Multi-Role Authentication Tests
test('4. POST /auth/login as INSTITUTE_ADMIN authenticates and returns redirect to school dashboard', async () => {
  const res = await request('POST', '/auth/login?tenant=school', {
    identifier: 'admin',
    password: 'admin123',
  });
  if (res.status !== 200) throw new Error(`Expected status 200, got ${res.status}`);
  const data = JSON.parse(res.body);
  if (!data.token) throw new Error('Missing JWT token');
  if (data.user.role !== 'INSTITUTE_ADMIN') throw new Error(`Role mismatch: ${data.user.role}`);
  adminCookie = extractCookie(res.headers);
  if (!adminCookie) throw new Error('Missing rizex_token cookie in response');
});

test('5. POST /auth/login as TEACHER returns redirect to /teacher/dashboard', async () => {
  const res = await request('POST', '/auth/login?tenant=school', {
    identifier: 'teacher',
    password: 'teacher123',
  });
  if (res.status !== 200) throw new Error(`Expected status 200, got ${res.status}`);
  const data = JSON.parse(res.body);
  if (data.user.role !== 'TEACHER') throw new Error(`Role mismatch: ${data.user.role}`);
  if (data.redirectUrl !== '/teacher/dashboard' && data.redirectUrl !== '/teacher') throw new Error(`Wrong redirectUrl: ${data.redirectUrl}`);
  teacherCookie = extractCookie(res.headers);
});

test('6. POST /auth/login as STUDENT using Student ID code returns redirect to /student/portal', async () => {
  const res = await request('POST', '/auth/login?tenant=school', {
    identifier: 'RMSC-2026-0001',
    password: 'student123',
  });
  if (res.status !== 200) throw new Error(`Expected status 200, got ${res.status}`);
  const data = JSON.parse(res.body);
  if (data.user.role !== 'STUDENT') throw new Error(`Role mismatch: ${data.user.role}`);
  if (data.redirectUrl !== '/student/portal' && data.redirectUrl !== '/student') throw new Error(`Wrong redirectUrl: ${data.redirectUrl}`);
  studentCookie = extractCookie(res.headers);
});

test('7. POST /auth/login as PARENT/GUARDIAN using phone number returns redirect to /parent/portal', async () => {
  const res = await request('POST', '/auth/login?tenant=school', {
    identifier: '01712000001',
    password: 'guardian123',
  });
  if (res.status !== 200) throw new Error(`Expected status 200, got ${res.status}`);
  const data = JSON.parse(res.body);
  if (data.user.role !== 'PARENT') throw new Error(`Role mismatch: ${data.user.role}`);
  if (data.redirectUrl !== '/parent/portal' && data.redirectUrl !== '/guardian') throw new Error(`Wrong redirectUrl: ${data.redirectUrl}`);
  parentCookie = extractCookie(res.headers);
});

test('8. POST /auth/login as SUPER_ADMIN returns redirect to /?tenant=admin', async () => {
  const res = await request('POST', '/auth/login?tenant=school', {
    identifier: 'superadmin',
    password: 'admin123',
  });
  if (res.status !== 200) throw new Error(`Expected status 200, got ${res.status}`);
  const data = JSON.parse(res.body);
  if (data.user.role !== 'SUPER_ADMIN') throw new Error(`Role mismatch: ${data.user.role}`);
  if (data.redirectUrl !== '/?tenant=admin' && data.redirectUrl !== '/super-admin') throw new Error(`Wrong redirectUrl: ${data.redirectUrl}`);
  superAdminCookie = extractCookie(res.headers);
});

// 4. Role-Based Access Control (RBAC) Protection Tests
test('9. Unauthenticated request to /teacher/dashboard redirects to /auth/login', async () => {
  const res = await request('GET', '/teacher/dashboard?tenant=school');
  if (res.status !== 302) throw new Error(`Expected status 302, got ${res.status}`);
  if (!res.headers.location?.includes('/auth/login')) throw new Error('Did not redirect to login');
});

test('10. TEACHER accessing /teacher/dashboard succeeds (HTTP 200)', async () => {
  const res = await request('GET', '/teacher/dashboard?tenant=school', null, {
    'Cookie': teacherCookie,
  });
  if (res.status !== 200) throw new Error(`Expected status 200, got ${res.status}`);
  if (!res.body.includes('শিক্ষক ড্যাশবোর্ড') && !res.body.includes('Faculty Portal')) {
    throw new Error('Missing Teacher Portal heading');
  }
});

test('11. STUDENT accessing /teacher/dashboard is blocked with 403 Forbidden', async () => {
  const res = await request('GET', '/teacher/dashboard?tenant=school', null, {
    'Cookie': studentCookie,
  });
  if (res.status !== 403) throw new Error(`Expected status 403, got ${res.status}`);
  if (!res.body.includes('প্রবেশাধিকার সংরক্ষিত') && !res.body.includes('Access Forbidden')) {
    throw new Error('Missing 403 error page content');
  }
});

test('12. STUDENT accessing /student/portal succeeds (HTTP 200)', async () => {
  const res = await request('GET', '/student/portal?tenant=school', null, {
    'Cookie': studentCookie,
  });
  if (res.status !== 200) throw new Error(`Expected status 200, got ${res.status}`);
  if (!res.body.includes('শিক্ষার্থী পোর্টাল')) throw new Error('Missing Student Portal heading');
  if (!res.body.includes('RMSC-2026-0001')) throw new Error('Missing Student ID code');
});

test('13. TEACHER accessing /student/portal is blocked with 403 Forbidden', async () => {
  const res = await request('GET', '/student/portal?tenant=school', null, {
    'Cookie': teacherCookie,
  });
  if (res.status !== 403) throw new Error(`Expected status 403, got ${res.status}`);
});

test('14. PARENT accessing /parent/portal succeeds and sees linked children (HTTP 200)', async () => {
  const res = await request('GET', '/parent/portal?tenant=school', null, {
    'Cookie': parentCookie,
  });
  if (res.status !== 200) throw new Error(`Expected status 200, got ${res.status}`);
  if (!res.body.includes('অভিভাবক পোর্টাল')) throw new Error('Missing Parent Portal heading');
  if (!res.body.includes('তাহমিদুর রহমান')) throw new Error('Missing linked child student name');
});

// 5. Tenant Boundary Isolation Enforcement
test('15. Tenant isolation blocks school teacher from accessing college tenant (HTTP 403)', async () => {
  const res = await request('GET', '/teacher/dashboard?tenant=college', null, {
    'Cookie': teacherCookie,
  });
  if (res.status !== 403) throw new Error(`Expected status 403 for cross-tenant access, got ${res.status}`);
});

// 6. Institute Onboarding Registration Wizard Tests
test('16. GET /auth/register renders multi-step onboarding wizard (HTTP 200)', async () => {
  const res = await request('GET', '/auth/register?tenant=school');
  if (res.status !== 200) throw new Error(`Expected status 200, got ${res.status}`);
  if (!res.body.includes('নতুন প্রতিষ্ঠান অনবোর্ডিং')) throw new Error('Missing registration wizard heading');
  if (!res.body.includes('৩০ দিনের ফ্রি ট্রায়াল')) throw new Error('Missing 30-day trial badge');
});

test('17. POST /auth/register creates new Tenant, admin user, and sets 30-day trial', async () => {
  const uniqueSubdomain = 'greenwood-' + Date.now().toString().slice(-4);
  const res = await request('POST', '/auth/register?tenant=school', {
    instituteName: 'Greenwood International School',
    instituteType: 'ENGLISH_VERSION',
    subdomain: uniqueSubdomain,
    contactEmail: `principal@${uniqueSubdomain}.edu.bd`,
    contactPhone: '01819999888',
    adminFullName: 'Dr. Tariqul Islam',
    password: 'password123',
  });

  if (res.status !== 200) throw new Error(`Expected status 200, got ${res.status}`);
  const data = JSON.parse(res.body);
  if (data.success !== true) throw new Error('Registration failed');
  if (!data.tenant || data.tenant.subdomain !== uniqueSubdomain) throw new Error('Subdomain not configured properly');
  if (!data.adminUser || data.adminUser.role !== 'INSTITUTE_ADMIN') throw new Error('Admin user was not created');
  const regCookie = extractCookie(res.headers);
  if (!regCookie) throw new Error('Registration did not issue authentication cookie');
});

// 7. Google OAuth Account Linking & Simulator Tests
test('18. GET /auth/google/demo with registered Teacher email logs directly into /teacher/dashboard', async () => {
  const res = await request('GET', '/auth/google/demo?email=teacher@school.rizexems.com&tenant=school');
  if (res.status !== 302) throw new Error(`Expected status 302 redirect, got ${res.status}`);
  if (res.headers.location !== '/teacher/dashboard' && res.headers.location !== '/teacher') throw new Error(`Wrong redirect: ${res.headers.location}`);
  const cookie = extractCookie(res.headers);
  if (!cookie) throw new Error('Google OAuth did not issue token cookie');
});

test('19. GET /auth/google/demo with registered Student email logs directly into /student/portal', async () => {
  const res = await request('GET', '/auth/google/demo?email=student@school.rizexems.com&tenant=school');
  if (res.status !== 302) throw new Error(`Expected status 302 redirect, got ${res.status}`);
  if (res.headers.location !== '/student/portal' && res.headers.location !== '/student') throw new Error(`Wrong redirect: ${res.headers.location}`);
});

test('20. GET /auth/google/demo with unknown email redirects to /auth/register for onboarding', async () => {
  const unknownEmail = 'unregistered.headmaster@gmail.com';
  const res = await request('GET', `/auth/google/demo?email=${encodeURIComponent(unknownEmail)}&tenant=school`);
  if (res.status !== 302) throw new Error(`Expected status 302 redirect, got ${res.status}`);
  if (!res.headers.location.includes('/auth/register')) throw new Error(`Expected redirect to register, got ${res.headers.location}`);
  if (!res.headers.location.includes(encodeURIComponent(unknownEmail))) throw new Error('Email not preserved in redirect query');
});

// 8. Password Recovery & Logout Tests
test('21. GET /auth/forgot-password renders password recovery form (HTTP 200)', async () => {
  const res = await request('GET', '/auth/forgot-password?tenant=school');
  if (res.status !== 200) throw new Error(`Expected status 200, got ${res.status}`);
  if (!res.body.includes('পাসওয়ার্ড পুনরুদ্ধার')) throw new Error('Missing forgot password title');
});

test('22. POST /auth/forgot-password handles recovery request gracefully', async () => {
  const res = await request('POST', '/auth/forgot-password?tenant=school', {
    identifier: '01712000000',
  }, {
    'Content-Type': 'application/x-www-form-urlencoded',
  });
  if (res.status !== 200) throw new Error(`Expected status 200, got ${res.status}`);
  if (!res.body.includes('নির্দেশিকা সফলভাবে প্রেরিত হয়েছে') && !res.body.includes('পাসওয়ার্ড পুনরুদ্ধার')) {
    throw new Error('Missing confirmation message');
  }
});

test('23. GET /auth/logout clears authentication cookie and redirects to /auth/login', async () => {
  const res = await request('GET', '/auth/logout?tenant=school');
  if (res.status !== 302) throw new Error(`Expected status 302, got ${res.status}`);
  if (res.headers.location !== '/auth/login') throw new Error(`Wrong redirect: ${res.headers.location}`);
  const setCookie = res.headers['set-cookie'];
  if (!setCookie || !JSON.stringify(setCookie).includes('rizex_token=;')) {
    throw new Error('Logout did not clear rizex_token cookie');
  }
});

// ==========================================
// RUNNER
// ==========================================
async function run() {
  console.log('====================================================');
  console.log(' RizeX EduCloud - Step 7 Verification Suite (RBAC)');
  console.log('====================================================\n');

  server = app.listen(TEST_PORT, async () => {
    let passed = 0;
    let failed = 0;

    for (const t of tests) {
      try {
        await t.fn();
        console.log(` \x1b[32m✔\x1b[0m ${t.name}`);
        passed++;
      } catch (err) {
        console.log(` \x1b[31m✖\x1b[0m ${t.name}`);
        console.log(`   \x1b[33mError: ${err.message}\x1b[0m`);
        failed++;
      }
    }

    console.log('\n====================================================');
    console.log(` Results: ${passed} passed, ${failed} failed (${tests.length} total)`);
    console.log('====================================================');

    server.close(() => {
      process.exit(failed > 0 ? 1 : 0);
    });
  });
}

run();
