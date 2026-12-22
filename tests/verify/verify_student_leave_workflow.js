const assert = require('assert');
process.env.DB_DISABLED = 'true';
process.env.NODE_ENV = 'test';

const app = require('../../server');
const studentRepository = require('../../src/repositories/student.repository');
const studentLeaveService = require('../../src/services/studentLeave.service');

async function run() {
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  const login = async (username, password) => {
    const r = await fetch(`${baseUrl}/auth/login?tenant=school`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ username, password }),
    });
    const cookies = r.headers.getSetCookie ? r.headers.getSetCookie() : [r.headers.get('set-cookie')].filter(Boolean);
    return cookies.map((c) => c.split(';')[0]).join('; ');
  };

  const adminCookie = await login('admin', 'admin123');
  const teacherCookie = await login('teacher', 'teacher123');
  const adminHeaders = { Cookie: adminCookie, 'Content-Type': 'application/json', Accept: 'application/json' };
  const teacherHeaders = { Cookie: teacherCookie, 'Content-Type': 'application/json', Accept: 'application/json' };

  const { students } = await studentRepository.findStudents('ten-school-001', { limit: 5, page: 1 });
  const stu = students[0];

  // Configure policy: maxDirectHours = 6, escalationTargetRole = INSTITUTE_ADMIN
  const polRes = await fetch(`${baseUrl}/student-leaves/policy?tenant=school`, {
    method: 'POST',
    headers: adminHeaders,
    body: JSON.stringify({ maxDirectHours: 6, allowTeacherDirectApprove: true, escalationTargetRole: 'INSTITUTE_ADMIN' }),
  });
  assert.strictEqual(polRes.status, 200);

  console.log('=== 1. Request <= 6h (within limit) ===');
  const start1 = new Date(Date.now() + 60 * 60 * 1000);
  const end1 = new Date(start1.getTime() + 4 * 60 * 60 * 1000); // 4h <= 6h
  const sub1Res = await fetch(`${baseUrl}/student-leaves/request?tenant=school`, {
    method: 'POST',
    headers: teacherHeaders,
    body: JSON.stringify({ studentId: stu.id, startAt: start1.toISOString(), endAt: end1.toISOString(), reason: 'Doctor checkup' }),
  });
  assert.strictEqual(sub1Res.status, 201);
  const sub1 = await sub1Res.json();
  assert.strictEqual(sub1.leave.status, 'PENDING_TEACHER');

  const tchApproveRes = await fetch(`${baseUrl}/student-leaves/${sub1.leave.id}/teacher-action?tenant=school`, {
    method: 'POST',
    headers: teacherHeaders,
    body: JSON.stringify({ action: 'APPROVE', note: 'Approved within 6h' }),
  });
  assert.strictEqual(tchApproveRes.status, 200);
  const tchApprove = await tchApproveRes.json();
  assert.strictEqual(tchApprove.leave.status, 'APPROVED');
  assert.strictEqual(await studentLeaveService.hasApprovedLeaveForStudent('ten-school-001', stu.id, new Date(start1.getTime() + 3600000)), true);
  console.log('PASS: <= 6h direct teacher approval');

  console.log('=== 2. Request > 6h (auto-escalates; teacher cannot force-approve) ===');
  const start2 = new Date(Date.now() + 24 * 60 * 60 * 1000);
  const end2 = new Date(start2.getTime() + 10 * 60 * 60 * 1000); // 10h > 6h
  const sub2Res = await fetch(`${baseUrl}/student-leaves/request?tenant=school`, {
    method: 'POST',
    headers: teacherHeaders,
    body: JSON.stringify({ studentId: stu.id, startAt: start2.toISOString(), endAt: end2.toISOString(), reason: 'Family travel' }),
  });
  assert.strictEqual(sub2Res.status, 201);
  const sub2 = await sub2Res.json();
  assert.strictEqual(sub2.leave.status, 'ESCALATED_PENDING');
  assert.strictEqual(await studentLeaveService.hasApprovedLeaveForStudent('ten-school-001', stu.id, new Date(start2.getTime() + 3600000)), false);

  // Teacher attempts to force APPROVE -> blocked & remains ESCALATED_PENDING
  const forceRes = await fetch(`${baseUrl}/student-leaves/${sub2.leave.id}/teacher-action?tenant=school`, {
    method: 'POST',
    headers: teacherHeaders,
    body: JSON.stringify({ action: 'APPROVE' }),
  });
  const forceJson = await forceRes.json();
  assert.strictEqual(forceJson.leave.status, 'ESCALATED_PENDING');
  assert.strictEqual(forceJson.blockedDirectApproval, true);
  console.log('PASS: > 6h auto-escalates & blocks teacher direct approval');

  console.log('=== 3. Principal Rejects -> Remains Unapproved ===');
  const rejRes = await fetch(`${baseUrl}/student-leaves/${sub2.leave.id}/senior-decision?tenant=school`, {
    method: 'POST',
    headers: adminHeaders,
    body: JSON.stringify({ action: 'REJECT', note: 'Exam week' }),
  });
  assert.strictEqual(rejRes.status, 200);
  const rejJson = await rejRes.json();
  assert.strictEqual(rejJson.leave.status, 'REJECTED');
  assert.strictEqual(await studentLeaveService.hasApprovedLeaveForStudent('ten-school-001', stu.id, new Date(start2.getTime() + 3600000)), false);
  console.log('PASS: Principal rejection');

  console.log('=== 4. Principal Approves Escalated Request -> APPROVED + Audit Log ===');
  const start3 = new Date(Date.now() + 48 * 60 * 60 * 1000);
  const end3 = new Date(start3.getTime() + 12 * 60 * 60 * 1000); // 12h > 6h
  const sub3Res = await fetch(`${baseUrl}/student-leaves/request?tenant=school`, {
    method: 'POST',
    headers: teacherHeaders,
    body: JSON.stringify({ studentId: stu.id, startAt: start3.toISOString(), endAt: end3.toISOString(), reason: 'Medical emergency' }),
  });
  const sub3 = await sub3Res.json();
  const appRes = await fetch(`${baseUrl}/student-leaves/${sub3.leave.id}/senior-decision?tenant=school`, {
    method: 'POST',
    headers: adminHeaders,
    body: JSON.stringify({ action: 'APPROVE', note: 'Approved by Principal' }),
  });
  assert.strictEqual(appRes.status, 200);
  const appJson = await appRes.json();
  assert.strictEqual(appJson.leave.status, 'APPROVED');
  assert.strictEqual(await studentLeaveService.hasApprovedLeaveForStudent('ten-school-001', stu.id, new Date(start3.getTime() + 3600000)), true);

  const listAll = await studentLeaveService.listRequests('ten-school-001', { studentId: stu.id });
  const approvedItem = listAll.find((x) => x.id === sub3.leave.id);
  assert(approvedItem.logs.length >= 2, 'Audit logs must record submission/escalation and senior approval');

  const pageRes = await fetch(`${baseUrl}/student-leaves?tenant=school`, { headers: { Cookie: adminCookie } });
  assert.strictEqual(pageRes.status, 200);
  const pageHtml = await pageRes.text();
  assert(pageHtml.includes('primaryApproverStaffId'), 'All-staff primary approver dropdown must render');
  assert(pageHtml.includes('escalationApproverStaffId'), 'All-staff escalation approver dropdown must render');
  console.log('PASS: Principal approval + audit trail + UI 200');

  console.log('=== 5. All-Staff Approver + Teacher Own Leave + Mentor Routing ===');
  const hrRepo = require('../../src/repositories/hr.repository');
  const allStaff = await hrRepo.listStaff('ten-school-001');
  const teacherStaff = allStaff.find((s) => s.systemRole === 'TEACHER');
  const customApprover = allStaff.find((s) => s.id !== teacherStaff?.id && s.hasSystemAccess !== false) || allStaff[0];

  // Admin selects ANY staff member as escalationApproverStaffId
  const pol2Res = await fetch(`${baseUrl}/student-leaves/policy?tenant=school`, {
    method: 'POST',
    headers: adminHeaders,
    body: JSON.stringify({
      maxDirectHours: 6,
      allowTeacherDirectApprove: true,
      primaryApproverStaffId: customApprover.id,
      escalationApproverStaffId: customApprover.id,
    }),
  });
  assert.strictEqual(pol2Res.status, 200);

  // Teacher submits OWN leave (requestScope: 'STAFF')
  const start4 = new Date(Date.now() + 72 * 60 * 60 * 1000);
  const end4 = new Date(start4.getTime() + 8 * 60 * 60 * 1000);
  const ownRes = await fetch(`${baseUrl}/student-leaves/request?tenant=school`, {
    method: 'POST',
    headers: teacherHeaders,
    body: JSON.stringify({ requestScope: 'STAFF', startAt: start4.toISOString(), endAt: end4.toISOString(), reason: 'Personal leave' }),
  });
  assert.strictEqual(ownRes.status, 201);
  const ownJson = await ownRes.json();
  assert.strictEqual(ownJson.leave.requestScope, 'STAFF');
  assert.strictEqual(ownJson.leave.status, 'ESCALATED_PENDING');
  assert.strictEqual(ownJson.leave.escalatedToStaffId, customApprover.id);

  // Mentor submits student leave > 6h -> routes to exact admin-selected approver
  const mentorOverRes = await fetch(`${baseUrl}/student-leaves/request?tenant=school`, {
    method: 'POST',
    headers: teacherHeaders,
    body: JSON.stringify({
      requestScope: 'STUDENT',
      studentId: stu.id,
      mentorStaffId: teacherStaff?.id || null,
      startAt: start4.toISOString(),
      endAt: end4.toISOString(),
      reason: 'Mentor forwarded >6h',
    }),
  });
  assert.strictEqual(mentorOverRes.status, 201);
  const mentorOverJson = await mentorOverRes.json();
  assert.strictEqual(mentorOverJson.leave.escalatedToStaffId, customApprover.id);
  assert.strictEqual(mentorOverJson.leave.status, 'ESCALATED_PENDING');

  // Verify queues JSON exposes myApplications, mentorQueue, approverInbox, allStaff
  const qRes = await fetch(`${baseUrl}/student-leaves?tenant=school&format=json`, { headers: teacherHeaders });
  const qJson = await qRes.json();
  assert(Array.isArray(qJson.myApplications) && qJson.myApplications.length >= 1, 'Teacher must see own applications');
  assert(Array.isArray(qJson.allStaff) && qJson.allStaff.length >= 2, 'All staff list must be returned');
  console.log('PASS: All-Staff Approver + Teacher Own Leave + Mentor Routing');

  server.close();
  console.log('ALL TIERED STUDENT LEAVE TESTS PASSED!');
}

run().catch((err) => {
  console.error('LEAVE WORKFLOW VERIFICATION FAILED:', err);
  process.exit(1);
});
