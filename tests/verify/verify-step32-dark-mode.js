/**
 * Step 32B Verification Suite: Complete Dark Mode & Light Mode Synchronization
 * Validates:
 * 1. Zero-flash inline blocking <script> in <head> before </head> across main + superadmin layouts
 * 2. tailwind.config darkMode: 'class' & global window.toggleRizexTheme() / localStorage('theme') persistence
 * 3. Sun/Moon theme toggle present in Topbar across ALL 5 portals (Super Admin, Admin, Teacher, Student, Guardian)
 * 4. Systematic dark: surface/table/input/border coverage on core modules (Students, HR, LMS, Documents, Examinations, Accounts)
 * 5. @media print Light-mode isolation across main, superadmin & print layouts
 */

process.env.NODE_ENV = 'test';
process.env.DB_DISABLED = 'true';

const assert = require('assert');
const http = require('http');
const jwt = require('jsonwebtoken');

const userRepository = require('./src/repositories/user.repository');

const JWT_SECRET = process.env.JWT_SECRET || 'rizex-jwt-token-secret-production-grade-salt-key';
const TEST_PORT = 3133;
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

function makeRequest(reqPath, headers = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port: TEST_PORT,
        path: reqPath,
        method: 'GET',
        headers: {
          Host: 'school.rizexems.com',
          Accept: 'text/html',
          ...headers,
        },
      },
      (res) => {
        let data = '';
        res.on('data', (chunk) => (data += chunk));
        res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: data }));
      }
    );
    req.on('error', reject);
    req.end();
  });
}

function signToken(user) {
  return jwt.sign(
    {
      userId: user.id,
      tenantId: user.tenantId || null,
      email: user.email,
      role: user.role,
      fullName: user.fullName,
      tokenVersion: user.tokenVersion || 0,
    },
    JWT_SECRET,
    { expiresIn: '1h' }
  );
}

function assertDarkThemeInfrastructure(html, label) {
  const headEnd = html.indexOf('</head>');
  assert.ok(headEnd > 0, `${label}: missing </head>`);
  const headHtml = html.slice(0, headEnd);
  assert.ok(headHtml.includes("localStorage.getItem('theme')"), `${label}: zero-flash localStorage theme check missing in <head>`);
  assert.ok(headHtml.includes("darkMode: 'class'"), `${label}: Tailwind darkMode: 'class' missing`);
  assert.ok(headHtml.includes('@media print'), `${label}: @media print light isolation missing`);
  assert.ok(headHtml.includes('#ffffff !important'), `${label}: @media print #ffffff force missing`);
  assert.ok(html.includes('toggleTheme()'), `${label}: topbar Sun/Moon toggleTheme() button missing`);
  assert.ok(html.includes('dark:bg-slate-950'), `${label}: dark:bg-slate-950 canvas missing`);
}

