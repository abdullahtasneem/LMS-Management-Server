/**
 * RizeX EduCloud - Step 6 Automated Verification Test Suite
 * Tests Value-Added Premium SaaS Features:
 * 1. AI Question & Lesson Plan Generator
 * 2. Mini LMS & Digital OTP Gate Pass
 * 3. Dynamic Public Institute Website (CMS)
 */

process.env.NODE_ENV = 'test';
process.env.DB_DISABLED = 'true';

const http = require('http');
const app = require('./server');

const TEST_PORT = 3101;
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

    if (body) {
      if (typeof body === 'object' && !headers['Content-Type']?.includes('x-www-form-urlencoded')) {
        options.headers['Content-Type'] = 'application/json';
        body = JSON.stringify(body);
      }
      options.headers['Content-Length'] = Buffer.byteLength(body);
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
    if (body) req.write(body);
    req.end();
  });
}

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }

// ==========================================
// TEST SUITE: STEP 6 FEATURES
// ==========================================

let generatedCqId = null;
let generatedLessonPlanId = null;
let createdMaterialId = null;
let createdSubmissionId = null;
let requestedPassId = null;
let generatedOtpCode = null;

// 1. AI Question & Lesson Plan Generator Tests
test('1. GET /ai-generator renders AI Generator Studio & Library (HTTP 200)', async () => {
  const res = await request('GET', '/ai-generator?tenant=school');
  if (res.status !== 200) throw new Error(`Status ${res.status}`);
  if (!res.body.includes('AI প্রশ্নপত্র ও পাঠ পরিকল্পনা')) throw new Error('Missing title');
});

test('2. POST /ai-generator/generate creates Creative Question Paper (CQ with stimulus, ক,খ,গ,ঘ)', async () => {
  const res = await request('POST', '/ai-generator/generate?tenant=school', {
    type: 'QUESTION_PAPER',
    classLevel: 'Class 9',
    subject: 'পদার্থবিজ্ঞান',
    chapterTopic: 'দ্বিতীয় অধ্যায়: গতি (Motion)',
    questionCategory: 'CQ',
    curriculum: 'NCTB_BANGLA',
    totalMarks: 50,
    durationMinutes: 120,
    numQuestions: 2,
  }, { 'Accept': 'application/json' });

  if (res.status !== 200) throw new Error(`Status ${res.status}`);
  const json = JSON.parse(res.body);
  if (!json.success || !json.data) throw new Error('Failed to generate CQ');
  generatedCqId = json.data.id;
  if (!json.data.generatedContent.questions?.length) throw new Error('No questions returned');
  const q1 = json.data.generatedContent.questions[0];
  if (!q1.stimulus || q1.parts.length < 4) throw new Error('CQ missing stimulus or 4 parts');
});

test('3. POST /ai-generator/generate creates MCQ Paper with 4 options and answer keys', async () => {
  const res = await request('POST', '/ai-generator/generate?tenant=school', {
    type: 'QUESTION_PAPER',
    classLevel: 'Class 10',
    subject: 'রসায়ন',
    chapterTopic: 'পর্যায় সারণি',
    questionCategory: 'MCQ',
    curriculum: 'NCTB_BANGLA',
    totalMarks: 20,
  }, { 'Accept': 'application/json' });

  const json = JSON.parse(res.body);
  if (!json.success || json.data.questionCategory !== 'MCQ') throw new Error('Invalid MCQ structure');
  if (!json.data.generatedContent.questions[0].options?.length) throw new Error('MCQ options missing');
});

test('4. POST /ai-generator/generate creates 50-minute structured Lesson Plan', async () => {
  const res = await request('POST', '/ai-generator/generate?tenant=school', {
    type: 'LESSON_PLAN',
    classLevel: 'Class 9',
    subject: 'উচ্চতর গণিত',
    chapterTopic: 'ত্রিকোণমিতিক অভেদাবলী',
    curriculum: 'NCTB_BANGLA',
  }, { 'Accept': 'application/json' });

  const json = JSON.parse(res.body);
  if (!json.success || json.data.type !== 'LESSON_PLAN') throw new Error('Invalid Lesson plan');
  generatedLessonPlanId = json.data.id;
  if (!json.data.generatedContent.learningOutcomes?.length) throw new Error('Missing learning outcomes');
  if (!json.data.generatedContent.steps?.length) throw new Error('Missing pedagogical steps');
});

test('5. GET /ai-generator/:id previews generated document in paper viewer', async () => {
  const res = await request('GET', `/ai-generator/${generatedCqId}?tenant=school`);
  if (res.status !== 200) throw new Error(`Status ${res.status}`);
  if (!res.body.includes('উচ্চতর দক্ষতা') && !res.body.includes('উদ্দীপক')) throw new Error('Missing CQ preview content');
});

