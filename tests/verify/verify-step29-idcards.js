/**
 * Step 29 Verification Suite: Dynamic Multi-Template CR80 ID Card Engine
 * Validates:
 * 1. IdCardConfig repository defaults, contrast calculation, save, and reset
 * 2. Code 128B vector SVG barcode & QR generation
 * 3. Photo/Gender SVG silhouette fallback rules (no random external avatars)
 * 4. All 4 CR80 templates (TEMPLATE_1_CURVED, TEMPLATE_2_DUAL_WAVE, TEMPLATE_3_STRIPE_BADGE, TEMPLATE_4_BOLD_MINIMAL)
 * 5. Live Alpine Studio (/admin/id-cards), Preview API, Single Student/Staff print, and A4 Bulk Print Grid
 */

process.env.NODE_ENV = 'test';
process.env.DB_DISABLED = 'true';

const assert = require('assert');
const http = require('http');

const idCardConfigRepository = require('./src/repositories/idCardConfig.repository');
const idCardService = require('./src/services/idCard.service');

const TEST_PORT = 3129;
let app;
let server;
let passed = 0;
let failed = 0;

function it(desc, fn) {
  try {
    fn();
    console.log(`  ✅ PASS: ${desc}`);
    passed++;
  } catch (err) {
    console.error(`  ❌ FAIL: ${desc}:`, err.message);
    failed++;
  }
}

async function itAsync(desc, fn) {
  try {
    await fn();
    console.log(`  ✅ PASS: ${desc}`);
    passed++;
  } catch (err) {
    console.error(`  ❌ FAIL: ${desc}:`, err.message);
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
    let payload = body;
    if (body && typeof body === 'object') {
      defaultHeaders['Content-Type'] = 'application/json';
      payload = JSON.stringify(body);
    }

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
            // HTML response
          }
          resolve({ status: res.statusCode, headers: res.headers, body: data, json });
        });
      }
    );

    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

