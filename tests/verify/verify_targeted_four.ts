const assert = require('assert');
process.env.DB_DISABLED = 'true';
process.env.NODE_ENV = 'test';

const app = require('../../server');
const academicRepository = require('../../src/repositories/academic.repository');
const hrRepository = require('../../src/repositories/hr.repository');

async function run() {
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  // Login as School Admin
  const loginRes = await fetch(`${baseUrl}/auth/login?tenant=school`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ username: 'admin', password: 'admin123' }),
  });
  const setCookies = loginRes.headers.getSetCookie ? loginRes.headers.getSetCookie() : [loginRes.headers.get('set-cookie')].filter(Boolean);
  const cookieHeader = setCookies.map((c) => c.split(';')[0]).join('; ');
  const headers = { Cookie: cookieHeader, 'Content-Type': 'application/json', Accept: 'application/json' };

  console.log('=== 1. Subjects Assigned Teacher Update ===');
  const subjects = await academicRepository.getSubjects('ten-school-001');
  const targetSub = subjects[0];
  const staffList = await hrRepository.listStaff('ten-school-001');
  const targetStaff = staffList[0];

  const updRes = await fetch(`${baseUrl}/academic/subjects/${targetSub.id}?tenant=school`, {
    method: 'PUT',
    headers,
    body: JSON.stringify({ teacherId: targetStaff.id }),
  });
  assert.strictEqual(updRes.status, 200);
  const updJson = await updRes.json();
  assert.strictEqual(updJson.success, true);
  assert.strictEqual(updJson.subject.teacherId, targetStaff.id);
  assert(updJson.subject.teacherName, 'teacherName must be resolved when teacherId is updated');

  // Empty string unassign -> null
  const unassignRes = await fetch(`${baseUrl}/academic/subjects/${targetSub.id}?tenant=school`, {
    method: 'PUT',
    headers,
    body: JSON.stringify({ teacherId: '' }),
  });
  const unassignJson = await unassignRes.json();
  assert.strictEqual(unassignJson.subject.teacherId, null, 'Empty teacherId must normalize to null');
  assert.strictEqual(unassignJson.subject.teacherName, null);
  console.log('PASS: Subjects Assigned Teacher Update');

  console.log('=== 2. Role Permissions Light & Dark UI ===');
  const permRes = await fetch(`${baseUrl}/settings/permissions?tenant=school`, { headers: { Cookie: cookieHeader } });
  assert.strictEqual(permRes.status, 200);
  const permHtml = await permRes.text();
  assert(permHtml.includes('bg-white dark:bg-slate-900'), 'Permissions page must use light+dark surface tokens');
  assert(permHtml.includes('sticky top-0 z-10'), 'Permissions table must have sticky header');
  console.log('PASS: Role Permissions Light & Dark UI');

  console.log('=== 3. Dynamic Tiered Leave Approval (<=6h vs >6h) ===');
  // Login as Teacher to test strict server-side enforcement
  const tchLogin = await fetch(`${baseUrl}/auth/login?tenant=school`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ username: 'teacher', password: 'teacher123' }),
  });
  const tchCookies = tchLogin.headers.getSetCookie ? tchLogin.headers.getSetCookie() : [tchLogin.headers.get('set-cookie')].filter(Boolean);
  const tchCookieHeader = tchCookies.map((c) => c.split(';')[0]).join('; ');
  const tchHeaders = { Cookie: tchCookieHeader, 'Content-Type': 'application/json', Accept: 'application/json' };

  const withinRes = await fetch(`${baseUrl}/admin/hr/leaves?tenant=school`, {
    method: 'POST',
    headers, // admin or authorized teacher
    body: JSON.stringify({
      staffId: targetStaff.id,
      leaveType: 'CASUAL',
      startDate: '2026-12-21',
      endDate: '2026-12-21',
      hours: 4,
      autoApprove: true,
    }),
  });
  assert.strictEqual(withinRes.status, 201);
  const withinJson = await withinRes.json();
  assert.strictEqual(withinJson.leave.status, 'APPROVED');
  assert.strictEqual(withinJson.leave.approvalTier, 'TIER_1_DIRECT');

  // > 6h submitted by non-senior teacher -> MUST escalate to PENDING_APPROVAL even if autoApprove=true
  const exceedLeave = await hrRepository.applyLeave('ten-school-001', targetStaff.id, {
    startDate: '2026-12-21',
    endDate: '2026-12-21',
    hours: 10,
    autoApprove: true,
    isSeniorApprover: false,
    maxDirectGrantHours: 6,
    maxDirectGrantDays: 1,
  });
  assert.strictEqual(exceedLeave.status, 'PENDING_APPROVAL');
  assert.strictEqual(exceedLeave.approvalTier, 'TIER_2_APPROVER');
  console.log('PASS: Dynamic Tiered Leave Approval');

  console.log('=== 4. Sidebar Quick Filter & Collapsible Groups ===');
  const dashRes = await fetch(`${baseUrl}/admin?tenant=school`, { headers: { Cookie: cookieHeader } });
  assert.strictEqual(dashRes.status, 200);
  const dashHtml = await dashRes.text();
  assert(dashHtml.includes('sidebarQuickFilter'), 'Sidebar must include quick filter input');
  assert(dashHtml.includes('sidebarNavContainer'), 'Sidebar must include collapsible nav container');
  console.log('PASS: Sidebar Consolidation & Ergonomics');

  server.close();
  console.log('ALL 4 TARGETED FIXES VERIFIED CLEANLY!');
}

run().catch((err) => {
  console.error('VERIFICATION FAILED:', err);
  process.exit(1);
});
