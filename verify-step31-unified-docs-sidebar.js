/**
 * Step 31 Verification Suite:
 * 1. Unified 5-Tab Documents & ID Card Center (/admin/documents)
 * 2. 301 Permanent Redirects from /admin/id-cards, /id-cards, /settings/documents, /settings/receipts
 * 3. Standardized 3-State Sidebar Design System (sidebarLink.ejs + sidebarNavItems.ejs + superadminSidebarNav.ejs)
 * 4. Removal of duplicate ID Card Studio menu item & rainbow icon classes
 * 5. Global res.locals.currentPath middleware across Admin, Super Admin, Teacher, Student & Guardian portals
 */

process.env.NODE_ENV = 'test';
process.env.DB_DISABLED = 'true';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const http = require('http');
const jwt = require('jsonwebtoken');

const userRepository = require('./src/repositories/user.repository');

const JWT_SECRET = process.env.JWT_SECRET || 'rizex-jwt-token-secret-production-grade-salt-key';
const TEST_PORT = 3131;
let app;
let server;
let passed = 0;
let failed = 0;

function it(desc, fn) {
  try {
    fn();
    console.log(`  ✅ PASS: ${desc}`);
    passed++;
  } catch (err) {
    console.error(`  ❌ FAIL: ${desc}:`, err.message);
    failed++;
  }
}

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

function makeRequest(method, reqPath, body = null, headers = {}) {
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
        path: reqPath,
        method,
        headers: defaultHeaders,
      },
      (res) => {
        let data = '';
        res.on('data', (chunk) => (data += chunk));
        res.on('end', () => {
          resolve({ status: res.statusCode, headers: res.headers, body: data });
        });
      }
    );
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

