const assert = require('assert');
process.env.DB_DISABLED = 'true';
process.env.NODE_ENV = 'test';

const app = require('../../server');
const { buildSidebarMenu } = require('../../src/config/sidebarMenu');

async function run() {
  console.log('=== 1. Zero-Removal Route Parity Check ===');
  const requiredAdminRoutes = [
    '/', '/admin/students', '/students/admission', '/admin/excel/import',
    '/attendance', '/student-leaves', '/admin/attendance/shifts', '/admin/attendance/devices', '/hifz',
    '/academic/classes', '/academic/subjects', '/lms', '/admin/lms/live-classes',
    '/examinations', '/admin/exams/sessions', '/admin/exams/results', '/admin/exams/settings',
    '/ai-generator', '/admin/documents',
    '/admin/accounts/collect-fee', '/accounts/invoices', '/admin/accounts/fee-structure',
    '/admin/accounts/expense-categories', '/accounts/expenses', '/admin/accounts/ledger',
    '/accounts/balance-sheet', '/accounts/payroll',
    '/admin/hr', '/admin/hr/attendance', '/admin/hr/leaves', '/admin/hr/staff?tab=ADMINS',
    '/settings/communication', '/gatepass', '/admin/notices', '/admin/notices/letterhead',
    '/settings/permissions', '/admin/settings', '/settings/cms', '/site',
  ];

  const qawmiMenu = buildSidebarMenu({
    role: 'INSTITUTE_ADMIN',
    tenant: { instituteType: 'QAWMI_MADRASA' },
    currentPath: '/admin/accounts/collect-fee',
  });
  const allHrefs = new Set();
  qawmiMenu.items.forEach((it) => {
    if (it.href) allHrefs.add(it.href);
    (it.children || []).forEach((c) => allHrefs.add(c.href));
  });
  for (const r of requiredAdminRoutes) {
    assert(allHrefs.has(r), `Missing existing route in sidebarMenu: ${r}`);
  }
  console.log(`PASS: All ${requiredAdminRoutes.length} admin routes preserved (0 removed)`);

  console.log('=== 2. Nested Route Auto-Expand & Trailing Slash Normalization ===');
  const cases = [
    { path: '/accounts/payroll/', expectedGroup: 'grp-finance', expectedChild: 'fin-pay' },
    { path: '/admin/attendance/shifts/', expectedGroup: 'grp-attendance', expectedChild: 'att-shifts' },
    { path: '/admin/exams/results', expectedGroup: 'grp-exams', expectedChild: 'ex-res' },
    { path: '/settings/permissions', expectedGroup: 'grp-settings', expectedChild: 'set-perm' },
    { path: '/admin/hr/staff', query: { tab: 'ADMINS' }, expectedGroup: 'grp-hr', expectedChild: 'hr-adm' },
  ];
  for (const tc of cases) {
    const res = buildSidebarMenu({
      role: 'INSTITUTE_ADMIN',
      tenant: { instituteType: 'KINDERGARTEN_HIGH_SCHOOL' },
      currentPath: tc.path,
      currentQuery: tc.query || {},
    });
    assert.strictEqual(res.activeGroupId, tc.expectedGroup, `Path ${tc.path} must open ${tc.expectedGroup}`);
    const grp = res.items.find((i) => i.id === tc.expectedGroup);
    assert(grp && grp.isOpen && grp.hasActiveChild, `Group ${tc.expectedGroup} must be open`);
    const ch = grp.children.find((c) => c.id === tc.expectedChild);
    assert(ch && ch.isActive, `Child ${tc.expectedChild} must be active`);
  }
  console.log('PASS: Server-side route-aware auto-expand');

  console.log('=== 3. Live HTTP Render & Accessibility Check (BN & EN) ===');
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  const loginRes = await fetch(`${baseUrl}/auth/login?tenant=school`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ username: 'admin', password: 'admin123' }),
  });
  const cookies = loginRes.headers.getSetCookie ? loginRes.headers.getSetCookie() : [loginRes.headers.get('set-cookie')].filter(Boolean);
  const cookieHeader = cookies.map((c) => c.split(';')[0]).join('; ');
  const headers = { Cookie: cookieHeader };

  const payRes = await fetch(`${baseUrl}/accounts/payroll?tenant=school&lang=bn`, { headers });
  assert.strictEqual(payRes.status, 200);
  const payHtml = await payRes.text();
  assert(payHtml.includes('aria-label="Main navigation"'), 'Semantic nav required');
  assert(payHtml.includes('aria-label="Mobile navigation"'), 'Mobile bottom nav required');
  assert(payHtml.includes('submenu-desktop-grp-finance'), 'Desktop submenu ID required');
  assert(payHtml.includes('submenu-mobile-grp-finance'), 'Mobile submenu ID required');
  assert(payHtml.includes('/js/sidebar.js'), 'External static /js/sidebar.js must be loaded');
  assert(!payHtml.includes('style="grid-template-rows:'), 'No inline style="grid-template-rows:" allowed to override CSS class');
  assert(payHtml.includes('rizex-submenu is-open'), 'SSR active group must have .is-open class');
  assert(payHtml.includes('স্টাফ বেতন ও পে-লিস্ট'), 'BN label must render');

  // Verify /js/sidebar.js serves cleanly
  const jsRes = await fetch(`${baseUrl}/js/sidebar.js`);
  assert.strictEqual(jsRes.status, 200, '/js/sidebar.js must return 200');
  const jsTxt = await jsRes.text();
  assert(jsTxt.includes('[data-submenu-toggle]'), 'Delegated click listener must exist');

  // Verify key child routes return 200/302 (no 404/500)
  const sampleRoutes = [
    '/admin/students', '/students/admission', '/admin/excel/import',
    '/attendance', '/student-leaves', '/admin/attendance/shifts', '/admin/attendance/devices',
    '/academic/classes', '/academic/subjects', '/lms', '/admin/lms/live-classes',
    '/examinations', '/admin/exams/sessions', '/admin/exams/results', '/admin/exams/settings',
    '/ai-generator', '/admin/documents',
    '/admin/accounts/collect-fee', '/accounts/invoices', '/admin/accounts/fee-structure',
    '/admin/accounts/expense-categories', '/accounts/expenses', '/admin/accounts/ledger',
    '/accounts/balance-sheet', '/accounts/payroll',
    '/admin/hr', '/admin/hr/attendance', '/admin/hr/leaves', '/admin/hr/staff?tab=ADMINS',
    '/settings/communication', '/gatepass', '/admin/notices', '/admin/notices/letterhead',
    '/settings/permissions', '/admin/settings', '/settings/cms',
  ];
  for (const r of sampleRoutes) {
    const sep = r.includes('?') ? '&' : '?';
    const resp = await fetch(`${baseUrl}${r}${sep}tenant=school`, { headers, redirect: 'manual' });
    assert(resp.status < 400, `Route ${r} returned ${resp.status}`);
  }

  const enRes = await fetch(`${baseUrl}/admin/exams/results?tenant=school&lang=en`, { headers });
  assert.strictEqual(enRes.status, 200);
  const enHtml = await enRes.text();
  assert(enHtml.includes('Class &amp; Section Results') || enHtml.includes('Class & Section Results'), 'EN label must render');

  server.close();
  console.log('ALL SIDEBAR ACCORDION & SHELL CHECKS PASSED!');
}

run().catch((err) => {
  console.error('SIDEBAR VERIFICATION FAILED:', err);
  process.exit(1);
});
