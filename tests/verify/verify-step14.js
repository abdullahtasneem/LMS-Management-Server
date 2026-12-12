/**
 * RizeX EduCloud - Step 14 Automated Verification Test Suite
 * Tests 5 Separate Panels & Isolated Auth:
 * 1. Dedicated Login & Role Routing Architecture (/super-admin, /admin, /teacher, /student, /guardian)
 * 2. Strict RBAC Isolation & Route Guards (403 Forbidden on illegal cross-role access)
 * 3. Super Admin Panel (Tenants management, Plan upgrades, Status toggling, Impersonation, Revenue analytics)
 * 4. Institute Admin Panel (Realtime aggregations, Admin console)
 * 5. Teacher Panel (Assigned classes, routine, quick attendance, marks entry, LMS)
 * 6. Student Panel (Profile, attendance rate, routine, marksheets, fee dues, LMS)
 * 7. Guardian Panel (Multi-child switcher, attendance alert, online invoice payment, gate pass)
 * 8. Auto-Account Creation on Student Admission & Teacher Registration
 */

process.env.NODE_ENV = 'test';
process.env.DB_DISABLED = 'true';

const http = require('http');
const querystring = require('querystring');
const app = require('./server');

const TEST_PORT = 3114;
let server;

function request(method, path, body = null, headers = {}) {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: '127.0.0.1',
      port: TEST_PORT,
      path,
      method,
      headers: {
        'Accept': 'text/html,application/xhtml+xml,application/json',
        ...headers,
      },
    };

    let payload = null;
    if (body) {
      if (typeof body === 'object') {
        if (headers['Content-Type']?.includes('application/x-www-form-urlencoded')) {
          payload = querystring.stringify(body);
        } else {
          options.headers['Content-Type'] = 'application/json';
          payload = JSON.stringify(body);
        }
      } else {
        payload = body;
      }
      options.headers['Content-Length'] = Buffer.byteLength(payload);
    }

    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => {
        resolve({
          status: res.statusCode,
          headers: res.headers,
          body: data,
        });
      });
    });

    req.on('error', reject);
    if (payload) req.write(payload);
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

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }

// Global storage for session cookies
let superAdminCookie = null;
let adminCookie = null;
let teacherCookie = null;
let studentCookie = null;
let guardianCookie = null;

// ==========================================
// GROUP 1: UNIFIED LOGIN & ROLE REDIRECTION
// ==========================================

test('1. GET /login redirects to /auth/login (HTTP 302)', async () => {
  const res = await request('GET', '/login');
  if (res.status !== 302) throw new Error(`Expected status 302, got ${res.status}`);
  if (!res.headers.location?.includes('/auth/login')) throw new Error(`Wrong redirect: ${res.headers.location}`);
});

test('2. POST /auth/login as SUPER_ADMIN redirects to /super-admin', async () => {
  const res = await request('POST', '/auth/login', {
    identifier: 'superadmin',
    password: 'admin123',
  });
  if (res.status !== 200) throw new Error(`Expected status 200, got ${res.status}`);
  const data = JSON.parse(res.body);
  if (data.user.role !== 'SUPER_ADMIN') throw new Error(`Role mismatch: ${data.user.role}`);
  if (data.redirectUrl !== '/super-admin') throw new Error(`Expected redirectUrl /super-admin, got ${data.redirectUrl}`);
  superAdminCookie = extractCookie(res.headers);
  if (!superAdminCookie) throw new Error('Missing token cookie for superadmin');
});

test('3. POST /auth/login as INSTITUTE_ADMIN redirects to /admin', async () => {
  const res = await request('POST', '/auth/login?tenant=school', {
    identifier: 'admin',
    password: 'admin123',
  });
  if (res.status !== 200) throw new Error(`Expected status 200, got ${res.status}`);
  const data = JSON.parse(res.body);
  if (data.user.role !== 'INSTITUTE_ADMIN') throw new Error(`Role mismatch: ${data.user.role}`);
  if (data.redirectUrl !== '/admin') throw new Error(`Expected redirectUrl /admin, got ${data.redirectUrl}`);
  adminCookie = extractCookie(res.headers);
  if (!adminCookie) throw new Error('Missing token cookie for admin');
});

