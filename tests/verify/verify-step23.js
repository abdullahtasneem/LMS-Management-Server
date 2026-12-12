/**
 * Automated Verification Suite for Step 23:
 * Editable Class-Level Fee Structure & Bulk/Future Sync Engine
 *
 * Checks:
 * 1. Prisma Schema ClassFeeStructure model definition
 * 2. Fee Repository class-level fee structures queries & enrichment
 * 3. Option A (Upcoming Only) propagation logic leaves existing invoices untouched
 * 4. Option B (Update Current Unpaid Too) propagation recalculates unpaid invoices & strictly preserves student waivers
 * 5. Future batch monthly invoices use updated class rate
 * 6. HTTP routes: GET /admin/accounts/fee-structure (HTML), GET /admin/accounts/fee-structure/json (JSON)
 * 7. HTTP PUT /admin/accounts/fee-structure/:id API update with propagation options
 * 8. Backward compatibility routes (/accounts/fee-structure, /accounts/fees/structures)
 * 9. Regression tests for Step 21 (staff users) & Step 22 (student emails & silhouette avatars)
 */

const fs = require('fs');
const path = require('path');
const http = require('http');

let passedTests = 0;
let totalTests = 0;

function assert(condition, message) {
  totalTests++;
  if (condition) {
    console.log(`  \x1b[32m✔ PASS:\x1b[0m ${message}`);
    passedTests++;
  } else {
    console.error(`  \x1b[31m✖ FAIL:\x1b[0m ${message}`);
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
          data,
        });
      });
    });

    req.on('error', err => reject(err));
    if (postData) {
      req.write(typeof postData === 'string' ? postData : JSON.stringify(postData));
    }
    req.end();
  });
}

