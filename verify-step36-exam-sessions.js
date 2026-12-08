/**
 * Step 36 Verification Suite:
 * Academic Year & Exam Term / Session Manager + Cumulative Progress Report
 */

process.env.NODE_ENV = 'test';
process.env.DB_DISABLED = 'true';

const assert = require('assert');
const jwt = require('jsonwebtoken');

const userRepository = require('./src/repositories/user.repository');
const tenantRepository = require('./src/repositories/tenant.repository');

const JWT_SECRET = process.env.JWT_SECRET || 'rizex-jwt-token-secret-production-grade-salt-key';
const TEST_PORT = 3137;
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
  const http = require('http');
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
      tokenVersion: user.tokenVersion || 0,
    },
    JWT_SECRET,
    { expiresIn: '1h' }
  );
}

async function runTests() {
  console.log('\n🚀 Starting Step 36 Verification: Academic Year & Exam Session Manager...\n');

  const app = require('./server');
  await new Promise((resolve) => {
    server = app.listen(TEST_PORT, '127.0.0.1', resolve);
  });

  try {
    const tenant = (await tenantRepository.findBySubdomain('school')) || { id: 'ten-school-001', subdomain: 'school' };
    const adminUser = await userRepository.findById('usr-admin-01');
    const adminCookie = `rizex_token=${signToken(adminUser)}`;

    let defaultSessionId;
    let newTermId;

    await itAsync('1. Exam Sessions page (/admin/exams/sessions) renders Academic Year & Exam Term UI', async () => {
      const pageRes = await makeRequest('GET', '/admin/exams/sessions', null, { Cookie: adminCookie });
      assert.strictEqual(pageRes.status, 200);
      assert(pageRes.text.includes('শিক্ষাবর্ষ ও পরীক্ষার সেশন ম্যানেজার'));

      const jsonRes = await makeRequest('GET', '/admin/exams/sessions?format=json', null, {
        Cookie: adminCookie,
        Accept: 'application/json',
      });
      assert.strictEqual(jsonRes.status, 200);
      const data = JSON.parse(jsonRes.text);
      assert.strictEqual(data.success, true);
      assert(data.academicSessions.length >= 1);
      defaultSessionId = data.activeSessionId;
    });

    await itAsync('2. One-Click Standard Bangladeshi Presets loads School Terminal & Annual sessions', async () => {
      const res = await makeRequest(
        'POST',
        '/admin/exams/sessions/presets',
        { academicSessionId: defaultSessionId },
        { Cookie: adminCookie, Accept: 'application/json' }
      );
      assert.strictEqual(res.status, 200);
      const data = JSON.parse(res.text);
      assert.strictEqual(data.success, true);
      assert(data.createdCount >= 1, 'Standard presets must insert new terms');
    });

    await itAsync('3. Create, Edit & Reorder Custom Exam Term & Create New Academic Session', async () => {
      const createRes = await makeRequest(
        'POST',
        '/admin/exams/terms',
        {
          academicSessionId: defaultSessionId,
          nameBn: 'বিশেষ মডেল টেস্ট ২০২৬',
          nameEn: 'Special Model Test 2026',
          shortCode: 'MOD-1',
          examType: 'TEST',
          weightagePercentage: 10,
          status: 'UPCOMING',
        },
        { Cookie: adminCookie, Accept: 'application/json' }
      );
      assert.strictEqual(createRes.status, 201);
      newTermId = JSON.parse(createRes.text).exam.id;

      const editRes = await makeRequest(
        'POST',
        `/admin/exams/terms/${newTermId}/update`,
        { nameBn: 'বিশেষ মডেল টেস্ট (আপডেটেড)', status: 'ONGOING' },
        { Cookie: adminCookie, Accept: 'application/json' }
      );
      assert.strictEqual(editRes.status, 200);
      assert.strictEqual(JSON.parse(editRes.text).exam.status, 'ONGOING');

      const yrRes = await makeRequest(
        'POST',
        '/admin/exams/sessions/academic-year',
        { nameEn: '2027', nameBn: 'শিক্ষাবর্ষ ২০২৭', isCurrent: true },
        { Cookie: adminCookie, Accept: 'application/json' }
      );
      assert.strictEqual(yrRes.status, 201);
      assert.strictEqual(JSON.parse(yrRes.text).session.isCurrent, true);
    });

    await itAsync('4. Safe-Delete Guard deletes unused term & blocks deleting term with entered marks (canArchive)', async () => {
      const delUnused = await makeRequest('DELETE', `/admin/exams/sessions/terms/${newTermId}`, null, {
        Cookie: adminCookie,
        Accept: 'application/json',
      });
      assert.strictEqual(delUnused.status, 200);
      assert.strictEqual(JSON.parse(delUnused.text).deleted, true);

      // ex-sch-01 has seeded marks -> must return 409 canArchive: true
      const delUsed = await makeRequest('DELETE', '/admin/exams/sessions/terms/ex-sch-01', null, {
        Cookie: adminCookie,
        Accept: 'application/json',
      });
      assert.strictEqual(delUsed.status, 409);
      assert.strictEqual(JSON.parse(delUsed.text).canArchive, true);
    });

    await itAsync('5. Combined Annual / Cumulative Tabulation (/admin/exams/tabulation/cumulative) merges multiple terms', async () => {
      const htmlRes = await makeRequest(
        'GET',
        `/admin/exams/tabulation/cumulative?academicSessionId=${defaultSessionId}&classId=c-05`,
        null,
        { Cookie: adminCookie }
      );
      assert.strictEqual(htmlRes.status, 200);
      assert(htmlRes.text.includes('সমন্বিত বার্ষিক অগ্রগতি প্রতিবেদন'));

      const jsonRes = await makeRequest(
        'GET',
        `/admin/exams/tabulation/cumulative?academicSessionId=${defaultSessionId}&classId=c-05&format=json`,
        null,
        { Cookie: adminCookie, Accept: 'application/json' }
      );
      assert.strictEqual(jsonRes.status, 200);
      const data = JSON.parse(jsonRes.text);
      assert.strictEqual(data.success, true);
      assert(data.terms.length >= 2, 'Cumulative tabulation should include multiple terms');
      assert(data.broadsheet.length >= 1, 'Cumulative broadsheet should include students');
    });

    await itAsync('6. Routine, Admit Card, Marks Entry & Single Tabulation integrate with Exam Sessions', async () => {
      const [routineRes, marksRes, tabRes] = await Promise.all([
        makeRequest('GET', '/examinations/routine?examId=ex-sch-01&classId=c-05', null, { Cookie: adminCookie }),
        makeRequest('GET', '/examinations/marks-entry?examId=ex-sch-01&classId=c-05', null, { Cookie: adminCookie }),
        makeRequest('GET', '/examinations/tabulation?examId=ex-sch-01&classId=c-05', null, { Cookie: adminCookie }),
      ]);
      assert.strictEqual(routineRes.status, 200);
      assert.strictEqual(marksRes.status, 200);
      assert.strictEqual(tabRes.status, 200);
      assert(tabRes.text.includes('Combined Annual Progress Report'));
    });
  } finally {
    server.close();
  }

  console.log(`\n📊 Step 36 Verification Summary: ${passed} passed, ${failed} failed.`);
  if (failed > 0) process.exit(1);
}

runTests().catch((err) => {
  console.error('Fatal test error:', err);
  process.exit(1);
});
