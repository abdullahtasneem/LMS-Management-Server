/**
 * Automated Verification Suite for Step 9:
 * Full-Stack Audit, Route Synchronization, Global Error Handling & Toast Notifications
 */

const http = require('http');
const fs = require('fs');
const path = require('path');

process.env.NODE_ENV = 'test';
process.env.DB_DISABLED = 'true';

const app = require('./server');
const TEST_PORT = 3109;

let server;
let passed = 0;
let failed = 0;

function assert(condition, testName) {
  if (condition) {
    console.log(`\x1b[32m✔ PASS:\x1b[0m ${testName}`);
    passed++;
  } else {
    console.error(`\x1b[31m✘ FAIL:\x1b[0m ${testName}`);
    failed++;
  }
}

function request(options, postData = null) {
  return new Promise((resolve, reject) => {
    const defaultHeaders = {
      'Cookie': 'rizex_tenant=school',
      'Accept': options.headers?.Accept || 'text/html,application/xhtml+xml',
    };
    const reqHeaders = { ...defaultHeaders, ...options.headers };
    let payload = null;
    if (postData) {
      payload = typeof postData === 'string' ? postData : JSON.stringify(postData);
      reqHeaders['Content-Length'] = Buffer.byteLength(payload);
    }

    const reqOptions = {
      hostname: '127.0.0.1',
      port: TEST_PORT,
      path: options.path,
      method: options.method || 'GET',
      headers: reqHeaders,
    };

    const req = http.request(reqOptions, (res) => {
      let data = '';
      res.on('data', (chunk) => (data += chunk));
      res.on('end', () => {
        resolve({
          statusCode: res.statusCode,
          headers: res.headers,
          body: data,
        });
      });
    });

    req.on('error', reject);

    if (payload) {
      req.write(payload);
    }
    req.end();
  });
}

