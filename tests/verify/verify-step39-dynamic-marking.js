/**
 * Step 39 Verification Suite:
 * Dynamic Exam Mark Components (Single Total vs CQ/MCQ/Practical/Oral) & Adaptive Grading
 */

process.env.NODE_ENV = 'test';
process.env.DB_DISABLED = 'true';

const assert = require('assert');
const http = require('http');
const jwt = require('jsonwebtoken');

const userRepository = require('./src/repositories/user.repository');

const JWT_SECRET = process.env.JWT_SECRET || 'rizex-jwt-token-secret-production-grade-salt-key';
const TEST_PORT = 3139;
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
          resolve({
            status: res.statusCode,
            headers: res.headers,
            text: Buffer.concat(chunks).toString('utf8'),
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
  console.log('\n🚀 Starting Step 39 Verification: Dynamic Marking Components & Adaptive Grading...\n');

  const app = require('./server');
  await new Promise((resolve) => {
    server = app.listen(TEST_PORT, '127.0.0.1', resolve);
  });

  try {
    const adminUser = await userRepository.findById('usr-admin-01');
    const adminCookie = `rizex_token=${signToken(adminUser)}`;

    await itAsync('1. Exam Marking Settings page (/admin/exams/settings) renders Institution & Subject toggles', async () => {
      const res = await makeRequest('GET', '/admin/exams/settings', null, { Cookie: adminCookie });
      assert.strictEqual(res.status, 200);
      assert(res.text.includes('পরীক্ষার নম্বর ও গ্রেডিং কনফিগারেশন'));
      assert(res.text.includes('SINGLE_TOTAL'));
      assert(res.text.includes('COMPONENT_BASED'));
    });

    await itAsync('2. SINGLE_TOTAL mode hides CQ/MCQ/Practical in Marks Entry & Marksheet and grades single total', async () => {
      const saveCfg = await makeRequest(
        'POST',
        '/admin/exams/settings',
        { markingMode: 'SINGLE_TOTAL', showAbsentCheckbox: true },
        { Cookie: adminCookie, Accept: 'application/json' }
      );
      assert.strictEqual(saveCfg.status, 200);
      assert.strictEqual(JSON.parse(saveCfg.text).config.markingMode, 'SINGLE_TOTAL');

      const entryJson = await makeRequest('GET', '/examinations/marks-entry?examId=ex-sch-01&classId=c-05&subjectId=sub-01', null, {
        Cookie: adminCookie,
        Accept: 'application/json',
      });
      assert.strictEqual(entryJson.status, 200);
      const data = JSON.parse(entryJson.text);
      assert.strictEqual(data.effectiveComponents.isSingleTotal, true);

      const saveRes = await makeRequest(
        'POST',
        '/examinations/marks-entry',
        {
          examId: 'ex-sch-01',
          classId: 'c-05',
          subjectId: 'sub-01',
          marksList: [{ studentId: 'stu-school-001', totalMarks: 78, isAbsent: false }],
        },
        { Cookie: adminCookie, Accept: 'application/json' }
      );
      assert.strictEqual(saveRes.status, 200);
      const savedData = JSON.parse(saveRes.text);
      assert.strictEqual(savedData.marks[0].totalMarks, 78);
      assert.strictEqual(savedData.marks[0].grade, 'A');

      const msRes = await makeRequest('GET', '/examinations/marksheet/stu-school-001?examId=ex-sch-01', null, {
        Cookie: adminCookie,
      });
      assert.strictEqual(msRes.status, 200);
      assert(msRes.text.includes('পাস নম্বর'), 'SINGLE_TOTAL marksheet must show Pass Marks column');
      assert(!msRes.text.includes('<th class="py-3 px-4 text-center">CQ</th>'), 'SINGLE_TOTAL marksheet must hide CQ sub-column');
    });

    await itAsync('3. COMPONENT_BASED mode + Subject Override validates active components & ignores disabled Practical', async () => {
      await makeRequest(
        'POST',
        '/admin/exams/settings',
        {
          markingMode: 'COMPONENT_BASED',
          enableCq: true,
          enableMcq: true,
          enablePractical: true,
          showAbsentCheckbox: true,
        },
        { Cookie: adminCookie, Accept: 'application/json' }
      );

      // Disable Practical for sub-01, enable CQ (pass 23) + MCQ (pass 10)
      const subRes = await makeRequest(
        'POST',
        '/admin/exams/subjects/sub-01/components',
        {
          hasCq: true,
          cqFullMarks: 70,
          cqPassMarks: 23,
          hasMcq: true,
          mcqFullMarks: 30,
          mcqPassMarks: 10,
          hasPractical: false,
          practicalFullMarks: 0,
          practicalPassMarks: 25,
        },
        { Cookie: adminCookie, Accept: 'application/json' }
      );
      assert.strictEqual(subRes.status, 200);

      // Student 1: CQ 60 + MCQ 20 + Practical 0 -> MUST PASS (Practical disabled!)
      // Student 2: CQ 60 + MCQ 5 -> MUST FAIL (below mcqPassMarks 10!)
      // Student 3: Absent -> ABS
      const saveRes = await makeRequest(
        'POST',
        '/examinations/marks-entry',
        {
          examId: 'ex-sch-01',
          classId: 'c-05',
          subjectId: 'sub-01',
          marksList: [
            { studentId: 'stu-school-001', cqMarks: 60, mcqMarks: 20, practicalMarks: 0, isAbsent: false },
            { studentId: 'stu-school-002', cqMarks: 60, mcqMarks: 5, practicalMarks: 0, isAbsent: false },
            { studentId: 'stu-abs-test', cqMarks: 50, mcqMarks: 20, isAbsent: true },
          ],
        },
        { Cookie: adminCookie, Accept: 'application/json' }
      );
      assert.strictEqual(saveRes.status, 200);
      const marks = JSON.parse(saveRes.text).marks;
      assert.strictEqual(marks[0].grade, 'A+', 'Student 1 should pass with A+ when Practical is disabled');
      assert.strictEqual(marks[1].grade, 'F', 'Student 2 should fail on MCQ pass mark');
      assert.strictEqual(marks[2].grade, 'ABS', 'Absent student must be marked ABS');
      assert.strictEqual(marks[2].totalMarks, 0);
    });
  } finally {
    server.close();
  }

  console.log(`\n📊 Step 39 Verification Summary: ${passed} passed, ${failed} failed.`);
  if (failed > 0) process.exit(1);
}

runTests().catch((err) => {
  console.error('Fatal test error:', err);
  process.exit(1);
});