test('4. POST /auth/login as TEACHER redirects to /teacher', async () => {
  const res = await request('POST', '/auth/login?tenant=school', {
    identifier: 'teacher',
    password: 'teacher123',
  });
  if (res.status !== 200) throw new Error(`Expected status 200, got ${res.status}`);
  const data = JSON.parse(res.body);
  if (data.user.role !== 'TEACHER') throw new Error(`Role mismatch: ${data.user.role}`);
  if (data.redirectUrl !== '/teacher' && data.redirectUrl !== '/teacher/dashboard') {
    throw new Error(`Expected redirectUrl /teacher, got ${data.redirectUrl}`);
  }
  teacherCookie = extractCookie(res.headers);
  if (!teacherCookie) throw new Error('Missing token cookie for teacher');
});

test('5. POST /auth/login as STUDENT redirects to /student', async () => {
  const res = await request('POST', '/auth/login?tenant=school', {
    identifier: 'RMSC-2026-0001',
    password: 'student123',
  });
  if (res.status !== 200) throw new Error(`Expected status 200, got ${res.status}`);
  const data = JSON.parse(res.body);
  if (data.user.role !== 'STUDENT') throw new Error(`Role mismatch: ${data.user.role}`);
  if (data.redirectUrl !== '/student' && data.redirectUrl !== '/student/portal') {
    throw new Error(`Expected redirectUrl /student, got ${data.redirectUrl}`);
  }
  studentCookie = extractCookie(res.headers);
  if (!studentCookie) throw new Error('Missing token cookie for student');
});

test('6. POST /auth/login as GUARDIAN redirects to /guardian', async () => {
  const res = await request('POST', '/auth/login?tenant=school', {
    identifier: '01712000001',
    password: 'guardian123',
  });
  if (res.status !== 200) throw new Error(`Expected status 200, got ${res.status}`);
  const data = JSON.parse(res.body);
  if (data.user.role !== 'PARENT' && data.user.role !== 'GUARDIAN') throw new Error(`Role mismatch: ${data.user.role}`);
  if (data.redirectUrl !== '/guardian' && data.redirectUrl !== '/guardian/portal' && data.redirectUrl !== '/parent/portal') {
    throw new Error(`Expected redirectUrl /guardian, got ${data.redirectUrl}`);
  }
  guardianCookie = extractCookie(res.headers);
  if (!guardianCookie) throw new Error('Missing token cookie for guardian');
});

test('7. Google OAuth simulator for Super Admin redirects to /super-admin', async () => {
  const res = await request('GET', '/auth/google/demo?email=superadmin@rizex.io');
  if (res.status !== 302) throw new Error(`Expected status 302, got ${res.status}`);
  if (res.headers.location !== '/super-admin') throw new Error(`Wrong redirect: ${res.headers.location}`);
});

test('8. Google OAuth simulator for Teacher redirects to /teacher', async () => {
  const res = await request('GET', '/auth/google/demo?email=teacher@school.rizexems.com');
  if (res.status !== 302) throw new Error(`Expected status 302, got ${res.status}`);
  if (res.headers.location !== '/teacher' && res.headers.location !== '/teacher/dashboard') {
    throw new Error(`Wrong redirect: ${res.headers.location}`);
  }
});

test('9. Google OAuth simulator for Student redirects to /student', async () => {
  const res = await request('GET', '/auth/google/demo?email=student@school.rizexems.com');
  if (res.status !== 302) throw new Error(`Expected status 302, got ${res.status}`);
  if (res.headers.location !== '/student' && res.headers.location !== '/student/portal') {
    throw new Error(`Wrong redirect: ${res.headers.location}`);
  }
});

// ==========================================
// GROUP 2: STRICT RBAC ROUTE ISOLATION
// ==========================================

test('10. Unauthenticated access to /super-admin redirects to login', async () => {
  const res = await request('GET', '/super-admin');
  if (res.status !== 302) throw new Error(`Expected 302, got ${res.status}`);
  if (!res.headers.location?.includes('/auth/login')) throw new Error('Did not redirect to login');
});