function signTokenForUser(user) {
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

async function runTests() {
  console.log('\n=====================================================================');
  console.log('🧪 Step 31 Test Suite: Unified Documents Center & Sidebar System');
  console.log('=====================================================================\n');

  // ------------------------------------------------------------------
  // 1. Static Audit of Standardized Sidebar Templates
  // ------------------------------------------------------------------
  console.log('--- 1. Sidebar Design System & Duplicate Removal Audit ---');

  const sidebarLinkSrc = fs.readFileSync(path.join(__dirname, 'src/views/partials/sidebarLink.ejs'), 'utf8');
  const sidebarNavSrc = fs.readFileSync(path.join(__dirname, 'src/views/partials/sidebarNavItems.ejs'), 'utf8');
  const superNavSrc = fs.readFileSync(path.join(__dirname, 'src/views/partials/superadminSidebarNav.ejs'), 'utf8');

  it('sidebarLink.ejs enforces strict 3-state Light + Dark tokens & uniform 1.75 stroke', () => {
    assert.ok(sidebarLinkSrc.includes('text-slate-600 dark:text-slate-400'), 'Missing neutral default state');
    assert.ok(sidebarLinkSrc.includes('hover:bg-slate-100 dark:hover:bg-slate-800/70'), 'Missing hover state');
    assert.ok(sidebarLinkSrc.includes('bg-indigo-50 text-indigo-700 font-semibold dark:bg-indigo-500/15 dark:text-indigo-300 border-l-4 border-indigo-600 dark:border-indigo-400'), 'Missing active pill + left border');
    assert.ok(sidebarLinkSrc.includes('stroke-width="1.75"'), 'Missing standardized 1.75 SVG stroke width');
    assert.ok(sidebarLinkSrc.includes('w-5 h-5'), 'Missing uniform w-5 h-5 icon sizing');
  });

  it('Sidebar partials contain zero duplicate CR80 menu links and zero rainbow icon classes', () => {
    assert.ok(!sidebarNavSrc.includes('আইডি কার্ড স্টুডিও (CR80)'), 'Duplicate ID Card Studio item still present');
    assert.ok(!sidebarNavSrc.includes("href: '/admin/id-cards'"), 'Standalone /admin/id-cards menu item still present');
    assert.ok(sidebarNavSrc.includes("href: '/admin/documents'"), 'Missing unified /admin/documents menu item');

    const forbiddenColors = ['text-emerald-400', 'text-amber-400', 'text-rose-400', 'text-purple-400', 'text-cyan-400'];
    forbiddenColors.forEach((cls) => {
      assert.ok(!sidebarNavSrc.includes(cls), `Forbidden rainbow color ${cls} found in sidebarNavItems.ejs`);
      assert.ok(!superNavSrc.includes(cls), `Forbidden rainbow color ${cls} found in superadminSidebarNav.ejs`);
    });
  });

  // ------------------------------------------------------------------
  // 2. Start Express Test Server & Verify Redirects + Unified Tabs
  // ------------------------------------------------------------------
  console.log('\n--- 2. HTTP Redirects & Unified 5-Tab Documents Center ---');

  app = require('./server');
  await new Promise((resolve) => {
    server = app.listen(TEST_PORT, () => {
      console.log(`  🌐 Test server listening on http://127.0.0.1:${TEST_PORT}`);
      resolve();
    });
  });

  await itAsync('GET /admin/id-cards returns 301 -> /admin/documents?tab=id-cards', async () => {
    const res = await makeRequest('GET', '/admin/id-cards');
    assert.strictEqual(res.status, 301);
    assert.strictEqual(res.headers.location, '/admin/documents?tab=id-cards');
  });

  await itAsync('GET /id-cards returns 301 -> /admin/documents?tab=id-cards', async () => {
    const res = await makeRequest('GET', '/id-cards');
    assert.strictEqual(res.status, 301);
    assert.strictEqual(res.headers.location, '/admin/documents?tab=id-cards');
  });

  await itAsync('GET /settings/documents & /settings/receipts return 301 to /admin/documents', async () => {
    const r1 = await makeRequest('GET', '/settings/documents');
    assert.strictEqual(r1.status, 301);
    assert.strictEqual(r1.headers.location, '/admin/documents');

    const r2 = await makeRequest('GET', '/settings/receipts');
    assert.strictEqual(r2.status, 301);
    assert.strictEqual(r2.headers.location, '/admin/documents?tab=receipts');
  });

  await itAsync('GET /admin/documents renders all 5 consolidated tabs & live CR80 preview', async () => {
    const res = await makeRequest('GET', '/admin/documents');
    assert.strictEqual(res.status, 200);
    assert.ok(res.body.includes('ID Card Designer'));
    assert.ok(res.body.includes('Bulk ID Generator'));
    assert.ok(res.body.includes('Admit Cards &amp; Seat Plans') || res.body.includes('Admit Cards & Seat Plans'));
    assert.ok(res.body.includes('Testimonials, TC &amp; Certificates') || res.body.includes('Testimonials, TC & Certificates'));
    assert.ok(res.body.includes('Money Receipt Settings'));
    assert.ok(res.body.includes('data-template-id='));
    assert.ok(res.body.includes('aria-current="page"'), 'Active sidebar state missing on /admin/documents');
  });

  await itAsync('POST /settings/receipt with returnTab=receipts redirects back to /admin/documents?tab=receipts', async () => {
    const res = await makeRequest(
      'POST',
      '/settings/receipt',
      'paperSize=THERMAL_80MM&showQrCode=true&returnTab=receipts',
      { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'text/html' }
    );
    assert.strictEqual(res.status, 302);
    assert.strictEqual(res.headers.location, '/admin/documents?tab=receipts');
  });

  // ------------------------------------------------------------------
  // 3. Multi-Portal Standardized Sidebar Verification
  // ------------------------------------------------------------------
  console.log('\n--- 3. Portal Sidebar Standardization & Active State Checks ---');

  await itAsync('Super Admin portal (/super-admin) renders standardized left <aside> sidebar & active indicator', async () => {
    const superUser = await userRepository.findById('usr-super-01');
    assert.ok(superUser, 'Seeded SUPER_ADMIN missing');
    const token = signTokenForUser(superUser);

    const res = await makeRequest('GET', '/super-admin', null, {
      Host: 'admin.rizexems.com',
      Cookie: `rizex_token=${token}`,
    });
    assert.strictEqual(res.status, 200);
    assert.ok(res.body.includes('<aside'), 'Super Admin missing standardized <aside> sidebar');
    assert.ok(res.body.includes('border-l-4 border-indigo-600 dark:border-indigo-400'), 'Super Admin active border indicator missing');
    assert.ok(res.body.includes('টেন্যান্ট কনসোল'));
    assert.ok(res.body.includes('রেভিনিউ ও বিলিং'));
  });

  await itAsync('Teacher portal (/teacher) renders standardized Teacher sidebar sections', async () => {
    const teacher = await userRepository.findById('usr-teacher-01');
    assert.ok(teacher, 'Seeded TEACHER missing');
    const token = signTokenForUser(teacher);

    const res = await makeRequest('GET', '/teacher', null, {
      Cookie: `rizex_token=${token}`,
    });
    assert.strictEqual(res.status, 200);
    assert.ok(res.body.includes('শিক্ষক ড্যাশবোর্ড'));
    assert.ok(res.body.includes('আমার ক্লাসসমূহ'));
    assert.ok(res.body.includes('border-l-4 border-indigo-600 dark:border-indigo-400'));
  });

  await itAsync('Student portal (/student) renders standardized Student sidebar sections', async () => {
    const student = await userRepository.findById('usr-student-01');
    assert.ok(student, 'Seeded STUDENT missing');
    const token = signTokenForUser(student);

    const res = await makeRequest('GET', '/student', null, {
      Cookie: `rizex_token=${token}`,
    });
    assert.strictEqual(res.status, 200);
    assert.ok(res.body.includes('শিক্ষার্থী ড্যাশবোর্ড'));
    assert.ok(res.body.includes('ক্লাস রুটিন'));
    assert.ok(res.body.includes('border-l-4 border-indigo-600 dark:border-indigo-400'));
  });

  await itAsync('Guardian portal (/guardian) renders standardized Guardian sidebar sections', async () => {
    const guardian = await userRepository.findById('usr-parent-01');
    assert.ok(guardian, 'Seeded PARENT missing');
    const token = signTokenForUser(guardian);

    const res = await makeRequest('GET', '/guardian', null, {
      Cookie: `rizex_token=${token}`,
    });
    assert.strictEqual(res.status, 200);
    assert.ok(res.body.includes('অভিভাবক ড্যাশবোর্ড'));
    assert.ok(res.body.includes('অনলাইন ফি পেমেন্ট'));
    assert.ok(res.body.includes('border-l-4 border-indigo-600 dark:border-indigo-400'));
  });

  if (server) server.close();

  console.log('\n=====================================================================');
  console.log(`📊 Step 31 Results: ${passed} Passed, ${failed} Failed`);
  console.log('=====================================================================\n');

  if (failed > 0) process.exit(1);
}

runTests().catch((err) => {
  console.error('❌ FATAL ERROR:', err);
  if (server) server.close();
  process.exit(1);
});
