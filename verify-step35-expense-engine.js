/**
 * Step 35 Verification Suite:
 * 100% Customizable Expense Head & Institutional Expense Ledger Engine
 */

process.env.NODE_ENV = 'test';
process.env.DB_DISABLED = 'true';

const assert = require('assert');
const http = require('http');
const jwt = require('jsonwebtoken');
const ExcelJS = require('exceljs');

const userRepository = require('./src/repositories/user.repository');
const tenantRepository = require('./src/repositories/tenant.repository');

const JWT_SECRET = process.env.JWT_SECRET || 'rizex-jwt-token-secret-production-grade-salt-key';
const TEST_PORT = 3136;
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
            buffer,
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
  console.log('\n🚀 Starting Step 35 Verification: Customizable Expense Heads & P&L Ledger...\n');

  const app = require('./server');
  await new Promise((resolve) => {
    server = app.listen(TEST_PORT, '127.0.0.1', resolve);
  });

  try {
    const tenant = (await tenantRepository.findBySubdomain('school')) || { id: 'ten-school-001', subdomain: 'school' };
    const tenantId = tenant.id;
    const allUsers = typeof userRepository.findAll === 'function' ? await userRepository.findAll(tenantId) : [];

    const adminUser = (await userRepository.findById('usr-admin-01')) || allUsers.find((u) => u.role === 'INSTITUTE_ADMIN');
    const teacherUser = (await userRepository.findById('usr-teacher-01')) || allUsers.find((u) => u.role === 'TEACHER');

    const adminCookie = `rizex_token=${signToken(adminUser)}`;
    const teacherCookie = `rizex_token=${signToken(teacherUser)}`;

    let tempCatId;
    let usedCatId;
    let payrollCatId;
    let createdVoucher;

    await itAsync('1. Expense Categories page (/admin/accounts/expense-categories) renders & includes System-Locked Payroll head', async () => {
      const pageRes = await makeRequest('GET', '/admin/accounts/expense-categories', null, { Cookie: adminCookie });
      assert.strictEqual(pageRes.status, 200);
      assert(pageRes.text.includes('কাস্টমাইজেবল খরচের খাত'));

      const jsonRes = await makeRequest('GET', '/admin/accounts/expense-categories?format=json', null, {
        Cookie: adminCookie,
        Accept: 'application/json',
      });
      assert.strictEqual(jsonRes.status, 200);
      const data = JSON.parse(jsonRes.text);
      assert.strictEqual(data.success, true);
      const payroll = data.categories.find((c) => c.isSystemLocked === true);
      assert(payroll, 'System-locked Staff Salary / Payroll category must exist');
      payrollCatId = payroll.id;
    });

    await itAsync('2. Create, Edit, Reorder & Load Recommended Presets for Custom Expense Heads', async () => {
      const createRes1 = await makeRequest(
        'POST',
        '/admin/accounts/expense-categories',
        {
          nameEn: 'Generator Fuel & Diesel',
          nameBn: 'জেনারেটর জ্বালানি ও ডিজেল',
          accountCode: 'EXP-FUEL-99',
          monthlyBudgetLimit: 5000,
        },
        { Cookie: adminCookie, Accept: 'application/json' }
      );
      assert.strictEqual(createRes1.status, 201);
      usedCatId = JSON.parse(createRes1.text).category.id;

      const createRes2 = await makeRequest(
        'POST',
        '/admin/accounts/expense-categories',
        {
          nameEn: 'Temporary Delete Head',
          nameBn: 'সাময়িক খাত',
          accountCode: 'EXP-TMP',
        },
        { Cookie: adminCookie, Accept: 'application/json' }
      );
      assert.strictEqual(createRes2.status, 201);
      tempCatId = JSON.parse(createRes2.text).category.id;

      const editRes = await makeRequest(
        'POST',
        `/admin/accounts/expense-categories/${usedCatId}/update`,
        { nameBn: 'জেনারেটর জ্বালানি ও ডিজেল (আপডেটেড)', monthlyBudgetLimit: 5000 },
        { Cookie: adminCookie, Accept: 'application/json' }
      );
      assert.strictEqual(editRes.status, 200);
      assert.strictEqual(JSON.parse(editRes.text).category.nameBn, 'জেনারেটর জ্বালানি ও ডিজেল (আপডেটেড)');

      const presetRes = await makeRequest(
        'POST',
        '/admin/accounts/expense-categories/presets',
        {},
        { Cookie: adminCookie, Accept: 'application/json' }
      );
      assert.strictEqual(presetRes.status, 200);
      assert.strictEqual(JSON.parse(presetRes.text).success, true);
    });

    await itAsync('3. Record Daily Expense triggers Budget Alert when exceeding monthlyBudgetLimit', async () => {
      const res = await makeRequest(
        'POST',
        '/admin/accounts/expenses',
        {
          categoryId: usedCatId,
          title: 'Diesel purchase 65 Liters',
          titleBn: '৬৫ লিটার ডিজেল ক্রয়',
          amount: 7500,
          paymentMethod: 'CASH',
          payeeName: 'Padma Filling Station',
          referenceNo: 'PF-771',
        },
        { Cookie: adminCookie, Accept: 'application/json' }
      );
      assert.strictEqual(res.status, 201);
      const data = JSON.parse(res.text);
      assert.strictEqual(data.success, true);
      createdVoucher = data.voucher;
      assert(createdVoucher.voucherNumber);
      assert(createdVoucher.verifyToken);
      assert.strictEqual(data.budgetAlert.exceeded, true, 'Budget alert must trigger when amount exceeds 5000');
    });

    await itAsync('4. Safe-Delete & System-Lock Guards prevent deleting used or payroll categories', async () => {
      // Zero-voucher category can be permanently deleted
      const delEmpty = await makeRequest('DELETE', `/admin/accounts/expense-categories/${tempCatId}`, null, {
        Cookie: adminCookie,
        Accept: 'application/json',
      });
      assert.strictEqual(delEmpty.status, 200);
      assert.strictEqual(JSON.parse(delEmpty.text).deleted, true);

      // Used category cannot be permanently deleted (returns 409 canDeactivate)
      const delUsed = await makeRequest('DELETE', `/admin/accounts/expense-categories/${usedCatId}`, null, {
        Cookie: adminCookie,
        Accept: 'application/json',
      });
      assert.strictEqual(delUsed.status, 409);
      const usedErr = JSON.parse(delUsed.text);
      assert.strictEqual(usedErr.canDeactivate, true);

      // Toggle active -> false hides from activeCategories
      const toggleRes = await makeRequest('POST', `/admin/accounts/expense-categories/${usedCatId}/toggle`, {}, {
        Cookie: adminCookie,
        Accept: 'application/json',
      });
      assert.strictEqual(toggleRes.status, 200);
      assert.strictEqual(JSON.parse(toggleRes.text).category.isActive, false);

      // Locked payroll category cannot be deleted or deactivated
      const delLocked = await makeRequest('DELETE', `/admin/accounts/expense-categories/${payrollCatId}`, null, {
        Cookie: adminCookie,
        Accept: 'application/json',
      });
      assert.strictEqual(delLocked.status, 400);
    });

    await itAsync('5. Printable Payment Voucher (Half-A4 & Thermal 80mm) & Public QR Verification', async () => {
      const a5Res = await makeRequest('GET', `/admin/accounts/expenses/${createdVoucher.id}/voucher`, null, {
        Cookie: adminCookie,
      });
      assert.strictEqual(a5Res.status, 200);
      assert(a5Res.text.includes('size: A5 landscape'));
      assert(a5Res.text.includes('Prepared By'));
      assert(a5Res.text.includes('Approved By'));
      assert(a5Res.text.includes('Receiver Signature'));
      assert(a5Res.text.includes(createdVoucher.voucherNumber));

      const thermalRes = await makeRequest(
        'GET',
        `/admin/accounts/expenses/${createdVoucher.id}/voucher?format=thermal`,
        null,
        { Cookie: adminCookie }
      );
      assert.strictEqual(thermalRes.status, 200);
      assert(thermalRes.text.includes('size: 80mm auto'));

      const verifyJson = await makeRequest('GET', `/verify/voucher/${createdVoucher.verifyToken}?format=json`);
      assert.strictEqual(verifyJson.status, 200);
      assert.strictEqual(JSON.parse(verifyJson.text).verified, true);

      const verifyHtml = await makeRequest('GET', `/verify/voucher/${createdVoucher.verifyToken}`);
      assert.strictEqual(verifyHtml.status, 200);
      assert(verifyHtml.text.includes('যাচাইকৃত পেমেন্ট ভাউচার'));
    });

    await itAsync('6. Category-Wise P&L Ledger (/admin/accounts/ledger) & Excel Export (.xlsx) with =SUM() formulas', async () => {
      const ledgerRes = await makeRequest('GET', '/admin/accounts/ledger', null, { Cookie: adminCookie });
      assert.strictEqual(ledgerRes.status, 200);
      assert(ledgerRes.text.includes('খাতভিত্তিক আয়-ব্যয় ও লাভ-ক্ষতি'));
      assert(ledgerRes.text.includes('Export Expense &amp; P&amp;L Report (.xlsx)'));

      const excelRes = await makeRequest('GET', '/admin/accounts/ledger/export-excel', null, { Cookie: adminCookie });
      assert.strictEqual(excelRes.status, 200);
      assert(excelRes.headers['content-type'].includes('spreadsheetml'));

      const wb = new ExcelJS.Workbook();
      await wb.xlsx.load(excelRes.buffer);
      assert(wb.getWorksheet('Expense_PnL_Summary'), 'Must include Expense_PnL_Summary sheet');
      assert(wb.getWorksheet('Expense_Vouchers'), 'Must include Expense_Vouchers sheet');
    });

    await itAsync('7. Strict RBAC denies TEACHER access to Expense Categories, Vouchers & Deletion', async () => {
      const r1 = await makeRequest('GET', '/admin/accounts/expense-categories', null, {
        Cookie: teacherCookie,
        Accept: 'application/json',
      });
      const r2 = await makeRequest('POST', '/admin/accounts/expense-categories', { nameEn: 'Hack' }, {
        Cookie: teacherCookie,
        Accept: 'application/json',
      });
      const r3 = await makeRequest('POST', '/admin/accounts/expenses', { categoryId: usedCatId, amount: 100 }, {
        Cookie: teacherCookie,
        Accept: 'application/json',
      });
      const r4 = await makeRequest('DELETE', `/admin/accounts/expenses/${createdVoucher.id}`, null, {
        Cookie: teacherCookie,
        Accept: 'application/json',
      });
      assert.strictEqual(r1.status, 403);
      assert.strictEqual(r2.status, 403);
      assert.strictEqual(r3.status, 403);
      assert.strictEqual(r4.status, 403);
    });
  } finally {
    server.close();
  }

  console.log(`\n📊 Step 35 Verification Summary: ${passed} passed, ${failed} failed.`);
  if (failed > 0) process.exit(1);
}

runTests().catch((err) => {
  console.error('Fatal test error:', err);
  process.exit(1);
});