async function runTests() {
  console.log('\n======================================================');
  console.log(' STEP 23 VERIFICATION: EDITABLE CLASS FEE STRUCTURE & BULK SYNC');
  console.log('======================================================\n');

  // --- Test 1: Prisma Schema Verification ---
  console.log('\x1b[34m[1/6] Verifying Prisma Schema ClassFeeStructure Model...\x1b[0m');
  const schemaPath = path.join(__dirname, 'prisma', 'schema.prisma');
  const schemaContent = fs.readFileSync(schemaPath, 'utf8');

  assert(schemaContent.includes('model ClassFeeStructure'), 'ClassFeeStructure model is defined in schema.prisma');
  assert(schemaContent.includes('@@map("class_fee_structures")'), 'ClassFeeStructure is mapped to class_fee_structures table');
  assert(schemaContent.includes('amount          Decimal'), 'ClassFeeStructure includes amount Decimal field');
  assert(schemaContent.includes('lateFeeDaily    Decimal?'), 'ClassFeeStructure includes lateFeeDaily field');
  assert(schemaContent.includes('gracePeriodDays Int?'), 'ClassFeeStructure includes gracePeriodDays field');
  assert(schemaContent.includes('classFeeStructures   ClassFeeStructure[]'), 'Tenant relation includes classFeeStructures');

  // --- Test 2: Fee Repository In-Memory & Enriched Querying ---
  console.log('\n\x1b[34m[2/6] Verifying Fee Repository Class Fee Structures...\x1b[0m');
  const feeRepository = require('./src/repositories/fee.repository');
  const feeService = require('./src/services/fee.service');

  const schoolStructures = await feeService.getClassFeeStructures('ten-school-001');
  assert(Array.isArray(schoolStructures) && schoolStructures.length >= 5, `Retrieved ${schoolStructures.length} default fee structures for School`);

  const class8Tuition = schoolStructures.find(s => s.classId === 'c-03' && s.feeHeadId === 'fh-02');
  assert(class8Tuition !== undefined, 'Found Class 8 Monthly Tuition Fee structure');
  assert(Number(class8Tuition.amount) === 1500, `Default Class 8 Tuition amount is 1500 BDT (Actual: ${class8Tuition.amount})`);
  assert(class8Tuition.headCode === 'FEE-TUI', 'Fee structure correctly enriched with fee head code FEE-TUI');
  assert(class8Tuition.periodicity === 'MONTHLY', 'Fee structure periodicity is MONTHLY');

  // Check seed unpaid invoices for Class 8
  const unpaidClass8 = await feeRepository.findInvoices('ten-school-001', {});
  const inv8 = unpaidClass8.invoices.find(i => i.id === 'inv-sch-008');
  const inv9 = unpaidClass8.invoices.find(i => i.id === 'inv-sch-009');
  assert(inv8 !== undefined && inv8.status === 'UNPAID', 'Seed unpaid invoice inv-sch-008 exists for Class 8');
  assert(Number(inv8.subtotal) === 1500 && Number(inv8.dueBalance) === 1500, 'inv-sch-008 subtotal and dueBalance are 1500 BDT');
  assert(inv9 !== undefined && inv9.status === 'UNPAID', 'Seed unpaid waiver invoice inv-sch-009 exists for Class 8');
  assert(Number(inv9.waiverAmount) === 750, 'inv-sch-009 has 50% waiver (750 BDT)');

  // --- Test 3: Option A (New & Upcoming Only) Propagation ---
  console.log('\n\x1b[34m[3/6] Verifying Option A (Upcoming Only) Propagation Choice...\x1b[0m');
  const optionAResult = await feeService.updateClassFeeStructure(
    'ten-school-001',
    class8Tuition.id,
    { amount: 1600 },
    'OPTION_A'
  );

  assert(optionAResult.success === true, 'updateClassFeeStructure with OPTION_A succeeded');
  assert(optionAResult.updatedInvoicesCount === 0, 'OPTION_A updated exactly 0 existing invoices (left historical untouched)');
  assert(Number(optionAResult.structure.amount) === 1600, 'Structure rate updated to 1600 BDT');

  // Verify existing invoices untouched under Option A
  const inv8AfterA = await feeRepository.findInvoiceById('ten-school-001', 'inv-sch-008');
  const inv9AfterA = await feeRepository.findInvoiceById('ten-school-001', 'inv-sch-009');
  assert(Number(inv8AfterA.totalAmount) === 1500, 'inv-sch-008 total remains 1500 BDT under Option A');
  assert(Number(inv9AfterA.totalAmount) === 750, 'inv-sch-009 total remains 750 BDT under Option A');

  // --- Test 4: Option B (Update Current Unpaid Invoices Too) Propagation ---
  console.log('\n\x1b[34m[4/6] Verifying Option B (Update Current Unpaid Too: 1500 -> 1800 BDT)...\x1b[0m');
  const optionBResult = await feeService.updateClassFeeStructure(
    'ten-school-001',
    class8Tuition.id,
    { amount: 1800, lateFeeDaily: 12 },
    'OPTION_B'
  );

  assert(optionBResult.success === true, 'updateClassFeeStructure with OPTION_B succeeded');
  assert(optionBResult.updatedInvoicesCount >= 2, `OPTION_B updated ${optionBResult.updatedInvoicesCount} current unpaid invoices`);
  assert(Number(optionBResult.structure.amount) === 1800, 'Structure rate successfully updated to 1800 BDT');

  // Verify standard unpaid invoice recalculated
  const inv8AfterB = await feeRepository.findInvoiceById('ten-school-001', 'inv-sch-008');
  assert(Number(inv8AfterB.subtotal) === 1800, `inv-sch-008 subtotal recalculated to 1800 BDT (Actual: ${inv8AfterB.subtotal})`);
  assert(Number(inv8AfterB.totalAmount) === 1800, `inv-sch-008 total recalculated to 1800 BDT (Actual: ${inv8AfterB.totalAmount})`);
  assert(Number(inv8AfterB.dueBalance) === 1800, `inv-sch-008 dueBalance recalculated to 1800 BDT (Actual: ${inv8AfterB.dueBalance})`);

  // Verify 50% waiver invoice recalculated preserving discount
  const inv9AfterB = await feeRepository.findInvoiceById('ten-school-001', 'inv-sch-009');
  assert(Number(inv9AfterB.subtotal) === 1800, `inv-sch-009 subtotal recalculated to 1800 BDT (Actual: ${inv9AfterB.subtotal})`);
  assert(Number(inv9AfterB.waiverAmount) === 900, `inv-sch-009 50% waiver preserved on new 1800 rate = 900 BDT (Actual: ${inv9AfterB.waiverAmount})`);
  assert(Number(inv9AfterB.totalAmount) === 900, `inv-sch-009 total recalculated to 900 BDT (Actual: ${inv9AfterB.totalAmount})`);
  assert(Number(inv9AfterB.dueBalance) === 900, `inv-sch-009 dueBalance recalculated to 900 BDT (Actual: ${inv9AfterB.dueBalance})`);

  // Verify paid invoices were strictly untouched
  const paidInvoice = await feeRepository.findInvoiceById('ten-school-001', 'inv-sch-001');
  assert(paidInvoice.status === 'PAID', 'Historical PAID invoice inv-sch-001 strictly preserved as PAID');
  assert(Number(paidInvoice.dueBalance) === 0, 'PAID invoice dueBalance remains 0');

  // --- Test 5: Future Batch Monthly Invoices Use Updated Rate ---
  console.log('\n\x1b[34m[5/6] Verifying Future Batch Invoicing Uses New Rate (1800 BDT)...\x1b[0m');
  const futureInvoices = await feeRepository.generateClassMonthlyInvoices('ten-school-001', 'RMSC', 'c-03', 4, 2026);
  assert(Array.isArray(futureInvoices) && futureInvoices.length >= 2, `Generated ${futureInvoices.length} future invoices for Class 8`);

  const futureInv8 = futureInvoices.find(i => i.studentId === 'stu-school-008');
  const futureInv9 = futureInvoices.find(i => i.studentId === 'stu-school-009');
  assert(futureInv8 !== undefined, 'Future invoice generated for student stu-school-008');
  assert(Number(futureInv8.totalAmount) >= 1800, `Future invoice total reflects new tuition rate 1800 BDT (Actual: ${futureInv8.totalAmount})`);
  assert(futureInv9 !== undefined, 'Future invoice generated for student stu-school-009');
  assert(Number(futureInv9.waiverAmount) > 0, `Future invoice for stu-school-009 automatically applies scholarship waiver (Waiver: ${futureInv9.waiverAmount})`);

  // --- Test 6: HTTP Routes & Interactive UI Endpoints ---
  console.log('\n\x1b[34m[6/6] Verifying HTTP Endpoints on Local Server (Port 3000)...\x1b[0m');
  try {
    // 1. GET /admin/accounts/fee-structure (HTML View)
    const resHtml = await makeRequest({
      hostname: '127.0.0.1',
      port: 3000,
      path: '/admin/accounts/fee-structure',
      method: 'GET',
    });
    assert(resHtml.statusCode === 200, `GET /admin/accounts/fee-structure returned HTTP 200 (Status: ${resHtml.statusCode})`);
    assert(resHtml.data.includes('শ্রেণিভিত্তিক ফি কাঠামো'), 'HTML response contains Bengali title "শ্রেণিভিত্তিক ফি কাঠামো"');
    assert(resHtml.data.includes('feeStructureManager'), 'HTML response initializes clean Alpine.js component "feeStructureManager"');
    assert(resHtml.data.includes('initial-structures-data'), 'HTML response includes safe JSON script payload tag');

    // 2. GET /admin/accounts/fee-structure/json (JSON API)
    const resJson = await makeRequest({
      hostname: '127.0.0.1',
      port: 3000,
      path: '/admin/accounts/fee-structure/json?classId=c-03',
      method: 'GET',
      headers: { 'Accept': 'application/json' },
    });
    assert(resJson.statusCode === 200, `GET /admin/accounts/fee-structure/json returned HTTP 200 (Status: ${resJson.statusCode})`);
    const jsonData = JSON.parse(resJson.data);
    assert(jsonData.success === true, 'JSON response has success: true');
    assert(Array.isArray(jsonData.structures), 'JSON response includes structures array');

    // 3. PUT /admin/accounts/fee-structure/:id (API Update)
    const resPut = await makeRequest({
      hostname: '127.0.0.1',
      port: 3000,
      path: `/admin/accounts/fee-structure/${class8Tuition.id}`,
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
    }, {
      amount: 1850,
      lateFeeDaily: 15,
      gracePeriodDays: 10,
      propagationChoice: 'OPTION_A',
    });
    assert(resPut.statusCode === 200, `PUT /admin/accounts/fee-structure/:id returned HTTP 200 (Status: ${resPut.statusCode})`);
    const putData = JSON.parse(resPut.data);
    assert(putData.success === true, 'API update returned success: true');
    assert(Number(putData.structure.amount) === 1850, `API update successfully set amount to 1850 BDT`);

    // 4. Backward compatibility routes
    const resLegacy = await makeRequest({
      hostname: '127.0.0.1',
      port: 3000,
      path: '/accounts/fees/structures',
      method: 'GET',
    });
    assert(resLegacy.statusCode === 200, `Legacy GET /accounts/fees/structures returned HTTP 200`);

    const resAlias = await makeRequest({
      hostname: '127.0.0.1',
      port: 3000,
      path: '/accounts/fee-structure',
      method: 'GET',
    });
    assert(resAlias.statusCode === 200, `Alias GET /accounts/fee-structure returned HTTP 200`);

    // 5. Regression Check for Step 21 & Step 22
    const jwt = require('jsonwebtoken');
    const JWT_SECRET = process.env.JWT_SECRET || 'rizex-jwt-token-secret-production-grade-salt-key';
    const adminToken = jwt.sign(
      {
        userId: 'usr-admin-01',
        role: 'INSTITUTE_ADMIN',
        tenantId: 'ten-school-001',
      },
      JWT_SECRET,
      { expiresIn: '7d' }
    );
    const authCookie = `rizex_token=${adminToken}; rizex_tenant=school`;

    const resStaff = await makeRequest({
      hostname: 'localhost',
      port: 3000,
      path: '/admin/staff-users',
      method: 'GET',
      headers: {
        'Host': 'school.rizexems.com',
        'Accept': 'text/html',
        'Cookie': authCookie,
      },
    });
    assert(resStaff.statusCode === 200, `Regression Step 21: GET /admin/staff-users returned HTTP ${resStaff.statusCode}`);

    const resStudents = await makeRequest({
      hostname: '127.0.0.1',
      port: 3000,
      path: '/students',
      method: 'GET',
    });
    assert(resStudents.statusCode === 200, `Regression Step 22: GET /students returned HTTP 200`);

  } catch (err) {
    console.error('HTTP Test Exception:', err.message);
    assert(false, `HTTP tests failed with error: ${err.message}`);
  }

  // --- Final Summary ---
  console.log('\n======================================================');
  console.log(` RESULT: ${passedTests} / ${totalTests} assertions passed (${Math.round((passedTests / totalTests) * 100)}%)`);
  console.log('======================================================\n');

  if (passedTests === totalTests) {
    process.exit(0);
  } else {
    process.exit(1);
  }
}

runTests().catch(err => {
  console.error('Fatal test error:', err);
  process.exit(1);
});
