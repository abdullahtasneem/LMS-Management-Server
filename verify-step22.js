/**
 * Verification Script for Step 22:
 * Dynamic Student/Guardian Emails & Clean Gender Silhouette Avatars
 */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const http = require('http');
const jwt = require('jsonwebtoken');

const { renderAvatar, hasCustomPhoto, getFemaleSilhouetteSvg, getMaleSilhouetteSvg } = require('./src/utils/avatarHelper');
const studentService = require('./src/services/student.service');
const studentRepository = require('./src/repositories/student.repository');
const userRepository = require('./src/repositories/user.repository');

const JWT_SECRET = process.env.JWT_SECRET || 'lms_dev_jwt_secret_key_2026';

function generateAdminToken(tenantId = 'ten-school-001') {
  return jwt.sign(
    {
      id: 'usr-admin-01',
      tenantId,
      role: 'INSTITUTE_ADMIN',
      username: 'principal_school',
      email: 'principal@school.edu.bd',
    },
    JWT_SECRET,
    { expiresIn: '1h' }
  );
}

function makeHttpRequest(urlPath, token = null) {
  return new Promise((resolve, reject) => {
    const headers = {
      'Host': 'localhost:3000',
    };
    if (token) {
      headers['Cookie'] = `rizex_token=${token}`;
    }

    const options = {
      hostname: '127.0.0.1',
      port: 3000,
      path: urlPath,
      method: 'GET',
      headers,
    };

    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', chunk => { data += chunk; });
      res.on('end', () => {
        resolve({ statusCode: res.statusCode, headers: res.headers, body: data });
      });
    });

    req.on('error', (err) => {
      reject(err);
    });

    req.end();
  });
}

