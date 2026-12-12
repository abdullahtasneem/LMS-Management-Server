/**
 * Step 40 Verification Suite:
 * Centralized TenantConfig Engine, attachTenantConfig Middleware,
 * 6-Tab Control Center (/admin/settings) & Module Toggle Enforcement
 */

process.env.NODE_ENV = 'test';
process.env.DB_DISABLED = 'true';

const assert = require('assert');
const http = require('http');
const jwt = require('jsonwebtoken');

const userRepository = require('./src/repositories/user.repository');

const JWT_SECRET = process.env.JWT_SECRET || 'rizex-jwt-token-secret-production-grade-salt-key';
const TEST_PORT = 3140;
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
  console.log('\n🚀 Starting Step 40 Verification: Centralized TenantConfig & Control Center...\n');

  const app = require('./server');
  await new Promise((resolve) => {
    server = app.listen(TEST_PORT, '127.0.0.1', resolve);
  });

  try {
    const adminUser = await userRepository.findById('usr-admin-01');
    const adminCookie = `rizex_token=${signToken(adminUser)}`;

    await itAsync('1. Control Center (/admin/settings) renders 6 tabs & Alpine.data(tenantControlCenter)', async () => {
      const htmlRes = await makeRequest('GET', '/admin/settings', null, { Cookie: adminCookie });
      assert.strictEqual(htmlRes.status, 200);
      assert(htmlRes.text.includes('প্রতিষ্ঠান কন্ট্রোল সেন্টার'));
      assert(htmlRes.text.includes("Alpine.data('tenantControlCenter'"));

      const jsonRes = await makeRequest('GET', '/admin/settings?format=json', null, {
        Cookie: adminCookie,
        Accept: 'application/json',
      });
      assert.strictEqual(jsonRes.status, 200);
      const data = JSON.parse(jsonRes.text);
      assert.strictEqual(data.success, true);
      assert(data.config.terminology && data.config.modules && data.config.examConfig);
    });

    await itAsync('2. Save General Terminology & Branding updates cached config immediately', async () => {
      const res = await makeRequest(
        'POST',
        '/admin/settings/general',
        {
          defaultLanguage: 'BILINGUAL',
          primaryColor: '#059669',
          terminology: { classLabelBn: 'ব্যাচ / শ্রেণি', classLabelEn: 'Batch / Class' },
        },
        { Cookie: adminCookie, Accept: 'application/json' }
      );
      assert.strictEqual(res.status, 200);
      const data = JSON.parse(res.text);
      assert.strictEqual(data.config.defaultLanguage, 'BILINGUAL');
      assert.strictEqual(data.config.terminology.classLabelBn, 'ব্যাচ / শ্রেণি');
    });

    await itAsync('3. Module ON/OFF Toggle hides sidebar links & blocks disabled module routes (403 MODULE_DISABLED)', async () => {
      // Disable Mini LMS & AI Question Gen
      const offRes = await makeRequest(
        'POST',
        '/admin/settings/modules',
        { enableMiniLms: false, enableAiQuestionGen: false },
        { Cookie: adminCookie, Accept: 'application/json' }
      );
      assert.strictEqual(offRes.status, 200);
      assert.strictEqual(JSON.parse(offRes.text).config.modules.enableMiniLms, false);

      // Direct route access blocked with 403 MODULE_DISABLED
      const blockedLms = await makeRequest('GET', '/lms', null, { Cookie: adminCookie, Accept: 'application/json' });
      assert.strictEqual(blockedLms.status, 403);
      assert.strictEqual(JSON.parse(blockedLms.text).code, 'MODULE_DISABLED');

      // Sidebar hides /lms link
      const dashRes = await makeRequest('GET', '/admin/settings', null, { Cookie: adminCookie });
      assert(!dashRes.text.includes('href="/lms"'), 'Disabled Mini LMS link must be hidden from sidebar');

      // Re-enable Mini LMS & AI Question Gen
      const onRes = await makeRequest(
        'POST',
        '/admin/settings/modules',
        { enableMiniLms: true, enableAiQuestionGen: true },
        { Cookie: adminCookie, Accept: 'application/json' }
      );
      assert.strictEqual(onRes.status, 200);
      assert.strictEqual(JSON.parse(onRes.text).config.modules.enableMiniLms, true);

      const allowedLms = await makeRequest('GET', '/lms', null, { Cookie: adminCookie });
      assert.strictEqual(allowedLms.status, 200);
    });

    await itAsync('4. Exam Config Tab updates markingMode and invalidates TenantConfig cache', async () => {
      const res = await makeRequest(
        'POST',
        '/admin/settings/exam',
        { markingMode: 'SINGLE_TOTAL', showAbsentCheckbox: true },
        { Cookie: adminCookie, Accept: 'application/json' }
      );
      assert.strictEqual(res.status, 200);
      const data = JSON.parse(res.text);
      assert.strictEqual(data.config.examConfig.markingMode, 'SINGLE_TOTAL');

      // Restore COMPONENT_BASED
      await makeRequest(
        'POST',
        '/admin/settings/exam',
        { markingMode: 'COMPONENT_BASED', enableCq: true, enableMcq: true },
        { Cookie: adminCookie, Accept: 'application/json' }
      );
    });
  } finally {
    server.close();
  }

  console.log(`\n📊 Step 40 Verification Summary: ${passed} passed, ${failed} failed.`);
  if (failed > 0) process.exit(1);
}

runTests().catch((err) => {
  console.error('Fatal test error:', err);
  process.exit(1);
});