test('11. Unauthenticated access to /admin redirects to login', async () => {
  const res = await request('GET', '/admin');
  if (res.status !== 302) throw new Error(`Expected 302, got ${res.status}`);
  if (!res.headers.location?.includes('/auth/login')) throw new Error('Did not redirect to login');
});

test('12. Unauthenticated access to /teacher redirects to login', async () => {
  const res = await request('GET', '/teacher');
  if (res.status !== 302) throw new Error(`Expected 302, got ${res.status}`);
  if (!res.headers.location?.includes('/auth/login')) throw new Error('Did not redirect to login');
});

test('13. Unauthenticated access to /student redirects to login', async () => {
  const res = await request('GET', '/student');
  if (res.status !== 302) throw new Error(`Expected 302, got ${res.status}`);
  if (!res.headers.location?.includes('/auth/login')) throw new Error('Did not redirect to login');
});

test('14. Unauthenticated access to /guardian redirects to login', async () => {
  const res = await request('GET', '/guardian');
  if (res.status !== 302) throw new Error(`Expected 302, got ${res.status}`);
  if (!res.headers.location?.includes('/auth/login')) throw new Error('Did not redirect to login');
});

test('15. STUDENT accessing /admin is strictly blocked (HTTP 403 Forbidden)', async () => {
  const res = await request('GET', '/admin', null, { Cookie: studentCookie });
  if (res.status !== 403) throw new Error(`Expected status 403, got ${res.status}`);
  if (!res.body.includes('অনুমোদনহীন') && !res.body.includes('Access Forbidden') && !res.body.includes('403')) {
    throw new Error('Missing 403 error message');
  }
});

test('16. STUDENT accessing /super-admin is strictly blocked (HTTP 403 Forbidden)', async () => {
  const res = await request('GET', '/super-admin', null, { Cookie: studentCookie });
  if (res.status !== 403) throw new Error(`Expected status 403, got ${res.status}`);
});

test('17. STUDENT accessing /teacher is strictly blocked (HTTP 403 Forbidden)', async () => {
  const res = await request('GET', '/teacher', null, { Cookie: studentCookie });
  if (res.status !== 403) throw new Error(`Expected status 403, got ${res.status}`);
});

test('18. STUDENT accessing /guardian is strictly blocked (HTTP 403 Forbidden)', async () => {
  const res = await request('GET', '/guardian', null, { Cookie: studentCookie });
  if (res.status !== 403) throw new Error(`Expected status 403, got ${res.status}`);
});

test('19. TEACHER accessing /admin is strictly blocked (HTTP 403 Forbidden)', async () => {
  const res = await request('GET', '/admin', null, { Cookie: teacherCookie });
  if (res.status !== 403) throw new Error(`Expected status 403, got ${res.status}`);
});

test('20. TEACHER accessing /super-admin is strictly blocked (HTTP 403 Forbidden)', async () => {
  const res = await request('GET', '/super-admin', null, { Cookie: teacherCookie });
  if (res.status !== 403) throw new Error(`Expected status 403, got ${res.status}`);
});

test('21. TEACHER accessing /student is strictly blocked (HTTP 403 Forbidden)', async () => {
  const res = await request('GET', '/student', null, { Cookie: teacherCookie });
  if (res.status !== 403) throw new Error(`Expected status 403, got ${res.status}`);
});

test('22. TEACHER accessing /guardian is strictly blocked (HTTP 403 Forbidden)', async () => {
  const res = await request('GET', '/guardian', null, { Cookie: teacherCookie });
  if (res.status !== 403) throw new Error(`Expected status 403, got ${res.status}`);
});

test('23. GUARDIAN accessing /admin is strictly blocked (HTTP 403 Forbidden)', async () => {
  const res = await request('GET', '/admin', null, { Cookie: guardianCookie });
  if (res.status !== 403) throw new Error(`Expected status 403, got ${res.status}`);
});

test('24. GUARDIAN accessing /teacher is strictly blocked (HTTP 403 Forbidden)', async () => {
  const res = await request('GET', '/teacher', null, { Cookie: guardianCookie });
  if (res.status !== 403) throw new Error(`Expected status 403, got ${res.status}`);
});