async function runTests() {
  console.log('====================================================');
  console.log('🧪 RUNNING STEP 22 VERIFICATION SUITE');
  console.log('====================================================\n');

  let passed = 0;
  let total = 0;

  function test(desc, fn) {
    total++;
    try {
      fn();
      console.log(`  ✅ PASS: ${desc}`);
      passed++;
    } catch (err) {
      console.error(`  ❌ FAIL: ${desc}`);
      console.error(`     Error: ${err.message}`);
    }
  }

  async function asyncTest(desc, fn) {
    total++;
    try {
      await fn();
      console.log(`  ✅ PASS: ${desc}`);
      passed++;
    } catch (err) {
      console.error(`  ❌ FAIL: ${desc}`);
      console.error(`     Error: ${err.message}`);
    }
  }

  // 1. Database Schema Check
  test('Prisma schema contains studentEmail and guardianEmail fields', () => {
    const schemaContent = fs.readFileSync(path.join(__dirname, 'prisma/schema.prisma'), 'utf8');
    assert(schemaContent.includes('studentEmail'), 'StudentProfile must have studentEmail');
    assert(schemaContent.includes('guardianEmail'), 'GuardianProfile must have guardianEmail');
  });

  // 2. Avatar Helper Unit Tests
  test('hasCustomPhoto returns true for valid URLs and false for null, empty, or stock unsplash', () => {
    assert.strictEqual(hasCustomPhoto(null), false);
    assert.strictEqual(hasCustomPhoto({}), false);
    assert.strictEqual(hasCustomPhoto({ avatarUrl: null }), false);
    assert.strictEqual(hasCustomPhoto({ avatarUrl: '' }), false);
    assert.strictEqual(hasCustomPhoto({ avatarUrl: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format' }), false);
    assert.strictEqual(hasCustomPhoto({ avatarUrl: 'https://images.unsplash.com/photo-1544717305-2782549b5136?auto=format' }), false);
    assert.strictEqual(hasCustomPhoto({ avatarUrl: '/uploads/custom-photo.jpg' }), true);
    assert.strictEqual(hasCustomPhoto({ user: { avatarUrl: 'https://cdn.example.com/student.png' } }), true);
  });

  test('getFemaleSilhouetteSvg produces valid SVG with accessible attributes and contrast classes', () => {
    const svg = getFemaleSilhouetteSvg('w-12 h-12', 'rounded-2xl');
    assert(svg.includes('role="img"'), 'Must have role="img"');
    assert(svg.includes('aria-label="No Photo Uploaded - Female"'), 'Must have aria-label');
    assert(svg.includes('text-rose-600'), 'Must have high-contrast rose foreground class');
    assert(svg.includes('w-12 h-12'), 'Must apply custom size');
    assert(svg.includes('rounded-2xl'), 'Must apply custom shape');
  });

  test('getMaleSilhouetteSvg produces valid SVG with accessible attributes and contrast classes', () => {
    const svg = getMaleSilhouetteSvg('w-10 h-10', 'rounded-full');
    assert(svg.includes('role="img"'), 'Must have role="img"');
    assert(svg.includes('aria-label="No Photo Uploaded - Male"'), 'Must have aria-label');
    assert(svg.includes('text-indigo-600'), 'Must have high-contrast indigo foreground class');
    assert(svg.includes('w-10 h-10'), 'Must apply size');
  });

  test('renderAvatar returns <img> when authentic custom photo exists', () => {
    const output = renderAvatar({ avatarUrl: '/uploads/my-photo.jpg' }, { size: 'lg' });
    assert(output.includes('<img'), 'Must render img tag');
    assert(output.includes('/uploads/my-photo.jpg'), 'Must have correct src');
    assert(output.includes('w-16 h-16'), 'Must map lg to w-16 h-16');
  });

  test('renderAvatar returns female silhouette when gender is FEMALE and no custom photo', () => {
    const output = renderAvatar({ gender: 'FEMALE', avatarUrl: null });
    assert(output.includes('aria-label="No Photo Uploaded - Female"'), 'Must render female silhouette');
    assert(output.includes('text-rose-600'), 'Must have rose color');
  });

  test('renderAvatar returns male silhouette when gender is MALE and no custom photo', () => {
    const output = renderAvatar({ gender: 'MALE', avatarUrl: null });
    assert(output.includes('aria-label="No Photo Uploaded - Male"'), 'Must render male silhouette');
    assert(output.includes('text-indigo-600'), 'Must have indigo color');
  });

  test('renderAvatar defaults to male silhouette when gender is unspecified and no custom photo', () => {
    const output = renderAvatar({});
    assert(output.includes('aria-label="No Photo Uploaded - Male"'), 'Must default to male silhouette');
  });

  // 3. Service Layer Tests: Admission with Separate Emails & Account Provisioning
  await asyncTest('admitStudent persists student_email, guardian_email, avatarUrl=null, and provisions accounts', async () => {
    const tenant = {
      id: 'ten-school-001',
      name: 'Rizex Model School',
      code: 'RMSC',
      subdomain: 'rmsc',
      instituteType: 'KINDERGARTEN_HIGH_SCHOOL',
    };

    const admissionInput = {
      fullName: 'Sumaiya Akter',
      fullNameBn: 'সুমাইয়া আক্তার',
      gender: 'FEMALE',
      dateOfBirth: '2012-08-15',
      bloodGroup: 'A_POSITIVE',
      classId: 'cls-01',
      className: 'Class 9',
      rollNumber: 77,
      student_email: 'sumaiya.test@rmsc.edu.bd',
      guardian_email: 'guardian.sumaiya@gmail.com',
      fatherName: 'Md. Rafiqul Islam',
      fatherPhone: '01811998877',
      presentAddress: 'Dhanmondi, Dhaka',
    };

    const admitted = await studentService.admitStudent(tenant, admissionInput, null);

    assert(admitted, 'Admitted student must be returned');
    assert.strictEqual(admitted.avatarUrl, null, 'Avatar URL must be null when no file is uploaded');
    assert.strictEqual(admitted.studentEmail, 'sumaiya.test@rmsc.edu.bd', 'Student email must be stored');
    assert.strictEqual(admitted.guardianEmail, 'guardian.sumaiya@gmail.com', 'Guardian email must be stored');
    assert.strictEqual(admitted.gender, 'FEMALE', 'Gender must be FEMALE');

    // Check student user account
    const studentUser = await userRepository.findByUsernameOrEmail(tenant.id, admitted.studentIdCode);
    assert(studentUser, 'Student user account must be auto-created');
    assert.strictEqual(studentUser.role, 'STUDENT', 'User role must be STUDENT');
    assert.strictEqual(studentUser.email, 'sumaiya.test@rmsc.edu.bd', 'Student user email must match');
    assert.strictEqual(studentUser.avatarUrl, null, 'Student user avatar must be null');

    // Check guardian user account
    const guardianUser = await userRepository.findByUsernameOrEmail(tenant.id, 'guardian.sumaiya@gmail.com');
    assert(guardianUser, 'Guardian user account must be auto-created');
    assert.strictEqual(guardianUser.role, 'PARENT', 'Guardian role must be PARENT');
    assert(guardianUser.linkedChildren.includes(admitted.studentIdCode), 'Guardian must have student in linkedChildren');
  });

  // 4. Update Student Service
  await asyncTest('updateStudent updates student_email and guardian_email without avatar overwrite', async () => {
    const tenant = {
      id: 'ten-school-001',
      name: 'Rizex Model School',
      code: 'RMSC',
      subdomain: 'rmsc',
      instituteType: 'KINDERGARTEN_HIGH_SCHOOL',
    };

    const updated = await studentService.updateStudent(tenant, 'stu-school-001', {
      student_email: 'abdullah.updated@school.edu.bd',
      guardian_email: 'guardian.updated@gmail.com',
      fatherPhone: '01711002233',
    });

    assert(updated, 'Updated student must be returned');
    assert.strictEqual(updated.studentEmail, 'abdullah.updated@school.edu.bd');
    assert.strictEqual(updated.guardianEmail, 'guardian.updated@gmail.com');
    assert.strictEqual(updated.avatarUrl, null, 'Avatar URL should remain null');
  });

  // 5. Live HTTP View Verification (Render Testing)
  const token = generateAdminToken('ten-school-001');

  await asyncTest('HTTP GET /students returns 200 and renders silhouette avatars', async () => {
    const res = await makeHttpRequest('/students', token);
    assert.strictEqual(res.statusCode, 200, `Expected 200, got ${res.statusCode}`);
    assert(res.body.includes('aria-label="No Photo Uploaded'), 'Must include silhouette aria-label');
  });

  await asyncTest('HTTP GET /students/stu-school-001 (Male) returns 200 and renders Male Silhouette', async () => {
    const res = await makeHttpRequest('/students/stu-school-001', token);
    assert.strictEqual(res.statusCode, 200, `Expected 200, got ${res.statusCode}`);
    assert(res.body.includes('aria-label="No Photo Uploaded - Male"'), 'Must render Male silhouette');
    assert(res.body.includes('text-indigo-600'), 'Must contain indigo silhouette color');
    assert(res.body.includes('শিক্ষার্থীর নিজস্ব ইমেইল'), 'Must display Student Email row in profile');
    assert(res.body.includes('অভিভাবকের ইমেইল'), 'Must display Guardian Email row in profile');
  });

  await asyncTest('HTTP GET /students/stu-school-002 (Female) returns 200 and renders Female Silhouette', async () => {
    const res = await makeHttpRequest('/students/stu-school-002', token);
    assert.strictEqual(res.statusCode, 200, `Expected 200, got ${res.statusCode}`);
    assert(res.body.includes('aria-label="No Photo Uploaded - Female"'), 'Must render Female silhouette');
    assert(res.body.includes('text-rose-600'), 'Must contain rose silhouette color');
  });

  await asyncTest('HTTP GET /students/stu-school-001/id-card renders Male Silhouette on ID Card', async () => {
    const res = await makeHttpRequest('/students/stu-school-001/id-card', token);
    assert.strictEqual(res.statusCode, 200, `Expected 200, got ${res.statusCode}`);
    assert(res.body.includes('aria-label="No Photo Uploaded - Male"'), 'ID Card must render Male silhouette');
  });

  await asyncTest('HTTP GET /students/stu-school-002/id-card renders Female Silhouette on ID Card', async () => {
    const res = await makeHttpRequest('/students/stu-school-002/id-card', token);
    assert.strictEqual(res.statusCode, 200, `Expected 200, got ${res.statusCode}`);
    assert(res.body.includes('aria-label="No Photo Uploaded - Female"'), 'ID Card must render Female silhouette');
  });

  await asyncTest('HTTP GET /students/admission renders student_email and guardian_email inputs', async () => {
    const res = await makeHttpRequest('/students/admission', token);
    assert.strictEqual(res.statusCode, 200, `Expected 200, got ${res.statusCode}`);
    assert(res.body.includes('name="student_email"'), 'Admission form must have student_email input');
    assert(res.body.includes('name="guardian_email"'), 'Admission form must have guardian_email input');
    assert(res.body.includes('aria-label="No Photo Uploaded - Male"'), 'Live preview must have initial Male silhouette');
    assert(res.body.includes('aria-label="No Photo Uploaded - Female"'), 'Live preview must have Female silhouette template');
  });

  await asyncTest('HTTP GET /students/stu-school-001/edit renders edit form with separate emails', async () => {
    const res = await makeHttpRequest('/students/stu-school-001/edit', token);
    assert.strictEqual(res.statusCode, 200, `Expected 200, got ${res.statusCode}`);
    assert(res.body.includes('name="student_email"'), 'Edit form must have student_email input');
    assert(res.body.includes('name="guardian_email"'), 'Edit form must have guardian_email input');
  });

  console.log('\n====================================================');
  console.log(`📊 RESULTS: ${passed} / ${total} tests passed (${Math.round((passed / total) * 100)}%)`);
  console.log('====================================================\n');

  if (passed === total) {
    console.log('🎉 STEP 22 IMPLEMENTATION FULLY VERIFIED!');
    process.exit(0);
  } else {
    console.error('❌ SOME TESTS FAILED.');
    process.exit(1);
  }
}

runTests().catch(err => {
  console.error('Unhandled verification error:', err);
  process.exit(1);
});
