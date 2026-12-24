const assert = require('assert');
const fs = require('fs');
const path = require('path');

process.env.DB_DISABLED = 'true';
process.env.NODE_ENV = 'test';

const app = require('../../server');
const gradingService = require('../../src/services/gradingService');
const examRepository = require('../../src/repositories/exam.repository');
const feeLedgerService = require('../../src/services/feeLedger.service');
const studentRepository = require('../../src/repositories/student.repository');

async function run() {
  console.log('=== 1. Dual Grading System Verification ===');
  const gpaPreset = gradingService.getPreset('GPA_LETTER');
  const madrasaPreset = gradingService.getPreset('MADRASA_DIVISION');
  assert(gpaPreset.some((g) => g.grade === 'A+'), 'GPA preset must contain A+');
  assert(madrasaPreset.some((t) => t.division === 'Mumtaz' && t.divisionBn === 'মুমতাজ'), 'Madrasa preset must contain Mumtaz');

  const cfgMadrasa = await gradingService.saveTenantExamConfig(
    { id: 'ten-verify-01', instituteType: 'ALIA_MADRASA' },
    { gradingMode: 'MADRASA_DIVISION', madrasaTiersJson: madrasaPreset }
  );
  assert.strictEqual(cfgMadrasa.gradingMode, 'MADRASA_DIVISION');

  const evalMumtaz = gradingService.evaluateStudentSubjectMark({
    tenantConfig: cfgMadrasa,
    subject: { fullMarks: 100, passMarks: 33 },
    markInput: { totalMarks: 85, cqMarks: 85 },
  });
  assert.strictEqual(evalMumtaz.division, 'Mumtaz');
  assert.strictEqual(evalMumtaz.divisionBn, 'মুমতাজ');

  const evalRasib = gradingService.evaluateStudentSubjectMark({
    tenantConfig: cfgMadrasa,
    subject: { fullMarks: 100, passMarks: 33 },
    markInput: { totalMarks: 25, cqMarks: 25 },
  });
  assert.strictEqual(evalRasib.division, 'Rasib');
  assert.strictEqual(evalRasib.isPassed, false);

  const gpaRes = gradingService.calculateGradeFromPercentage(82, { gradingMode: 'GPA_LETTER', gradingScaleJson: gpaPreset });
  assert.strictEqual(gpaRes.grade, 'A+');
  assert.strictEqual(gpaRes.gpa, 5.0);
  console.log('PASS: Dual Grading System (GPA_LETTER & MADRASA_DIVISION)');

  console.log('=== 2. Admission-Date-Forward Billing & Cleanup ===');
  const tenant = { id: 'ten-school-001', subdomain: 'demo', name: 'Demo School', instituteType: 'KINDERGARTEN_HIGH_SCHOOL' };
  const marchStudent = {
    id: 'stu-march-verify',
    tenantId: 'ten-school-001',
    studentIdCode: 'STU-MARCH-01',
    admissionDate: new Date('2026-03-15'),
    createdAt: new Date('2026-03-15'),
    user: { fullName: 'March Admitted', fullNameBn: 'মার্চ ভর্তি' },
    enrollments: [{ classId: 'cls-sch-06', sectionId: 'sec-sch-06-a', sectionName: 'A', rollNumber: 99, status: 'ACTIVE' }],
    guardians: [{ name: 'Guardian', phone: '01700000099' }],
  };
  studentRepository.memoryStudents.push(marchStudent);

  const posProfile = await feeLedgerService.getStudentPosProfile(tenant, marchStudent.id, { year: 2026 });
  assert(posProfile, 'POS profile should be returned');
  const jan = posProfile.monthlyGrid.find((m) => m.monthIndex === 1);
  const feb = posProfile.monthlyGrid.find((m) => m.monthIndex === 2);
  const mar = posProfile.monthlyGrid.find((m) => m.monthIndex === 3);
  assert.strictEqual(jan.cardStatus, 'NOT_APPLICABLE', 'January must be NOT_APPLICABLE for March admission');
  assert.strictEqual(feb.cardStatus, 'NOT_APPLICABLE', 'February must be NOT_APPLICABLE for March admission');
  assert.strictEqual(jan.dueAmount, 0);
  assert.strictEqual(feb.dueAmount, 0);
  assert.notStrictEqual(mar.cardStatus, 'NOT_APPLICABLE', 'March must be billable');

  // Inject an erroneous pre-admission unpaid ledger row & test dry-run + apply
  feeLedgerService.memoryLedgers.push({
    id: 'led-err-jan',
    tenantId: 'ten-school-001',
    studentId: marchStudent.id,
    feeHeadId: 'fh-02',
    billingFrequency: 'MONTHLY',
    monthIndex: 1,
    year: 2026,
    baseAmount: 1500,
    discountAmount: 0,
    lateFine: 0,
    netAmount: 1500,
    paidAmount: 0,
    dueAmount: 1500,
    status: 'UNPAID',
    voidedAt: null,
  });
  const dry = await feeLedgerService.cleanupPreAdmissionLedgers({ tenantId: 'ten-school-001', apply: false });
  assert(dry.memoryMatched >= 1, 'Dry run must detect injected pre-admission row');
  assert.strictEqual(dry.memoryRemoved, 0, 'Dry run must not delete');
  const applied = await feeLedgerService.cleanupPreAdmissionLedgers({ tenantId: 'ten-school-001', apply: true });
  assert(applied.memoryRemoved >= 1, 'Apply must remove injected pre-admission row');
  console.log('PASS: Admission-Date-Forward Billing & Retroactive Cleanup');

  console.log('=== 3. Zero CR80 Sweep Verification ===');
  const scanRoots = [path.join(__dirname, '../../src'), path.join(__dirname, '../../public')];
  const cr80Hits = [];
  function walk(dir) {
    if (!fs.existsSync(dir)) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.(js|ejs|html|json|css)$/i.test(entry.name) && !full.includes('verify_four_upgrades')) {
        const txt = fs.readFileSync(full, 'utf8');
        if (/cr-?80|সিআর\s*-?\s*80|সিআর80/i.test(txt)) {
          cr80Hits.push(full);
        }
      }
    }
  }
  scanRoots.forEach(walk);
  assert.strictEqual(cr80Hits.length, 0, `Unexpected CR80 hits: ${cr80Hits.join(', ')}`);
  console.log('PASS: Zero CR80 occurrences across src/ and public/');

  console.log('=== 4. HTTP Route Verification (Results Hub, Bulk Print, POS API) ===');
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;

  // Login as school admin
  const loginRes = await fetch(`${baseUrl}/auth/login?tenant=school`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ username: 'admin', password: 'admin123' }),
  });
  const setCookies = loginRes.headers.getSetCookie ? loginRes.headers.getSetCookie() : [loginRes.headers.get('set-cookie')].filter(Boolean);
  const cookieHeader = setCookies.map((c) => c.split(';')[0]).join('; ');
  assert(cookieHeader.includes('rizex_token') || loginRes.ok, `Admin login should succeed (status=${loginRes.status})`);

  const headers = { Cookie: cookieHeader };

  const resultsPage = await fetch(`${baseUrl}/admin/exams/results?tenant=school&status=ALL`, { headers });
  assert.strictEqual(resultsPage.status, 200, 'GET /admin/exams/results must return 200');
  const resultsHtml = await resultsPage.text();
  assert(resultsHtml.includes('Class &amp; Section Results Hub') || resultsHtml.includes('শ্রেণি ও বিভাগভিত্তিক ফলাফল'), 'Results Hub HTML must render');

  const bulkPrintPage = await fetch(`${baseUrl}/admin/exams/results/bulk-print?tenant=school`, { headers });
  assert.strictEqual(bulkPrintPage.status, 200, 'GET /admin/exams/results/bulk-print must return 200');

  const recalcRes = await fetch(`${baseUrl}/admin/exams/results/recalculate?tenant=school`, {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ examId: 'ex-sch-01', classId: 'cls-sch-06' }),
  });
  assert.strictEqual(recalcRes.status, 200, 'POST /admin/exams/results/recalculate must return 200');
  const recalcJson = await recalcRes.json();
  assert.strictEqual(recalcJson.success, true);

  const posApiRes = await fetch(`${baseUrl}/api/admin/accounts/student-pos/${marchStudent.id}?tenant=school`, { headers });
  assert.strictEqual(posApiRes.status, 200, 'GET /api/admin/accounts/student-pos/:id must return 200');
  const posApiJson = await posApiRes.json();
  assert.strictEqual(posApiJson.success, true);
  assert.strictEqual(posApiJson.monthlyGrid[0].cardStatus, 'NOT_APPLICABLE');

  const docPage = await fetch(`${baseUrl}/admin/documents?tenant=school`, { headers });
  assert.strictEqual(docPage.status, 200, 'GET /admin/documents must return 200');

  server.close();
  console.log('PASS: All HTTP routes verified cleanly!');
}

run().catch((err) => {
  console.error('VERIFICATION FAILED:', err);
  process.exit(1);
});
