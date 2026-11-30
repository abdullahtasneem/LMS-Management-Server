/**
 * Step 18 Verification Suite: Thermal & Half-A4 Money Receipts + Field Customizer
 * Validates:
 * 1. ReceiptSettings repository defaults, updates, resets per tenant
 * 2. 4 distinct paper sizes (THERMAL_80MM, THERMAL_58MM, HALF_A4, A5_LANDSCAPE)
 * 3. Granular field visibility toggles (photo, guardian, class & roll, due balance, payment method, cashier, QR)
 * 4. Dual copy (Student Copy + Office Copy) vs single voucher layouts
 * 5. Custom footer disclaimer notes and digital signatures
 * 6. Live EJS rendering of Thermal and Half-A4 receipts honoring tenant settings
 * 7. 1-click print dropdown and action links on invoice views
 */

process.env.NODE_ENV = 'test';
process.env.DB_DISABLED = 'true';

const assert = require('assert');
const http = require('http');

const receiptSettingsRepository = require('./src/repositories/receiptSettings.repository');
const receiptSettingsService = require('./src/services/receiptSettings.service');
const feeRepository = require('./src/repositories/fee.repository');

const TEST_PORT = 3118;
let app, server;

let passed = 0;
let failed = 0;

function it(desc, fn) {
  try {
    fn();
    console.log(`  ✅ ${desc}`);
    passed++;
  } catch (err) {
    console.error(`  ❌ ${desc}:`, err.message);
    failed++;
  }
}

async function itAsync(desc, fn) {
  try {
    await fn();
    console.log(`  ✅ ${desc}`);
    passed++;
  } catch (err) {
    console.error(`  ❌ ${desc}:`, err.message);
    failed++;
  }
}

function makeRequest(method, path, body = null, headers = {}) {
  return new Promise((resolve, reject) => {
    const defaultHeaders = {
      Host: 'school.rizexems.com',
      Accept: 'application/json, text/html',
      ...headers,
    };
    if (body && typeof body === 'object') {
      defaultHeaders['Content-Type'] = 'application/json';
    } else if (body && typeof body === 'string') {
      defaultHeaders['Content-Type'] = 'application/x-www-form-urlencoded';
    }

    const payload = body && typeof body === 'object' ? JSON.stringify(body) : body;

    const req = http.request(
      {
        hostname: '127.0.0.1',
        port: TEST_PORT,
        path,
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
            // Not JSON
          }
          resolve({ status: res.statusCode, headers: res.headers, body: data, json });
        });
      }
    );

    req.on('error', reject);
    if (payload) {
      req.write(payload);
    }
    req.end();
  });
}

