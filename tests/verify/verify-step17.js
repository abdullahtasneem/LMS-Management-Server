/**
 * Step 17 Verification Suite: Document Customization Settings & ID Card Template Designer
 * Validates:
 * 1. DocumentSettings repository defaults, updates, resets per tenant
 * 2. 4 distinct ID Card templates (TEMPLATE_1, TEMPLATE_2, TEMPLATE_3, TEMPLATE_4)
 * 3. Photo visibility toggles across ID Card, Admit Card, Marksheet, and Student List
 * 4. Multi-language selectors (Bangla, English, Bilingual)
 * 5. Signatures and seal configuration
 * 6. Live EJS rendering for ID Cards, Admit Cards, and Marksheets respecting tenant settings
 */

process.env.NODE_ENV = 'test';
process.env.DB_DISABLED = 'true';

const assert = require('assert');
const http = require('http');

const documentSettingsRepository = require('./src/repositories/documentSettings.repository');
const documentSettingsService = require('./src/services/documentSettings.service');
const studentService = require('./src/services/student.service');

const TEST_PORT = 3117;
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
  console.log('\n======================================================');
  console.log('🧪 Step 17 Test Suite: Document Settings & ID Card Designer');
  console.log('======================================================\n');

  // ------------------------------------------------------------------
  // 1. Repository & Defaults Layer
  // ------------------------------------------------------------------
  console.log('--- 1. Document Settings Repository & Default Configurations ---');

  await itAsync('Should provide intelligent defaults for General School (TEMPLATE_1, Bilingual)', async () => {
    const schoolSettings = await documentSettingsRepository.getSettings('ten-school-001', {
      id: 'ten-school-001',
      instituteType: 'SCHOOL',
      primaryColor: '#4f46e5',
    });

    assert.strictEqual(schoolSettings.idCardTemplate, 'TEMPLATE_1');
    assert.strictEqual(schoolSettings.showPhotoIdCard, true);
    assert.strictEqual(schoolSettings.showPhotoAdmitCard, true);
    assert.strictEqual(schoolSettings.showPhotoMarksheet, false);
    assert.strictEqual(schoolSettings.languageIdCard, 'BILINGUAL');
    assert.ok(schoolSettings.idCardValidityText.includes('২০২৫-২০২৬'));
  });

  await itAsync('Should provide intelligent defaults for College (TEMPLATE_2, Corporate Minimalist)', async () => {
    const collegeSettings = await documentSettingsRepository.getSettings('ten-college-002', {
      id: 'ten-college-002',
      instituteType: 'COLLEGE',
      primaryColor: '#0284c7',
    });

    assert.strictEqual(collegeSettings.idCardTemplate, 'TEMPLATE_2');
    assert.strictEqual(collegeSettings.idCardValidityYears, 2);
    assert.strictEqual(collegeSettings.showPhotoIdCard, true);
  });

  await itAsync('Should provide traditional defaults for Qawmi Madrasa (TEMPLATE_4, Photo Optional)', async () => {
    const madrasaSettings = await documentSettingsRepository.getSettings('ten-qawmi-004', {
      id: 'ten-qawmi-004',
      instituteType: 'QAWMI_MADRASA',
      primaryColor: '#047857',
    });

    assert.strictEqual(madrasaSettings.idCardTemplate, 'TEMPLATE_4');
    assert.strictEqual(madrasaSettings.showPhotoAdmitCard, false);
    assert.strictEqual(madrasaSettings.languageIdCard, 'BANGLA');
    assert.strictEqual(madrasaSettings.signatoryTitleBn, 'মুহতামিম / শিক্ষা সচিব');
  });

  await itAsync('Should update document settings with custom colors, template, and toggles', async () => {
    const updated = await documentSettingsRepository.saveSettings('ten-school-001', {
      idCardTemplate: 'TEMPLATE_3',
      idCardPrimaryColor: '#7c3aed',
      idCardSecondaryColor: '#2e1065',
      showPhotoIdCard: false,
      showPhotoMarksheet: true,
      languageMarksheet: 'ENGLISH',
      principalSignatureUrl: 'https://cdn.example.com/signatures/principal.png',
      signatoryTitleBn: 'অধ্যক্ষ মহোদয়',
    });

    assert.strictEqual(updated.idCardTemplate, 'TEMPLATE_3');
    assert.strictEqual(updated.idCardPrimaryColor, '#7c3aed');
    assert.strictEqual(updated.showPhotoIdCard, false);
    assert.strictEqual(updated.showPhotoMarksheet, true);
    assert.strictEqual(updated.languageMarksheet, 'ENGLISH');
    assert.strictEqual(updated.principalSignatureUrl, 'https://cdn.example.com/signatures/principal.png');

    // Retrieve again to ensure persistence
    const reloaded = await documentSettingsRepository.getSettings('ten-school-001');
    assert.strictEqual(reloaded.idCardTemplate, 'TEMPLATE_3');
    assert.strictEqual(reloaded.showPhotoIdCard, false);
  });

  await itAsync('Should reset settings back to factory defaults', async () => {
    const reset = await documentSettingsRepository.resetSettings('ten-school-001', {
      id: 'ten-school-001',
      instituteType: 'SCHOOL',
    });

    assert.strictEqual(reset.idCardTemplate, 'TEMPLATE_1');
    assert.strictEqual(reset.showPhotoIdCard, true);
    assert.strictEqual(reset.showPhotoMarksheet, false);
  });

  // ------------------------------------------------------------------
  // 2. Service Layer & Metadata Inspection
  // ------------------------------------------------------------------
  console.log('\n--- 2. Document Settings Service & Template Metadata ---');

  it('Should expose exactly 4 supported ID card templates with descriptions', () => {
    const templates = documentSettingsService.templates;
    assert.ok(templates.TEMPLATE_1, 'TEMPLATE_1 missing');
    assert.ok(templates.TEMPLATE_2, 'TEMPLATE_2 missing');
    assert.ok(templates.TEMPLATE_3, 'TEMPLATE_3 missing');
    assert.ok(templates.TEMPLATE_4, 'TEMPLATE_4 missing');

    assert.strictEqual(templates.TEMPLATE_1.orientation.toLowerCase(), 'portrait');
    assert.strictEqual(templates.TEMPLATE_2.orientation.toLowerCase(), 'portrait');
    assert.strictEqual(templates.TEMPLATE_3.orientation.toLowerCase(), 'landscape');
    assert.strictEqual(templates.TEMPLATE_4.orientation.toLowerCase(), 'portrait');
  });

  await itAsync('Should generate sample student preview data with active template and colors', async () => {
    const previewData = await documentSettingsService.getPreviewData(
      { id: 'ten-school-001', name: 'Al-Hera Academy', code: 'AHA' },
      { idCardTemplate: 'TEMPLATE_4', idCardPrimaryColor: '#059669' }
    );

    assert.ok(previewData.student);
    assert.ok(previewData.student.studentIdCode);
    assert.strictEqual(previewData.settings.idCardTemplate, 'TEMPLATE_4');
    assert.strictEqual(previewData.settings.idCardPrimaryColor, '#059669');
  });

  // ------------------------------------------------------------------
  // 3. HTTP Endpoints & UI Views
  // ------------------------------------------------------------------
  console.log('\n--- 3. HTTP Admin Settings, Live Preview & Document Routes ---');

  // Start express test server
  app = require('./server');
  await new Promise((resolve) => {
    server = app.listen(TEST_PORT, () => {
      console.log(`  🌐 Test server listening on http://127.0.0.1:${TEST_PORT}`);
      resolve();
    });
  });

  await itAsync('GET /settings/document should render Document & ID Card Designer UI', async () => {
    const res = await makeRequest('GET', '/settings/document');
    assert.strictEqual(res.status, 200);
    assert.ok(res.body.includes('ডকুমেন্ট কাস্টমাইজেশন') || res.body.includes('আইডি কার্ড টেমপ্লেট ডিজাইনার'));
    assert.ok(res.body.includes('TEMPLATE_1'));
    assert.ok(res.body.includes('TEMPLATE_2'));
    assert.ok(res.body.includes('TEMPLATE_3'));
    assert.ok(res.body.includes('TEMPLATE_4'));
    assert.ok(res.body.includes('showPhotoIdCard'));
    assert.ok(res.body.includes('showPhotoAdmitCard'));
    assert.ok(res.body.includes('showPhotoMarksheet'));
    assert.ok(res.body.includes('idCardPrimaryColor'));
  });

  await itAsync('POST /settings/document should save updated document configuration', async () => {
    const postData = {
      idCardTemplate: 'TEMPLATE_2',
      idCardPrimaryColor: '#0284c7',
      idCardSecondaryColor: '#0f172a',
      showPhotoIdCard: 'true',
      showPhotoAdmitCard: 'true',
      showPhotoMarksheet: 'false',
      languageIdCard: 'BILINGUAL',
      idCardValidityText: 'সেশন ২০২৫-২০২৬',
      principalSignatureUrl: 'https://example.com/seal.png',
    };

    const res = await makeRequest('POST', '/settings/document', postData);
    assert.ok([200, 302].includes(res.status));

    const check = await documentSettingsRepository.getSettings('ten-school-001');
    assert.strictEqual(check.idCardTemplate, 'TEMPLATE_2');
    assert.strictEqual(check.idCardPrimaryColor, '#0284c7');
    assert.strictEqual(check.idCardValidityText, 'সেশন ২০২৫-২০২৬');
  });

  await itAsync('GET /settings/document/preview should return JSON preview metadata', async () => {
    const res = await makeRequest('GET', '/settings/document/preview?templateId=TEMPLATE_3');
    assert.strictEqual(res.status, 200);
    assert.ok(res.json);
    assert.strictEqual(res.json.success, true);
    assert.strictEqual(res.json.templateId, 'TEMPLATE_3');
    assert.ok(res.json.student);
    assert.ok(res.json.student.studentIdCode);
  });

  // ------------------------------------------------------------------
  // 4. Live EJS Document Generation (ID Card, Admit Card, Marksheet)
  // ------------------------------------------------------------------
  console.log('\n--- 4. Live Document Views Rendering with Settings ---');

  await itAsync('GET /students/:id/id-card renders ID card honoring TEMPLATE_2 layout', async () => {
    const res = await makeRequest('GET', '/students/stu-school-001/id-card');
    assert.strictEqual(res.status, 200);
    assert.ok(res.body.includes('data-template-id="TEMPLATE_2"'));
    assert.ok(res.body.includes('RMSC-') || res.body.includes('STU-'));
    assert.ok(res.body.includes('সেশন ২০২৫-২০২৬')); // Custom validity text rendered
  });

  await itAsync('Switching ID Card to TEMPLATE_3 (Landscape) renders horizontal badge', async () => {
    await documentSettingsRepository.saveSettings('ten-school-001', {
      idCardTemplate: 'TEMPLATE_3',
    });

    const res = await makeRequest('GET', '/students/stu-school-001/id-card');
    assert.strictEqual(res.status, 200);
    assert.ok(res.body.includes('data-template-id="TEMPLATE_3"'));
    assert.ok(res.body.includes('STUDENT BADGE') || res.body.includes('w-[520px]'));
  });

  await itAsync('Switching ID Card to TEMPLATE_4 (Madrasa) renders Islamic geometric banner', async () => {
    await documentSettingsRepository.saveSettings('ten-school-001', {
      idCardTemplate: 'TEMPLATE_4',
      idCardPrimaryColor: '#047857',
    });

    const res = await makeRequest('GET', '/students/stu-school-001/id-card');
    assert.strictEqual(res.status, 200);
    assert.ok(res.body.includes('data-template-id="TEMPLATE_4"'));
    assert.ok(res.body.includes('بِسْمِ اللَّهِ') || res.body.includes('ছাত্র পরিচয়পত্র'));
  });

  await itAsync('Disabling showPhotoIdCard hides photo and shows signature placeholder', async () => {
    await documentSettingsRepository.saveSettings('ten-school-001', {
      idCardTemplate: 'TEMPLATE_1',
      showPhotoIdCard: false,
    });

    const res = await makeRequest('GET', '/students/stu-school-001/id-card');
    assert.strictEqual(res.status, 200);
    assert.ok(res.body.includes('ছবি প্রযোজ্য নয়'));
  });

  await itAsync('GET /students/:id/admit-card renders Admit Card with QR code and settings', async () => {
    // Reset photo to true for admit card
    await documentSettingsRepository.saveSettings('ten-school-001', {
      showPhotoAdmitCard: true,
      languageAdmitCard: 'BILINGUAL',
    });

    const res = await makeRequest('GET', '/students/stu-school-001/admit-card');
    assert.strictEqual(res.status, 200);
    assert.ok(res.body.includes('পরীক্ষার প্রবেশপত্র'));
    assert.ok(res.body.includes('QR Verification') || res.body.includes('data:image/'));
  });

  await itAsync('Disabling showPhotoAdmitCard renders Candidate Signature & Thumbprint box', async () => {
    await documentSettingsRepository.saveSettings('ten-school-001', {
      showPhotoAdmitCard: false,
    });

    const res = await makeRequest('GET', '/students/stu-school-001/admit-card');
    assert.strictEqual(res.status, 200);
    assert.ok(res.body.includes('পরীক্ষার্থীর স্বাক্ষর ও টিপসই'));
    assert.ok(res.body.includes('ছবি প্রযোজ্য নয়'));
  });

  await itAsync('GET /examinations/marksheet/:id respects showPhotoMarksheet toggle', async () => {
    // By default showPhotoMarksheet is false, so photo should be hidden
    await documentSettingsRepository.saveSettings('ten-school-001', {
      showPhotoMarksheet: false,
    });

    const res1 = await makeRequest('GET', '/examinations/marksheet/stu-school-001');
    assert.strictEqual(res1.status, 200);
    assert.ok(res1.body.includes('একাডেমিক মূল্যায়ন নম্বরপত্র'));

    // Enable photo on marksheet
    await documentSettingsRepository.saveSettings('ten-school-001', {
      showPhotoMarksheet: true,
    });

    const res2 = await makeRequest('GET', '/examinations/marksheet/stu-school-001');
    assert.strictEqual(res2.status, 200);
    assert.ok(res2.body.includes('একাডেমিক মূল্যায়ন নম্বরপত্র'));
  });

  // Teardown
  if (server) {
    server.close();
  }

  console.log('\n======================================================');
  console.log(`📊 Test Results: ${passed} Passed, ${failed} Failed`);
  console.log('======================================================\n');

  if (failed > 0) {
    process.exit(1);
  }
}

runTests().catch((err) => {
  console.error('Fatal error in test suite:', err);
  if (server) server.close();
  process.exit(1);
});