test('6. GET /ai-generator/:id/print renders clean printable question paper format', async () => {
  const res = await request('GET', `/ai-generator/${generatedCqId}/print?tenant=school`);
  if (res.status !== 200) throw new Error(`Status ${res.status}`);
  if (!res.body.includes('window.print()')) throw new Error('Missing print script');
  if (!res.body.includes('বিষয় কোড:')) throw new Error('Missing exam layout');
});

// 2. Mini LMS Tests
test('7. GET /lms renders LMS course material directory (HTTP 200)', async () => {
  const res = await request('GET', '/lms?tenant=school');
  if (res.status !== 200) throw new Error(`Status ${res.status}`);
  if (!res.body.includes('মিনি LMS ও স্মার্ট ক্লাসরুম')) throw new Error('Missing LMS header');
});

test('8. GET /lms/create renders create material wizard (HTTP 200)', async () => {
  const res = await request('GET', '/lms/create?tenant=school');
  if (res.status !== 200) throw new Error(`Status ${res.status}`);
  if (!res.body.includes('লেকচার PDF / নোট')) throw new Error('Missing wizard fields');
});

test('9. POST /lms creates online assignment with due date and max marks', async () => {
  const res = await request('POST', '/lms?tenant=school', {
    title: 'রসায়ন: পর্যায়বৃত্ত ধর্ম সংক্রান্ত সৃজনশীল অ্যাসাইনমেন্ট',
    description: 'পর্যায় সারণির ৩য় পর্যায়ের মৌলসমূহের পারমাণবিক ব্যাসার্ধ পরিবর্তনের ব্যাখ্যা লিখে জমা দাও।',
    materialType: 'ASSIGNMENT',
    className: 'Class 9',
    subjectName: 'রসায়ন',
    dueDate: '2026-12-10',
    maxMarks: 25,
    teacherName: 'নাসরিন আক্তার',
  }, { 'Accept': 'application/json' });

  if (res.status !== 200) throw new Error(`Status ${res.status}`);
  const json = JSON.parse(res.body);
  if (!json.success || !json.material) throw new Error('Failed to create material');
  createdMaterialId = json.material.id;
  if (json.material.maxMarks !== 25) throw new Error('Marks mismatch');
});

test('10. GET /lms/:id renders material classroom with assignment submission box', async () => {
  const res = await request('GET', `/lms/${createdMaterialId}?tenant=school`);
  if (res.status !== 200) throw new Error(`Status ${res.status}`);
  if (!res.body.includes('অনলাইন বাড়ির কাজ জমা দিন')) throw new Error('Missing homework submission box');
});

test('11. POST /lms/:id/submit records student homework submission', async () => {
  const res = await request('POST', `/lms/${createdMaterialId}/submit?tenant=school`, {
    studentIdCode: 'RMSC-2026-0001',
    studentName: 'তাহমিদুর রহমান',
    submissionText: 'স্যার, আমি ৩য় পর্যায়ের মৌলগুলোর পারমাণবিক ব্যাসার্ধ হ্রাসের কারণ বিশদভাবে লিখেছি।',
    attachmentUrl: 'https://drive.google.com/sample_chem_hw.pdf',
  }, { 'Accept': 'application/json' });

  const json = JSON.parse(res.body);
  if (!json.success || !json.submission) throw new Error('Failed to submit assignment');
  createdSubmissionId = json.submission.id;
  if (json.submission.status !== 'SUBMITTED') throw new Error('Invalid submission status');
});

test('12. POST /lms/:id/submissions/:subId/grade grades student submission and saves feedback', async () => {
  const res = await request('POST', `/lms/${createdMaterialId}/submissions/${createdSubmissionId}/grade?tenant=school`, {
    marksObtained: '23.5',
    teacherFeedback: 'অসাধারণ উত্তর! ব্যাসার্ধের হ্রাস-বৃদ্ধির গ্রাফটি নিখুঁত হয়েছে।',
  }, { 'Accept': 'application/json' });

  const json = JSON.parse(res.body);
  if (!json.success || !json.submission) throw new Error('Failed to grade submission');
  if (json.submission.status !== 'GRADED' || json.submission.marksObtained !== 23.5) throw new Error('Grading mismatch');
});

// 3. Digital OTP Gate Pass System Tests
test('13. GET /gatepass renders Gate Security console (HTTP 200)', async () => {
  const res = await request('GET', '/gatepass?tenant=school');
  if (res.status !== 200) throw new Error(`Status ${res.status}`);
  if (!res.body.includes('ডিজিটাল ওটিপি গেট পাস সিস্টেম')) throw new Error('Missing Gate Pass header');
});