async function runTests() {
  console.log('\n=====================================================================');
  console.log('🌓 Step 32B Verification: Complete Light/Dark Theme Synchronization');
  console.log('=====================================================================\n');

  app = require('./server');
  await new Promise((resolve) => {
    server = app.listen(TEST_PORT, () => {
      console.log(`  🌐 Test server listening on http://127.0.0.1:${TEST_PORT}`);
      resolve();
    });
  });

  const superUser = await userRepository.findById('usr-super-01');
  const adminUser = await userRepository.findById('usr-admin-01');
  const teacherUser = await userRepository.findById('usr-teacher-01');
  const studentUser = await userRepository.findById('usr-student-01');
  const guardianUser = await userRepository.findById('usr-parent-01');

  console.log('--- 1. All 5 Portals Theme Initializer, Toggle & Print Isolation ---');

  await itAsync('Super Admin Portal (/super-admin & /super-admin/revenue) supports Light + Dark + Toggle + Zero-Flash', async () => {
    const cookie = `rizex_token=${signToken(superUser)}`;
    const r1 = await makeRequest('/super-admin', { Host: 'admin.rizexems.com', Cookie: cookie });
    assert.strictEqual(r1.status, 200);
    assertDarkThemeInfrastructure(r1.body, 'Super Admin Console');
    assert.ok(r1.body.includes('bg-white dark:bg-slate-800'), 'Super Admin KPI cards missing adaptive bg-white dark:bg-slate-800');

    const r2 = await makeRequest('/super-admin/revenue', { Host: 'admin.rizexems.com', Cookie: cookie });
    assert.strictEqual(r2.status, 200);
    assertDarkThemeInfrastructure(r2.body, 'Super Admin Revenue');
  });

  await itAsync('Institute Admin Portal (/) supports Light + Dark + Toggle + Zero-Flash', async () => {
    const res = await makeRequest('/', { Cookie: `rizex_token=${signToken(adminUser)}` });
    assert.strictEqual(res.status, 200);
    assertDarkThemeInfrastructure(res.body, 'Institute Admin');
    assert.ok(res.body.includes('dark:bg-slate-900'), 'Admin dashboard missing dark:bg-slate-900 cards');
  });

  await itAsync('Teacher Portal (/teacher) supports Light + Dark + Toggle + Zero-Flash', async () => {
    const res = await makeRequest('/teacher', { Cookie: `rizex_token=${signToken(teacherUser)}` });
    assert.strictEqual(res.status, 200);
    assertDarkThemeInfrastructure(res.body, 'Teacher Portal');
    assert.ok(res.body.includes('dark:bg-slate-900'));
  });

  await itAsync('Student Portal (/student) supports Light + Dark + Toggle + Zero-Flash', async () => {
    const res = await makeRequest('/student', { Cookie: `rizex_token=${signToken(studentUser)}` });
    assert.strictEqual(res.status, 200);
    assertDarkThemeInfrastructure(res.body, 'Student Portal');
    assert.ok(res.body.includes('dark:bg-slate-900'));
  });

  await itAsync('Guardian Portal (/guardian) supports Light + Dark + Toggle + Zero-Flash', async () => {
    const res = await makeRequest('/guardian', { Cookie: `rizex_token=${signToken(guardianUser)}` });
    assert.strictEqual(res.status, 200);
    assertDarkThemeInfrastructure(res.body, 'Guardian Portal');
    assert.ok(res.body.includes('dark:bg-slate-900'));
  });

  console.log('\n--- 2. Systematic Module Views & Print Light Isolation ---');

  const routesToCheck = [
    '/admin/students',
    '/accounts/invoices',
    '/admin/hr',
    '/admin/documents',
    '/teacher/lms/live-classes',
    '/examinations',
  ];

  for (const route of routesToCheck) {
    await itAsync(`Route ${route} renders dark-mode surface & table/input tokens cleanly`, async () => {
      const res = await makeRequest(route, { Cookie: `rizex_token=${signToken(adminUser)}` });
      assert.strictEqual(res.status, 200);
      assert.ok(res.body.includes('dark:bg-slate-900'), `${route}: missing dark:bg-slate-900`);
      assert.ok(res.body.includes('dark:border-slate-800') || res.body.includes('dark:border-slate-700'), `${route}: missing dark border tokens`);
    });
  }

  await itAsync('Print layouts (/admin/id-cards/student/stu-school-001) enforce white paper print isolation', async () => {
    const res = await makeRequest('/admin/id-cards/student/stu-school-001');
    assert.strictEqual(res.status, 200);
    assert.ok(res.body.includes('@media print'));
    assert.ok(res.body.includes('white') || res.body.includes('#ffffff'));
  });

  if (server) server.close();

  console.log('\n=====================================================================');
  console.log(`📊 Step 32B Results: ${passed} Passed, ${failed} Failed`);
  console.log('=====================================================================\n');

  if (failed > 0) process.exit(1);
}

runTests().catch((err) => {
  console.error('❌ FATAL ERROR:', err);
  if (server) server.close();
  process.exit(1);
});
