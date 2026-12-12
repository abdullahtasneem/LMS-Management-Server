/**
 * Automated Verification Suite for Step 13:
 * Complete End-to-End Examination & Result Management Suite
 * Covering Bangladeshi Schools, Colleges, and Madrasas
 */

const http = require('http');
const fs = require('fs');
const path = require('path');

process.env.NODE_ENV = 'test';
process.env.DB_DISABLED = 'true';

const app = require('./server');
const examRepository = require('./src/repositories/exam.repository');
const examService = require('./src/services/exam.service');
const academicRepository = require('./src/repositories/academic.repository');
const studentRepository = require('./src/repositories/student.repository');
const tenantService = require('./src/services/tenant.service');

const TEST_PORT = 3113;
let server;
let passed = 0;
let failed = 0;

function assert(condition, testName) {
  if (condition) {
    console.log(`\x1b[32m✔ PASS:\x1b[0m ${testName}`);
    passed++;
  } else {
    console.error(`\x1b[31m✘ FAIL:\x1b[0m ${testName}`);
    failed++;
  }
}

function request(options, postData = null) {
  return new Promise((resolve, reject) => {
    const defaultHeaders = {
      'Cookie': 'rizex_tenant=school',
      'Accept': options.headers?.Accept || 'application/json',
    };
    if (postData && typeof postData === 'object') {
      defaultHeaders['Content-Type'] = 'application/json';
    }
    const reqHeaders = { ...defaultHeaders, ...options.headers };

    const reqOptions = {
      hostname: '127.0.0.1',
      port: TEST_PORT,
      path: options.path,
      method: options.method || 'GET',
      headers: reqHeaders,
    };

    const req = http.request(reqOptions, (res) => {
      let body = '';
      res.on('data', chunk => body += chunk);
      res.on('end', () => {
        resolve({
          statusCode: res.statusCode,
          headers: res.headers,
          body,
          json: () => {
            try {
              return JSON.parse(body);
            } catch (e) {
              return null;
            }
          },
        });
      });
    });

    req.on('error', reject);
    if (postData) {
      req.write(typeof postData === 'string' ? postData : JSON.stringify(postData));
    }
    req.end();
  });
}

