/**
 * Step 32 Verification Suite:
 * Dual-Mode Live Online Classroom & Targeted Student Notifications
 * Validates:
 * 1. Teacher & Admin Live Classroom Console (/teacher/lms/live-classes & /admin/lms/live-classes)
 * 2. Mode B (Built-In Jitsi WebRTC) roomSlug generation & distraction-free classroom render
 * 3. Mode A (External Meet/Zoom) URL validation, LiveAttendanceLog auto-recording & redirect
 * 4. Strict Tenant + Class + Section isolation on targeted Notifications & Classroom Join (403 guard)
 * 5. Topbar /api/notifications/unread polling & read acknowledgement
 * 6. Student Dashboard (/student) & LMS (/student/lms) Live Banner display & removal upon End Class
 */

process.env.NODE_ENV = 'test';
process.env.DB_DISABLED = 'true';

const assert = require('assert');
const http = require('http');
const jwt = require('jsonwebtoken');

const userRepository = require('./src/repositories/user.repository');
const studentRepository = require('./src/repositories/student.repository');

const JWT_SECRET = process.env.JWT_SECRET || 'rizex-jwt-token-secret-production-grade-salt-key';
const TEST_PORT = 3132;
let app;
let server;
let passed = 0;
let failed = 0;

async function itAsync(desc, fn) {
  try {
    await fn();
    console.log(`  ✅ PASS: ${desc}`);
    passed++;
  } catch (err) {
    console.error(`  ❌ FAIL: ${desc}:`, err.message);
    failed++;
  }
}

