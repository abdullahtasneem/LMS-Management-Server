/**
 * Step 24 Automated Verification Suite:
 * Student-Specific Custom Fee Overrides & Recurring Discounts
 */
const fs = require('fs');
const path = require('path');
const http = require('http');
const jwt = require('jsonwebtoken');

const feeRepository = require('./src/repositories/fee.repository');
const feeService = require('./src/services/fee.service');
const studentService = require('./src/services/student.service');
const { JWT_SECRET } = require('./src/config/constants');

const JWT_KEY = JWT_SECRET || 'jwt-secret-key-for-test';

let testsPassed = 0;
let testsFailed = 0;

function assert(condition, message) {
  if (condition) {
    console.log(`  ✓ PASS: ${message}`);
    testsPassed++;
  } else {
    console.error(`  ✗ FAIL: ${message}`);
    testsFailed++;
  }
}

function makeRequest(options, postData = null) {
  return new Promise((resolve, reject) => {
    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', chunk => { data += chunk; });
      res.on('end', () => {
        resolve({
          statusCode: res.statusCode,
          headers: res.headers,
          body: data
        });
      });
    });
    req.on('error', reject);
    if (postData) {
      req.write(postData);
    }
    req.end();
  });
}

function getAuthCookie(tenantId = 'ten-school-001', role = 'INSTITUTE_ADMIN') {
  const token = jwt.sign(
    {
      userId: 'usr-admin-01',
      tenantId,
      role,
      permissions: ['*']
    },
    JWT_KEY,
    { expiresIn: '2h' }
  );
  return `auth_token=${token}`;
}

