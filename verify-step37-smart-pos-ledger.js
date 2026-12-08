/**
 * Step 37 Verification Suite:
 * Month-Wise Auto-Due Billing & Smart POS Fee Collection System
 */

process.env.NODE_ENV = 'test';
process.env.DB_DISABLED = 'true';

const assert = require('assert');
const http = require('http');
const jwt = require('jsonwebtoken');

const userRepository = require('./src/repositories/user.repository');

const JWT_SECRET = process.env.JWT_SECRET || 'rizex-jwt-token-secret-production-grade-salt-key';
const TEST_PORT = 3138;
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
  console.log('\n🚀 Starting Step 37 Verification: Month-Wise Auto-Due Billing & Smart POS...\n');

  const app = require('./server');
  await new Promise((resolve) => {
    server = app.listen(TEST_PORT, '127.0.0.1', resolve);
  });

  try {
    const adminUser = await userRepository.findById('usr-admin-01');
    const teacherUser = await userRepository.findById('usr-teacher-01');
    const adminCookie = `rizex_token=${signToken(adminUser)}`;
    const teacherCookie = `rizex_token=${signToken(teacherUser)}`;

    let studentId;
    let janItem;
    let febItem;
    let decItem;
    let createdTx;

    await itAsync('1. Configure FeeHead BillingFrequency & Late Fine Rule', async () => {
      const res = await makeRequest(
        'POST',
        '/admin/accounts/fee-structure/heads/fh-02/billing',
        { billingFrequency: 'MONTHLY', lateFineAmount: 50, lateFineAfterDay: 10 },
        { Cookie: adminCookie, Accept: 'application/json' }
      );
      assert.strictEqual(res.status, 200);
      const data = JSON.parse(res.text);
      assert.strictEqual(data.success, true);
      assert.strictEqual(data.feeHead.billingFrequency, 'MONTHLY');
      assert.strictEqual(data.feeHead.lateFineAmount, 50);
    });

    await itAsync('2. 1-Click Sync Missing Monthly Dues generates ledgers for active students', async () => {
      const res = await makeRequest(
        'POST',
        '/admin/accounts/ledger/sync-dues',
        {},
        { Cookie: adminCookie, Accept: 'application/json' }
      );
      assert.strictEqual(res.status, 200);
      const data = JSON.parse(res.text);
      assert.strictEqual(data.success, true);
      assert(data.studentsProcessed >= 1);
      assert(data.createdCount >= 1);
    });

    await itAsync('3. Smart POS Page (/admin/accounts/collect-fee) & Student Ledger Lookup (12-Month Grid)', async () => {
      const pageRes = await makeRequest('GET', '/admin/accounts/collect-fee', null, { Cookie: adminCookie });
      assert.strictEqual(pageRes.status, 200);
      assert(pageRes.text.includes('স্মার্ট ফি কালেকশন POS'));
      assert(pageRes.text.includes("Alpine.data('feePos'"));

      const aliasRes = await makeRequest('GET', '/admin/fees/collect', null, { Cookie: adminCookie });
      assert.strictEqual(aliasRes.status, 302);
      assert.strictEqual(aliasRes.headers.location, '/admin/accounts/collect-fee');

      const searchRes = await makeRequest('GET', '/admin/accounts/collect-fee/students?q=RMSC', null, {
        Cookie: adminCookie,
        Accept: 'application/json',
      });
      assert.strictEqual(searchRes.status, 200);
      const students = JSON.parse(searchRes.text).students;
      assert(students.length >= 1);
      studentId = students[0].id;

      const ledgerRes = await makeRequest('GET', `/api/admin/accounts/student-pos/${studentId}`, null, {
        Cookie: adminCookie,
        Accept: 'application/json',
      });
      assert.strictEqual(ledgerRes.status, 200);
      const profile = JSON.parse(ledgerRes.text);
      assert.strictEqual(profile.success, true);
      assert.strictEqual(profile.months.length, 12, 'Months array must have 12 months (Jan-Dec)');
      assert.strictEqual(profile.monthlyGrid.length, 12, 'Monthly grid must have 12 months (Jan-Dec)');
      assert(Array.isArray(profile.otherFees), 'otherFees array must exist');
      janItem = profile.monthlyGrid[0].items[0];
      febItem = profile.monthlyGrid[1].items[0];
      decItem = profile.monthlyGrid[11].items[0];
      assert(janItem && febItem && decItem, 'Jan, Feb, Dec monthly ledger items must exist');
    });

    await itAsync('4. Smart POS Checkout supports Full, Partial, Advance, Late Fine Waive & Custom On-Demand Charge', async () => {
      const payRes = await makeRequest(
        'POST',
        '/api/admin/accounts/collect-pos',
        {
          studentId,
          paymentMethod: 'BKASH',
          sendSmsWhatsapp: true,
          items: [
            { ledgerId: janItem.id, waiveLateFine: true }, // Full Jan with late fine waived
            { ledgerId: febItem.id, payingAmount: 500 }, // Partial Feb
            { ledgerId: decItem.id }, // Advance Dec
            { customTitle: 'ID Card Replacement', customAmount: 200 }, // On-demand custom
          ],
        },
        { Cookie: adminCookie, Accept: 'application/json' }
      );
      assert.strictEqual(payRes.status, 201);
      const data = JSON.parse(payRes.text);
      assert.strictEqual(data.success, true);
      createdTx = data.transaction;
      assert(createdTx.receiptNumber.startsWith('POS-'));
      assert(data.invoice && data.invoice.id);

      // Verify updated ledger states (Jan=PAID, Feb=PARTIAL, Dec=PAID)
      const afterRes = await makeRequest('GET', `/admin/accounts/collect-fee/ledger/${studentId}`, null, {
        Cookie: adminCookie,
        Accept: 'application/json',
      });
      const after = JSON.parse(afterRes.text);
      assert.strictEqual(after.monthlyGrid[0].cardStatus, 'PAID');
      assert.strictEqual(after.monthlyGrid[1].cardStatus, 'PARTIAL');
      assert.strictEqual(after.monthlyGrid[11].cardStatus, 'PAID');
    });

    await itAsync('5. Void Transaction (Admin Only) reverts ledger items & RBAC blocks Teacher', async () => {
      const denied = await makeRequest(
        'POST',
        `/admin/accounts/collect-fee/transactions/${createdTx.id}/void`,
        { reason: 'Unauthorized attempt' },
        { Cookie: teacherCookie, Accept: 'application/json' }
      );
      assert.strictEqual(denied.status, 403);

      const voidRes = await makeRequest(
        'POST',
        `/admin/accounts/collect-fee/transactions/${createdTx.id}/void`,
        { reason: 'Wrong student selected' },
        { Cookie: adminCookie, Accept: 'application/json' }
      );
      assert.strictEqual(voidRes.status, 200);
      assert.strictEqual(JSON.parse(voidRes.text).transaction.status, 'VOIDED');

      // Verify Jan reverted from PAID back to DUE
      const revertedRes = await makeRequest('GET', `/admin/accounts/collect-fee/ledger/${studentId}`, null, {
        Cookie: adminCookie,
        Accept: 'application/json',
      });
      const reverted = JSON.parse(revertedRes.text);
      assert.notStrictEqual(reverted.monthlyGrid[0].cardStatus, 'PAID');
    });
  } finally {
    server.close();
  }

  console.log(`\n📊 Step 37 Verification Summary: ${passed} passed, ${failed} failed.`);
  if (failed > 0) process.exit(1);
}

runTests().catch((err) => {
  console.error('Fatal test error:', err);
  process.exit(1);
});