test('14. GET /gatepass/student-lookup retrieves student and guardian phone', async () => {
  const res = await request('GET', '/gatepass/student-lookup?studentIdCode=RMSC-2026-0001&tenant=school');
  if (res.status !== 200) throw new Error(`Status ${res.status}`);
  const json = JSON.parse(res.body);
  if (!json.success || json.student.studentIdCode !== 'RMSC-2026-0001') throw new Error('Invalid student lookup');
  if (!json.student.guardianPhone) throw new Error('Guardian phone missing');
});

test('15. POST /gatepass/request-otp generates 4-digit OTP and dispatches alert', async () => {
  const res = await request('POST', '/gatepass/request-otp?tenant=school', {
    studentIdCode: 'RMSC-2026-0001',
    reason: 'হঠাৎ অসুস্থতা ও জ্বর',
    reasonNotes: 'স্কুল নার্সের উপস্থিতিতে ছুটি মঞ্জুর',
    pickupPersonName: 'মোঃ রফিকুল ইসলাম (অভিভাবক)',
  }, { 'Accept': 'application/json' });

  if (res.status !== 200) throw new Error(`Status ${res.status}`);
  const json = JSON.parse(res.body);
  if (!json.success || !json.otpCode) throw new Error('Failed to dispatch OTP');
  requestedPassId = json.passId;
  generatedOtpCode = json.otpCode;
  if (generatedOtpCode.length !== 4) throw new Error('OTP is not 4 digits');
});

test('16. POST /gatepass/verify-otp with incorrect OTP returns validation error', async () => {
  const res = await request('POST', '/gatepass/verify-otp?tenant=school', {
    passId: requestedPassId,
    otpCode: '0000',
  }, { 'Accept': 'application/json' });

  if (res.status !== 400) throw new Error(`Expected 400, got ${res.status}`);
  const json = JSON.parse(res.body);
  if (json.success !== false) throw new Error('Should not approve invalid OTP');
});

test('17. POST /gatepass/verify-otp with correct OTP authorizes exit and sets timestamp', async () => {
  const res = await request('POST', '/gatepass/verify-otp?tenant=school', {
    passId: requestedPassId,
    otpCode: generatedOtpCode,
    verifiedBy: 'গেট সিকিউরিটি ইনচার্জ ১',
  }, { 'Accept': 'application/json' });

  if (res.status !== 200) throw new Error(`Status ${res.status}`);
  const json = JSON.parse(res.body);
  if (!json.success || json.pass.status !== 'APPROVED') throw new Error('Failed to authorize exit pass');
  if (!json.pass.exitTimestamp) throw new Error('Exit timestamp not recorded');
});

test('18. GET /gatepass/:id/slip renders official exit slip with QR code (HTTP 200)', async () => {
  const res = await request('GET', `/gatepass/${requestedPassId}/slip?tenant=school`);
  if (res.status !== 200) throw new Error(`Status ${res.status}`);
  if (!res.body.includes('ডিজিটাল গেট পাস') || !res.body.includes('VERIFIED')) throw new Error('Missing slip elements');
});

test('19. GET /verify/gatepass/:id renders public security QR verification page (HTTP 200)', async () => {
  const res = await request('GET', `/verify/gatepass/${requestedPassId}`);
  if (res.status !== 200) throw new Error(`Status ${res.status}`);
  if (!res.body.includes('স্মার্ট গেট পাস সত্যতা নিশ্চিতকরণ')) throw new Error('Missing public verify title');
  if (!res.body.includes('বৈধ ও অনুমোদিত ডিজিটাল গেট পাস')) throw new Error('Missing verified state');
});

// 4. Dynamic Public Institute Website (CMS) Tests
test('20. GET /settings/cms renders Admin CMS customizer with 5 tabs (HTTP 200)', async () => {
  const res = await request('GET', '/settings/cms?tenant=school');
  if (res.status !== 200) throw new Error(`Status ${res.status}`);
  if (!res.body.includes('পাবলিক ওয়েবসাইট ও CMS কন্ট্রোল প্যানেল')) throw new Error('Missing CMS title');
});

test('21. POST /settings/cms/config updates website branding & theme colors', async () => {
  const res = await request('POST', '/settings/cms/config?tenant=school', {
    heroTitle: 'রাইজএক্স মডেল স্কুল অ্যান্ড কলেজে স্বাগতম - ২০২৬',
    heroSubtitle: 'স্মার্ট শিক্ষার আধুনিকতম ক্যাম্পাস',
    primaryColor: '#1e3a8a',
    accentColor: '#059669',
    statsStudents: '২,১০০+',
    statsTeachers: '৫৫+',
  }, { 'Accept': 'application/json' });

  if (res.status !== 200) throw new Error(`Status ${res.status}`);
  const json = JSON.parse(res.body);
  if (!json.success || json.config.statsStudents !== '২,১০০+') throw new Error('Failed to update config');
});