async function runTests() {
  console.log('====================================================');
  console.log('STARTING STEP 24 VERIFICATION: STUDENT CUSTOM FEES & WAIVERS');
  console.log('====================================================\n');

  // 1. Prisma Schema Verification
  console.log('--- 1. Prisma Schema Verification ---');
  const schemaPath = path.join(__dirname, 'prisma', 'schema.prisma');
  const schemaContent = fs.readFileSync(schemaPath, 'utf8');

  assert(schemaContent.includes('model StudentFeeConfig'), 'schema.prisma defines model StudentFeeConfig');
  assert(schemaContent.includes('enum DiscountType'), 'schema.prisma defines enum DiscountType');
  assert(schemaContent.includes('FIXED_AMOUNT'), 'DiscountType enum contains FIXED_AMOUNT');
  assert(schemaContent.includes('PERCENTAGE'), 'DiscountType enum contains PERCENTAGE');
  assert(schemaContent.includes('CUSTOM_FINAL_FEE'), 'DiscountType enum contains CUSTOM_FINAL_FEE');
  assert(schemaContent.includes('feeConfigs') || schemaContent.includes('StudentFeeConfig[]'), 'Relation to StudentProfile configured');
  assert(schemaContent.includes('@@unique([tenantId, studentId, feeHeadId])'), 'Unique compound index [tenantId, studentId, feeHeadId] defined');

  // 2. Service & Repository Payable Calculations
  console.log('\n--- 2. Service & Repository Calculations ---');
  const tenantId = 'ten-school-001';

  // stu-school-002: Fixed 500 BDT off monthly tuition (Class 10 base 2000, or Class 8 base 1500)
  const calcFixedClass8 = await feeService.calculateStudentPayable(tenantId, 'stu-school-002', 'c-03');
  assert(calcFixedClass8 && calcFixedClass8.netPayableMonthly === 1000, `stu-school-002 in Class 8 net monthly payable is 1000 BDT (1500 - 500), got: ${calcFixedClass8.netPayableMonthly}`);
  assert(calcFixedClass8.totalDiscount >= 500, `stu-school-002 total discount is at least 500 BDT, got: ${calcFixedClass8.totalDiscount}`);

  // stu-school-001: 50% waiver on monthly tuition (Class 8 base 1500)
  const calcPercentClass8 = await feeService.calculateStudentPayable(tenantId, 'stu-school-001', 'c-03');
  assert(calcPercentClass8 && calcPercentClass8.netPayableMonthly === 750, `stu-school-001 in Class 8 net monthly payable is 750 BDT (50% of 1500), got: ${calcPercentClass8.netPayableMonthly}`);

  // stu-school-002 in default enrolled Class 10 (Base 2000 - 500 = 1500)
  const calcFixedEnrolled = await feeService.calculateStudentPayable(tenantId, 'stu-school-002');
  assert(calcFixedEnrolled && calcFixedEnrolled.netPayableMonthly === 1500, `stu-school-002 in Class 10 net monthly payable is 1500 BDT (2000 - 500), got: ${calcFixedEnrolled.netPayableMonthly}`);

  // Test Custom Final Fee calculation (fh-02: Monthly Tuition)
  const customStudentId = `stu-test-custom-${Date.now()}`;
  await feeService.saveStudentFeeConfig(tenantId, customStudentId, {
    feeHeadId: 'fh-02',
    discountType: 'CUSTOM_FINAL_FEE',
    amount: 600,
    remarks: 'Special orphan grant'
  });
  const calcCustom = await feeService.calculateStudentPayable(tenantId, customStudentId, 'c-03');
  assert(calcCustom && calcCustom.netPayableMonthly === 600, `CUSTOM_FINAL_FEE produces exact final payable 600 BDT, got: ${calcCustom.netPayableMonthly}`);
  assert(calcCustom.totalDiscount === 900, `CUSTOM_FINAL_FEE discount is 1500 - 600 = 900 BDT, got: ${calcCustom.totalDiscount}`);

  // Test Clamping at 0 BDT (Never negative)
  const clampStudentId = `stu-test-clamp-${Date.now()}`;
  await feeService.saveStudentFeeConfig(tenantId, clampStudentId, {
    feeHeadId: 'fh-02',
    discountType: 'FIXED_AMOUNT',
    amount: 3000, // exceeds base 1500
    remarks: 'Full 100%+ waiver'
  });
  const calcClamp = await feeService.calculateStudentPayable(tenantId, clampStudentId, 'c-03');
  assert(calcClamp && calcClamp.netPayableMonthly === 0, `Discount exceeding fee clamps payable at 0 BDT, got: ${calcClamp.netPayableMonthly}`);

  // 3. Admission API Integration with Fee Configs
  console.log('\n--- 3. Admission Integration with Fee Configs ---');
  const newStudentIdCode = `RMSC-2026-TEST-${Math.floor(Math.random() * 9000 + 1000)}`;
  const admittedStudent = await studentService.admitStudent(
    { id: tenantId, code: 'RMSC', instituteType: 'KINDERGARTEN_HIGH_SCHOOL' },
    {
      fullName: 'Kamal Uddin',
      fullNameBn: 'কামাল উদ্দিন',
      classId: 'c-03',
      sectionId: 'sec-01',
      rollNumber: 42,
      gender: 'MALE',
      dateOfBirth: '2012-04-15',
      fatherName: 'Jamal Uddin',
      fatherNameBn: 'জামাল উদ্দিন',
      fatherPhone: '01819998877',
      guardian_email: 'guardian.kamal@example.com',
      student_email: 'kamal.test@example.com',
      feeConfigs: JSON.stringify([
        {
          feeHeadId: 'fh-02',
          discountType: 'FIXED_AMOUNT',
          amount: 400,
          remarks: 'Sibling Discount 400 BDT',
          academicYear: '2026'
        }
      ])
    }
  );

  assert(admittedStudent && admittedStudent.id, `Admitted new student successfully, ID: ${admittedStudent.id}`);
  const admittedProfile = await studentService.getStudentProfile(tenantId, admittedStudent.id);
  assert(admittedProfile.feeConfigs && admittedProfile.feeConfigs.length > 0, 'Admitted student profile contains saved feeConfigs');
  assert(admittedProfile.feeCalculation && admittedProfile.feeCalculation.netPayableMonthly === 1100, `Admitted student live monthly payable is 1100 BDT (1500 - 400), got: ${admittedProfile.feeCalculation?.netPayableMonthly}`);

  // 4. Student Profile Fee Config CRUD Endpoints (HTTP API)
  console.log('\n--- 4. Fee Config Endpoints (HTTP API) ---');
  const authCookie = getAuthCookie(tenantId);
  const targetStudentId = 'stu-school-002'; // Enrolled in Class 10 (base 2000 BDT)

  // POST /students/:id/fee-configs (AJAX)
  const postPayload = JSON.stringify({
    feeHeadId: 'fh-02',
    discountType: 'PERCENTAGE',
    amount: 30,
    remarks: 'Merit scholarship 30%',
    academicYear: '2026'
  });
  const saveRes = await makeRequest({
    hostname: 'localhost',
    port: 3000,
    path: `/students/${targetStudentId}/fee-configs`,
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(postPayload),
      'Accept': 'application/json',
      'Cookie': authCookie
    }
  }, postPayload);

  assert(saveRes.statusCode === 200, `POST /students/:id/fee-configs returns 200 OK, got: ${saveRes.statusCode}`);
  const saveJson = JSON.parse(saveRes.body || '{}');
  assert(saveJson.success === true, 'POST fee-configs response indicates success');
  assert(saveJson.calculation && saveJson.calculation.netPayableMonthly === 1400, `Recalculated payable with 30% off 2000 is 1400 BDT, got: ${saveJson.calculation?.netPayableMonthly}`);

  // GET /students/:id/fee-configs/json
  const getJsonRes = await makeRequest({
    hostname: 'localhost',
    port: 3000,
    path: `/students/${targetStudentId}/fee-configs/json`,
    method: 'GET',
    headers: {
      'Cookie': authCookie,
      'Accept': 'application/json'
    }
  });

  assert(getJsonRes.statusCode === 200, `GET fee-configs JSON returns 200 OK, got: ${getJsonRes.statusCode}`);
  const getJsonData = JSON.parse(getJsonRes.body || '{}');
  assert(getJsonData.configs && getJsonData.configs.length > 0, 'Returned configs array has entries');
  assert(getJsonData.calculation && getJsonData.calculation.netPayableMonthly === 1400, 'Returned calculation matches updated payable 1400 BDT');

  // DELETE /students/:id/fee-configs/:configId
  const configToDelete = getJsonData.configs.find(c => c.feeHeadId === 'fh-02');
  if (configToDelete) {
    const deleteRes = await makeRequest({
      hostname: 'localhost',
      port: 3000,
      path: `/students/${targetStudentId}/fee-configs/${configToDelete.id}`,
      method: 'DELETE',
      headers: {
        'Cookie': authCookie,
        'Accept': 'application/json'
      }
    });
    assert(deleteRes.statusCode === 200, `DELETE /students/:id/fee-configs/:configId returns 200 OK, got: ${deleteRes.statusCode}`);
    const deleteJson = JSON.parse(deleteRes.body || '{}');
    assert(deleteJson.calculation && deleteJson.calculation.netPayableMonthly === 2000, `After deletion, payable resets back to full base 2000 BDT, got: ${deleteJson.calculation?.netPayableMonthly}`);
  }

  // 5. Monthly Class Invoice Generation with Overrides
  console.log('\n--- 5. Monthly Class Invoice Generation with Overrides ---');
  // Re-add 500 BDT discount for testing invoice generation (fh-02: Monthly Tuition)
  await feeService.saveStudentFeeConfig(tenantId, admittedStudent.id, {
    feeHeadId: 'fh-02',
    discountType: 'FIXED_AMOUNT',
    amount: 500,
    remarks: 'Sibling Discount'
  });

  const invoiceGenResult = await feeService.generateClassMonthlyInvoices(
    tenantId,
    'RMSC',
    'c-03',
    new Date().getMonth() + 1,
    new Date().getFullYear()
  );

  const genCount = invoiceGenResult ? (invoiceGenResult.count || invoiceGenResult.length) : 0;
  assert(genCount > 0, `Generated ${genCount} monthly invoices for Class 8`);
  
  // Find invoice generated for admitted student
  const studentInvoice = (invoiceGenResult.invoices || invoiceGenResult || []).find(inv => inv.studentId === admittedStudent.id);
  assert(studentInvoice, 'Found generated invoice for admitted student');
  if (studentInvoice) {
    assert(studentInvoice.subtotal === 1500, `Invoice subtotal reflects class base fee 1500 BDT, got: ${studentInvoice.subtotal}`);
    assert(studentInvoice.waiverAmount === 500, `Invoice waiverAmount reflects recurring discount 500 BDT, got: ${studentInvoice.waiverAmount}`);
    assert(studentInvoice.totalAmount === 1000, `Invoice totalAmount is 1000 BDT, got: ${studentInvoice.totalAmount}`);
    const tuitionItem = studentInvoice.items.find(i => i.feeHeadId === 'fh-02' || i.title.includes('Tuition'));
    assert(tuitionItem && tuitionItem.discountAmount === 500, `Line-item preserves discountAmount 500 BDT, got: ${tuitionItem?.discountAmount}`);
    assert(tuitionItem && tuitionItem.amount === 1000, `Line-item amount is net 1000 BDT, got: ${tuitionItem?.amount}`);
  }

  // 6. HTTP Template Rendering Checks
  console.log('\n--- 6. HTTP Template Rendering Checks ---');

  // GET /students/admission
  const admRes = await makeRequest({
    hostname: 'localhost',
    port: 3000,
    path: '/students/admission',
    method: 'GET',
    headers: { 'Cookie': authCookie }
  });
  assert(admRes.statusCode === 200, `GET /students/admission returns 200 OK, got: ${admRes.statusCode}`);
  assert(admRes.body.includes('admissionWizard'), 'Admission view contains Alpine component admissionWizard');
  assert(admRes.body.includes('admission-structures-data'), 'Admission view contains safe JSON script tag');
  assert(admRes.body.includes('কাস্টম ফি ও ওয়েভার নির্ধারণ'), 'Admission view contains Fee & Waiver section');

  // GET /students/:id/edit
  const editRes = await makeRequest({
    hostname: 'localhost',
    port: 3000,
    path: `/students/${targetStudentId}/edit`,
    method: 'GET',
    headers: { 'Cookie': authCookie }
  });
  assert(editRes.statusCode === 200, `GET /students/:id/edit returns 200 OK, got: ${editRes.statusCode}`);
  assert(editRes.body.includes('studentEditWizard'), 'Edit view contains Alpine component studentEditWizard');
  assert(editRes.body.includes('edit-structures-data'), 'Edit view contains safe JSON structures script');
  assert(editRes.body.includes('কাস্টম ফি ও ওয়েভার কনফিগারেশন'), 'Edit view contains Fee & Waiver card');

  // GET /students/:id (Profile)
  const profileRes = await makeRequest({
    hostname: 'localhost',
    port: 3000,
    path: `/students/${targetStudentId}`,
    method: 'GET',
    headers: { 'Cookie': authCookie }
  });
  assert(profileRes.statusCode === 200, `GET /students/:id returns 200 OK, got: ${profileRes.statusCode}`);
  assert(profileRes.body.includes('custom-fees'), 'Student profile contains custom-fees tab button');
  assert(profileRes.body.includes('কাস্টম ফি ও ওয়েভার'), 'Student profile renders Custom Fee & Waiver tab header');
  assert(profileRes.body.includes('নিট মাসিক প্রদেয় (Net Monthly Fee)'), 'Student profile displays Net Monthly Fee metric card');

  // GET /accounts/invoices/:id (Show Invoice with Base Fee & Discount)
  const showInvRes = await makeRequest({
    hostname: 'localhost',
    port: 3000,
    path: '/accounts/invoices/inv-sch-009',
    method: 'GET',
    headers: { 'Cookie': authCookie }
  });
  assert(showInvRes.statusCode === 200, `GET /accounts/invoices/:id returns 200 OK, got: ${showInvRes.statusCode}`);
  assert(showInvRes.body.includes('মূল ফি (Base Fee)'), 'Invoice show view displays Base Fee column');
  assert(showInvRes.body.includes('ছাড় / মওকুফ (Discount)'), 'Invoice show view displays Discount column');
  assert(showInvRes.body.includes('নিট প্রদেয় (Net Payable)'), 'Invoice show view displays Net Payable column');

  // GET /accounts/invoices/:id/receipt-thermal (80mm / 58mm Thermal Receipt)
  const thermalRes = await makeRequest({
    hostname: 'localhost',
    port: 3000,
    path: '/accounts/invoices/inv-sch-009/receipt-thermal',
    method: 'GET',
    headers: { 'Cookie': authCookie }
  });
  assert(thermalRes.statusCode === 200, `GET thermal receipt returns 200 OK, got: ${thermalRes.statusCode}`);
  assert(thermalRes.body.includes('MONEY RECEIPT'), 'Thermal receipt renders Money Receipt header');
  assert(thermalRes.body.includes('মওকুফ / ছাড়') || thermalRes.body.includes('Waiver'), 'Thermal receipt displays waiver discount breakdown');

  // GET /accounts/invoices/:id/receipt-a4 (Half-A4 / Dual A4 Receipt)
  const a4Res = await makeRequest({
    hostname: 'localhost',
    port: 3000,
    path: '/accounts/invoices/inv-sch-009/receipt-a4',
    method: 'GET',
    headers: { 'Cookie': authCookie }
  });
  assert(a4Res.statusCode === 200, `GET Half-A4 receipt returns 200 OK, got: ${a4Res.statusCode}`);
  assert(a4Res.body.includes('STUDENT COPY') || a4Res.body.includes('MONEY RECEIPT'), 'Half-A4 receipt renders student copy');
  assert(a4Res.body.includes('মওকুফ / ছাড়') || a4Res.body.includes('Waiver'), 'Half-A4 receipt displays waiver breakdown');

  console.log('\n====================================================');
  console.log(`STEP 24 VERIFICATION COMPLETE: ${testsPassed} PASSED, ${testsFailed} FAILED`);
  console.log('====================================================\n');

  if (testsFailed > 0) {
    process.exit(1);
  } else {
    process.exit(0);
  }
}

runTests().catch(err => {
  console.error('Fatal test error:', err);
  process.exit(1);
});
