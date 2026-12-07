/**
 * Step 34 Verification Suite:
 * Customizable Institutional Letterhead & Printable Notice Engine
 */

process.env.NODE_ENV = 'test';
process.env.DB_DISABLED = 'true';

const assert = require('assert');
const http = require('http');
const jwt = require('jsonwebtoken');

const userRepository = require('./src/repositories/user.repository');
const tenantRepository = require('./src/repositories/tenant.repository');
const noticeRepository = require('./src/repositories/notice.repository');
const notificationRepository = require('./src/repositories/notification.repository');
const eventDispatcher = require('./src/services/eventDispatcher');

const JWT_SECRET = process.env.JWT_SECRET || 'rizex-jwt-token-secret-production-grade-salt-key';
const TEST_PORT = 3135;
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

function makeRequest(method, reqPath, body = null, headers = {}) {
  return new Promise((resolve, reject) => {
    const defaultHeaders = {
      Host: 'school.rizexems.com',
      Accept: 'text/html,application/json,*/*',
      ...headers,
    };
    let payload = body;
    if (body && typeof body === 'object' && !Buffer.isBuffer(body)) {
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
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => {
          const buffer = Buffer.concat(chunks);
          resolve({
            status: res.statusCode,
            headers: res.headers,
            text: buffer.toString('utf8'),
          });
        });
      }
    );
    req.on('error', reject);
    if (payload) req.write(payload);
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
      studentIdCode: user.studentIdCode || null,
      linkedChildren: user.linkedChildren || null,
      tokenVersion: user.tokenVersion || 0,
    },
    JWT_SECRET,
    { expiresIn: '1h' }
  );
}