async function runTests() {
  console.log('\n======================================================');
  console.log('  RizeX Step 9 Verification: Full-Stack Audit & Hardening');
  console.log('======================================================\n');

  try {
    // -----------------------------------------------------------------
    // 1. Toast Notification Partial & Modern Web Guidance Check
    // -----------------------------------------------------------------
    const toastPath = path.join(__dirname, 'src/views/partials/toast.ejs');
    assert(fs.existsSync(toastPath), 'Toast notification partial (src/views/partials/toast.ejs) exists');

    const toastContent = fs.readFileSync(toastPath, 'utf8');
    assert(toastContent.includes('role="status"'), 'Toast includes ARIA live container role="status"');
    assert(toastContent.includes('aria-live="polite"'), 'Toast includes ARIA live politeness setting');
    assert(toastContent.includes('pauseTimer'), 'Toast supports timer pausing on hover or focus (Modern Web Guidance)');
    assert(toastContent.includes('aria-label="Dismiss notification"'), 'Toast includes accessible dismiss button');
    assert(toastContent.includes("window.addEventListener('toast'"), 'Toast listens to dynamic window custom events');

    const mainLayoutContent = fs.readFileSync(path.join(__dirname, 'src/views/layouts/main.ejs'), 'utf8');
    assert(mainLayoutContent.includes("include('../partials/toast')"), 'Main layout includes toast notification partial');

    // -----------------------------------------------------------------
    // 2. Global Error Handling & 404 / 500 Responses
    // -----------------------------------------------------------------
    // HTML 404
    const html404 = await request({ path: '/non-existent-web-page-test-12345?tenant=school' });
    assert(html404.statusCode === 404, 'HTML request to non-existent route returns 404 status');
    assert(html404.body.includes('404') && html404.body.includes('পেজটি পাওয়া যায়নি'), 'HTML 404 renders friendly localized Bengali 404 page');

    // JSON API 404
    const api404 = await request({
      path: '/api/v1/unknown-endpoint-endpoint-xyz',
      headers: { 'Accept': 'application/json' },
    });
    assert(api404.statusCode === 404, 'API request to unknown route returns 404 status');
    const api404Json = JSON.parse(api404.body);
    assert(api404Json.success === false && api404Json.message.includes('API endpoint not found'), 'API 404 returns structured JSON error');

    // -----------------------------------------------------------------
    // 3. Route Synchronization & Method Fallbacks
    // -----------------------------------------------------------------
    // Accounts module fallbacks
    const invCash = await request({ path: '/accounts/invoices/inv-sch-001/collect-cash?tenant=school' });
    assert(invCash.statusCode === 302, 'GET /accounts/invoices/:id/collect-cash gracefully redirects (302)');

    const invBulk = await request({ path: '/accounts/invoices/bulk-generate?tenant=school' });
    assert(invBulk.statusCode === 302, 'GET /accounts/invoices/bulk-generate gracefully redirects (302)');

    const payGen = await request({ path: '/accounts/payroll/generate?tenant=school' });
    assert(payGen.statusCode === 302, 'GET /accounts/payroll/generate gracefully redirects (302)');

    const payDis = await request({ path: '/accounts/payroll/ss-01/disburse?tenant=school' });
    assert(payDis.statusCode === 302, 'GET /accounts/payroll/:id/disburse gracefully redirects (302)');

    const paySlip = await request({ path: '/accounts/payroll/ss-01/payslip?tenant=school' });
    assert(paySlip.statusCode === 200, 'GET /accounts/payroll/ss-01/payslip renders printable salary slip (200)');

    // CMS Admin module fallbacks
    const cmsCfg = await request({ path: '/settings/cms/config?tenant=school' });
    assert(cmsCfg.statusCode === 302, 'GET /settings/cms/config gracefully redirects to CMS index (302)');

    const cmsNot = await request({ path: '/settings/cms/notices?tenant=school' });
    assert(cmsNot.statusCode === 302, 'GET /settings/cms/notices gracefully redirects to CMS index (302)');

    const cmsGal = await request({ path: '/settings/cms/gallery?tenant=school' });
    assert(cmsGal.statusCode === 302, 'GET /settings/cms/gallery gracefully redirects to CMS index (302)');

    // Communication settings module fallbacks
    const commSms = await request({ path: '/settings/communication/sms?tenant=school' });
    assert(commSms.statusCode === 302, 'GET /settings/communication/sms gracefully redirects to settings (302)');

    const commN8n = await request({ path: '/settings/communication/n8n?tenant=school' });
    assert(commN8n.statusCode === 302, 'GET /settings/communication/n8n gracefully redirects to settings (302)');

    const commCron = await request({ path: '/settings/communication/run-cron-defaulters?tenant=school' });
    assert(commCron.statusCode === 302, 'GET /settings/communication/run-cron-defaulters gracefully redirects (302)');

    // Gate Pass module fallbacks
    const gpReqOtp = await request({ path: '/gatepass/request-otp?tenant=school' });
    assert(gpReqOtp.statusCode === 302, 'GET /gatepass/request-otp gracefully redirects to gatepass index (302)');

    const gpVerOtp = await request({ path: '/gatepass/verify-otp?tenant=school' });
    assert(gpVerOtp.statusCode === 302, 'GET /gatepass/verify-otp gracefully redirects to gatepass index (302)');

    // Public CMS Website Results Search (both GET and POST)
    const siteResultsGet = await request({ path: '/site/results/search?tenant=school' });
    assert(siteResultsGet.statusCode === 200, 'GET /site/results/search returns public search page without error (200)');
    assert(siteResultsGet.body.includes('পরীক্ষার ফলাফল অনুসন্ধান'), 'GET /site/results/search renders result query form');

    const siteResultsPost = await request({
      path: '/site/results/search?tenant=school',
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
    }, 'studentIdCode=RMSC-2026-0001&examType=অর্ধবার্ষিক&year=2026');
    assert(siteResultsPost.statusCode === 200, 'POST /site/results/search returns student result page (200)');
    assert(siteResultsPost.body.includes('তাহমিদুর রহমান') || siteResultsPost.body.includes('Tahmidur Rahman'), 'POST /site/results/search displays student academic result data');

    // AI Generator fallbacks
    const aiGenFall = await request({ path: '/ai-generator/generate?tenant=school' });
    assert(aiGenFall.statusCode === 302, 'GET /ai-generator/generate gracefully redirects to generator (302)');

    const aiGenPrint = await request({ path: '/ai-generator/ai-gen-sch-001/print?tenant=school' });
    assert(aiGenPrint.statusCode === 200, 'GET /ai-generator/:id/print renders printable question paper (200)');

    // Payment initiate fallback
    const payInit = await request({ path: '/api/v1/payment/bkash/initiate?tenant=school' });
    assert(payInit.statusCode === 302, 'GET /api/v1/payment/:gateway/initiate gracefully redirects (302)');

    // LMS fallbacks
    const lmsSub = await request({ path: '/lms/lms-mat-001/submit?tenant=school' });
    assert(lmsSub.statusCode === 302, 'GET /lms/:id/submit gracefully redirects to material (302)');

    console.log('\n======================================================');
    console.log(`  Tests Completed: ${passed} Passed, ${failed} Failed`);
    console.log('======================================================\n');

    if (failed > 0) {
      process.exit(1);
    }
  } catch (err) {
    console.error('Test execution error:', err);
    process.exit(1);
  } finally {
    if (server) server.close();
  }
}

server = app.listen(TEST_PORT, () => {
  runTests();
});