async function runTests() {
  console.log('\n================================================================');
  console.log('   STEP 13 VERIFICATION: END-TO-END EXAMINATION & RESULT SUITE');
  console.log('================================================================\n');

  try {
    // ----------------------------------------------------
    // Section 1: Examination Terms CRUD & Publish Toggle
    // ----------------------------------------------------
    console.log('--- 1. Examination Terms CRUD & Publication ---');

    const schoolTenant = await tenantService.getTenantBySubdomain('school');
    assert(schoolTenant && schoolTenant.id === 'ten-school-001', 'School tenant loaded successfully');

    // 1.1 List initial exams
    const initialExams = await examRepository.getExams('ten-school-001');
    assert(Array.isArray(initialExams) && initialExams.length >= 2, `Initial seed exams retrieved (count: ${initialExams.length})`);
    const halfYearly = initialExams.find(e => e.id === 'ex-sch-01');
    assert(halfYearly && halfYearly.isPublished === true, 'Half-yearly exam is initially published');
    assert(halfYearly && halfYearly.routineCount >= 5, `Half-yearly exam has routineCount >= 5 (got ${halfYearly.routineCount})`);

    // 1.2 Create New Exam Term via Repository
    const createdExam = await examRepository.createExam('ten-school-001', {
      title: 'প্রাক-নির্বাচনী মূল্যায়ন ২০২৬',
      titleEn: 'Pre-Test Assessment 2026',
      type: 'PRE_TEST',
      academicYear: 2026,
      startDate: '2026-10-01',
      endDate: '2026-10-15',
      status: 'ACTIVE',
    });
    assert(createdExam && createdExam.title === 'প্রাক-নির্বাচনী মূল্যায়ন ২০২৬', 'New exam term created successfully');
    assert(createdExam.isPublished === false, 'New exam is initially unpublished');

    // 1.3 Update Exam Term
    const updatedExam = await examRepository.updateExam('ten-school-001', createdExam.id, {
      title: 'প্রাক-নির্বাচনী মূল্যায়ন ও মডেল টেস্ট ২০২৬',
      endDate: '2026-10-18',
    });
    assert(updatedExam.title === 'প্রাক-নির্বাচনী মূল্যায়ন ও মডেল টেস্ট ২০২৬', 'Exam title updated');
    assert(updatedExam.endDate === '2026-10-18', 'Exam end date updated');

    // 1.4 Toggle Publish Status (with event dispatch check)
    const publishRes = await examService.togglePublishExam(schoolTenant, createdExam.id, true);
    assert(publishRes.success === true && publishRes.isPublished === true, 'Exam publish toggle activated');

    const unpublishRes = await examService.togglePublishExam(schoolTenant, createdExam.id, false);
    assert(unpublishRes.success === true && unpublishRes.isPublished === false, 'Exam publish toggle deactivated');

    // 1.5 Delete Exam Term
    const deleteRes = await examRepository.deleteExam('ten-school-001', createdExam.id);
    assert(deleteRes.success === true && deleteRes.deleted === true, 'Exam deleted successfully');

    // ----------------------------------------------------
    // Section 2: Routine Scheduler & Calendar Verification
    // ----------------------------------------------------
    console.log('\n--- 2. Routine Scheduler & Calendar Management ---');

    // 2.1 Get routines for Class 10
    const routinesC10 = await examRepository.getExamRoutines('ten-school-001', {
      examId: 'ex-sch-01',
      classId: 'c-05',
    });
    assert(Array.isArray(routinesC10) && routinesC10.length >= 5, `Class 10 has complete routines scheduled (count: ${routinesC10.length})`);
    assert(routinesC10[0].roomNumber === 'কক্ষ নং: ২০৪', 'Routine contains assigned room number');
    assert(routinesC10[0].invigilatorName.includes('মুহাম্মদ কামরুল হাসান'), 'Routine contains assigned invigilator teacher');

    // 2.2 Add new routine item via Service
    const newRoutineItem = await examService.saveRoutineItem(schoolTenant, {
      examId: 'ex-sch-01',
      classId: 'c-05',
      subjectId: 'sub-06', // ICT
      examDate: '2026-06-23',
      startTime: '10:00 AM',
      endTime: '12:00 PM',
      roomNumber: 'কম্পিউটার ল্যাব ১',
    });
    assert(newRoutineItem && newRoutineItem.subjectCode === '154', 'Routine item auto-resolved subject code 154');
    assert(newRoutineItem.roomNumber === 'কম্পিউটার ল্যাব ১', 'Routine item room number saved');

    // 2.3 Delete routine item
    const delRoutine = await examService.deleteRoutineItem(schoolTenant, newRoutineItem.id);
    assert(delRoutine.success === true && delRoutine.deleted === true, 'Routine item deleted successfully');

    // ----------------------------------------------------
    // Section 3: Grading Engine, 4th Subject Bonus & Tabulation
    // ----------------------------------------------------
    console.log('\n--- 3. Grading Engine, 4th Subject Bonus & Tabulation ---');

    // 3.1 Unit test NCTB Grade Scale
    const gradeAplus = examRepository.calculateSubjectGrade(85, 100);
    assert(gradeAplus.grade === 'A+' && gradeAplus.gpa === 5.0, '85/100 maps to A+ (5.00)');

    const gradeA = examRepository.calculateSubjectGrade(72, 100);
    assert(gradeA.grade === 'A' && gradeA.gpa === 4.0, '72/100 maps to A (4.00)');

    const gradeAminus = examRepository.calculateSubjectGrade(64, 100);
    assert(gradeAminus.grade === 'A-' && gradeAminus.gpa === 3.5, '64/100 maps to A- (3.50)');

    const gradeB = examRepository.calculateSubjectGrade(52, 100);
    assert(gradeB.grade === 'B' && gradeB.gpa === 3.0, '52/100 maps to B (3.00)');

    const gradeC = examRepository.calculateSubjectGrade(43, 100);
    assert(gradeC.grade === 'C' && gradeC.gpa === 2.0, '43/100 maps to C (2.00)');

    const gradeD = examRepository.calculateSubjectGrade(35, 100);
    assert(gradeD.grade === 'D' && gradeD.gpa === 1.0, '35/100 maps to D (1.00)');

    const gradeF = examRepository.calculateSubjectGrade(28, 100);
    assert(gradeF.grade === 'F' && gradeF.gpa === 0.0, '28/100 maps to F (0.00)');

    // 3.2 Madrasa Marhala Divisions Unit Test
    const divMumtaz = examRepository.calculateMadrasaDivision(85);
    assert(divMumtaz.division === 'Mumtaz' && divMumtaz.divisionBn.includes('মুমতাজ'), '85% marks map to Mumtaz division');

    const divJayyid = examRepository.calculateMadrasaDivision(55);
    assert(divJayyid.division === 'Jayyid' && divJayyid.divisionBn.includes('জায়্যিদ'), '55% marks map to Jayyid division');

    // 3.3 Class 10 Results & Tabulation Broadsheet
    const classResults = await examRepository.calculateClassResults('ten-school-001', {
      examId: 'ex-sch-01',
      classId: 'c-05',
      instituteType: 'KINDERGARTEN_HIGH_SCHOOL',
    });

    assert(classResults && Array.isArray(classResults.broadsheet), 'Broadsheet array generated');
    assert(classResults.broadsheet.length >= 2, `Broadsheet contains enrolled students (count: ${classResults.broadsheet.length})`);

    // Student 1 (Hasibul Islam) verification
    const hasibulResult = classResults.broadsheet.find(s => s.studentId === 'stu-school-001');
    assert(hasibulResult !== undefined, 'Hasibul Islam found in tabulation broadsheet');
    assert(hasibulResult.resultStatus === 'PASSED', 'Hasibul Islam status is PASSED');
    assert(parseFloat(hasibulResult.gpa) === 5.0, `Hasibul GPA is 5.00 (got ${hasibulResult.gpa})`);
    assert(hasibulResult.meritPosition === 1, `Hasibul is 1st in Merit List (got ${hasibulResult.meritPosition})`);
    assert(hasibulResult.fourthSubjectBonus > 0, `NCTB 4th subject bonus points calculated (bonus: ${hasibulResult.fourthSubjectBonus})`);

    // Student 2 (Tasnim Jahan) verification
    const tasnimResult = classResults.broadsheet.find(s => s.studentId === 'stu-school-002');
    assert(tasnimResult !== undefined, 'Tasnim Jahan found in tabulation broadsheet');
    assert(tasnimResult.resultStatus === 'PASSED', 'Tasnim Jahan status is PASSED');
    assert(parseFloat(tasnimResult.gpa) >= 4.0, `Tasnim GPA >= 4.00 (got ${tasnimResult.gpa})`);
    assert(tasnimResult.meritPosition === 2, `Tasnim is 2nd in Merit List (got ${tasnimResult.meritPosition})`);

    // Broadsheet Stats
    assert(classResults.stats.passedCount >= 2, 'Stats passedCount matches broadsheet');
    assert(classResults.stats.passPercentage === 100, 'Pass percentage is 100%');

    // ----------------------------------------------------
    // Section 4: Marks Entry API & Batch Save
    // ----------------------------------------------------
    console.log('\n--- 4. Marks Entry API & Batch Validation ---');

    // 4.1 Save batch marks via HTTP API
    const batchPayload = {
      examId: 'ex-sch-01',
      classId: 'c-05',
      subjectId: 'sub-01',
      marksList: [
        { studentId: 'stu-school-001', cqMarks: 65, mcqMarks: 25, practicalMarks: 0, isAbsent: false },
        { studentId: 'stu-school-002', cqMarks: 50, mcqMarks: 20, practicalMarks: 0, isAbsent: false },
      ],
    };

    const resSaveMarks = await request({
      path: '/examinations/marks-entry',
      method: 'POST',
    }, batchPayload);

    assert(resSaveMarks.statusCode === 200, 'POST /examinations/marks-entry returns 200 OK');
    const saveMarksJson = resSaveMarks.json();
    assert(saveMarksJson && saveMarksJson.success === true, 'Marks batch save returns success: true');
    assert(saveMarksJson.count === 2, 'Saved marks count === 2');

    // 4.2 Test Absent Candidate Handling
    const absentPayload = {
      examId: 'ex-sch-01',
      classId: 'c-05',
      subjectId: 'sub-02',
      marksList: [
        { studentId: 'stu-school-002', cqMarks: 0, mcqMarks: 0, practicalMarks: 0, isAbsent: true },
      ],
    };

    const resSaveAbsent = await request({
      path: '/examinations/marks-entry',
      method: 'POST',
    }, absentPayload);
    assert(resSaveAbsent.statusCode === 200, 'POST /examinations/marks-entry for absent candidate returns 200 OK');

    const marksAfterAbsent = await examRepository.getMarksForExamClass('ten-school-001', {
      examId: 'ex-sch-01',
      classId: 'c-05',
      subjectId: 'sub-02',
    });
    const tasnimAbsentEntry = marksAfterAbsent.find(m => m.studentId === 'stu-school-002');
    assert(tasnimAbsentEntry && tasnimAbsentEntry.isAbsent === true, 'Student record marked as absent');
    assert(tasnimAbsentEntry.grade === 'ABS', 'Absent candidate grade set to ABS');

    // Restore marks for Tasnim for subsequent tests
    await examRepository.saveBatchMarks('ten-school-001', {
      examId: 'ex-sch-01',
      classId: 'c-05',
      subjectId: 'sub-02',
      marksList: [{ studentId: 'stu-school-002', cqMarks: 50, mcqMarks: 21, practicalMarks: 0, isAbsent: false }],
    });

    // ----------------------------------------------------
    // Section 5: Printable Documents & UI Templates
    // ----------------------------------------------------
    console.log('\n--- 5. Printable Documents & HTML Templates ---');

    // 5.1 Examination Dashboard View
    const resExamIndex = await request({
      path: '/examinations',
      headers: { Cookie: 'rizex_tenant=school', Accept: 'text/html' },
    });
    assert(resExamIndex.statusCode === 200, 'GET /examinations renders 200 OK');
    assert(resExamIndex.body.includes('examTermsManager()'), 'Dashboard view contains Alpine.js examTermsManager');
    assert(resExamIndex.body.includes('পরীক্ষার টার্ম ও সেশনসমূহ'), 'Dashboard renders terms list header');

    // 5.2 Routine Builder & Printable Routine
    const resRoutineUI = await request({
      path: '/examinations/routine',
      headers: { Cookie: 'rizex_tenant=school', Accept: 'text/html' },
    });
    assert(resRoutineUI.statusCode === 200, 'GET /examinations/routine renders 200 OK');
    assert(resRoutineUI.body.includes('routineManager()'), 'Routine view contains Alpine.js routineManager');

    const resRoutinePrint = await request({
      path: '/examinations/routine/print?examId=ex-sch-01&classId=c-05',
      headers: { Cookie: 'rizex_tenant=school', Accept: 'text/html' },
    });
    assert(resRoutinePrint.statusCode === 200, 'GET /examinations/routine/print renders 200 OK');
    assert(resRoutinePrint.body.includes('পরীক্ষার সময়সূচি'), 'Printable routine header rendered');
    assert(resRoutinePrint.body.includes('বাংলা ১ম পত্র'), 'Routine subject rendered in print view');

    // 5.3 Bulk Admit Cards
    const resAdmitCards = await request({
      path: '/examinations/admit-cards?examId=ex-sch-01&classId=c-05',
      headers: { Cookie: 'rizex_tenant=school', Accept: 'text/html' },
    });
    assert(resAdmitCards.statusCode === 200, 'GET /examinations/admit-cards renders 200 OK');
    assert(resAdmitCards.body.includes('প্রবেশপত্র (ADMIT CARD)'), 'Admit Card title rendered');
    assert(resAdmitCards.body.includes('data:image/'), 'Admit Card includes dynamic QR code image');
    assert(resAdmitCards.body.includes('পরীক্ষা নিয়ন্ত্রক'), 'Admit card contains controller signature placeholder');

    // 5.4 Seat Plan Labels
    const resSeatPlan = await request({
      path: '/examinations/seat-plan?examId=ex-sch-01&classId=c-05',
      headers: { Cookie: 'rizex_tenant=school', Accept: 'text/html' },
    });
    assert(resSeatPlan.statusCode === 200, 'GET /examinations/seat-plan renders 200 OK');
    assert(resSeatPlan.body.includes('পরীক্ষার আসন বিন্যাস'), 'Seat Plan title rendered');
    assert(resSeatPlan.body.includes('বেঞ্চ নং:'), 'Bench label rendered');

    // 5.5 Hall Attendance Signature Sheet
    const resHallSheet = await request({
      path: '/examinations/hall-sheet?examId=ex-sch-01&classId=c-05',
      headers: { Cookie: 'rizex_tenant=school', Accept: 'text/html' },
    });
    assert(resHallSheet.statusCode === 200, 'GET /examinations/hall-sheet renders 200 OK');
    assert(resHallSheet.body.includes('পরীক্ষা হল উপস্থিতি ও স্বাক্ষর শিট'), 'Hall Attendance Sheet title rendered');
    assert(resHallSheet.body.includes('মূল খাতা নম্বর'), 'Hall Attendance contains script number column');

    // 5.6 Marks Entry Interactive View
    const resMarksEntryUI = await request({
      path: '/examinations/marks-entry?examId=ex-sch-01&classId=c-05&subjectId=sub-01',
      headers: { Cookie: 'rizex_tenant=school', Accept: 'text/html' },
    });
    assert(resMarksEntryUI.statusCode === 200, 'GET /examinations/marks-entry renders 200 OK');
    assert(resMarksEntryUI.body.includes('marksEntryManager()'), 'Marks entry contains Alpine.js marksEntryManager');
    assert(resMarksEntryUI.body.includes('অনুপস্থিত?'), 'Marks entry includes absent checkbox column');

    // 5.7 Tabulation Broadsheet
    const resTabulation = await request({
      path: '/examinations/tabulation?examId=ex-sch-01&classId=c-05',
      headers: { Cookie: 'rizex_tenant=school', Accept: 'text/html' },
    });
    assert(resTabulation.statusCode === 200, 'GET /examinations/tabulation renders 200 OK');
    assert(resTabulation.body.includes('টেবুলেশন শিট / ফলাফল ব্রডশিট'), 'Tabulation Broadsheet title rendered');
    assert(resTabulation.body.includes('মোট পরীক্ষার্থী'), 'Broadsheet renders KPI summary');

    // 5.8 Individual Student Marksheet / Academic Transcript
    const resMarksheet = await request({
      path: '/examinations/marksheet/stu-school-001?examId=ex-sch-01',
      headers: { Cookie: 'rizex_tenant=school', Accept: 'text/html' },
    });
    assert(resMarksheet.statusCode === 200, 'GET /examinations/marksheet/:id renders 200 OK');
    assert(resMarksheet.body.includes('একাডেমিক মূল্যায়ন নম্বরপত্র'), 'Transcript title rendered');
    assert(resMarksheet.body.includes('মেধা স্থান'), 'Transcript displays Merit Rank');

    // 5.9 Merit List & Compartmental/Fail List
    const resMeritList = await request({
      path: '/examinations/merit-list?examId=ex-sch-01&classId=c-05',
      headers: { Cookie: 'rizex_tenant=school', Accept: 'text/html' },
    });
    assert(resMeritList.statusCode === 200, 'GET /examinations/merit-list renders 200 OK');
    assert(resMeritList.body.includes('মেধাতালিকা ও ফলাফল বিশ্লেষণ'), 'Merit List title rendered');
    assert(resMeritList.body.includes('অকৃতকার্য / ফেল তালিকা'), 'Fail list tab rendered');

    // ----------------------------------------------------
    // Section 6: Multi-Tenant Examination Architecture
    // ----------------------------------------------------
    console.log('\n--- 6. Multi-Tenant Cross-Institution Verification ---');

    // 6.1 College
    const resColExam = await request({
      path: '/examinations',
      headers: { Cookie: 'rizex_tenant=college', Accept: 'text/html' },
    });
    assert(resColExam.statusCode === 200, 'College GET /examinations renders 200 OK');
    assert(resColExam.body.includes('এইচএসসি ১ম বর্ষ সমাপনী'), 'College seed exam rendered');

    // 6.2 Alia Madrasa
    const resAliaExam = await request({
      path: '/examinations',
      headers: { Cookie: 'rizex_tenant=alia', Accept: 'text/html' },
    });
    assert(resAliaExam.statusCode === 200, 'Alia Madrasa GET /examinations renders 200 OK');
    assert(resAliaExam.body.includes('দাখিল টেস্ট'), 'Alia Madrasa seed exam rendered');

    // 6.3 Qawmi Madrasa
    const resQawmiExam = await request({
      path: '/examinations',
      headers: { Cookie: 'rizex_tenant=qawmi', Accept: 'text/html' },
    });
    assert(resQawmiExam.statusCode === 200, 'Qawmi Madrasa GET /examinations renders 200 OK');
    assert(resQawmiExam.body.includes('বার্ষিক ইমতিহান'), 'Qawmi Madrasa seed exam rendered');

  } catch (err) {
    console.error('Test execution error:', err);
    failed++;
  }

  // Summary
  console.log('\n================================================================');
  console.log(`STEP 13 TEST SUMMARY: ${passed} Passed, ${failed} Failed`);
  console.log('================================================================\n');

  if (server) {
    server.close();
  }

  process.exit(failed > 0 ? 1 : 0);
}

// Start temporary test server
server = app.listen(TEST_PORT, () => {
  console.log(`Step 13 Verification Server listening on port ${TEST_PORT}`);
  runTests();
});