test('25. INSTITUTE_ADMIN accessing /super-admin is strictly blocked (HTTP 403 Forbidden)', async () => {
  const res = await request('GET', '/super-admin', null, { Cookie: adminCookie });
  if (res.status !== 403) throw new Error(`Expected status 403, got ${res.status}`);
});

// ==========================================
// GROUP 3: SUPER ADMIN PORTAL FUNCTIONALITY
// ==========================================

test('26. SUPER_ADMIN accessing GET /super-admin returns HTTP 200 with tenant console', async () => {
  const res = await request('GET', '/super-admin', null, { Cookie: superAdminCookie });
  if (res.status !== 200) throw new Error(`Expected 200, got ${res.status}`);
  if (!res.body.includes('Multi-Tenant Platform Console') && !res.body.includes('সুপার-অ্যাডমিন')) {
    throw new Error('Missing console heading');
  }
  if (!res.body.includes('RMSC') || !res.body.includes('RIC')) {
    throw new Error('Missing tenant codes in table');
  }
});

test('27. SUPER_ADMIN can query GET /super-admin/revenue API', async () => {
  const res = await request('GET', '/super-admin/revenue', null, { Cookie: superAdminCookie });
  if (res.status !== 200) throw new Error(`Expected 200, got ${res.status}`);
  const data = JSON.parse(res.body);
  if (!data.success || !data.revenue) throw new Error('Invalid revenue response structure');
  if (typeof data.revenue.totalMRR !== 'number') throw new Error('Missing totalMRR number');
  if (typeof data.revenue.totalARR !== 'number') throw new Error('Missing totalARR number');
});

test('28. SUPER_ADMIN can toggle tenant subscription status via POST /super-admin/tenants/:id/status', async () => {
  const res = await request('POST', '/super-admin/tenants/ten-school-001/status', {
    status: 'SUSPENDED',
  }, {
    Cookie: superAdminCookie,
    headers: { Accept: 'application/json' },
  });
  if (res.status !== 200 && res.status !== 302) throw new Error(`Expected 200/302, got ${res.status}`);

  // Toggle back to ACTIVE
  const resActive = await request('POST', '/super-admin/tenants/ten-school-001/status', {
    status: 'ACTIVE',
  }, {
    Cookie: superAdminCookie,
    headers: { Accept: 'application/json' },
  });
  if (resActive.status !== 200 && resActive.status !== 302) throw new Error(`Expected 200/302, got ${resActive.status}`);
});

test('29. SUPER_ADMIN can update tenant subscription plan via POST /super-admin/tenants/:id/plan', async () => {
  const res = await request('POST', '/super-admin/tenants/ten-school-001/plan', {
    planName: 'College Enterprise',
    price: 12000,
  }, {
    Cookie: superAdminCookie,
    headers: { Accept: 'application/json' },
  });
  if (res.status !== 200 && res.status !== 302) throw new Error(`Expected 200/302, got ${res.status}`);
});

test('30. SUPER_ADMIN can trigger impersonate login via GET /super-admin/impersonate/:tenantId', async () => {
  const res = await request('GET', '/super-admin/impersonate/ten-school-001', null, { Cookie: superAdminCookie });
  if (res.status !== 302) throw new Error(`Expected 302, got ${res.status}`);
  if (!res.headers.location?.includes('/admin')) throw new Error(`Expected redirect to /admin, got ${res.headers.location}`);
});

// ==========================================
// GROUP 4: INSTITUTE ADMIN PORTAL
// ==========================================

test('31. INSTITUTE_ADMIN accessing GET /admin returns HTTP 200 with admin console layout', async () => {
  const res = await request('GET', '/admin?tenant=school', null, { Cookie: adminCookie });
  if (res.status !== 200) throw new Error(`Expected 200, got ${res.status}`);
  if (!res.body.includes('ড্যাশবোর্ড') && !res.body.includes('শিক্ষার্থী')) {
    throw new Error('Missing admin dashboard keywords');
  }
});

test('32. INSTITUTE_ADMIN accessing GET /admin/dashboard returns HTTP 200', async () => {
  const res = await request('GET', '/admin/dashboard?tenant=school', null, { Cookie: adminCookie });
  if (res.status !== 200) throw new Error(`Expected 200, got ${res.status}`);
});

