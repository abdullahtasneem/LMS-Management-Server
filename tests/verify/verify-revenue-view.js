/**
 * Automated Verification Suite for Super Admin Revenue & Billing View Fix
 * Verifies both standard browser HTML dashboard navigation and clean JSON API endpoints
 */

const http = require('http');

let passedTests = 0;
let failedTests = 0;

function assert(condition, testName) {
  if (condition) {
    passedTests++;
    console.log(`  [PASS] ${testName}`);
  } else {
    failedTests++;
    console.error(`  [FAIL] ${testName}`);
  }
}

function makeRequest(options, postData = null) {
  return new Promise((resolve, reject) => {
    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => {
        resolve({
          status: res.statusCode,
          headers: res.headers,
          body: data,
          json: () => {
            try {
              return JSON.parse(data);
            } catch (e) {
              return null;
            }
          },
        });
      });
    });

    req.on('error', (err) => reject(err));
    if (postData) {
      req.write(postData);
    }
    req.end();
  });
}

async function runVerification() {
  console.log('================================================================');
  console.log('  Running Automated Verification: Super Admin Revenue Module');
  console.log('================================================================\n');

  try {
    // 1. Super Admin Authentication
    console.log('--- Phase 1: Super Admin Authentication ---');
    const loginPayload = JSON.stringify({ identifier: 'superadmin', password: 'admin123' });
    const loginRes = await makeRequest(
      {
        hostname: 'localhost',
        port: 3000,
        path: '/auth/login',
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(loginPayload),
        },
      },
      loginPayload
    );

    const setCookies = loginRes.headers['set-cookie'] || [];
    const authCookie = setCookies.map((c) => c.split(';')[0]).join('; ');
    assert(loginRes.status === 200 || loginRes.status === 302, 'Super Admin logged in successfully');
    assert(authCookie.length > 0, 'Session/JWT Cookie obtained');

    // 2. Standard Browser Navigation: GET /super-admin/revenue with text/html
    console.log('\n--- Phase 2: Standard Browser Navigation (GET /super-admin/revenue) ---');
    const browserRes = await makeRequest({
      hostname: 'localhost',
      port: 3000,
      path: '/super-admin/revenue',
      method: 'GET',
      headers: {
        Cookie: authCookie,
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
      },
    });

    assert(browserRes.status === 200, 'Browser request to /super-admin/revenue returns HTTP 200');
    assert(
      (browserRes.headers['content-type'] || '').includes('text/html'),
      `Content-Type is text/html (received: ${browserRes.headers['content-type']})`
    );
    assert(browserRes.body.includes('<!DOCTYPE html>'), 'Renders full HTML document with <!DOCTYPE html>');
    assert(
      browserRes.body.includes('প্ল্যাটফর্ম রেভিনিউ ও SaaS অ্যানালিটিক্স'),
      'HTML contains page title "প্ল্যাটফর্ম রেভিনিউ ও SaaS অ্যানালিটিক্স"'
    );
    assert(browserRes.body.includes('FINANCIAL KPI'), 'HTML contains "FINANCIAL KPI" header badge');

    // 3. Verify KPI Summary Cards
    console.log('\n--- Phase 3: KPI Summary Cards Verification ---');
    assert(browserRes.body.includes('মাসিক আয় (MRR)'), 'KPI Card 1: Monthly Recurring Revenue (MRR) present');
    assert(browserRes.body.includes('বার্ষিক রান রেট (ARR)'), 'KPI Card 2: Annual Run Rate (ARR) present');
    assert(browserRes.body.includes('সক্রিয় গ্রাহক (Active)'), 'KPI Card 3: Active Subscribers present');
    assert(browserRes.body.includes('ট্রায়াল গ্রাহক (Trial)'), 'KPI Card 4: Trial Subscribers present');
    assert(browserRes.body.includes('স্থগিত ও মেয়াদোত্তীর্ণ'), 'KPI Card 5: Suspended / Expired Subscribers present');
    assert(browserRes.body.includes('BDT / নিয়মিত মাসিক বিলিং'), 'Currency label BDT rendered');

    // 4. Verify Visual Plan Breakdown (All 5 Tiers)
    console.log('\n--- Phase 4: Visual Plan Breakdown (5 Specialized Tiers) ---');
    assert(browserRes.body.includes('Standard School Pro'), 'Plan 1: Standard School Pro card rendered');
    assert(browserRes.body.includes('College Enterprise'), 'Plan 2: College Enterprise card rendered');
    assert(browserRes.body.includes('Madrasa Pro'), 'Plan 3: Madrasa Pro card rendered');
    assert(browserRes.body.includes('Qawmi Darul Uloom Plan'), 'Plan 4: Qawmi Darul Uloom Plan card rendered');
    assert(browserRes.body.includes('University Cloud Enterprise'), 'Plan 5: University Cloud Enterprise card rendered');
    assert(browserRes.body.includes('৳ ৫,০০০/মাস'), 'School Pro monthly price tag rendered');
    assert(browserRes.body.includes('৳ ১২,০০০/মাস'), 'College Enterprise monthly price tag rendered');
    assert(browserRes.body.includes('৳ ৪,৫০০/মাস'), 'Madrasa Pro monthly price tag rendered');
    assert(browserRes.body.includes('৳ ৩,৫০০/মাস'), 'Qawmi Plan monthly price tag rendered');
    assert(browserRes.body.includes('৳ ২৫,০০০/মাস'), 'University Cloud monthly price tag rendered');

    // 5. Verify Institutional Billing Ledger Table
    console.log('\n--- Phase 5: Institutional Billing History Table ---');
    assert(browserRes.body.includes('প্রতিষ্ঠানভিত্তিক বিস্তারিত বিলিং ও সাবস্ক্রিপশন হিস্ট্রি লেজার'), 'Table header rendered');
    assert(browserRes.body.includes('বিলিং সাইকেল'), 'Table has Billing Cycle column');
    assert(browserRes.body.includes('পরবর্তী রিনিউয়াল'), 'Table has Next Renewal column');
    assert(browserRes.body.includes('RMSC'), 'Table lists School tenant code RMSC');
    assert(browserRes.body.includes('RIC'), 'Table lists College tenant code RIC');
    assert(browserRes.body.includes('AHAM'), 'Table lists Alia Madrasa tenant code AHAM');
    assert(browserRes.body.includes('JIDU'), 'Table lists Qawmi Madrasa tenant code JIDU');
    assert(browserRes.body.includes('RIU') || browserRes.body.includes('UGC-9912'), 'Table lists University code RIU / UGC-9912');
    assert(browserRes.body.includes('RDAX'), 'Table lists Expired Demo tenant RDAX');
    assert(browserRes.body.includes('মেয়াদোত্তীর্ণ'), 'Expired tenant shows "মেয়াদোত্তীর্ণ" badge');
    assert(browserRes.body.includes('সক্রিয়'), 'Active tenants show "সক্রিয়" badge');
    assert(browserRes.body.includes('/super-admin/impersonate/'), 'Impersonate login shortcuts present');

    // 6. Verify Mixed Accept Header Bug Fix (Chrome/Firefox with Accept: text/html,application/json,*/*)
    console.log('\n--- Phase 6: Mixed Accept Header Bug Fix Verification ---');
    const mixedAcceptRes = await makeRequest({
      hostname: 'localhost',
      port: 3000,
      path: '/super-admin/revenue',
      method: 'GET',
      headers: {
        Cookie: authCookie,
        Accept: 'text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8',
      },
    });

    assert(mixedAcceptRes.status === 200, 'Mixed Accept header returns HTTP 200');
    assert(
      (mixedAcceptRes.headers['content-type'] || '').includes('text/html'),
      'Mixed Accept header renders HTML dashboard, NOT raw JSON'
    );
    assert(mixedAcceptRes.body.includes('<!DOCTYPE html>'), 'Mixed Accept header renders complete HTML document');

    // 7. Verify Dedicated REST API Endpoint: GET /api/super-admin/revenue
    console.log('\n--- Phase 7: Dedicated REST API Endpoint (/api/super-admin/revenue) ---');
    const apiRes = await makeRequest({
      hostname: 'localhost',
      port: 3000,
      path: '/api/super-admin/revenue',
      method: 'GET',
      headers: { Cookie: authCookie },
    });

    assert(apiRes.status === 200, 'GET /api/super-admin/revenue returns HTTP 200');
    assert(
      (apiRes.headers['content-type'] || '').includes('application/json'),
      `API Content-Type is application/json (received: ${apiRes.headers['content-type']})`
    );
    const apiJson = apiRes.json();
    assert(apiJson && apiJson.success === true, 'API payload has success: true');
    assert(apiJson && typeof apiJson.revenue === 'object', 'API payload contains revenue object');
    assert(apiJson.revenue.totalMRR >= 50000, `API revenue.totalMRR >= 50000 BDT (actual: ${apiJson?.revenue?.totalMRR})`);
    assert(apiJson.revenue.totalARR >= 600000, `API revenue.totalARR >= 600000 BDT (actual: ${apiJson?.revenue?.totalARR})`);
    assert(apiJson.revenue.currency === 'BDT', 'API revenue currency is BDT');
    assert(apiJson.revenue.activeSubscribers >= 5, `API activeSubscribers is >= 5 (actual: ${apiJson?.revenue?.activeSubscribers})`);
    assert(apiJson.revenue.expiredSubscribers === 1, `API expiredSubscribers is 1 (actual: ${apiJson?.revenue?.expiredSubscribers})`);
    assert(
      apiJson.revenue.planBreakdown && apiJson.revenue.planBreakdown['University Cloud Enterprise'] === 1,
      'API planBreakdown includes University Cloud Enterprise'
    );
    assert(
      apiJson.revenue.planBreakdown && apiJson.revenue.planBreakdown['Standard School Pro'] >= 1,
      'API planBreakdown includes Standard School Pro'
    );

    // 8. Verify Query Parameter Format: GET /super-admin/revenue?format=json
    console.log('\n--- Phase 8: Query Parameter JSON Endpoint (?format=json) ---');
    const queryFormatRes = await makeRequest({
      hostname: 'localhost',
      port: 3000,
      path: '/super-admin/revenue?format=json',
      method: 'GET',
      headers: { Cookie: authCookie },
    });

    assert(queryFormatRes.status === 200, 'GET /super-admin/revenue?format=json returns HTTP 200');
    assert(
      (queryFormatRes.headers['content-type'] || '').includes('application/json'),
      'format=json returns application/json Content-Type'
    );
    const queryJson = queryFormatRes.json();
    assert(queryJson && queryJson.success === true, 'format=json response has success: true');
    assert(queryJson && queryJson.revenue.totalMRR >= 50000, 'format=json returns totalMRR >= 50000');

    // 9. Verify Explicit JSON Path: GET /super-admin/revenue/json
    console.log('\n--- Phase 9: Explicit JSON Path (/super-admin/revenue/json) ---');
    const jsonPathRes = await makeRequest({
      hostname: 'localhost',
      port: 3000,
      path: '/super-admin/revenue/json',
      method: 'GET',
      headers: { Cookie: authCookie },
    });

    assert(jsonPathRes.status === 200, 'GET /super-admin/revenue/json returns HTTP 200');
    assert(
      (jsonPathRes.headers['content-type'] || '').includes('application/json'),
      '/revenue/json returns application/json'
    );
    const jsonPathData = jsonPathRes.json();
    assert(jsonPathData && jsonPathData.success === true, '/revenue/json returns success: true');

    // 10. Verify Accept: application/json without text/html
    console.log('\n--- Phase 10: Strict Accept: application/json Header ---');
    const strictJsonRes = await makeRequest({
      hostname: 'localhost',
      port: 3000,
      path: '/super-admin/revenue',
      method: 'GET',
      headers: {
        Cookie: authCookie,
        Accept: 'application/json',
      },
    });

    assert(strictJsonRes.status === 200, 'Strict Accept: application/json returns HTTP 200');
    assert(
      (strictJsonRes.headers['content-type'] || '').includes('application/json'),
      'Strict Accept: application/json returns application/json'
    );
    const strictData = strictJsonRes.json();
    assert(strictData && strictData.success === true, 'Strict Accept returns success: true');

    // 11. Verify Navigation Links across the Super Admin Portal
    console.log('\n--- Phase 11: Navigation Bar & Sidebar Links Check ---');
    const dashboardRes = await makeRequest({
      hostname: 'localhost',
      port: 3000,
      path: '/super-admin',
      method: 'GET',
      headers: { Cookie: authCookie },
    });

    assert(dashboardRes.status === 200, 'GET /super-admin returns HTTP 200');
    assert(
      dashboardRes.body.includes('href="/super-admin/revenue"'),
      'Super Admin dashboard contains link to /super-admin/revenue'
    );
    assert(
      dashboardRes.body.includes('রেভিনিউ ও বিলিং'),
      'Layout header contains "রেভিনিউ ও বিলিং" navigation tab'
    );
    assert(
      dashboardRes.body.includes('টেন্যান্ট কনসোল'),
      'Layout header contains "টেন্যান্ট কনসোল" navigation tab'
    );

    console.log('\n================================================================');
    console.log(`  VERIFICATION RESULTS: ${passedTests} PASSED, ${failedTests} FAILED`);
    console.log('================================================================\n');

    if (failedTests > 0) {
      process.exit(1);
    }
  } catch (err) {
    console.error('Unexpected error during verification:', err);
    process.exit(1);
  }
}

runVerification();
