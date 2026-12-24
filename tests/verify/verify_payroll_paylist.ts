const assert = require('assert');
process.env.DB_DISABLED = 'true';
process.env.NODE_ENV = 'test';

const app = require('../../server');

async function run() {
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  const loginRes = await fetch(`${baseUrl}/auth/login?tenant=school`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ username: 'admin', password: 'admin123' }),
  });
  const setCookies = loginRes.headers.getSetCookie ? loginRes.headers.getSetCookie() : [loginRes.headers.get('set-cookie')].filter(Boolean);
  const cookieHeader = setCookies.map((c) => c.split(';')[0]).join('; ');
  const jsonHeaders = { Cookie: cookieHeader, 'Content-Type': 'application/json', Accept: 'application/json' };
  const htmlHeaders = { Cookie: cookieHeader };

  // 1. HTML Pay List renders with month navigation & Alpine component
  const now = new Date();
  const curM = now.getMonth() + 1;
  const curY = now.getFullYear();
  const htmlRes = await fetch(`${baseUrl}/accounts/payroll?tenant=school`, { headers: htmlHeaders });
  assert.strictEqual(htmlRes.status, 200);
  const html = await htmlRes.text();
  assert(html.includes('payrollPayList'), 'Pay List Alpine component must render');
  assert(html.includes('type="month"'), 'Calendar month picker must render');

  // 2. JSON Pay List for a clean future month (2027-05)
  const listRes = await fetch(`${baseUrl}/accounts/payroll?tenant=school&month=5&year=2027`, { headers: jsonHeaders });
  assert.strictEqual(listRes.status, 200);
  const listJson = await listRes.json();
  assert(listJson.sheets.length >= 2, 'Must return all staff rows');
  const staffA = listJson.sheets[0];
  const staffB = listJson.sheets[1];
  assert.strictEqual(staffA.advanceTaken, 0);
  assert.strictEqual(staffA.payStatus, 'UNPAID');

  // 3. Record advance on staffA, leave staffB with 0 advance
  const advRes = await fetch(`${baseUrl}/accounts/payroll/advances?tenant=school`, {
    method: 'POST',
    headers: jsonHeaders,
    body: JSON.stringify({ profileId: staffA.profileId, amount: 3000, month: 5, year: 2027, reason: 'Medical' }),
  });
  assert.strictEqual(advRes.status, 201);

  const afterAdvRes = await fetch(`${baseUrl}/accounts/payroll?tenant=school&month=5&year=2027`, { headers: jsonHeaders });
  const afterAdvJson = await afterAdvRes.json();
  const updatedA = afterAdvJson.sheets.find((s) => s.profileId === staffA.profileId);
  const untouchedB = afterAdvJson.sheets.find((s) => s.profileId === staffB.profileId);
  assert.strictEqual(updatedA.advanceTaken, 3000);
  assert.strictEqual(updatedA.payStatus, 'ADVANCE_TAKEN');
  assert.strictEqual(updatedA.remainingDue, Math.max(0, updatedA.grossSalary - 3000) + updatedA.priorMonthDue);
  assert.strictEqual(untouchedB.advanceTaken, 0);
  assert.strictEqual(untouchedB.payStatus, 'UNPAID');

  // 4. Overpayment guard
  const overRes = await fetch(`${baseUrl}/accounts/payroll/${updatedA.id}/disburse?tenant=school`, {
    method: 'POST',
    headers: jsonHeaders,
    body: JSON.stringify({ paidAmount: updatedA.remainingDue + 5000, paymentMethod: 'CASH' }),
  });
  assert.strictEqual(overRes.status, 400, 'Overpayment must be rejected unless allowAdvance=true');

  // 5. Partial payment -> PARTIAL, then remaining -> PAID + Payslip 200
  const partRes = await fetch(`${baseUrl}/accounts/payroll/${updatedA.id}/disburse?tenant=school`, {
    method: 'POST',
    headers: jsonHeaders,
    body: JSON.stringify({ paidAmount: 1000, paymentMethod: 'CASH' }),
  });
  assert.strictEqual(partRes.status, 200);
  const partJson = await partRes.json();
  assert.strictEqual(partJson.sheet.status, 'PARTIAL');

  const fullRes = await fetch(`${baseUrl}/accounts/payroll/${updatedA.id}/disburse?tenant=school`, {
    method: 'POST',
    headers: jsonHeaders,
    body: JSON.stringify({ paidAmount: partJson.sheet.dueBalance, paymentMethod: 'BANK_TRANSFER' }),
  });
  assert.strictEqual(fullRes.status, 200);
  const fullJson = await fullRes.json();
  assert.strictEqual(fullJson.sheet.status, 'DISBURSED');

  const slipRes = await fetch(`${baseUrl}/accounts/payroll/${updatedA.id}/payslip?tenant=school`, { headers: htmlHeaders });
  assert.strictEqual(slipRes.status, 200);

  server.close();
  console.log('ALL PAYROLL PAY LIST VERIFICATIONS PASSED!');
}

run().catch((err) => {
  console.error('PAYROLL VERIFICATION FAILED:', err);
  process.exit(1);
});