test('33. INSTITUTE_ADMIN accessing GET /admin/stats API returns live DB analytics', async () => {
  const res = await request('GET', '/admin/stats?tenant=school', null, { Cookie: adminCookie });
  if (res.status !== 200) throw new Error(`Expected 200, got ${res.status}`);
  const data = JSON.parse(res.body);
  if (!data.success || !data.analytics) throw new Error('Missing analytics object');
  if (!data.analytics.studentStats) throw new Error('Missing studentStats in admin stats');
});

// ==========================================
// GROUP 5: TEACHER PORTAL
// ==========================================

test('34. TEACHER accessing GET /teacher returns HTTP 200 with faculty classroom portal', async () => {
  const res = await request('GET', '/teacher?tenant=school', null, { Cookie: teacherCookie });
  if (res.status !== 200) throw new Error(`Expected 200, got ${res.status}`);
  if (!res.body.includes('শিক্ষক ড্যাশবোর্ড') && !res.body.includes('Faculty Portal')) {
    throw new Error('Missing Teacher Portal keywords');
  }
});

test('35. TEACHER accessing GET /teacher/dashboard returns HTTP 200', async () => {
  const res = await request('GET', '/teacher/dashboard?tenant=school', null, { Cookie: teacherCookie });
  if (res.status !== 200) throw new Error(`Expected 200, got ${res.status}`);
});

test('36. TEACHER accessing GET /teacher/classes returns assigned classes & subjects', async () => {
  const res = await request('GET', '/teacher/classes?tenant=school', null, {
    Cookie: teacherCookie,
    headers: { Accept: 'application/json' },
  });
  if (res.status !== 200) throw new Error(`Expected 200, got ${res.status}`);
  const data = JSON.parse(res.body);
  if (!data.success || !Array.isArray(data.classes)) throw new Error('Missing classes array');
});

test('37. TEACHER accessing GET /teacher/attendance redirects or serves quick attendance', async () => {
  const res = await request('GET', '/teacher/attendance?tenant=school', null, { Cookie: teacherCookie });
  if (res.status !== 200 && res.status !== 302) throw new Error(`Expected 200 or 302, got ${res.status}`);
});

test('38. TEACHER accessing GET /teacher/marks redirects or serves exam marks entry', async () => {
  const res = await request('GET', '/teacher/marks?tenant=school', null, { Cookie: teacherCookie });
  if (res.status !== 200 && res.status !== 302) throw new Error(`Expected 200 or 302, got ${res.status}`);
});

test('39. TEACHER accessing GET /teacher/lms returns study materials upload', async () => {
  const res = await request('GET', '/teacher/lms?tenant=school', null, { Cookie: teacherCookie });
  if (res.status !== 200 && res.status !== 302) throw new Error(`Expected 200 or 302, got ${res.status}`);
});

// ==========================================
// GROUP 6: STUDENT PORTAL
// ==========================================

test('40. STUDENT accessing GET /student returns HTTP 200 with student profile and attendance', async () => {
  const res = await request('GET', '/student?tenant=school', null, { Cookie: studentCookie });
  if (res.status !== 200) throw new Error(`Expected 200, got ${res.status}`);
  if (!res.body.includes('শিক্ষার্থী পোর্টাল') && !res.body.includes('Student Portal')) {
    throw new Error('Missing Student Portal title');
  }
  if (!res.body.includes('RMSC-2026-0001')) throw new Error('Missing student ID code');
});

test('41. STUDENT accessing GET /student/portal returns HTTP 200', async () => {
  const res = await request('GET', '/student/portal?tenant=school', null, { Cookie: studentCookie });
  if (res.status !== 200) throw new Error(`Expected 200, got ${res.status}`);
});

test('42. STUDENT accessing GET /student/routine returns routine schedule', async () => {
  const res = await request('GET', '/student/routine?tenant=school', null, { Cookie: studentCookie });
  if (res.status !== 200) throw new Error(`Expected 200, got ${res.status}`);
});

test('43. STUDENT accessing GET /student/fees returns fee invoices & payment status', async () => {
  const res = await request('GET', '/student/fees?tenant=school', null, { Cookie: studentCookie });
  if (res.status !== 200) throw new Error(`Expected 200, got ${res.status}`);
  if (!res.body.includes('ইনভয়েস') && !res.body.includes('ফি')) throw new Error('Missing fee keywords');
});