async function runTests() {
  console.log('\n🚀 Starting Step 34 Verification: Letterhead & Printable Notice Engine...\n');

  const app = require('./server');
  await new Promise((resolve) => {
    server = app.listen(TEST_PORT, '127.0.0.1', resolve);
  });

  try {
    const tenant = await tenantRepository.findBySubdomain('school') || { id: 'ten-school-001', subdomain: 'school' };
    const tenantId = tenant.id;

    const allUsers = typeof userRepository.listByTenant === 'function'
      ? await userRepository.listByTenant(tenantId)
      : (typeof userRepository.findAll === 'function' ? await userRepository.findAll(tenantId) : []);
    const adminUser = (await userRepository.findById('usr-admin-01')) || allUsers.find((u) => u.role === 'INSTITUTE_ADMIN');
    const teacherUser = (await userRepository.findById('usr-teacher-01')) || allUsers.find((u) => u.role === 'TEACHER');
    const studentUser = (await userRepository.findById('usr-student-01')) || allUsers.find((u) => u.role === 'STUDENT');
    const guardianUser = allUsers.find((u) => u.role === 'GUARDIAN') || (await userRepository.findById('usr-parent-01')) || (await userRepository.findById('usr-guardian-01'));

    const adminCookie = `rizex_token=${signToken(adminUser)}`;
    const teacherCookie = `rizex_token=${signToken(teacherUser)}`;
    const studentCookie = `rizex_token=${signToken(studentUser)}`;
    const guardianCookie = `rizex_token=${signToken(guardianUser)}`;

    // Track eventDispatcher dispatch
    const dispatchedWebhooks = [];
    const origDispatch = eventDispatcher.dispatch.bind(eventDispatcher);
    eventDispatcher.dispatch = async (eventName, payload) => {
      dispatchedWebhooks.push({ eventName, payload });
      return origDispatch(eventName, payload);
    };

    await itAsync('1. Admin Letterhead Settings page (/admin/notices/letterhead) renders form & live A4 preview', async () => {
      const res = await makeRequest('GET', '/admin/notices/letterhead', null, { Cookie: adminCookie });
      assert.strictEqual(res.status, 200);
      assert(res.text.includes('CENTERED_CLASSIC'));
      assert(res.text.includes('LEFT_LOGO_SPLIT'));
      assert(res.text.includes('CUSTOM_BANNER'));
      assert(res.text.includes('showQrVerification'));
    });

    await itAsync('2. Save & Reset Letterhead config works and updates memoPrefix & co-signatory', async () => {
      const saveRes = await makeRequest(
        'POST',
        '/admin/notices/letterhead',
        {
          headerStyle: 'LEFT_LOGO_SPLIT',
          primaryColor: '#1e3a8a',
          memoPrefix: 'RMSC/ADMIN/2026/',
          nextMemoSeq: 120,
          showCoSignatory: true,
          coSignatoryTitle: 'সহকারী প্রধান শিক্ষক',
          showQrVerification: true,
          showWatermark: true,
        },
        { Cookie: adminCookie, Accept: 'application/json' }
      );
      assert.strictEqual(saveRes.status, 200);
      const parsed = JSON.parse(saveRes.text);
      assert.strictEqual(parsed.success, true);
      assert.strictEqual(parsed.letterhead.headerStyle, 'LEFT_LOGO_SPLIT');
      assert.strictEqual(parsed.letterhead.memoPrefix, 'RMSC/ADMIN/2026/');
      assert.strictEqual(parsed.letterhead.showCoSignatory, true);

      const resetRes = await makeRequest('POST', '/admin/notices/letterhead/reset', {}, { Cookie: adminCookie, Accept: 'application/json' });
      assert.strictEqual(resetRes.status, 200);
      const resetParsed = JSON.parse(resetRes.text);
      assert.strictEqual(resetParsed.letterhead.headerStyle, 'CENTERED_CLASSIC');

      // Re-apply LEFT_LOGO_SPLIT + co-signatory for print test
      await makeRequest(
        'POST',
        '/admin/notices/letterhead',
        {
          headerStyle: 'LEFT_LOGO_SPLIT',
          primaryColor: '#0f172a',
          memoPrefix: 'RMSC/2026/',
          nextMemoSeq: 105,
          dateFormat: 'EN',
          showCoSignatory: true,
          coSignatoryTitle: 'উপাধ্যক্ষ / প্রধান শিক্ষক',
          showQrVerification: true,
          showWatermark: true,
        },
        { Cookie: adminCookie, Accept: 'application/json' }
      );
    });

    let publishedNotice;
    await itAsync('3. Publishing rich-text notice auto-increments memo, sanitizes XSS <script>, fires Bell & Webhook', async () => {
      const res = await makeRequest(
        'POST',
        '/admin/notices',
        {
          title: 'শীতকালীন অবকাশ ও পরীক্ষার সময়সূচি বিজ্ঞপ্তি ২০২৬',
          category: 'EXAM',
          bodyHtml: '<p>সকল শিক্ষার্থী ও অভিভাবকদের অবগতির জন্য জানানো যাচ্ছে।</p><script>alert("xss")</script><ul><li>কার্যক্রম যথারীতি চলবে।</li></ul>',
          audiences: ['PUBLIC', 'ALL_STUDENTS', 'TEACHERS_STAFF', 'GUARDIANS'],
          sendBellNotification: true,
          sendWebhook: true,
        },
        { Cookie: adminCookie, Accept: 'application/json' }
      );
      assert.strictEqual(res.status, 201);
      const data = JSON.parse(res.text);
      assert.strictEqual(data.success, true);
      publishedNotice = data.notice;
      assert(publishedNotice.id);
      assert(publishedNotice.verifyToken);
      assert.strictEqual(publishedNotice.memoNumber, 'RMSC/2026/0105');
      assert(!publishedNotice.bodyHtml.includes('<script>'), 'XSS script tag must be stripped');

      const nextCfg = await noticeRepository.getLetterheadConfig(tenantId, tenant);
      assert.strictEqual(nextCfg.nextMemoSeq, 106, 'nextMemoSeq must auto-increment');

      assert(dispatchedWebhooks.some((w) => w.eventName === 'notice.published'), 'notice.published event must fire');
      const unreadNotifs = await notificationRepository.listUnreadForUser(tenantId, studentUser.id);
      assert(unreadNotifs.some((n) => n.title && n.title.includes('শীতকালীন অবকাশ')), 'Bell notification must be created for student');
    });

    await itAsync('4. A4 Print Official Notice (/admin/notices/:id/print & /notices/:id/print) renders @page A4, QR & Co-Signatory', async () => {
      const resAdmin = await makeRequest('GET', `/admin/notices/${publishedNotice.id}/print`, null, { Cookie: adminCookie });
      assert.strictEqual(resAdmin.status, 200);
      assert(resAdmin.text.includes('@page'));
      assert(resAdmin.text.includes('size: A4 portrait;'));
      assert(resAdmin.text.includes('margin: 15mm;'));
      assert(resAdmin.text.includes('print-color-adjust: exact'));
      assert(resAdmin.text.includes('data:image/svg+xml;base64,') || resAdmin.text.includes('data:image/png;base64,'));
      assert(resAdmin.text.includes('উপাধ্যক্ষ / প্রধান শিক্ষক'));
      assert(resAdmin.text.includes('RMSC/2026/0105'));
      assert(resAdmin.text.includes('Font Size:'));
      assert(resAdmin.text.includes('Line Spacing:'));

      const resPublicPrint = await makeRequest('GET', `/notices/${publishedNotice.id}/print`, null, { Cookie: studentCookie });
      assert.strictEqual(resPublicPrint.status, 200);
      assert(resPublicPrint.text.includes('শীতকালীন অবকাশ ও পরীক্ষার সময়সূচি বিজ্ঞপ্তি ২০২৬'));
    });

    await itAsync('5. Public QR Notice Verification (/verify/notice/:verifyToken) validates authentic & rejects invalid tokens', async () => {
      const jsonRes = await makeRequest('GET', `/verify/notice/${publishedNotice.verifyToken}?format=json`);
      assert.strictEqual(jsonRes.status, 200);
      const parsed = JSON.parse(jsonRes.text);
      assert.strictEqual(parsed.verified, true);
      assert.strictEqual(parsed.notice.memoNumber, 'RMSC/2026/0105');

      const htmlRes = await makeRequest('GET', `/verify/notice/${publishedNotice.verifyToken}`);
      assert.strictEqual(htmlRes.status, 200);
      assert(htmlRes.text.includes('যাচাইকৃত প্রাতিষ্ঠানিক নোটিশ'));
      assert(htmlRes.text.includes('Print Official Copy'));

      const invalidRes = await makeRequest('GET', '/verify/notice/non-existent-token-999?format=json');
      assert.strictEqual(invalidRes.status, 404);
      const invalidParsed = JSON.parse(invalidRes.text);
      assert.strictEqual(invalidParsed.verified, false);
    });

    await itAsync('6. Portal & Public Website synchronization respects audience filtering and renders Print Official Copy button', async () => {
      // Create a TEACHERS_STAFF-only notice
      const teacherOnlyRes = await makeRequest(
        'POST',
        '/admin/notices',
        {
          title: 'জরুরি স্টাফ মিটিং নোটিশ',
          category: 'ADMIN',
          bodyHtml: '<p>শুধুমাত্র শিক্ষকদের জন্য।</p>',
          audiences: ['TEACHERS_STAFF'],
        },
        { Cookie: adminCookie, Accept: 'application/json' }
      );
      const teacherOnlyNotice = JSON.parse(teacherOnlyRes.text).notice;

      const [studentRes, teacherRes, guardianRes, publicSiteRes] = await Promise.all([
        makeRequest('GET', '/student/dashboard', null, { Cookie: studentCookie }),
        makeRequest('GET', '/teacher/dashboard', null, { Cookie: teacherCookie }),
        makeRequest('GET', '/guardian/portal', null, { Cookie: guardianCookie }),
        makeRequest('GET', '/site/notices'),
      ]);

      assert.strictEqual(studentRes.status, 200);
      assert(studentRes.text.includes(publishedNotice.title), 'Student portal must display student-targeted notice');
      assert(!studentRes.text.includes(teacherOnlyNotice.title), 'Student portal must NOT show TEACHERS_STAFF-only notice');
      assert(studentRes.text.includes(`/notices/${publishedNotice.id}/print`), 'Student portal must have Print Official Copy link');

      assert.strictEqual(teacherRes.status, 200);
      assert(teacherRes.text.includes(teacherOnlyNotice.title), 'Teacher portal must show TEACHERS_STAFF notice');
      assert(teacherRes.text.includes(`/notices/${teacherOnlyNotice.id}/print`));

      assert.strictEqual(guardianRes.status, 200);
      assert(guardianRes.text.includes(publishedNotice.title), 'Guardian portal must show GUARDIANS notice');
      assert(!guardianRes.text.includes(teacherOnlyNotice.title), 'Guardian portal must NOT show TEACHERS_STAFF-only notice');

      assert.strictEqual(publicSiteRes.status, 200);
      assert(publicSiteRes.text.includes(publishedNotice.title), 'Public /site/notices must show PUBLIC notice');
      assert(!publicSiteRes.text.includes(teacherOnlyNotice.title), 'Public /site/notices must NOT show TEACHERS_STAFF-only notice');
      assert(publicSiteRes.text.includes(`/notices/${publishedNotice.id}/print`), 'Public /site/notices must have Print Official Copy button');
    });

    await itAsync('7. Documents Hub (/admin/documents) links to Notice & Letterhead Settings and Sidebar includes Official Notices', async () => {
      const docsRes = await makeRequest('GET', '/admin/documents', null, { Cookie: adminCookie });
      assert.strictEqual(docsRes.status, 200);
      assert(docsRes.text.includes('/admin/notices/letterhead'));
      assert(docsRes.text.includes('/admin/notices'));
    });

    eventDispatcher.dispatch = origDispatch;
  } finally {
    server.close();
  }

  console.log(`\n📊 Step 34 Verification Summary: ${passed} passed, ${failed} failed.`);
  if (failed > 0) process.exit(1);
}

runTests().catch((err) => {
  console.error('Fatal test error:', err);
  process.exit(1);
});