async function runTests() {
  console.log('\n================================================================');
  console.log('🧪 Step 18 Test Suite: Money Receipt Settings & Print Engine');
  console.log('================================================================\n');

  // ------------------------------------------------------------------
  // 1. Repository & Defaults Layer
  // ------------------------------------------------------------------
  console.log('--- 1. Receipt Settings Repository & Default Configurations ---');

  await itAsync('Should provide default POS settings for General School (THERMAL_80MM)', async () => {
    const schoolSettings = await receiptSettingsRepository.getSettings('ten-school-001', {
      id: 'ten-school-001',
      instituteType: 'SCHOOL',
    });

    assert.strictEqual(schoolSettings.paperSize, 'THERMAL_80MM');
    assert.strictEqual(schoolSettings.showStudentPhoto, false);
    assert.strictEqual(schoolSettings.showGuardianName, true);
    assert.strictEqual(schoolSettings.showPreviousDue, true);
    assert.strictEqual(schoolSettings.showPaymentMethod, true);
    assert.strictEqual(schoolSettings.enableDualCopy, true);
    assert.ok(schoolSettings.customFooterNote.includes('Paid fees are non-refundable'));
  });

  await itAsync('Should provide default voucher settings for College (HALF_A4)', async () => {
    const collegeSettings = await receiptSettingsRepository.getSettings('ten-college-002', {
      id: 'ten-college-002',
      instituteType: 'COLLEGE',
    });

    assert.strictEqual(collegeSettings.paperSize, 'HALF_A4');
    assert.strictEqual(collegeSettings.signatoryTitleBn, 'হিসাব কর্মকর্তা');
  });

  await itAsync('Should provide specialized Islamic defaults for Qawmi Madrasa', async () => {
    const madrasaSettings = await receiptSettingsRepository.getSettings('ten-qawmi-004', {
      id: 'ten-qawmi-004',
      instituteType: 'QAWMI_MADRASA',
    });

    assert.strictEqual(madrasaSettings.signatoryTitleBn, 'খাজাঞ্চি / ক্যাশিয়ার');
    assert.ok(madrasaSettings.customFooterNote.includes('দান ও মেস খোরাকি') || madrasaSettings.customFooterNote.includes('জাযাকাল্লাহু'));
  });

  await itAsync('Should update receipt settings with custom paper size, toggles, and notes', async () => {
    const updated = await receiptSettingsRepository.saveSettings('ten-school-001', {
      paperSize: 'THERMAL_58MM',
      showStudentPhoto: true,
      showGuardianName: false,
      showPreviousDue: false,
      enableDualCopy: false,
      customFooterNote: 'বিশেষ দ্রষ্টব্য: রসিদ ব্যতিরেকে কোনো অভিযোগ গ্রহণযোগ্য নয়।',
      cashierSignatureUrl: 'https://cdn.example.com/signatures/cashier.png',
      signatoryTitleBn: 'প্রধান ক্যাশিয়ার',
    });

    assert.strictEqual(updated.paperSize, 'THERMAL_58MM');
    assert.strictEqual(updated.showStudentPhoto, true);
    assert.strictEqual(updated.showGuardianName, false);
    assert.strictEqual(updated.showPreviousDue, false);
    assert.strictEqual(updated.enableDualCopy, false);
    assert.strictEqual(updated.customFooterNote, 'বিশেষ দ্রষ্টব্য: রসিদ ব্যতিরেকে কোনো অভিযোগ গ্রহণযোগ্য নয়।');
    assert.strictEqual(updated.cashierSignatureUrl, 'https://cdn.example.com/signatures/cashier.png');

    // Retrieve again to verify persistence
    const reloaded = await receiptSettingsRepository.getSettings('ten-school-001');
    assert.strictEqual(reloaded.paperSize, 'THERMAL_58MM');
    assert.strictEqual(reloaded.showGuardianName, false);
  });

  await itAsync('Should reset receipt settings back to factory defaults', async () => {
    const reset = await receiptSettingsRepository.resetSettings('ten-school-001', {
      id: 'ten-school-001',
      instituteType: 'SCHOOL',
    });

    assert.strictEqual(reset.paperSize, 'THERMAL_80MM');
    assert.strictEqual(reset.showStudentPhoto, false);
    assert.strictEqual(reset.showGuardianName, true);
  });

  // ------------------------------------------------------------------
  // 2. Service Layer & Paper Catalog
  // ------------------------------------------------------------------
  console.log('\n--- 2. Receipt Settings Service & Paper Sizes Catalog ---');

  it('Should expose 4 supported paper sizes with descriptions and dimensions', () => {
    const sizes = receiptSettingsService.paperSizes;
    assert.ok(sizes.THERMAL_80MM, 'THERMAL_80MM missing');
    assert.ok(sizes.THERMAL_58MM, 'THERMAL_58MM missing');
    assert.ok(sizes.HALF_A4, 'HALF_A4 missing');
    assert.ok(sizes.A5_LANDSCAPE, 'A5_LANDSCAPE missing');

    assert.ok(sizes.THERMAL_80MM.width.includes('80mm'));
    assert.ok(sizes.THERMAL_58MM.width.includes('58mm'));
    assert.ok(sizes.HALF_A4.width.includes('210mm'));
  });

  await itAsync('Should generate sample receipt preview context with active settings', async () => {
    const previewData = await receiptSettingsService.getReceiptPreview(
      { id: 'ten-school-001', name: 'RizeX School', code: 'RMSC' },
      { paperSize: 'HALF_A4' }
    );

    assert.ok(previewData.invoice);
    assert.ok(previewData.transaction);
    assert.strictEqual(previewData.settings.paperSize, 'HALF_A4');
    assert.ok(previewData.qrCodeDataURI);
    assert.ok(previewData.verifyUrl.includes('/verify/receipt'));
  });

  // ------------------------------------------------------------------
  // 3. HTTP Endpoints & UI Views
  // ------------------------------------------------------------------
  console.log('\n--- 3. HTTP Admin Console, Live Preview & Print Routes ---');

  // Start express test server
  app = require('./server');
  await new Promise((resolve) => {
    server = app.listen(TEST_PORT, () => {
      console.log(`  🌐 Test server listening on http://127.0.0.1:${TEST_PORT}`);
      resolve();
    });
  });

  await itAsync('GET /settings/receipt should render Money Receipt Designer Console', async () => {
    const res = await makeRequest('GET', '/settings/receipt');
    assert.strictEqual(res.status, 200);
    assert.ok(res.body.includes('মানি রিসিট পেপার সাইজ') || res.body.includes('মানি রিসিট ও প্রিন্ট'));
    assert.ok(res.body.includes('THERMAL_80MM'));
    assert.ok(res.body.includes('THERMAL_58MM'));
    assert.ok(res.body.includes('HALF_A4'));
    assert.ok(res.body.includes('A5_LANDSCAPE'));
    assert.ok(res.body.includes('showStudentPhoto'));
    assert.ok(res.body.includes('showGuardianName'));
    assert.ok(res.body.includes('showPreviousDue'));
    assert.ok(res.body.includes('enableDualCopy'));
  });

  await itAsync('POST /settings/receipt should save updated paper size and toggles', async () => {
    const postData = {
      paperSize: 'THERMAL_58MM',
      showStudentPhoto: 'false',
      showGuardianName: 'true',
      showClassRoll: 'true',
      showPreviousDue: 'true',
      showPaymentMethod: 'true',
      showCollectedBy: 'true',
      showQrCode: 'true',
      enableDualCopy: 'true',
      customFooterNote: 'Thank you for your payment.',
      signatoryTitleBn: 'ক্যাশিয়ার',
    };

    const res = await makeRequest('POST', '/settings/receipt', postData);
    assert.ok([200, 302].includes(res.status));

    const check = await receiptSettingsRepository.getSettings('ten-school-001');
    assert.strictEqual(check.paperSize, 'THERMAL_58MM');
    assert.strictEqual(check.customFooterNote, 'Thank you for your payment.');
    assert.strictEqual(check.signatoryTitleBn, 'ক্যাশিয়ার');
  });

  await itAsync('GET /settings/receipt/preview should return JSON preview metadata', async () => {
    const res = await makeRequest('GET', '/settings/receipt/preview?paperSize=A5_LANDSCAPE');
    assert.strictEqual(res.status, 200);
    assert.ok(res.json);
    assert.strictEqual(res.json.success, true);
    assert.strictEqual(res.json.paperSize, 'A5_LANDSCAPE');
    assert.ok(res.json.invoice);
    assert.ok(res.json.transaction.receiptNumber);
  });

  // ------------------------------------------------------------------
  // 4. Live EJS Template Rendering & Field Customization
  // ------------------------------------------------------------------
  console.log('\n--- 4. Live Receipt Templates (Thermal & Half-A4) Rendering ---');

  await itAsync('GET /accounts/invoices/:id/receipt-thermal renders 58mm compact thermal receipt', async () => {
    const res = await makeRequest('GET', '/accounts/invoices/inv-sch-001/receipt-thermal');
    assert.strictEqual(res.status, 200);
    assert.ok(res.body.includes('data-paper-size="THERMAL_58MM"'));
    assert.ok(res.body.includes('MONEY RECEIPT'));
    assert.ok(res.body.includes('@media print'));
    assert.ok(res.body.includes('58mm auto'));
    assert.ok(res.body.includes('Thank you for your payment.')); // Custom footer note rendered
  });

  await itAsync('Switching to 80mm thermal receipt updates print dimensions', async () => {
    await receiptSettingsRepository.saveSettings('ten-school-001', {
      paperSize: 'THERMAL_80MM',
    });

    const res = await makeRequest('GET', '/accounts/invoices/inv-sch-001/receipt-thermal');
    assert.strictEqual(res.status, 200);
    assert.ok(res.body.includes('data-paper-size="THERMAL_80MM"'));
    assert.ok(res.body.includes('80mm auto'));
    assert.ok(res.body.includes('width: 300px') || res.body.includes('w-[300px]'));
  });

  await itAsync('Disabling showPreviousDue hides previous due row on thermal receipt', async () => {
    await receiptSettingsRepository.saveSettings('ten-school-001', {
      showPreviousDue: false,
    });

    const res = await makeRequest('GET', '/accounts/invoices/inv-sch-001/receipt-thermal');
    assert.strictEqual(res.status, 200);
    assert.ok(!res.body.includes('পূর্বের বকেয়া ব্যালেন্স'));
  });

  await itAsync('GET /accounts/invoices/:id/receipt-a4 renders Half-A4 Dual Copy receipt', async () => {
    await receiptSettingsRepository.saveSettings('ten-school-001', {
      paperSize: 'HALF_A4',
      enableDualCopy: true,
      customFooterNote: 'Paid fees are non-refundable.',
    });

    const res = await makeRequest('GET', '/accounts/invoices/inv-sch-001/receipt-a4');
    assert.strictEqual(res.status, 200);
    assert.ok(res.body.includes('data-paper-size="HALF_A4"'));
    assert.ok(res.body.includes('STUDENT COPY'));
    assert.ok(res.body.includes('OFFICE COPY'));
    assert.ok(res.body.includes('✂ কেটে অফিস রেকর্ডে সংরক্ষণ করুন')); // Scissor cut line
    assert.ok(res.body.includes('Paid fees are non-refundable.'));
  });

  await itAsync('Disabling enableDualCopy renders single Half-A4 voucher without cut line', async () => {
    await receiptSettingsRepository.saveSettings('ten-school-001', {
      paperSize: 'HALF_A4',
      enableDualCopy: false,
    });

    const res = await makeRequest('GET', '/accounts/invoices/inv-sch-001/receipt-a4');
    assert.strictEqual(res.status, 200);
    assert.ok(res.body.includes('ORIGINAL MONEY RECEIPT'));
    assert.ok(!res.body.includes('✂ কেটে অফিস রেকর্ডে সংরক্ষণ করুন'));
  });

  // ------------------------------------------------------------------
  // 5. 1-Click Print Dropdown on Invoice Details
  // ------------------------------------------------------------------
  console.log('\n--- 5. 1-Click Print Actions on Invoice Views ---');

  await itAsync('GET /accounts/invoices/:id displays 1-click print dropdown with Thermal & A4 options', async () => {
    const res = await makeRequest('GET', '/accounts/invoices/inv-sch-001');
    assert.strictEqual(res.status, 200);
    assert.ok(res.body.includes('Print Thermal Receipt'));
    assert.ok(res.body.includes('Print Half-A4 Receipt'));
    assert.ok(res.body.includes('receipt-thermal'));
    assert.ok(res.body.includes('receipt-a4'));
  });

  await itAsync('GET /accounts/invoices list page provides quick receipt settings button', async () => {
    const res = await makeRequest('GET', '/accounts/invoices');
    assert.strictEqual(res.status, 200);
    assert.ok(res.body.includes('/settings/receipt'));
  });

  // Teardown
  if (server) {
    server.close();
  }

  console.log('\n================================================================');
  console.log(`📊 Test Results: ${passed} Passed, ${failed} Failed`);
  console.log('================================================================\n');

  if (failed > 0) {
    process.exit(1);
  }
}

runTests().catch((err) => {
  console.error('Fatal error in Step 18 test suite:', err);
  if (server) server.close();
  process.exit(1);
});