test('44. STUDENT accessing GET /student/lms returns online learning materials', async () => {
  const res = await request('GET', '/student/lms?tenant=school', null, { Cookie: studentCookie });
  if (res.status !== 200) throw new Error(`Expected 200, got ${res.status}`);
});

// ==========================================
// GROUP 7: GUARDIAN PORTAL
// ==========================================

test('45. GUARDIAN accessing GET /guardian returns HTTP 200 with multi-child cards & alerts', async () => {
  const res = await request('GET', '/guardian?tenant=school', null, { Cookie: guardianCookie });
  if (res.status !== 200) throw new Error(`Expected 200, got ${res.status}`);
  if (!res.body.includes('অভিভাবক পোর্টাল') && !res.body.includes('Parent & Guardian Portal')) {
    throw new Error('Missing Guardian portal title');
  }
  if (!res.body.includes('আজকের উপস্থিতি')) throw new Error('Missing attendance alert badge');
});

test('46. GUARDIAN accessing GET /guardian/portal returns HTTP 200', async () => {
  const res = await request('GET', '/guardian/portal?tenant=school', null, { Cookie: guardianCookie });
  if (res.status !== 200) throw new Error(`Expected 200, got ${res.status}`);
});

test('47. GUARDIAN accessing GET /guardian/fees returns child fee invoices', async () => {
  const res = await request('GET', '/guardian/fees?tenant=school', null, { Cookie: guardianCookie });
  if (res.status !== 200) throw new Error(`Expected 200, got ${res.status}`);
});

test('48. GUARDIAN accessing GET /guardian/gatepass returns exit records', async () => {
  const res = await request('GET', '/guardian/gatepass?tenant=school', null, { Cookie: guardianCookie });
  if (res.status !== 200) throw new Error(`Expected 200, got ${res.status}`);
});

test('49. Backward compatibility: GET /parent and GET /parent/portal work seamlessly', async () => {
  const resParent = await request('GET', '/parent?tenant=school', null, { Cookie: guardianCookie });
  if (resParent.status !== 302 && resParent.status !== 200) throw new Error(`Expected 302/200, got ${resParent.status}`);

  const resParentPortal = await request('GET', '/parent/portal?tenant=school', null, { Cookie: guardianCookie });
  if (resParentPortal.status !== 200) throw new Error(`Expected 200, got ${resParentPortal.status}`);
});

// ==========================================
// GROUP 8: AUTO-ACCOUNT CREATION
// ==========================================

let newStudentIdCode = null;
const testGuardianPhone = '01799887766';

test('50. Admin admits a new student and auto-generates login credentials for student and guardian', async () => {
  const res = await request('POST', '/students/admission?tenant=school', {
    fullName: 'Jubayer Ahmed',
    fullNameBn: 'জুবায়ের আহমেদ',
    admissionYear: 2026,
    className: 'Class 9',
    rollNumber: '99',
    stream: 'SCIENCE',
    guardianName: 'Ahmed Hossain',
    guardianPhone: testGuardianPhone,
    phone: '01799887765',
    email: 'jubayer99@test.edu.bd',
  }, {
    Cookie: adminCookie,
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
  });

  if (res.status !== 201 && res.status !== 200 && res.status !== 302) {
    throw new Error(`Expected 200/201/302 on student admission, got ${res.status}`);
  }

  // Find newly admitted student
  const studentListRes = await request('GET', '/students?tenant=school&search=Jubayer', null, {
    Cookie: adminCookie,
    headers: { Accept: 'application/json' },
  });
  const data = JSON.parse(studentListRes.body);
  const newlyCreated = data.students?.find(s => s.user?.fullName?.includes('Jubayer') || s.name?.includes('Jubayer') || s.studentIdCode?.includes('99'));
  if (!newlyCreated) throw new Error('Could not find newly admitted student in directory');
  newStudentIdCode = newlyCreated.studentIdCode;
});