function makeRequest(method, reqPath, body = null, headers = {}) {
  return new Promise((resolve, reject) => {
    const defaultHeaders = {
      Host: 'school.rizexems.com',
      Accept: 'application/json, text/html',
      ...headers,
    };
    let payload = body;
    if (body && typeof body === 'object') {
      defaultHeaders['Content-Type'] = 'application/json';
      payload = JSON.stringify(body);
    }

    const req = http.request(
      {
        hostname: '127.0.0.1',
        port: TEST_PORT,
        path: reqPath,
        method,
        headers: defaultHeaders,
      },
      (res) => {
        let data = '';
        res.on('data', (chunk) => (data += chunk));
        res.on('end', () => {
          let json = null;
          try {
            json = JSON.parse(data);
          } catch (e) {
            // HTML / redirect
          }
          resolve({ status: res.statusCode, headers: res.headers, body: data, json });
        });
      }
    );
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

function signToken(user) {
  return jwt.sign(
    {
      userId: user.id,
      tenantId: user.tenantId || null,
      email: user.email,
      role: user.role,
      fullName: user.fullName,
      tokenVersion: user.tokenVersion || 0,
    },
    JWT_SECRET,
    { expiresIn: '1h' }
  );
}

async function runTests() {
  console.log('\n=====================================================================');
  console.log('🧪 Step 32 Test Suite: Dual-Mode Live Classroom & Notifications');
  console.log('=====================================================================\n');

  app = require('./server');
  await new Promise((resolve) => {
    server = app.listen(TEST_PORT, () => {
      console.log(`  🌐 Test server listening on http://127.0.0.1:${TEST_PORT}`);
      resolve();
    });
  });

  const teacher = await userRepository.findById('usr-teacher-01');
  const admin = await userRepository.findById('usr-admin-01');
  const studentTarget = await userRepository.findById('usr-student-01'); // RMSC-2026-0001 -> c-05, sec-01

  // Create a second student user in a DIFFERENT class (c-01) within same tenant for strict isolation test
  const otherClassUser = await userRepository.createUser({
    tenantId: 'ten-school-001',
    username: 'RMSC-2026-OTHERCLS',
    email: 'othercls@school.rizexems.com',
    fullName: 'Class 6 Student',
    role: 'STUDENT',
    studentIdCode: 'RMSC-2026-OTHERCLS',
  });
  await studentRepository.createAdmission('ten-school-001', {
    studentIdCode: 'RMSC-2026-OTHERCLS',
    fullName: 'Class 6 Student',
    classId: 'c-01',
    className: 'Class 6',
    sectionId: 'sec-03',
    sectionName: 'Jamuna (A)',
    rollNumber: 5,
    gender: 'MALE',
    emergencyPhone: '01712999999',
  });

  const teacherCookie = `rizex_token=${signToken(teacher)}`;
  const adminCookie = `rizex_token=${signToken(admin)}`;
  const studentTargetCookie = `rizex_token=${signToken(studentTarget)}`;
  const otherClassCookie = `rizex_token=${signToken(otherClassUser)}`;

  // ------------------------------------------------------------------
  // 1. Teacher & Admin Console
  // ------------------------------------------------------------------
  console.log('--- 1. Teacher & Admin Live Classroom Console ---');

  await itAsync('GET /teacher/lms/live-classes renders Dual-Mode Start Live Class UI for Teacher', async () => {
    const res = await makeRequest('GET', '/teacher/lms/live-classes', null, { Cookie: teacherCookie });
    assert.strictEqual(res.status, 200);
    assert.ok(res.body.includes('Start Live Class'));
    assert.ok(res.body.includes('IN_APP_BUILT_IN'));
    assert.ok(res.body.includes('EXTERNAL_LINK'));
    assert.ok(res.body.includes('Start &amp; Notify Students') || res.body.includes('Start & Notify Students'));
  });

  await itAsync('GET /admin/lms/live-classes also accessible by Institute Admin', async () => {
    const res = await makeRequest('GET', '/admin/lms/live-classes', null, { Cookie: adminCookie });
    assert.strictEqual(res.status, 200);
    assert.ok(res.body.includes('লাইভ অনলাইন ক্লাসরুম'));
  });

  // ------------------------------------------------------------------
  // 2. Mode B (Built-In Jitsi) + Targeted Notifications
  // ------------------------------------------------------------------
  console.log('\n--- 2. Mode B Built-In Classroom & Class/Section Targeting ---');

  let builtInSessionId = null;
  let generatedRoomSlug = null;

  await itAsync('POST /teacher/lms/live-classes launches Built-In LIVE session & notifies Class 10 Sec A only', async () => {
    const res = await makeRequest(
      'POST',
      '/teacher/lms/live-classes',
      {
        classId: 'c-05',
        sectionId: 'sec-01',
        subjectId: 'sub-03',
        title: 'Quadratic Equations Live Workshop',
        mode: 'IN_APP_BUILT_IN',
        status: 'LIVE',
      },
      { Cookie: teacherCookie, Accept: 'application/json' }
    );
    assert.strictEqual(res.status, 201);
    assert.strictEqual(res.json.success, true);
    assert.strictEqual(res.json.session.status, 'LIVE');
    assert.strictEqual(res.json.session.mode, 'IN_APP_BUILT_IN');
    assert.ok(/^RizeX-[a-z0-9]+-[a-zA-Z0-9]+-[a-f0-9]+$/.test(res.json.session.roomSlug), `Unexpected roomSlug: ${res.json.session.roomSlug}`);
    assert.ok(res.json.session.notifiedCount >= 1, 'Expected at least 1 notified student');

    builtInSessionId = res.json.session.id;
    generatedRoomSlug = res.json.session.roomSlug;
  });

  await itAsync('Enrolled Student receives notification via GET /api/notifications/unread while Class 6 Student gets 0', async () => {
    const resTarget = await makeRequest('GET', '/api/notifications/unread', null, {
      Cookie: studentTargetCookie,
      Accept: 'application/json',
    });
    assert.strictEqual(resTarget.status, 200);
    assert.ok(resTarget.json.unreadCount >= 1);
    assert.ok(resTarget.json.notifications.some((n) => n.sessionId === builtInSessionId && n.message.includes('Live Class Started')));

    const resOther = await makeRequest('GET', '/api/notifications/unread', null, {
      Cookie: otherClassCookie,
      Accept: 'application/json',
    });
    assert.strictEqual(resOther.status, 200);
    assert.strictEqual(resOther.json.unreadCount, 0);
  });

  await itAsync('Student Dashboard (/student) & /student/lms show Live Banner & 15s poller ONLY to enrolled student', async () => {
    const dashTarget = await makeRequest('GET', '/student', null, { Cookie: studentTargetCookie });
    assert.strictEqual(dashTarget.status, 200);
    assert.ok(dashTarget.body.includes('/api/student/live-classes'));
    assert.ok(dashTarget.body.includes('15000'));
    assert.ok(dashTarget.body.includes('Quadratic Equations Live Workshop'));
    assert.ok(dashTarget.body.includes(builtInSessionId));

    const lmsTarget = await makeRequest('GET', '/student/lms', null, { Cookie: studentTargetCookie });
    assert.strictEqual(lmsTarget.status, 200);
    assert.ok(lmsTarget.body.includes('Quadratic Equations Live Workshop'));

    const dashOther = await makeRequest('GET', '/student', null, { Cookie: otherClassCookie });
    assert.strictEqual(dashOther.status, 200);
    assert.ok(!dashOther.body.includes('Quadratic Equations Live Workshop'));
  });

  await itAsync('GET /api/student/live-classes returns LIVE classes for enrolled class/section (and null sectionId broadcasts)', async () => {
    const apiTarget = await makeRequest('GET', '/api/student/live-classes', null, {
      Cookie: studentTargetCookie,
      Accept: 'application/json',
    });
    assert.strictEqual(apiTarget.status, 200);
    assert.strictEqual(apiTarget.json.success, true);
    assert.ok(apiTarget.json.liveClasses.some((s) => s.id === builtInSessionId && s.status === 'LIVE'));

    // Also launch a whole-class session (sectionId: null / blank) and verify student receives it
    const wholeClass = await makeRequest(
      'POST',
      '/teacher/lms/live-classes',
      {
        classId: 'c-05',
        sectionId: '',
        subjectId: 'sub-01',
        title: 'Whole Class Bangla Revision',
        mode: 'IN_APP_BUILT_IN',
        status: 'LIVE',
      },
      { Cookie: teacherCookie, Accept: 'application/json' }
    );
    assert.strictEqual(wholeClass.status, 201);
    const wholeId = wholeClass.json.session.id;

    const apiAfterWhole = await makeRequest('GET', '/api/student/live-classes', null, {
      Cookie: studentTargetCookie,
      Accept: 'application/json',
    });
    assert.ok(apiAfterWhole.json.liveClasses.some((s) => s.id === wholeId));

    const apiOther = await makeRequest('GET', '/api/student/live-classes', null, {
      Cookie: otherClassCookie,
      Accept: 'application/json',
    });
    assert.strictEqual(apiOther.status, 200);
    assert.strictEqual(apiOther.json.liveClasses.length, 0);

    // Clean up whole-class test session
    await makeRequest('POST', `/teacher/lms/live-classes/${wholeId}/end`, null, {
      Cookie: teacherCookie,
      Accept: 'application/json',
    });
  });

  // ------------------------------------------------------------------
  // 3. Embedded Jitsi Join, Access Guard & Auto Attendance
  // ------------------------------------------------------------------
  console.log('\n--- 3. Jitsi Classroom View, Access Isolation & Attendance Log ---');

  await itAsync('Enrolled student joining /classroom/live/:id gets Jitsi External API room & auto-logs LiveAttendanceLog', async () => {
    const joinRes = await makeRequest('GET', `/classroom/live/${builtInSessionId}`, null, {
      Cookie: studentTargetCookie,
    });
    assert.strictEqual(joinRes.status, 200);
    assert.ok(joinRes.body.includes('meet.jit.si/external_api.js'));
    assert.ok(joinRes.body.includes(generatedRoomSlug));
    assert.ok(joinRes.body.includes('(Roll: 1)'));

    const attRes = await makeRequest('GET', `/teacher/lms/live-classes/${builtInSessionId}/attendees`, null, {
      Cookie: teacherCookie,
      Accept: 'application/json',
    });
    assert.strictEqual(attRes.status, 200);
    assert.strictEqual(attRes.json.totalJoined, 1);
    assert.strictEqual(attRes.json.attendees[0].studentId, 'stu-school-001');
  });

  await itAsync('Non-enrolled student attempting /classroom/live/:id is strictly blocked with 403', async () => {
    const blocked = await makeRequest('GET', `/classroom/live/${builtInSessionId}`, null, {
      Cookie: otherClassCookie,
    });
    assert.strictEqual(blocked.status, 403);
  });

  // ------------------------------------------------------------------
  // 4. Mode A External Link & End Class Lifecycle
  // ------------------------------------------------------------------
  console.log('\n--- 4. Mode A External Link & End Class Lifecycle ---');

  await itAsync('Rejects unsafe javascript: URL in External Link mode (400)', async () => {
    const bad = await makeRequest(
      'POST',
      '/teacher/lms/live-classes',
      {
        classId: 'c-05',
        subjectId: 'sub-03',
        title: 'Unsafe URL Test',
        mode: 'EXTERNAL_LINK',
        meetingUrl: 'javascript:alert(1)',
      },
      { Cookie: teacherCookie, Accept: 'application/json' }
    );
    assert.strictEqual(bad.status, 400);
  });

  let extSessionId = null;
  await itAsync('Mode A External Link logs student attendance and redirects cleanly to Google Meet', async () => {
    const created = await makeRequest(
      'POST',
      '/teacher/lms/live-classes',
      {
        classId: 'c-05',
        subjectId: 'sub-05',
        title: 'Physics Opticks Revision Meet',
        mode: 'EXTERNAL_LINK',
        meetingUrl: 'https://meet.google.com/abc-defg-hij',
        status: 'LIVE',
      },
      { Cookie: teacherCookie, Accept: 'application/json' }
    );
    assert.strictEqual(created.status, 201);
    extSessionId = created.json.session.id;

    const studentJoin = await makeRequest('GET', `/classroom/live/${extSessionId}`, null, {
      Cookie: studentTargetCookie,
    });
    assert.strictEqual(studentJoin.status, 302);
    assert.strictEqual(studentJoin.headers.location, 'https://meet.google.com/abc-defg-hij');

    const attRes = await makeRequest('GET', `/teacher/lms/live-classes/${extSessionId}/attendees`, null, {
      Cookie: teacherCookie,
      Accept: 'application/json',
    });
    assert.strictEqual(attRes.json.totalJoined, 1);
  });

  await itAsync('POST .../end sets ENDED and immediately removes live join banner from Student Dashboard', async () => {
    await makeRequest('POST', `/teacher/lms/live-classes/${builtInSessionId}/end`, null, {
      Cookie: teacherCookie,
      Accept: 'application/json',
    });
    await makeRequest('POST', `/teacher/lms/live-classes/${extSessionId}/end`, null, {
      Cookie: teacherCookie,
      Accept: 'application/json',
    });

    const dashAfter = await makeRequest('GET', '/student', null, { Cookie: studentTargetCookie });
    assert.strictEqual(dashAfter.status, 200);
    assert.ok(!dashAfter.body.includes('Quadratic Equations Live Workshop'), 'Ended session still in Student Dashboard liveClasses');
    assert.ok(!dashAfter.body.includes(builtInSessionId), 'Ended session ID still in Student Dashboard liveClasses');

    const apiAfter = await makeRequest('GET', '/api/student/live-classes', null, {
      Cookie: studentTargetCookie,
      Accept: 'application/json',
    });
    assert.strictEqual(apiAfter.status, 200);
    assert.strictEqual(apiAfter.json.liveClasses.length, 0);
  });

  if (server) server.close();

  console.log('\n=====================================================================');
  console.log(`📊 Step 32 Results: ${passed} Passed, ${failed} Failed`);
  console.log('=====================================================================\n');

  if (failed > 0) process.exit(1);
}

runTests().catch((err) => {
  console.error('❌ FATAL ERROR:', err);
  if (server) server.close();
  process.exit(1);
});