test('22. GET /site renders public institute website landing page (HTTP 200)', async () => {
  const res = await request('GET', '/site?tenant=school');
  if (res.status !== 200) throw new Error(`Status ${res.status}`);
  if (!res.body.includes('স্মার্ট শিক্ষার আধুনিকতম ক্যাম্পাস')) throw new Error('Updated hero subtitle not found');
  if (!res.body.includes('অনলাইন ভর্তি ফরম পূরণ করুন')) throw new Error('Missing admission CTA');
  if (!res.body.includes('সর্বশেষ নোটিশ বোর্ড')) throw new Error('Missing notice section');
});

test('23. GET /site/notices renders public Notice Board with category filter (HTTP 200)', async () => {
  const res = await request('GET', '/site/notices?tenant=school');
  if (res.status !== 200) throw new Error(`Status ${res.status}`);
  if (!res.body.includes('প্রাতিষ্ঠানিক নোটিশ বোর্ড')) throw new Error('Missing notice board header');
});

test('24. GET /site/teachers renders public Faculty & Staff directory (HTTP 200)', async () => {
  const res = await request('GET', '/site/teachers?tenant=school');
  if (res.status !== 200) throw new Error(`Status ${res.status}`);
  if (!res.body.includes('আমাদের সুযোগ্য শিক্ষকমণ্ডলী')) throw new Error('Missing teachers header');
});

test('25. GET /site/gallery renders public campus photo gallery (HTTP 200)', async () => {
  const res = await request('GET', '/site/gallery?tenant=school');
  if (res.status !== 200) throw new Error(`Status ${res.status}`);
  if (!res.body.includes('ক্যাম্পাস ফটো গ্যালারি')) throw new Error('Missing gallery header');
});

test('26. GET & POST /site/admission renders and submits Online Student Admission', async () => {
  const getRes = await request('GET', '/site/admission?tenant=school');
  if (getRes.status !== 200) throw new Error(`GET admission status ${getRes.status}`);

  const postRes = await request('POST', '/site/admission?tenant=school', {
    fullName: 'সামির হোসাইন',
    gender: 'MALE',
    desiredClass: 'Class 6',
    phone: '01712999888',
    fatherName: 'আনোয়ার হোসাইন',
    motherName: 'শাহনাজ পারভীন',
    presentAddress: 'মিরপুর, ঢাকা',
  }, { 'Accept': 'application/json' });

  if (postRes.status !== 200) throw new Error(`POST admission status ${postRes.status}`);
  const json = JSON.parse(postRes.body);
  if (!json.success) throw new Error('Public admission submit failed');
});

test('27. GET & POST /site/results/search searches student result card with GPA', async () => {
  const getRes = await request('GET', '/site/results?tenant=school');
  if (getRes.status !== 200) throw new Error(`GET results status ${getRes.status}`);

  const postRes = await request('POST', '/site/results/search?tenant=school', {
    studentIdCode: 'RMSC-2026-0001',
    examType: 'অর্ধবার্ষিক মূল্যায়ন পরীক্ষা',
    year: '২০২৬',
  }, { 'Accept': 'application/json' });

  if (postRes.status !== 200) throw new Error(`POST results status ${postRes.status}`);
  const json = JSON.parse(postRes.body);
  if (!json.success || !json.result) throw new Error('Failed to lookup result');
  if (json.result.gpa !== '5.00' || !json.result.subjects?.length) throw new Error('Result marks breakdown missing');
});

// Run Suite
async function run() {
  console.log('================================================================');
  console.log('   RizeX EduCloud - Step 6 Verification Tests (AI, LMS, GatePass, CMS)');
  console.log('================================================================');

  server = app.listen(TEST_PORT);
  await new Promise((r) => setTimeout(r, 600));

  let passed = 0;
  let failed = 0;

  for (const t of tests) {
    try {
      await t.fn();
      console.log(`  ✓ [PASS] ${t.name}`);
      passed++;
    } catch (err) {
      console.error(`  ✕ [FAIL] ${t.name}: ${err.message}`);
      failed++;
    }
  }

  console.log('================================================================');
  console.log(`  Step 6 Tests Completed: ${passed} PASSED, ${failed} FAILED`);
  console.log('================================================================');

  server.close(() => {
    process.exit(failed > 0 ? 1 : 0);
  });
}

run().catch((err) => {
  console.error('Fatal Test Runner Error:', err);
  process.exit(1);
});
