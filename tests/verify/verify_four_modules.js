/**
 * Verification Script: 4-Module Parity Build (Routine, Syllabus, Exams & Seat Plan, Results)
 */
const assert = require('assert');
const http = require('http');

process.env.DB_DISABLED = 'true';
process.env.NODE_ENV = 'test';

const app = require('../../server');
const routineRepo = require('../../src/repositories/routine.repository');
const syllabusRepo = require('../../src/repositories/syllabus.repository');
const seatPlanService = require('../../src/services/seatPlan.service');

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
    // 0. Authenticate as school admin
    const loginRes = await req(port, 'POST', '/auth/login?tenant=school', {
      identifier: 'admin@school.rizexems.com',
      password: 'admin123',
    });
    const rawCookies = loginRes.headers['set-cookie'] || [];
    const cookie = rawCookies.map((c) => c.split(';')[0]).join('; ');
    assert(cookie.length > 0, 'Expected session cookie from login');

    // 1. Check all GET routes across the 4 modules return HTTP 200
    const routes = [
      '/routine?tenant=school&lang=en',
      '/routine/universal?tenant=school&lang=bn',
      '/routine/workload?tenant=school&lang=en',
      '/routine/topics?tenant=school&lang=en',
      '/routine/full-year?tenant=school&lang=en',
      '/routine/holidays?tenant=school&lang=en',
      '/syllabus?tenant=school&lang=en',
      '/examinations/halls?tenant=school&lang=en',
      '/examinations/invigilation?tenant=school&lang=en',
      '/examinations/incidents?tenant=school&lang=en',
      '/examinations/seat-plan?tenant=school&lang=en',
      '/examinations/results?tenant=school&lang=en',
      '/examinations/results/transcript?tenant=school&lang=en',
      '/examinations/results/subjects?tenant=school&lang=en',
      '/examinations/merit-list?tenant=school&lang=en',
      '/examinations/marks-entry?tenant=school&lang=en',
    ];

    for (const r of routes) {
      const res = await req(port, 'GET', r, null, cookie);
      assert.strictEqual(res.status, 200, `Expected 200 for ${r}, got ${res.status}`);
    }
    console.log(`[PASS] All ${routes.length} module GET routes rendered HTTP 200`);

    // 2. Routine double-booking detection
    const tId = 'tenant-verify-1';
    await routineRepo.upsertSlot(tId, {
      sessionLabel: '2026-2027', classKey: 'CLASS_6', sectionKey: 'A', shiftKey: 'DAY',
      dayOfWeek: 'SUN', periodKey: 'P1', subjectName: 'Math', teacherName: 'Mr. Karim', roomNo: 'R-101',
    });
    const conflictRes = await routineRepo.upsertSlot(tId, {
      sessionLabel: '2026-2027', classKey: 'CLASS_7', sectionKey: 'A', shiftKey: 'DAY',
      dayOfWeek: 'SUN', periodKey: 'P1', subjectName: 'Physics', teacherName: 'Mr. Karim', roomNo: 'R-101',
    });
    assert(conflictRes.conflicts.length >= 2, 'Should detect both teacher and room double-booking');
    console.log('[PASS] Routine teacher & room double-booking detection verified');

    // 3. Syllabus Smart Generator & Lock
    const plan = await syllabusRepo.smartGenerate(tId, { stream: 'GENERAL', classKey: 'CLASS_8' });
    assert(plan && plan.subjects.length >= 3, 'Smart Generator should populate subjects & chapters');
    await syllabusRepo.toggleLock(tId, plan.id);
    const lockedPlan = await syllabusRepo.getPlanById(tId, plan.id);
    assert.strictEqual(lockedPlan.isLocked, true, 'Syllabus lock toggle should persist');
    console.log('[PASS] Syllabus Smart Generator & Lock verified');

    // 4. Seat Plan 10 Strategies / 4 Set Patterns / 5 Gender Rules
    const halls = await seatPlanService.getHalls(tId);
    const students = Array.from({ length: 16 }, (_, i) => ({ id: `s-${i}`, name: `Student ${i + 1}`, roll: i + 1, gender: i % 2 === 0 ? 'MALE' : 'FEMALE' }));
    const alloc = seatPlanService.generateAllocation({
      students, halls, strategy: 'ODD_EVEN_SPLIT', setPattern: 'CHECKERBOARD', setCount: 4, genderRule: 'ALTERNATING_BOY_GIRL',
    });
    assert.strictEqual(alloc.unassignedCount, 0);
    assert(alloc.allocations[0].seats.length === 16);
    console.log('[PASS] Seat Plan 4-Step Wizard allocation verified');

    // 5. Server-side Result Lock enforcement
    const lockRes = await req(port, 'POST', '/examinations/terms/exam-school-1/lock?tenant=school', {}, cookie);
    assert.strictEqual(lockRes.status, 200);
    const lockJson = JSON.parse(lockRes.body);
    assert.strictEqual(lockJson.isResultLocked, true);
    const blockedMarks = await req(port, 'POST', '/examinations/marks-entry?tenant=school', {
      examId: 'exam-school-1', classId: 'c1', subjectId: 's1', marksList: [],
    }, cookie);
    assert.strictEqual(blockedMarks.status, 403, 'Locked exam must reject marks entry with 403');
    console.log('[PASS] Server-side Result Lock enforcement (403) verified');
  } finally {
    server.close();
  }
}

run().catch((err) => {
  console.error('[FAIL]', err);
  process.exit(1);
});