test('51. Newly generated student account logs in immediately with student123', async () => {
  if (!newStudentIdCode) throw new Error('newStudentIdCode is not set');

  const res = await request('POST', '/auth/login?tenant=school', {
    identifier: newStudentIdCode,
    password: 'student123',
  });
  if (res.status !== 200) throw new Error(`Student login failed with status ${res.status}: ${res.body}`);
  const data = JSON.parse(res.body);
  if (data.user.role !== 'STUDENT') throw new Error(`Expected role STUDENT, got ${data.user.role}`);
  if (data.redirectUrl !== '/student' && data.redirectUrl !== '/student/portal') {
    throw new Error(`Expected redirect to /student, got ${data.redirectUrl}`);
  }
});

test('52. Newly generated guardian account logs in immediately with guardian123', async () => {
  const res = await request('POST', '/auth/login?tenant=school', {
    identifier: testGuardianPhone,
    password: 'guardian123',
  });
  if (res.status !== 200) throw new Error(`Guardian login failed with status ${res.status}: ${res.body}`);
  const data = JSON.parse(res.body);
  if (data.user.role !== 'PARENT' && data.user.role !== 'GUARDIAN') throw new Error(`Expected role PARENT, got ${data.user.role}`);
  if (data.redirectUrl !== '/guardian' && data.redirectUrl !== '/guardian/portal' && data.redirectUrl !== '/parent/portal') {
    throw new Error(`Expected redirect to /guardian, got ${data.redirectUrl}`);
  }
});

test('53. Newly logged in guardian portal links the newly admitted student', async () => {
  const loginRes = await request('POST', '/auth/login?tenant=school', {
    identifier: testGuardianPhone,
    password: 'guardian123',
  });
  const newGuardianCookie = extractCookie(loginRes.headers);

  const res = await request('GET', '/guardian?tenant=school', null, {
    Cookie: newGuardianCookie,
  });
  if (res.status !== 200) throw new Error(`Expected 200, got ${res.status}`);
  if (!res.body.includes(newStudentIdCode) && !res.body.includes('Jubayer')) {
    throw new Error(`Expected newly admitted student ${newStudentIdCode} in guardian portal view`);
  }
});

test('54. Auto-created teacher account logs in with teacher123 and redirects to /teacher', async () => {
  const userRepository = require('./src/repositories/user.repository');
  const teacherEmail = 'newteacher@school.rizexems.com';
  await userRepository.createTeacherAccount('ten-school-001', {
    username: 'newteacher',
    email: teacherEmail,
    phone: '01799001122',
    fullName: 'Nusrat Jahan',
    password: 'teacher123',
  });

  const res = await request('POST', '/auth/login?tenant=school', {
    identifier: 'newteacher',
    password: 'teacher123',
  });
  if (res.status !== 200) throw new Error(`Teacher login failed: ${res.body}`);
  const data = JSON.parse(res.body);
  if (data.user.role !== 'TEACHER') throw new Error(`Expected role TEACHER, got ${data.user.role}`);
  if (data.redirectUrl !== '/teacher' && data.redirectUrl !== '/teacher/dashboard') {
    throw new Error(`Expected redirect to /teacher, got ${data.redirectUrl}`);
  }
});

// ==========================================
// TEST RUNNER
// ==========================================

async function runTests() {
  server = app.listen(TEST_PORT);
  await new Promise((resolve) => server.once('listening', resolve));
  console.log(`\n=============================================================`);
  console.log(`   RizeX EduCloud - Step 14 5-Portal & RBAC Verification`);
  console.log(`=============================================================\n`);

  let passed = 0;
  let failed = 0;

  for (const t of tests) {
    try {
      await t.fn();
      console.log(`  [PASS] ${t.name}`);
      passed++;
    } catch (err) {
      console.error(`  [FAIL] ${t.name}`);
      console.error(`         Error: ${err.message}`);
      failed++;
    }
  }

  console.log(`\n-------------------------------------------------------------`);
  console.log(`  Summary: ${passed} Passed, ${failed} Failed (${tests.length} Total)`);
  console.log(`=============================================================\n`);

  server.close();
  process.exit(failed > 0 ? 1 : 0);
}

runTests().catch((err) => {
  console.error('Fatal test error:', err);
  if (server) server.close();
  process.exit(1);
});