async function runTests() {
  console.log('\n=============================================================');
  console.log('🪪 Starting Step 29 Verification: Multi-Template ID Card Engine');
  console.log('=============================================================\n');

  console.log('--- Group 1: IdCardConfig Repository, Presets & Contrast ---');

  it('Should compute high-contrast text color automatically', () => {
    assert.strictEqual(idCardConfigRepository.computeContrastText('#FFC400'), '#111827');
    assert.strictEqual(idCardConfigRepository.computeContrastText('#7A2021'), '#FFFFFF');
    assert.strictEqual(idCardConfigRepository.computeContrastText('#2E1A5B'), '#FFFFFF');
    assert.strictEqual(idCardConfigRepository.computeContrastText('#102542'), '#FFFFFF');
  });

  await itAsync('Should load smart defaults per tenant and expose 4 templates', async () => {
    const templates = idCardConfigRepository.getTemplates();
    assert.strictEqual(templates.length, 4);
    assert.deepStrictEqual(
      templates.map((t) => t.id),
      ['TEMPLATE_1_CURVED', 'TEMPLATE_2_DUAL_WAVE', 'TEMPLATE_3_STRIPE_BADGE', 'TEMPLATE_4_BOLD_MINIMAL']
    );

    const schoolCfg = await idCardConfigRepository.getConfig('ten-school-001');
    assert.strictEqual(schoolCfg.selectedTemplate, 'TEMPLATE_1_CURVED');
    assert.strictEqual(schoolCfg.primaryColor, '#7A2021');
    assert.strictEqual(schoolCfg.secondaryColor, '#0B1B4D');
  });

  await itAsync('Should save custom colors, language, codeType, and fieldVisibility toggles', async () => {
    const updated = await idCardConfigRepository.saveConfig('ten-school-001', {
      selectedTemplate: 'TEMPLATE_4_BOLD_MINIMAL',
      primaryColor: '#FFC400',
      secondaryColor: '#111827',
      autoContrast: true,
      cardLanguage: 'EN',
      codeType: 'BARCODE',
      showPhoto: true,
      fieldVisibility: {
        father_name: false,
        mother_name: true,
        blood_group: true,
      },
    });

    assert.strictEqual(updated.selectedTemplate, 'TEMPLATE_4_BOLD_MINIMAL');
    assert.strictEqual(updated.primaryColor, '#FFC400');
    assert.strictEqual(updated.textOnPrimary, '#111827');
    assert.strictEqual(updated.cardLanguage, 'EN');
    assert.strictEqual(updated.codeType, 'BARCODE');
    assert.strictEqual(updated.fieldVisibility.father_name, false);
    assert.strictEqual(updated.fieldVisibility.mother_name, true);
  });

  await itAsync('Should reset config back to tenant defaults', async () => {
    const reset = await idCardConfigRepository.resetConfig('ten-school-001', {
      id: 'ten-school-001',
      instituteType: 'SCHOOL',
      code: 'RMSC',
    });
    assert.strictEqual(reset.selectedTemplate, 'TEMPLATE_1_CURVED');
    assert.strictEqual(reset.primaryColor, '#7A2021');
  });

  console.log('\n--- Group 2: Code128 Barcode SVG & Avatar Fallback Rules ---');

  it('Should generate valid Code128 vector SVG barcode', () => {
    const svg = idCardService.generateCode128Svg('RMSC-2026-0001');
    assert.ok(svg.startsWith('<svg'));
    assert.ok(svg.includes('<rect'));
    assert.ok(svg.includes('RMSC-2026-0001'));
  });

  await itAsync('Should enforce gender silhouette when photoUrl is null and build Staff + Student subjects', async () => {
    const cfg = await idCardConfigRepository.getConfig('ten-school-001');
    const tenant = { id: 'ten-school-001', name: 'RizeX Model School', code: 'RMSC', subdomain: 'school' };
    const ctx = await idCardService.getStudioContext(tenant);
    assert.ok(ctx.previewSubject);
    assert.strictEqual(ctx.previewSubject.hasPhoto, false);
    assert.ok(['MALE', 'FEMALE'].includes(ctx.previewSubject.gender));
    assert.ok(ctx.previewSubject.qrCodeDataURI.startsWith('data:image/'));
    assert.ok(ctx.previewSubject.barcodeSvg.includes('<svg'));
    assert.ok(ctx.staffList.length >= 3);
    assert.strictEqual(cfg.showPhoto, true);
  });

  console.log('\n--- Group 3: Live Studio, 4 Templates Preview & A4 Bulk Print HTTP Tests ---');

  app = require('./server');
  await new Promise((resolve) => {
    server = app.listen(TEST_PORT, () => {
      console.log(`  🌐 Test server listening on http://127.0.0.1:${TEST_PORT}`);
      resolve();
    });
  });

  await itAsync('GET /admin/id-cards issues 301 permanent redirect to unified /admin/documents?tab=id-cards', async () => {
    const res = await makeRequest('GET', '/admin/id-cards');
    assert.strictEqual(res.status, 301);
    assert.strictEqual(res.headers.location, '/admin/documents?tab=id-cards');
  });

  await itAsync('GET /admin/documents renders unified CR80 ID Card Studio & Bulk Print controls', async () => {
    const res = await makeRequest('GET', '/admin/documents');
    assert.strictEqual(res.status, 200);
    assert.ok(res.body.includes('unifiedDocumentsCenter'));
    assert.ok(res.body.includes('TEMPLATE_1_CURVED'));
    assert.ok(res.body.includes('TEMPLATE_2_DUAL_WAVE'));
    assert.ok(res.body.includes('TEMPLATE_3_STRIPE_BADGE'));
    assert.ok(res.body.includes('TEMPLATE_4_BOLD_MINIMAL'));
    assert.ok(res.body.includes('Generate Bulk ID Cards'));
  });

  await itAsync('POST /admin/id-cards/preview renders TEMPLATE_1_CURVED with custom colors & SVG wave', async () => {
    const res = await makeRequest('POST', '/admin/id-cards/preview', {
      selectedTemplate: 'TEMPLATE_1_CURVED',
      primaryColor: '#7A2021',
      secondaryColor: '#0B1B4D',
      cardLanguage: 'EN',
      showPhoto: true,
    });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.json.success, true);
    assert.ok(res.json.html.includes('data-template-id="TEMPLATE_1_CURVED"'));
    assert.ok(res.json.html.includes('--brand-primary: #7A2021'));
    assert.ok(res.json.html.includes('STUDENT ID CARD'));
    assert.ok(res.json.html.includes('Male Silhouette') || res.json.html.includes('Female Silhouette'));
  });

  await itAsync('POST /admin/id-cards/preview renders TEMPLATE_2_DUAL_WAVE front & back side-by-side', async () => {
    const res = await makeRequest('POST', '/admin/id-cards/preview', {
      selectedTemplate: 'TEMPLATE_2_DUAL_WAVE',
      primaryColor: '#2E1A5B',
      secondaryColor: '#D9D9DF',
      cardLanguage: 'EN',
      renderSide: 'BOTH',
    });
    assert.strictEqual(res.status, 200);
    assert.ok(res.json.html.includes('data-template-id="TEMPLATE_2_DUAL_WAVE"'));
    assert.ok(res.json.html.includes('data-card-side="front"'));
    assert.ok(res.json.html.includes('data-card-side="back"'));
    assert.ok(res.json.html.includes('CARDHOLDER DETAILS'));
  });

  await itAsync('POST /admin/id-cards/preview renders TEMPLATE_3_STRIPE_BADGE with Code128 Barcode', async () => {
    const res = await makeRequest('POST', '/admin/id-cards/preview', {
      selectedTemplate: 'TEMPLATE_3_STRIPE_BADGE',
      primaryColor: '#102542',
      secondaryColor: '#1D6A73',
      accentColor: '#C5A059',
      codeType: 'BARCODE',
      cardLanguage: 'EN',
      previewEntityType: 'STAFF',
    });
    assert.strictEqual(res.status, 200);
    assert.ok(res.json.html.includes('data-template-id="TEMPLATE_3_STRIPE_BADGE"'));
    assert.ok(res.json.html.includes('TEACHER') || res.json.html.includes('STAFF'));
    assert.ok(res.json.html.includes('<rect'));
  });

  await itAsync('POST /admin/id-cards/preview renders TEMPLATE_4_BOLD_MINIMAL with contrast text & hides disabled fields', async () => {
    const res = await makeRequest('POST', '/admin/id-cards/preview', {
      selectedTemplate: 'TEMPLATE_4_BOLD_MINIMAL',
      primaryColor: '#FFC400',
      textOnPrimary: '#111827',
      cardLanguage: 'EN',
      codeType: 'QR_CODE',
      fieldVisibility: {
        father_name: false,
        blood_group: false,
      },
    });
    assert.strictEqual(res.status, 200);
    assert.ok(res.json.html.includes('data-template-id="TEMPLATE_4_BOLD_MINIMAL"'));
    assert.ok(res.json.html.includes('--brand-primary: #FFC400'));
    assert.ok(res.json.html.includes('--brand-text: #111827'));
    assert.ok(!res.json.html.includes('BLOOD:'));
  });

  await itAsync('POST /admin/id-cards/config persists configuration via HTTP', async () => {
    const res = await makeRequest('POST', '/admin/id-cards/config', {
      selectedTemplate: 'TEMPLATE_3_STRIPE_BADGE',
      primaryColor: '#047857',
      secondaryColor: '#022C22',
      cardLanguage: 'BN',
      codeType: 'BARCODE',
    });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.json.success, true);
    assert.strictEqual(res.json.config.selectedTemplate, 'TEMPLATE_3_STRIPE_BADGE');
  });

  await itAsync('GET /admin/id-cards/student/stu-school-001 renders CR80 print layout', async () => {
    const res = await makeRequest('GET', '/admin/id-cards/student/stu-school-001');
    assert.strictEqual(res.status, 200);
    assert.ok(res.body.includes('54mm'));
    assert.ok(res.body.includes('85.6mm'));
    assert.ok(res.body.includes('cr80-card'));
  });

  await itAsync('GET /admin/id-cards/staff/stf-rmsc-001 renders Staff CR80 print layout', async () => {
    const staff = await idCardService.getStudioContext({ id: 'ten-school-001', code: 'RMSC', name: 'RizeX' });
    const firstStaffId = staff.staffList[0].id;
    const res = await makeRequest('GET', `/admin/id-cards/staff/${firstStaffId}`);
    assert.strictEqual(res.status, 200);
    assert.ok(res.body.includes('cr80-card'));
  });

  await itAsync('GET /admin/id-cards/bulk-print renders A4 print sheet for Students (9-up grid)', async () => {
    const res = await makeRequest('GET', '/admin/id-cards/bulk-print?entityType=STUDENT&side=FRONT');
    assert.strictEqual(res.status, 200);
    assert.ok(res.body.includes('a4-sheet'));
    assert.ok(res.body.includes('cr80-grid-front'));
    assert.ok(res.body.includes('print-color-adjust: exact'));
    assert.ok(res.body.includes('data-template-id="TEMPLATE_3_STRIPE_BADGE"'));
  });

  await itAsync('GET /admin/id-cards/bulk-print renders A4 Duplex Front+Back sheet for Staff', async () => {
    const res = await makeRequest('GET', '/admin/id-cards/bulk-print?entityType=STAFF&side=BOTH&template=TEMPLATE_2_DUAL_WAVE');
    assert.strictEqual(res.status, 200);
    assert.ok(res.body.includes('duplex-pair'));
    assert.ok(res.body.includes('data-card-side="front"'));
    assert.ok(res.body.includes('data-card-side="back"'));
  });

  if (server) server.close();

  console.log('\n=============================================================');
  console.log(`📊 Step 29 Results: ${passed} Passed, ${failed} Failed`);
  console.log('=============================================================\n');

  if (failed > 0) process.exit(1);
}

runTests().catch((err) => {
  console.error('❌ FATAL ERROR:', err);
  if (server) server.close();
  process.exit(1);
});
