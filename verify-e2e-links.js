/**
 * End-to-End Link & Error Verification Suite
 * Verifies that:
 * 1. Super Admin layout and console render without error.
 * 2. Tenant session & cookie persistence preserves tenant context on relative links.
 * 3. Safe fallback defaults to 'school' for any inner route if no tenant is set.
 * 4. Cross-links between Students, Accounts, Fees, Receipts, Attendance, Hifz, Classes, Payroll all return HTTP 200.
 * 5. All 4 institutions (School, College, Alia Madrasa, Qawmi Madrasa) navigate cleanly.
 */

const http = require('http');

process.env.NODE_ENV = 'test';
process.env.DB_DISABLED = 'true';
process.env.PORT = '3097';

const app = require('./server');

let server;

function makeRequest(path, options = {}) {
  return new Promise((resolve, reject) => {
    const defaultHeaders = {
      Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
    };

    const reqOptions = {
      hostname: '127.0.0.1',
      port: 3097,
      path,
      method: options.method || 'GET',
      headers: { ...defaultHeaders, ...(options.headers || {}) },
    };

    const req = http.request(reqOptions, res => {
      let data = '';
      res.on('data', chunk => (data += chunk));
      res.on('end', () => {
        resolve({
          statusCode: res.statusCode,
          headers: res.headers,
          body: data,
        });
      });
    });

    req.on('error', reject);

    if (options.body) {
      if (typeof options.body === 'object') {
        req.write(JSON.stringify(options.body));
      } else {
        req.write(options.body);
      }
    }
    req.end();
  });
}

function extractCookies(res) {
  const setCookie = res.headers['set-cookie'];
  if (!setCookie) return '';
  return setCookie.map(c => c.split(';')[0]).join('; ');
}

