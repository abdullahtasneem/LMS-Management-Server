/**
 * Step 33 Verification Suite:
 * Enterprise Excel (.xlsx / .csv) Export, Print-Ready Formatting & Bulk Import Engine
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
const TEST_PORT = 3134;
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

function makeRequest(method, reqPath, body = null, headers = {}) {
  return new Promise((resolve, reject) => {
    const defaultHeaders = {
      Host: 'school.rizexems.com',
      Accept: '*/*',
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
          const text = buffer.toString('utf8');
          let json = null;
          try { json = JSON.parse(text); } catch (e) {}
          resolve({ status: res.statusCode, headers: res.headers, buffer, body: text, json });
        });
      }
    );
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

function buildMultipartExcelBody(fieldName, filename, fileBuffer, extraFields = {}) {
  const boundary = '----RizeXExcelBoundary' + Date.now();
  const parts = [];
  for (const [k, v] of Object.entries(extraFields)) {
    parts.push(Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="${k}"\r\n\r\n${v}\r\n`));
  }
  parts.push(Buffer.from(
    `--${boundary}\r\nContent-Disposition: form-data; name="${fieldName}"; filename="${filename}"\r\nContent-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet\r\n\r\n`
  ));
  parts.push(fileBuffer);
  parts.push(Buffer.from(`\r\n--${boundary}--\r\n`));
  return { boundary, payload: Buffer.concat(parts) };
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
  console.log('\n=====================================================================');
  console.log('📊 Step 33 Test Suite: Enterprise Excel Export & Bulk Import Engine');
  console.log('=====================================================================\n');

  app = require('./server');
  await new Promise((resolve) => {
    server = app.listen(TEST_PORT, () => {
      console.log(`  🌐 Test server listening on http://127.0.0.1:${TEST_PORT}`);
      resolve();
    });
  });

  const adminUser = await userRepository.findById('usr-admin-01');
  const superUser = await userRepository.findById('usr-super-01');
  const teacherUser = await userRepository.findById('usr-teacher-01');

  const adminCookie = `rizex_token=${signToken(adminUser)}`;
  const superCookie = `rizex_token=${signToken(superUser)}`;
  const teacherCookie = `rizex_token=${signToken(teacherUser)}`;

  console.log('--- 1. Branded Print-Ready Excel Exports & Formulas ---');

  await itAsync('GET /admin/students/export-excel generates branded .xlsx with Institutional Header, pageSetup & =SUM()', async () => {
    const res = await makeRequest('GET', '/admin/students/export-excel?columns=studentIdCode,fullName,customMonthlyFee', null, {
      Cookie: adminCookie,
    });
    assert.strictEqual(res.status, 200);
    assert.ok(res.headers['content-type'].includes('spreadsheetml.sheet'));

    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(res.buffer);
    const ws = wb.worksheets[0];
    assert.ok(ws, 'Missing worksheet');
    assert.ok(String(ws.getCell('A1').value).length > 3, 'Missing institute header');
    assert.strictEqual(ws.pageSetup.fitToPage, true);
    assert.strictEqual(ws.pageSetup.fitToWidth, 1);
    assert.strictEqual(ws.pageSetup.printTitlesRow, '1:6');

    const lastRow = ws.getRow(ws.rowCount);
    assert.strictEqual(lastRow.getCell(1).value, 'GRAND TOTAL');
    assert.ok(String(lastRow.getCell(3).value?.formula || '').startsWith('SUM('), 'Expected =SUM() formula in total row');
  });

  await itAsync('GET /admin/students/export-excel?format=csv returns UTF-8 BOM CSV', async () => {
    const res = await makeRequest('GET', '/admin/students/export-excel?format=csv', null, { Cookie: adminCookie });
    assert.strictEqual(res.status, 200);
    assert.ok(res.headers['content-type'].includes('text/csv'));
    assert.ok(res.body.startsWith('\uFEFF'), 'Missing UTF-8 BOM');
    assert.ok(res.body.includes('RMSC-2026-0001'));
  });

  await itAsync('GET /admin/attendance/export-excel generates 31-day Matrix with COUNTIF & % formulas', async () => {
    const res = await makeRequest('GET', '/admin/attendance/export-excel?month=2026-12', null, { Cookie: adminCookie });
    assert.strictEqual(res.status, 200);
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(res.buffer);
    const ws = wb.worksheets[0];
    assert.strictEqual(ws.pageSetup.orientation, 'landscape');
    const row7 = ws.getRow(7);
    const hasCountIf = Array.from({ length: ws.columnCount }, (_, i) => String(row7.getCell(i + 1).value?.formula || ''))
      .some((f) => f.includes('COUNTIF('));
    assert.ok(hasCountIf, 'Expected COUNTIF formula in attendance matrix');
  });

  await itAsync('GET /admin/exams/ex-sch-01/export-excel generates Multi-Tab Broadsheet & Subject Summary', async () => {
    const res = await makeRequest('GET', '/admin/exams/ex-sch-01/export-excel', null, { Cookie: adminCookie });
    assert.strictEqual(res.status, 200);
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(res.buffer);
    assert.strictEqual(wb.worksheets.length, 2, 'Expected 2 worksheets in Exam Tabulation workbook');
    assert.strictEqual(wb.worksheets[0].name, 'Tabulation Broadsheet');
    assert.strictEqual(wb.worksheets[1].name, 'Subject Pass-Fail Summary');
  });

  await itAsync('Accounts, HR Staff & Super Admin Exports succeed & enforce RBAC', async () => {
    const acc = await makeRequest('GET', '/admin/accounts/export-excel?ledger=ALL', null, { Cookie: adminCookie });
    assert.strictEqual(acc.status, 200);
    const wbAcc = new ExcelJS.Workbook();
    await wbAcc.xlsx.load(acc.buffer);
    assert.strictEqual(wbAcc.worksheets.length, 4);

    const hr = await makeRequest('GET', '/admin/hr/staff/export-excel', null, { Cookie: adminCookie });
    assert.strictEqual(hr.status, 200);

    // Teacher strictly denied HR export (403)
    const hrDenied = await makeRequest('GET', '/admin/hr/staff/export-excel', null, { Cookie: teacherCookie });
    assert.strictEqual(hrDenied.status, 403);

    // Super Admin Tenants export works for SUPER_ADMIN and blocks regular teacher
    const saOk = await makeRequest('GET', '/super-admin/tenants/export-excel', null, {
      Host: 'admin.rizexems.com',
      Cookie: superCookie,
    });
    assert.strictEqual(saOk.status, 200);

    const saDenied = await makeRequest('GET', '/super-admin/tenants/export-excel', null, {
      Host: 'admin.rizexems.com',
      Cookie: teacherCookie,
    });
    assert.strictEqual(saDenied.status, 403);
  });

  console.log('\n--- 2. Bulk Excel Import Templates, Validation Preview & Quota Commit ---');

  await itAsync('GET /admin/excel/import/template?type=STUDENTS returns sample .xlsx with dropdowns', async () => {
    const res = await makeRequest('GET', '/admin/excel/import/template?type=STUDENTS', null, { Cookie: adminCookie });
    assert.strictEqual(res.status, 200);
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(res.buffer);
    assert.strictEqual(wb.worksheets[0].name, 'Students_Import');
  });

  let validImportPayload = null;
  await itAsync('POST /admin/excel/import/preview validates rows & catches duplicate Student ID', async () => {
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('Students_Import');
    ws.addRow(['studentIdCode', 'fullName', 'fullNameBn', 'className', 'sectionName', 'rollNumber', 'gender', 'fatherName', 'guardianPhone']);
    ws.addRow(['RMSC-2026-9901', 'Bulk Test Student', 'বাল্ক শিক্ষার্থী', 'Class 10', 'Padma (A)', 88, 'MALE', 'Father Test', '01711888999']);
    ws.addRow(['RMSC-2026-0001', 'Duplicate ID Row', 'ডুপ্লিকেট', 'Class 10', 'Padma (A)', 89, 'MALE', 'Father Dup', '01711888998']);
    const buf = await wb.xlsx.writeBuffer();

    const { boundary, payload } = buildMultipartExcelBody('excelFile', 'students.xlsx', Buffer.from(buf), { type: 'STUDENTS' });
    const res = await makeRequest('POST', '/admin/excel/import/preview', payload, {
      Cookie: adminCookie,
      'Content-Type': `multipart/form-data; boundary=${boundary}`,
      'Content-Length': payload.length,
    });

    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.json.success, true);
    assert.strictEqual(res.json.summary.total, 2);
    assert.strictEqual(res.json.summary.validCount, 1);
    assert.strictEqual(res.json.summary.errorCount, 1);
    validImportPayload = res.json.rows.filter((r) => r.valid);
  });

  await itAsync('POST /admin/excel/import/commit enforces maxStudentsLimit quota & commits valid rows', async () => {
    const tenant = await tenantRepository.findById('ten-school-001');
    const origLimit = tenant.maxStudentsLimit;
    tenant.maxStudentsLimit = 1; // Force quota exceeded

    const blocked = await makeRequest(
      'POST',
      '/admin/excel/import/commit',
      { type: 'STUDENTS', rows: validImportPayload },
      { Cookie: adminCookie }
    );
    assert.strictEqual(blocked.status, 403);
    assert.strictEqual(blocked.json.code, 'STUDENT_QUOTA_EXCEEDED');

    tenant.maxStudentsLimit = origLimit; // Restore
    const ok = await makeRequest(
      'POST',
      '/admin/excel/import/commit',
      { type: 'STUDENTS', rows: validImportPayload },
      { Cookie: adminCookie }
    );
    assert.strictEqual(ok.status, 200);
    assert.strictEqual(ok.json.importedCount, 1);
  });

  console.log('\n--- 3. UI Integration Check Across All 6 Modules ---');

  await itAsync('All module UI pages render Export Excel (.xlsx) button & Bulk Import page renders', async () => {
    const pages = ['/admin/students', '/attendance', '/examinations', '/accounts/invoices', '/admin/hr', '/admin/excel/import'];
    for (const p of pages) {
      const res = await makeRequest('GET', p, null, { Cookie: adminCookie });
      assert.strictEqual(res.status, 200, `${p} returned ${res.status}`);
      if (p !== '/admin/excel/import') {
        assert.ok(res.body.includes('Export Excel (.xlsx)'), `${p} missing Export Excel (.xlsx)`);
      } else {
        assert.ok(res.body.includes('bulkExcelImporter'));
      }
    }
  });

  if (server) server.close();

  console.log('\n=====================================================================');
  console.log(`📊 Step 33 Results: ${passed} Passed, ${failed} Failed`);
  console.log('=====================================================================\n');

  if (failed > 0) process.exit(1);
}

runTests().catch((err) => {
  console.error('❌ FATAL ERROR:', err);
  if (server) server.close();
  process.exit(1);
});
