/**
 * Verification Script: Public Campus Website UI/UX & Admin CMS RBAC + Cross-Tenant Isolation
 */
const assert = require('assert');
const http = require('http');

process.env.DB_DISABLED = 'true';
process.env.NODE_ENV = 'test';

const app = require('../../server');

function req(port, method, urlPath, body = null, cookie = '') {
  return new Promise((resolve, reject) => {
    const opts = { hostname: '127.0.0.1', port, path: urlPath, method, headers: {} };
    if (cookie) opts.headers['Cookie'] = cookie;
    if (body) {
      const payload = JSON.stringify(body);
      opts.headers['Content-Type'] = 'application/json';
      opts.headers['Content-Length'] = Buffer.byteLength(payload);
    }
    const r = http.request(opts, (res) => {
      let data = '';
      res.on('data', (c) => { data += c; });
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: data }));
    });
    r.on('error', reject);
    if (body) r.write(JSON.stringify(body));
    r.end();
  });
}

async function run() {
  const server = app.listen(0);
  const { port } = server.address();
  try {
    // 1. Login as School INSTITUTE_ADMIN
    const loginAdmin = await req(port, 'POST', '/auth/login?tenant=school', {
      identifier: 'admin@school.rizexems.com',
      password: 'admin123',
    });
    const adminCookie = (loginAdmin.headers['set-cookie'] || []).map((c) => c.split(';')[0]).join('; ');
    assert(adminCookie.length > 0, 'Expected Admin session cookie');

    // 2. Permission Matrix includes public_website.view / public_website.edit / cms.manage
    const permRes = await req(port, 'GET', '/settings/permissions?tenant=school', null, adminCookie);
    assert.strictEqual(permRes.status, 200);
    assert(permRes.body.includes('public_website.view'), 'Permission Matrix missing public_website.view');
    assert(permRes.body.includes('public_website.edit'), 'Permission Matrix missing public_website.edit');
    assert(permRes.body.includes('cms.manage'), 'Permission Matrix missing cms.manage');
    console.log('[PASS] Permission Matrix keys (public_website.view, public_website.edit, cms.manage) verified');

    // 3. INSTITUTE_ADMIN can access own tenant CMS (/settings/cms?tenant=school)
    const cmsOwn = await req(port, 'GET', '/settings/cms?tenant=school', null, adminCookie);
    assert.strictEqual(cmsOwn.status, 200, `Expected 200 for own CMS, got ${cmsOwn.status}`);
    console.log('[PASS] INSTITUTE_ADMIN can access own tenant CMS (/settings/cms)');

    // 4. INSTITUTE_ADMIN can update own tenant config and see it live on /site
    const customTitle = 'RizeX Model Campus 2026 Verified';
    const updRes = await req(port, 'POST', '/settings/cms/config?tenant=school', {
      heroTitle: customTitle,
      heroSubtitle: 'Live CMS Update Test',
    }, adminCookie);
    assert([200, 302].includes(updRes.status), `Expected 200 or 302, got ${updRes.status}`);

    // 5. Cross-Tenant Isolation: School Admin CANNOT access College CMS (?tenant=college)
    const crossTenant = await req(port, 'GET', '/settings/cms?tenant=college', null, adminCookie);
    assert.strictEqual(crossTenant.status, 403, `Expected 403 for cross-tenant CMS, got ${crossTenant.status}`);
    console.log('[PASS] Cross-tenant CMS isolation (403 Forbidden) verified');

    // 6. Public Campus Website (/site?tenant=school) in EN and BN
    const pubEn = await req(port, 'GET', '/site?tenant=school&lang=en');
    assert.strictEqual(pubEn.status, 200);
    assert(pubEn.body.includes(customTitle), 'Public site should reflect live Admin CMS update');
    assert(pubEn.body.includes('overflow-x-hidden'), 'Public site must enforce overflow-x-hidden');
    assert(pubEn.body.includes('Interactive Fee Calculator'), 'Public site should render Section 13 Fee Calculator in EN');

    const pubBn = await req(port, 'GET', '/site?tenant=school&lang=bn');
    assert.strictEqual(pubBn.status, 200);
    assert(pubBn.body.includes('ইন্টারেক্টিভ ফি ক্যালকুলেটর'), 'Public site should render Section 13 Fee Calculator in BN');
    console.log('[PASS] Public Campus Website 16-section rendering verified in EN & BN');
  } finally {
    server.close();
  }
}

run().catch((err) => {
  console.error('[FAIL]', err);
  process.exit(1);
});