async function runTests() {
  console.log('================================================================');
  console.log('   RizeX EduCloud - End-to-End Navigation & Link Verification');
  console.log('================================================================');

  server = app.listen(3097);
  await new Promise(r => setTimeout(r, 600));

  let passed = 0;
  let failed = 0;

  async function test(name, fn) {
    try {
      await fn();
      console.log(`  ✓ [PASS] ${name}`);
      passed++;
    } catch (err) {
      console.error(`  ✕ [FAIL] ${name}:`, err.message);
      failed++;
    }
  }

  try {
    // 1. Super Admin Layout & Console
    await test('1. GET /?tenant=admin renders Super Admin Platform Console and Layout', async () => {
      const res = await makeRequest('/?tenant=admin');
      if (res.statusCode !== 200) throw new Error(`Expected 200, got ${res.statusCode}`);
      if (!res.body.includes('RizeX Multi-Tenant Platform Console')) {
        throw new Error('Body missing platform title');
      }
      if (!res.body.includes('ROOT ADMIN')) {
        throw new Error('Body missing ROOT ADMIN badge');
      }
    });

    // 2. Safe Fallback on direct root URL
    await test('2. GET / (fresh visitor) displays Super Admin Portal without 500 error', async () => {
      const res = await makeRequest('/');
      if (res.statusCode !== 200) throw new Error(`Expected 200, got ${res.statusCode}`);
      if (!res.body.includes('RizeX Multi-Tenant Platform Console')) {
        throw new Error('Root page did not render console');
      }
    });

    // 3. Safe Fallback on direct internal URL (e.g. /students) without tenant param
    let studentCookie = '';
    await test('3. GET /students without ?tenant defaults safely to school tenant', async () => {
      const res = await makeRequest('/students');
      if (res.statusCode !== 200) throw new Error(`Expected 200, got ${res.statusCode}`);
      if (!res.body.includes('Model School') && !res.body.includes('স্কুল')) {
        throw new Error('Expected default school tenant');
      }
      studentCookie = extractCookies(res);
    });

    // 4. Session & Cookie Persistence from /?tenant=school
    let schoolCookies = '';
    await test('4. GET /?tenant=school establishes persistent tenant context', async () => {
      const res = await makeRequest('/?tenant=school');
      if (res.statusCode !== 200) throw new Error(`Expected 200, got ${res.statusCode}`);
      if (!res.body.includes('Model School') && !res.body.includes('স্কুল')) {
        throw new Error('Expected school dashboard');
      }
      schoolCookies = extractCookies(res);
      if (!schoolCookies.includes('rizex_tenant=school')) {
        throw new Error('rizex_tenant cookie not set');
      }
    });

    // 5. Subsequent Link Navigation WITHOUT ?tenant=... (Testing Session/Cookie Persistence)
    await test('5. GET /students with cookie preserves school tenant (HTTP 200)', async () => {
      const res = await makeRequest('/students', { headers: { Cookie: schoolCookies } });
      if (res.statusCode !== 200) throw new Error(`Expected 200, got ${res.statusCode}`);
      if (!res.body.includes('RMSC-2026-0001')) throw new Error('Missing student ID code');
    });

    await test('6. GET /students/admission wizard preserves tenant (HTTP 200)', async () => {
      const res = await makeRequest('/students/admission', { headers: { Cookie: schoolCookies } });
      if (res.statusCode !== 200) throw new Error(`Expected 200, got ${res.statusCode}`);
      if (!res.body.includes('ভর্তি ফরম') && !res.body.includes('Admission')) throw new Error('Missing admission form');
    });

    await test('7. GET /students/stu-school-001 profile displays Accounts tab and action links', async () => {
      const res = await makeRequest('/students/stu-school-001', { headers: { Cookie: schoolCookies } });
      if (res.statusCode !== 200) throw new Error(`Expected 200, got ${res.statusCode}`);
      if (!res.body.includes('হিসাব ও ফি হিস্টোরি')) throw new Error('Missing accounts tab');
      if (!res.body.includes('/accounts/invoices/create?studentIdCode=')) throw new Error('Missing invoice create link');
    });

    await test('8. GET /students/stu-school-001/id-card renders digital ID card (HTTP 200)', async () => {
      const res = await makeRequest('/students/stu-school-001/id-card', { headers: { Cookie: schoolCookies } });
      if (res.statusCode !== 200) throw new Error(`Expected 200, got ${res.statusCode}`);
      if (!res.body.includes('STUDENT IDENTITY CARD')) throw new Error('Missing ID card title');
    });

    await test('9. GET /students/stu-school-001/testimonial renders certificate (HTTP 200)', async () => {
      const res = await makeRequest('/students/stu-school-001/testimonial', { headers: { Cookie: schoolCookies } });
      if (res.statusCode !== 200) throw new Error(`Expected 200, got ${res.statusCode}`);
      if (!res.body.includes('প্রশংসাপত্র') && !res.body.includes('TESTIMONIAL')) throw new Error('Missing testimonial header');
    });

    await test('10. GET /attendance renders attendance table (HTTP 200)', async () => {
      const res = await makeRequest('/attendance', { headers: { Cookie: schoolCookies } });
      if (res.statusCode !== 200) throw new Error(`Expected 200, got ${res.statusCode}`);
      if (!res.body.includes('দৈনিক ক্লাসহাজিরা') && !res.body.includes('Attendance')) throw new Error('Missing attendance table');
    });

    await test('11. GET /academic/classes renders classes (HTTP 200)', async () => {
      const res = await makeRequest('/academic/classes', { headers: { Cookie: schoolCookies } });
      if (res.statusCode !== 200) throw new Error(`Expected 200, got ${res.statusCode}`);
      if (!res.body.includes('শ্রেণি ও মারহালাসমূহ')) throw new Error('Missing classes directory');
    });

    await test('12. GET /academic/subjects renders subjects (HTTP 200)', async () => {
      const res = await makeRequest('/academic/subjects', { headers: { Cookie: schoolCookies } });
      if (res.statusCode !== 200) throw new Error(`Expected 200, got ${res.statusCode}`);
      if (!res.body.includes('নির্ধারিত বিষয়তালিকা')) throw new Error('Missing subjects directory');
    });

    await test('13. GET /accounts/invoices fee directory renders (HTTP 200)', async () => {
      const res = await makeRequest('/accounts/invoices', { headers: { Cookie: schoolCookies } });
      if (res.statusCode !== 200) throw new Error(`Expected 200, got ${res.statusCode}`);
      if (!res.body.includes('ফি আদায় ও ইনভয়েস ব্যবস্থাপনা')) throw new Error('Missing invoice header');
    });

    await test('14. GET /accounts/invoices/create?studentIdCode=RMSC-2026-0001 pre-fills student ID', async () => {
      const res = await makeRequest('/accounts/invoices/create?studentIdCode=RMSC-2026-0001', { headers: { Cookie: schoolCookies } });
      if (res.statusCode !== 200) throw new Error(`Expected 200, got ${res.statusCode}`);
      if (!res.body.includes('RMSC-2026-0001')) throw new Error('Failed to pre-fill studentIdCode');
    });

    await test('15. GET /accounts/invoices/inv-sch-001 invoice show links to student profile', async () => {
      const res = await makeRequest('/accounts/invoices/inv-sch-001', { headers: { Cookie: schoolCookies } });
      if (res.statusCode !== 200) throw new Error(`Expected 200, got ${res.statusCode}`);
      if (!res.body.includes('/students/stu-school-001')) throw new Error('Invoice not linked to student profile');
    });

    await test('16. GET /accounts/invoices/inv-sch-001/receipt-thermal renders POS receipt (HTTP 200)', async () => {
      const res = await makeRequest('/accounts/invoices/inv-sch-001/receipt-thermal', { headers: { Cookie: schoolCookies } });
      if (res.statusCode !== 200) throw new Error(`Expected 200, got ${res.statusCode}`);
      if (!res.body.includes('MONEY RECEIPT')) throw new Error('Missing thermal receipt title');
    });

    await test('17. GET /accounts/invoices/inv-sch-001/receipt-a4 renders A4 money receipt (HTTP 200)', async () => {
      const res = await makeRequest('/accounts/invoices/inv-sch-001/receipt-a4', { headers: { Cookie: schoolCookies } });
      if (res.statusCode !== 200) throw new Error(`Expected 200, got ${res.statusCode}`);
      if (!res.body.includes('STUDENT COPY')) throw new Error('Missing A4 receipt copy');
    });

    await test('18. GET /accounts/expenses renders expense ledger (HTTP 200)', async () => {
      const res = await makeRequest('/accounts/expenses', { headers: { Cookie: schoolCookies } });
      if (res.statusCode !== 200) throw new Error(`Expected 200, got ${res.statusCode}`);
      if (!res.body.includes('দৈনিক আয়-ব্যয় খতিয়ান')) throw new Error('Missing expense ledger header');
    });

    await test('19. GET /accounts/balance-sheet renders statement (HTTP 200)', async () => {
      const res = await makeRequest('/accounts/balance-sheet', { headers: { Cookie: schoolCookies } });
      if (res.statusCode !== 200) throw new Error(`Expected 200, got ${res.statusCode}`);
      if (!res.body.includes('ব্যালেন্স শিট ও আর্থিক লাভ-ক্ষতি বিবরণী')) throw new Error('Missing balance sheet header');
    });

    await test('20. GET /accounts/payroll renders staff salary sheet (HTTP 200)', async () => {
      const res = await makeRequest('/accounts/payroll', { headers: { Cookie: schoolCookies } });
      if (res.statusCode !== 200) throw new Error(`Expected 200, got ${res.statusCode}`);
      if (!res.body.includes('কর্মকর্তা ও শিক্ষক বেতন ব্যবস্থাপনা')) throw new Error('Missing payroll header');
    });

    // 21. Multi-Tenant Switching Tests
    let collegeCookies = '';
    await test('21. Switch to College: GET /?tenant=college loads College dashboard & updates cookies', async () => {
      const res = await makeRequest('/?tenant=college');
      if (res.statusCode !== 200) throw new Error(`Expected 200, got ${res.statusCode}`);
      if (!res.body.includes('কলেজ') && !res.body.includes('College')) throw new Error('Expected college dashboard');
      collegeCookies = extractCookies(res);
      if (!collegeCookies.includes('rizex_tenant=college')) throw new Error('Failed to update tenant cookie');
    });

    await test('22. College relative link GET /students preserves college context (HTTP 200)', async () => {
      const res = await makeRequest('/students', { headers: { Cookie: collegeCookies } });
      if (res.statusCode !== 200) throw new Error(`Expected 200, got ${res.statusCode}`);
      if (!res.body.includes('RIC-2026')) throw new Error('Expected college student IDs');
    });

    let qawmiCookies = '';
    await test('23. Switch to Qawmi: GET /?tenant=qawmi loads Qawmi dashboard & Hifz Tracker', async () => {
      const res = await makeRequest('/?tenant=qawmi');
      if (res.statusCode !== 200) throw new Error(`Expected 200, got ${res.statusCode}`);
      if (!res.body.includes('কওমি') && !res.body.includes('দারুল উলূম')) throw new Error('Expected qawmi dashboard');
      qawmiCookies = extractCookies(res);
    });

    await test('24. Qawmi relative link GET /hifz loads Daily Hifz tracker (HTTP 200)', async () => {
      const res = await makeRequest('/hifz', { headers: { Cookie: qawmiCookies } });
      if (res.statusCode !== 200) throw new Error(`Expected 200, got ${res.statusCode}`);
      if (!res.body.includes('ছবক, ছবকী ও মনজিল') && !res.body.includes('কওমি মাদ্রাসা ও হিফজখানা')) {
        throw new Error('Missing Hifz tracker');
      }
    });

    await test('25. Switch to Alia Madrasa: GET /?tenant=aliamadrasa loads Alia dashboard (HTTP 200)', async () => {
      const res = await makeRequest('/?tenant=aliamadrasa');
      if (res.statusCode !== 200) throw new Error(`Expected 200, got ${res.statusCode}`);
      if (!res.body.includes('আলিয়া মাদ্রাসা') && !res.body.includes('Alia')) throw new Error('Expected Alia dashboard');
    });

    await test('26. Return to Super Admin: GET /?tenant=admin clears tenant session', async () => {
      const res = await makeRequest('/?tenant=admin');
      if (res.statusCode !== 200) throw new Error(`Expected 200, got ${res.statusCode}`);
      if (!res.body.includes('RizeX Multi-Tenant Platform Console')) throw new Error('Failed to return to admin console');
    });

  } finally {
    if (server) {
      server.close();
    }
  }

  console.log('================================================================');
  console.log(`  Tests Completed: ${passed} PASSED, ${failed} FAILED`);
  console.log('================================================================');

  if (failed > 0) {
    process.exit(1);
  }
}

runTests().catch(err => {
  console.error('Fatal error running verification tests:', err);
  process.exit(1);
});
