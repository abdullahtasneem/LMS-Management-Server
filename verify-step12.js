/**
 * Automated Verification Suite for Step 12:
 * Dynamic Academic Structure Management Module (Classes/Marhalas, Sections, and Subjects)
 * with Live Student Enrollment Counts, Safe Deletion Guards, and Teacher Assignment
 */

const http = require('http');
const fs = require('fs');
const path = require('path');

process.env.NODE_ENV = 'test';
process.env.DB_DISABLED = 'true';

const app = require('./server');
const academicRepository = require('./src/repositories/academic.repository');
const academicService = require('./src/services/academic.service');
const tenantService = require('./src/services/tenant.service');
const studentRepository = require('./src/repositories/student.repository');

const TEST_PORT = 3112;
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
  console.log('   STEP 12 VERIFICATION: DYNAMIC ACADEMIC STRUCTURE MANAGEMENT');
  console.log('================================================================\n');

  try {
    // ----------------------------------------------------
    // Section 1: Academic Repository & Live Student Counts
    // ----------------------------------------------------
    console.log('--- 1. Academic Repository & Live Enrollment Counts ---');

    const schoolTenant = await tenantService.getTenantBySubdomain('school');
    assert(schoolTenant && schoolTenant.id === 'ten-school-001', 'School tenant resolved successfully');

    // 1.1 Compute live counts
    const countC05 = await academicRepository.getStudentCountForClass('ten-school-001', 'c-05');
    assert(countC05 === 2, `Class 10 (c-05) has 2 active enrolled students (got ${countC05})`);

    const countC01 = await academicRepository.getStudentCountForClass('ten-school-001', 'c-01');
    assert(countC01 === 1, `Class 6 (c-01) has 1 active enrolled student (got ${countC01})`);

    const countC02 = await academicRepository.getStudentCountForClass('ten-school-001', 'c-02');
    assert(countC02 === 0, `Class 7 (c-02) has 0 active enrolled students (got ${countC02})`);

    const countSec01 = await academicRepository.getStudentCountForSection('ten-school-001', 'sec-01');
    assert(countSec01 === 3, `Section sec-01 has 3 active enrolled students (got ${countSec01})`);

    // 1.2 Classes enriched with live counts
    const classesEnriched = await academicRepository.getClassesWithStudentCount('ten-school-001', 'KINDERGARTEN_HIGH_SCHOOL');
    assert(Array.isArray(classesEnriched) && classesEnriched.length >= 5, 'Retrieved enriched classes array');
    const class10 = classesEnriched.find(c => c.id === 'c-05');
    assert(class10 && class10.studentCount === 2, 'Class 10 object contains studentCount === 2');
    assert(class10 && class10.studentCountBn === '২', 'Class 10 object contains localized studentCountBn === "২"');
    assert(class10 && class10.sectionsCount >= 2, 'Class 10 object contains sectionsCount >= 2');

    // ----------------------------------------------------
    // Section 2: Safe-Delete Guards & Archival
    // ----------------------------------------------------
    console.log('\n--- 2. Safe-Delete Guards for Classes & Sections ---');

    // 2.1 Attempt to delete class with active students (c-05)
    const deleteBlocked = await academicRepository.deleteClass('ten-school-001', 'c-05');
    assert(deleteBlocked.success === false, 'Safe-delete guard blocks deletion of c-05');
    assert(deleteBlocked.blocked === true, 'Safe-delete guard sets blocked: true');
    assert(deleteBlocked.studentCount === 2, 'Safe-delete guard returns enrolled studentCount');
    assert(deleteBlocked.message.includes('২ জন শিক্ষার্থী সক্রিয়ভাবে তালিকাভুক্ত'), 'Bangla warning prompt generated correctly');

    // 2.2 Archive class with active students instead
    const archiveResult = await academicRepository.deleteClass('ten-school-001', 'c-05', { archive: true });
    assert(archiveResult.success === true, 'Archival of c-05 succeeds');
    assert(archiveResult.archived === true, 'Archival result has archived: true');
    const c05Archived = await academicRepository.findClassById('ten-school-001', 'c-05');
    assert(c05Archived.status === 'ARCHIVED', 'Class c-05 status is now ARCHIVED');

    // Restore c-05 to ACTIVE for subsequent tests
    c05Archived.status = 'ACTIVE';

    // 2.3 Delete class with 0 students (c-02)
    const deleteSuccess = await academicRepository.deleteClass('ten-school-001', 'c-02');
    assert(deleteSuccess.success === true, 'Deleting empty class c-02 succeeds');
    assert(deleteSuccess.deleted === true, 'Empty class deletion returns deleted: true');
    const c02Deleted = await academicRepository.findClassById('ten-school-001', 'c-02');
    assert(!c02Deleted, 'Deleted class c-02 is no longer found in active classes');

    // 2.4 Section Safe-Delete Guard
    const secDeleteBlocked = await academicRepository.deleteSection('ten-school-001', 'sec-01');
    assert(secDeleteBlocked.success === false && secDeleteBlocked.blocked === true, 'Section sec-01 with enrolled students is blocked from deletion');
    assert(secDeleteBlocked.studentCount === 3, 'Section safe-delete reports studentCount === 3');

    const secDeleteSuccess = await academicRepository.deleteSection('ten-school-001', 'sec-02');
    assert(secDeleteSuccess.success === true && secDeleteSuccess.deleted === true, 'Section sec-02 with 0 students is deleted successfully');

    // ----------------------------------------------------
    // Section 3: Dynamic Subjects CRUD & Teacher Assignment
    // ----------------------------------------------------
    console.log('\n--- 3. Dynamic Subjects & Teacher Assignment ---');

    const newSubData = {
      classId: 'c-05',
      name: 'Higher Mathematics Paper II',
      nameBn: 'উচ্চতর গণিত ২য় পত্র',
      code: '127',
      department: 'Science',
      type: 'OPTIONAL',
      fullMarks: 100,
      passMarks: 33,
      cqMarks: 50,
      mcqMarks: 25,
      practicalMarks: 25,
      teacherName: 'মুহাম্মদ কামরুল হাসান',
    };

    const createdSub = await academicRepository.createSubject('ten-school-001', newSubData);
    assert(createdSub && createdSub.code === '127', 'New subject created with code 127');
    assert(createdSub.department === 'Science', 'New subject department set to Science');
    assert(createdSub.isElective === true, 'New subject marked as elective (Optional/4th subject)');
    assert(createdSub.practicalMarks === 25, 'Subject practicalMarks set to 25');
    assert(createdSub.teacherName === 'মুহাম্মদ কামরুল হাসান', 'Subject teacher assigned properly');

    // Update Subject
    const updatedSub = await academicRepository.updateSubject('ten-school-001', createdSub.id, {
      fullMarks: 100,
      passMarks: 40,
      teacherName: 'ফারহানা চৌধুরী',
    });
    assert(updatedSub.passMarks === 40, 'Subject pass marks updated to 40');
    assert(updatedSub.teacherName === 'ফারহানা চৌধুরী', 'Assigned teacher updated to ফারহানা চৌধুরী');

    // Delete Subject
    const delSubResult = await academicRepository.deleteSubject('ten-school-001', createdSub.id);
    assert(delSubResult.success === true && delSubResult.deleted === true, 'Subject deleted successfully');

    // ----------------------------------------------------
    // Section 4: REST API Endpoints Verification
    // ----------------------------------------------------
    console.log('\n--- 4. REST API Endpoints ---');

    // 4.1 GET /academic/api/classes
    const resClassesApi = await request({ path: '/academic/api/classes' });
    assert(resClassesApi.statusCode === 200, 'GET /academic/api/classes returns 200 OK');
    const classesData = resClassesApi.json();
    assert(classesData && classesData.success === true, 'API response has success: true');
    assert(Array.isArray(classesData.classes) && classesData.classes.length > 0, 'Returned non-empty classes array');

    // 4.2 POST /academic/classes (Create)
    const newClassPayload = {
      name: 'Class 5 Primary',
      nameBn: 'পঞ্চম শ্রেণি',
      code: 'CLS-05-TEST',
      numericLevel: 5,
      initialSectionName: 'গোলাপ শাখা',
      initialSectionShift: 'Morning Shift',
    };
    const resCreateClass = await request({ path: '/academic/classes', method: 'POST' }, newClassPayload);
    assert(resCreateClass.statusCode === 201, 'POST /academic/classes returns 201 Created');
    const createdClassJson = resCreateClass.json();
    assert(createdClassJson && createdClassJson.class.code === 'CLS-05-TEST', 'Class created with code CLS-05-TEST');
    const testClassId = createdClassJson.class.id;

    // 4.3 PUT /academic/classes/:id (Update)
    const resUpdateClass = await request({ path: `/academic/classes/${testClassId}`, method: 'PUT' }, {
      nameBn: 'পঞ্চম শ্রেণি (প্রাথমিক)',
    });
    assert(resUpdateClass.statusCode === 200, 'PUT /academic/classes/:id returns 200 OK');
    assert(resUpdateClass.json().class.nameBn === 'পঞ্চম শ্রেণি (প্রাথমিক)', 'Class nameBn updated successfully');

    // 4.4 Safe-Delete block via HTTP API
    const resDelBlocked = await request({ path: '/academic/classes/c-05', method: 'DELETE' });
    assert(resDelBlocked.statusCode === 400, 'DELETE /academic/classes/c-05 with active students returns 400 Bad Request');
    const delBlockedJson = resDelBlocked.json();
    assert(delBlockedJson.blocked === true, 'API returns blocked: true for enrolled class');

    // 4.5 Archive via HTTP API
    const resArchive = await request({ path: `/academic/classes/${testClassId}/archive`, method: 'POST' });
    assert(resArchive.statusCode === 200, 'POST /academic/classes/:id/archive returns 200 OK');
    assert(resArchive.json().archived === true, 'API returns archived: true');

    // 4.6 Clean up test class
    const resDelTestClass = await request({ path: `/academic/classes/${testClassId}`, method: 'DELETE' });
    assert(resDelTestClass.statusCode === 200, 'DELETE /academic/classes/:id returns 200 OK for empty test class');

    // 4.7 GET /academic/api/sections
    const resSectionsApi = await request({ path: '/academic/api/sections?classId=c-05' });
    assert(resSectionsApi.statusCode === 200, 'GET /academic/api/sections returns 200 OK');
    assert(resSectionsApi.json().success === true, 'Sections API returns success: true');

    // 4.8 POST & PUT /academic/sections
    const resCreateSec = await request({ path: '/academic/sections', method: 'POST' }, {
      classId: 'c-05',
      name: 'Section Karnaphuli',
      nameBn: 'কর্ণফুলী শাখা',
      shift: 'Day Shift',
      capacity: 40,
    });
    assert(resCreateSec.statusCode === 201, 'POST /academic/sections returns 201 Created');
    const testSecId = resCreateSec.json().section.id;

    const resDelSec = await request({ path: `/academic/sections/${testSecId}`, method: 'DELETE' });
    assert(resDelSec.statusCode === 200, 'DELETE /academic/sections/:id returns 200 OK');

    // 4.9 GET, POST, PUT, DELETE /academic/subjects
    const resSubjectsApi = await request({ path: '/academic/api/subjects?classId=c-05' });
    assert(resSubjectsApi.statusCode === 200, 'GET /academic/api/subjects returns 200 OK');

    const resCreateSub = await request({ path: '/academic/subjects', method: 'POST' }, {
      classId: 'c-05',
      name: 'Biology 2nd Paper',
      nameBn: 'জীববিজ্ঞান ২য় পত্র',
      code: 'BIO-202-TEST',
      department: 'Science',
      type: 'PRACTICAL',
      fullMarks: 100,
      passMarks: 33,
      cqMarks: 50,
      mcqMarks: 25,
      practicalMarks: 25,
    });
    assert(resCreateSub.statusCode === 201, 'POST /academic/subjects returns 201 Created');
    const testSubId = resCreateSub.json().subject.id;

    const resDelSub = await request({ path: `/academic/subjects/${testSubId}`, method: 'DELETE' });
    assert(resDelSub.statusCode === 200, 'DELETE /academic/subjects/:id returns 200 OK');

    // ----------------------------------------------------
    // Section 5: HTML Views Rendering & Multi-Tenant Support
    // ----------------------------------------------------
    console.log('\n--- 5. HTML Views & Multi-Tenant UI Rendering ---');

    // 5.1 Classes Page (School)
    const resClassesHtml = await request({
      path: '/academic/classes',
      headers: { Cookie: 'rizex_tenant=school', Accept: 'text/html' },
    });
    assert(resClassesHtml.statusCode === 200, 'GET /academic/classes renders 200 OK');
    const htmlClasses = resClassesHtml.body;
    assert(htmlClasses.includes('classesManager()'), 'Classes view contains Alpine.js classesManager component');
    assert(htmlClasses.includes('ও সেকশন ব্যবস্থাপনা'), 'Classes view header rendered');
    assert(htmlClasses.includes('Safe-Delete Guard'), 'Classes view contains safe-delete guard prompt');
    assert(htmlClasses.includes('আর্কাইভ করুন (নিরাপদ বিকল্প)'), 'Classes view contains safe archive alternative button');

    // 5.2 Subjects Page (School)
    const resSubjectsHtml = await request({
      path: '/academic/subjects',
      headers: { Cookie: 'rizex_tenant=school', Accept: 'text/html' },
    });
    assert(resSubjectsHtml.statusCode === 200, 'GET /academic/subjects renders 200 OK');
    const htmlSubjects = resSubjectsHtml.body;
    assert(htmlSubjects.includes('subjectsManager()'), 'Subjects view contains Alpine.js subjectsManager component');
    assert(htmlSubjects.includes('পাঠ্য বিষয়'), 'Subjects view renders subjects table header');
    assert(htmlSubjects.includes('নম্বর বণ্টন'), 'Subjects view renders marks breakdown header');
    assert(htmlSubjects.includes('দায়িত্বপ্রাপ্ত শিক্ষক'), 'Subjects view renders assigned teacher column');

    // 5.3 College Multi-Tenant Classes & Subjects
    const resCollegeClasses = await request({
      path: '/academic/classes',
      headers: { Cookie: 'rizex_tenant=college', Accept: 'text/html' },
    });
    assert(resCollegeClasses.statusCode === 200, 'College GET /academic/classes renders 200 OK');
    assert(resCollegeClasses.body.includes('একাদশ শ্রেণি') || resCollegeClasses.body.includes('HSC'), 'College classes rendered in view');

    const resCollegeSubjects = await request({
      path: '/academic/subjects',
      headers: { Cookie: 'rizex_tenant=college', Accept: 'text/html' },
    });
    assert(resCollegeSubjects.statusCode === 200, 'College GET /academic/subjects renders 200 OK');

    // 5.4 Alia Madrasa Classes & Subjects
    const resAliaClasses = await request({
      path: '/academic/classes',
      headers: { Cookie: 'rizex_tenant=alia', Accept: 'text/html' },
    });
    assert(resAliaClasses.statusCode === 200, 'Alia Madrasa GET /academic/classes renders 200 OK');

    // 5.5 Qawmi Madrasa Classes & Subjects
    const resQawmiClasses = await request({
      path: '/academic/classes',
      headers: { Cookie: 'rizex_tenant=qawmi', Accept: 'text/html' },
    });
    assert(resQawmiClasses.statusCode === 200, 'Qawmi Madrasa GET /academic/classes renders 200 OK');

  } catch (err) {
    console.error('Test execution error:', err);
    failed++;
  }

  // Summary
  console.log('\n================================================================');
  console.log(`STEP 12 TEST SUMMARY: ${passed} Passed, ${failed} Failed`);
  console.log('================================================================\n');

  if (server) {
    server.close();
  }

  process.exit(failed > 0 ? 1 : 0);
}

// Start temporary test server
server = app.listen(TEST_PORT, () => {
  console.log(`Step 12 Verification Server listening on port ${TEST_PORT}`);
  runTests();
});
