/**
 * Verification Test for Bug 1 and Bug 2:
 * 1. Bug 1: Clean Alpine.data refactor for Communication Settings (zero JS code leaked, safe JSON hydration)
 * 2. Bug 2: Content negotiation for Super Admin Revenue (text/html returns styled EJS view, application/json returns API JSON)
 */

process.env.NODE_ENV = 'test';
process.env.DB_DISABLED = 'true';

const http = require('http');
const app = require('./server');

const TEST_PORT = 3121;
let server;

function request(method, path, headers = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port: TEST_PORT,
        path,
        method,
        headers: {
          Host: 'school.rizexems.com',
          ...headers,
        },
      },
      (res) => {
        let data = '';
        res.on('data', (chunk) => (data += chunk));
        res.on('end', () => {
          let json = null;
          try {
            json = JSON.parse(data);
          } catch (_) {}
          resolve({
            status: res.statusCode,
            headers: res.headers,
            body: data,
            json,
          });
        });
      }
    );
    req.on('error', reject);
    req.end();
  });
}

function extractCookie(headers, cookieName = 'rizex_token') {
  const setCookie = headers['set-cookie'];
  if (!setCookie) return null;
  const cookies = Array.isArray(setCookie) ? setCookie : [setCookie];
  for (const c of cookies) {
    if (c.startsWith(cookieName + '=')) {
      return c.split(';')[0];
    }
  }
  return null;
}

async function run() {
  console.log('\n🚀 Running Bug 1 and Bug 2 Verification Suite...\n');
  server = app.listen(TEST_PORT);
  await new Promise((r) => setTimeout(r, 500));

  let passed = 0;
  let failed = 0;

  function it(name, ok, msg) {
    if (ok) {
      console.log(`  ✅ ${name}`);
      passed++;
    } else {
      console.error(`  ❌ ${name}: ${msg}`);
      failed++;
    }
  }

  try {
    // 1. Log in as Super Admin
    const loginRes = await new Promise((resolve) => {
      const payload = JSON.stringify({ identifier: 'superadmin', password: 'admin123' });
      const req = http.request(
        {
          hostname: '127.0.0.1',
          port: TEST_PORT,
          path: '/auth/login',
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Content-Length': Buffer.byteLength(payload),
          },
        },
        (res) => {
          resolve({ headers: res.headers, status: res.statusCode });
        }
      );
      req.write(payload);
      req.end();
    });

    const superAdminCookie = extractCookie(loginRes.headers);
    it('Super Admin logged in', !!superAdminCookie, 'Cookie missing');

    // ==========================================
    // BUG 1 TESTS: COMMUNICATION SETTINGS
    // ==========================================
    const commRes = await request('GET', '/settings/communication', {
      Accept: 'text/html',
      Cookie: superAdminCookie,
    });

    it('GET /settings/communication returns HTTP 200', commRes.status === 200, `Got ${commRes.status}`);

    it(
      'Uses safe <script id="students-data" type="application/json"> hydration block',
      commRes.body.includes('<script id="students-data" type="application/json">'),
      'students-data script block missing'
    );

    it(
      'Uses clean <div class="space-y-6" x-data="commSettings"> binding',
      commRes.body.includes('x-data="commSettings"'),
      'Missing clean x-data="commSettings" attribute'
    );

    it(
      'Registers component via Alpine.data("commSettings", ...)',
      commRes.body.includes('Alpine.data(\'commSettings\''),
      'Missing Alpine.data registration in script'
    );

    it(
      'Does NOT leak raw JS code like "s.id === studentId); if (!st) return;" in HTML',
      !commRes.body.includes('s.id === studentId); if (!st) return;'),
      'Raw JavaScript code still leaking into HTML markup!'
    );

    it(
      'Communication container x-data is cleanly bound to "commSettings" without inline object literal',
      commRes.body.includes('<div class="space-y-6" x-data="commSettings">'),
      'Missing <div class="space-y-6" x-data="commSettings">'
    );

    // ==========================================
    // BUG 2 TESTS: SUPER ADMIN REVENUE
    // ==========================================
    
    // Test 2a: Browser Navigation request (Accept: text/html)
    const browserRevenueRes = await request('GET', '/super-admin/revenue', {
      Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      Cookie: superAdminCookie,
    });

    it('Browser GET /super-admin/revenue returns HTTP 200', browserRevenueRes.status === 200, `Got ${browserRevenueRes.status}`);

    it(
      'Browser navigation renders full styled HTML layout (not raw JSON)',
      browserRevenueRes.body.includes('<!DOCTYPE html>') && browserRevenueRes.body.includes('RizeX EduCloud'),
      'Did not render styled HTML layout'
    );

    it(
      'Browser navigation displays Revenue Analytics page heading and MRR',
      browserRevenueRes.body.includes('প্ল্যাটফর্ম রেভিনিউ ও SaaS অ্যানালিটিক্স') &&
      browserRevenueRes.body.includes('মাসিক রিকারিং রেভিনিউ (MRR)'),
      'Missing revenue dashboard heading/KPIs'
    );

    it(
      'Browser navigation does NOT output raw JSON root',
      !browserRevenueRes.body.trim().startsWith('{') && browserRevenueRes.json === null,
      'Page returned raw JSON to browser instead of HTML view!'
    );

    // Test 2b: API request (Accept: application/json)
    const apiRevenueRes = await request('GET', '/super-admin/revenue', {
      Accept: 'application/json',
      Cookie: superAdminCookie,
    });

    it('API GET /super-admin/revenue returns HTTP 200', apiRevenueRes.status === 200, `Got ${apiRevenueRes.status}`);

    it(
      'API request returns valid JSON with success: true and revenue stats',
      apiRevenueRes.json && apiRevenueRes.json.success === true && typeof apiRevenueRes.json.revenue?.totalMRR === 'number',
      `Invalid API JSON response: ${apiRevenueRes.body.slice(0, 100)}`
    );

    // Test 2c: Query parameter ?format=json
    const queryJsonRes = await request('GET', '/super-admin/revenue?format=json', {
      Cookie: superAdminCookie,
    });

    it(
      'GET /super-admin/revenue?format=json returns JSON',
      queryJsonRes.json && queryJsonRes.json.success === true,
      'Query format=json did not return JSON'
    );

  } catch (err) {
    console.error('Test execution error:', err);
    failed++;
  } finally {
    server.close();
  }

  console.log(`\n=======================================================`);
  console.log(`  Tests Passed: ${passed}`);
  console.log(`  Tests Failed: ${failed}`);
  console.log(`=======================================================\n`);

  if (failed > 0) process.exit(1);
  process.exit(0);
}

run();
