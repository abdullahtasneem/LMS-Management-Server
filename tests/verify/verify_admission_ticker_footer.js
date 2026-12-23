/**
 * End-to-End Verification: Online Admission Campaign, Guardian Wizard, Tracker,
 * Convert to Student (SIS), Smart Notice Ticker, and Multi-Portal Footer.
 */
const assert = require('assert');
const http = require('http');

process.env.DB_DISABLED = 'true';
process.env.NODE_ENV = 'test';

const app = require('../../server');

function req(port, method, urlPath, body = null, cookie = '', isForm = false) {
  return new Promise((resolve, reject) => {
    const opts = { hostname: '127.0.0.1', port, path: urlPath, method, headers: {} };
    if (cookie) opts.headers['Cookie'] = cookie;
    let payload = null;
    if (body) {
      if (isForm) {
        payload = new URLSearchParams(body).toString();
        opts.headers['Content-Type'] = 'application/x-www-form-urlencoded';
      } else {
        payload = JSON.stringify(body);
        opts.headers['Content-Type'] = 'application/json';
      }
      opts.headers['Content-Length'] = Buffer.byteLength(payload);
    }
    const r = http.request(opts, (res) => {
      let data = '';
      res.on('data', (c) => { data += c; });
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: data }));
    });
    r.on('error', reject);
    if (payload) r.write(payload);
    r.end();
  });
}

async function run() {
  const server = app.listen(0);
  const { port } = server.address();
  try {
    // 1. Login as School Admin
    const login = await req(port, 'POST', '/auth/login?tenant=school', {
      identifier: 'admin@school.rizexems.com',
      password: 'admin123',
    });
    const cookie = (login.headers['set-cookie'] || []).map((c) => c.split(';')[0]).join('; ');
    assert(cookie.length > 0, 'Expected Admin session cookie');

    // 2. Toggle Admission OPEN
    const openRes = await req(port, 'POST', '/admin/admissions/campaign?tenant=school', {
      isOpen: true,
      activeSession: '2026',
      startDate: '2026-01-01',
      endDate: '2026-12-31',
      openClasses: 'Play, Nursery, Class 6, Class 9',
      admissionFeeAmount: 500,
    }, cookie);
    assert.strictEqual(openRes.status, 200);
    assert.strictEqual(JSON.parse(openRes.body).isCurrentlyOpen, true);

    // 3. Verify Public Site shows Hero CTA, Ticker & Multi-Portal Footer
    const pubOpen = await req(port, 'GET', '/site?tenant=school&lang=en');
    assert.strictEqual(pubOpen.status, 200);
    assert(pubOpen.body.includes('Admission Open — Apply Now'), 'Hero CTA should appear when Open');
    assert(pubOpen.body.includes('rizex-ticker-wrap'), 'Ticker bar should appear when Open');
    assert(pubOpen.body.includes('Verify Certificate / ID Card'), 'Multi-Portal Footer links should render');
    console.log('[PASS] Admission Open -> Hero CTA, Top Ticker & Multi-Portal Footer verified');

    // 4. Submit Guardian Self-Admission Application
    const submitRes = await req(port, 'POST', '/admission/apply?tenant=school', {
      targetClass: 'Class 6',
      groupOrShift: 'Day Shift',
      fullNameEn: 'Tahmidur Rahman',
      fullNameBn: 'তাহমিদুর রহমান',
      dateOfBirth: '2014-05-10',
      gender: 'MALE',
      birthCertNumber: '20141234567890123',
      fatherName: 'Habibur Rahman',
      guardianPhone: '01711223344',
    }, '', true);
    assert.strictEqual(submitRes.status, 302, `Expected 302 redirect to slip, got ${submitRes.status}`);
    const slipUrl = submitRes.headers.location;
    assert(slipUrl.includes('/admission/slip/ADM-'), `Unexpected slip URL: ${slipUrl}`);
    const trackingId = slipUrl.match(/ADM-\d{4}-\d{4}/)[0];

    // 5. Verify Printable Slip w/ QR + Duplicate Birth Cert Block
    const slipRes = await req(port, 'GET', slipUrl);
    assert.strictEqual(slipRes.status, 200);
    assert(slipRes.body.includes(trackingId), 'Slip should show Tracking ID');
    assert(slipRes.body.includes('data:image/png;base64'), 'Slip should embed QR code');

    const dupRes = await req(port, 'POST', '/admission/apply?tenant=school', {
      targetClass: 'Class 6',
      fullNameEn: 'Duplicate Student',
      dateOfBirth: '2014-05-10',
      gender: 'MALE',
      birthCertNumber: '20141234567890123',
      fatherName: 'Habibur Rahman',
      guardianPhone: '01711223344',
    }, '', true);
    assert.strictEqual(dupRes.status, 409, 'Duplicate Birth Cert in same session should return 409');
    console.log(`[PASS] Self-Admission Wizard (${trackingId}), QR Slip & Duplicate Block (409) verified`);

    // 6. Track Application by Tracking ID + Phone
    const trackRes = await req(port, 'GET', `/admission/track?tenant=school&trackingId=${trackingId}&phone=01711223344`);
    assert.strictEqual(trackRes.status, 200);
    assert(trackRes.body.includes('PENDING_VERIFICATION'), 'Tracker should show PENDING_VERIFICATION');

    // 7. Admin Desk -> Verify & Convert to Student (SIS)
    const deskRes = await req(port, 'GET', '/admin/admissions?tenant=school', null, cookie);
    assert.strictEqual(deskRes.status, 200);
    assert(deskRes.body.includes(trackingId), 'Admin desk should list the submitted application');

    const admissionRepo = require('../../src/repositories/admission.repository');
    const apps = await admissionRepo.listApplications('ten-school-001');
    const targetApp = apps.find((a) => a.trackingId === trackingId);
    assert(targetApp, 'Application should exist in school tenant');

    const convRes = await req(port, 'POST', `/admin/admissions/${targetApp.id}/convert?tenant=school`, {}, cookie);
    assert.strictEqual(convRes.status, 200);
    assert.strictEqual(JSON.parse(convRes.body).success, true);
    console.log('[PASS] Application Tracked, Verified & Converted to Student (SIS)');

    // 8. Toggle Admission CLOSED -> Public Hero CTA hides cleanly
    const closeRes = await req(port, 'POST', '/admin/admissions/campaign?tenant=school', { isOpen: false }, cookie);
    assert.strictEqual(closeRes.status, 200);
    assert.strictEqual(JSON.parse(closeRes.body).isCurrentlyOpen, false);

    const pubClosed = await req(port, 'GET', '/site?tenant=school&lang=en');
    assert.strictEqual(pubClosed.status, 200);
    assert(!pubClosed.body.includes('Admission Open — Apply Now'), 'Hero CTA must hide when Admission Closed');
    console.log('[PASS] Admission Closed -> Public Hero CTA hidden cleanly');
  } finally {
    server.close();
  }
}

run().catch((err) => {
  console.error('[FAIL]', err);
  process.exit(1);
});
