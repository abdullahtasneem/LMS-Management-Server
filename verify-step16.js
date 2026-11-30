/**
 * Step 16 Verification Suite: Dynamic Recipient Phone Binding for WhatsApp & SMS
 * Validates removal of all hardcoded phone fallbacks (01712000001),
 * dynamic recipient resolution from Student/Guardian relations,
 * international E.164 standardization, and live UI binding.
 */

process.env.NODE_ENV = 'test';
process.env.DB_DISABLED = 'true';

const assert = require('assert');
const http = require('http');
const {
  formatBdPhoneNumber,
  isValidBdPhoneNumber,
  formatLocalBdDisplay,
  resolveStudentRecipientPhone,
  extractRecipientDetails,
} = require('./src/utils/phoneFormatter');

const studentRepository = require('./src/repositories/student.repository');
const feeRepository = require('./src/repositories/fee.repository');
const gatePassService = require('./src/services/gatepass.service');
const gatePassRepository = require('./src/repositories/gatepass.repository');
const eventDispatcher = require('./src/services/eventDispatcher');
const smsService = require('./src/services/sms/sms.service');
const whatsAppService = require('./src/services/whatsapp/whatsapp.service');
const n8nWebhookService = require('./src/services/webhook/n8nWebhook.service');
const communicationRepository = require('./src/repositories/communication.repository');

const TEST_PORT = 3116;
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
      'Host': 'school.rizexems.com',
      'Accept': 'application/json, text/html',
      ...headers,
    };
    if (body) {
      defaultHeaders['Content-Type'] = 'application/json';
    }

    const payload = body ? JSON.stringify(body) : null;
    if (payload) {
      defaultHeaders['Content-Length'] = Buffer.byteLength(payload);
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
        let raw = '';
        res.on('data', (c) => (raw += c));
        res.on('end', () => {
          let data = null;
          try {
            data = JSON.parse(raw);
          } catch (e) {
            data = raw;
          }
          resolve({ status: res.statusCode, headers: res.headers, data, text: raw });
        });
      }
    );

    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

async function runTests() {
  console.log('\n============================================================');
  console.log('🧪 Step 16: Dynamic Recipient Phone Binding Verification');
  console.log('============================================================\n');

  // -------------------------------------------------------------------------
  // Group 1: Phone Formatter & Validation Utility Tests
  // -------------------------------------------------------------------------
  console.log('--- Group 1: Phone Formatter & BD E.164 Standards ---');

  it('Formats standard 11-digit local mobile (01819000001 -> 8801819000001)', () => {
    assert.strictEqual(formatBdPhoneNumber('01819000001'), '8801819000001');
  });

  it('Formats 10-digit mobile missing leading zero (1819000001 -> 8801819000001)', () => {
    assert.strictEqual(formatBdPhoneNumber('1819000001'), '8801819000001');
  });

  it('Formats international +8801819000001 to clean 8801819000001', () => {
    assert.strictEqual(formatBdPhoneNumber('+8801819000001'), '8801819000001');
  });

  it('Handles includePlus option (+8801819000001)', () => {
    assert.strictEqual(formatBdPhoneNumber('01819000001', true), '+8801819000001');
  });

  it('Converts Bangla numerals (০১৮১৯০০০০০১ -> 8801819000001)', () => {
    assert.strictEqual(formatBdPhoneNumber('০১৮১৯০০০০০১'), '8801819000001');
  });

  it('Formats with dashes/spaces ("01819-000 001" -> 8801819000001)', () => {
    assert.strictEqual(formatBdPhoneNumber('01819-000 001'), '8801819000001');
  });

  it('Validates authentic Bangladeshi mobile operators (013, 014, 015, 016, 017, 018, 019)', () => {
    assert.strictEqual(isValidBdPhoneNumber('01712000001'), true);
    assert.strictEqual(isValidBdPhoneNumber('01819000001'), true);
    assert.strictEqual(isValidBdPhoneNumber('01911000001'), true);
    assert.strictEqual(isValidBdPhoneNumber('01611000001'), true);
    assert.strictEqual(isValidBdPhoneNumber('01511000001'), true);
    assert.strictEqual(isValidBdPhoneNumber('01411000001'), true);
    assert.strictEqual(isValidBdPhoneNumber('01311000001'), true);
  });

  it('Rejects invalid phone numbers (011, 012, letters, short numbers)', () => {
    assert.strictEqual(isValidBdPhoneNumber('01112000001'), false);
    assert.strictEqual(isValidBdPhoneNumber('01212000001'), false);
    assert.strictEqual(isValidBdPhoneNumber('12345'), false);
    assert.strictEqual(isValidBdPhoneNumber(''), false);
    assert.strictEqual(isValidBdPhoneNumber(null), false);
    assert.strictEqual(isValidBdPhoneNumber('not-a-number'), false);
  });

  it('Formats local BD display string (8801819000001 -> 01819-000001)', () => {
    assert.strictEqual(formatLocalBdDisplay('8801819000001'), '01819-000001');
  });

  // -------------------------------------------------------------------------
  // Group 2: Database Recipient Lookup & Priority Logic
  // -------------------------------------------------------------------------
  console.log('\n--- Group 2: Student & Guardian Recipient Resolution ---');

  await itAsync('Resolves genuine linked Guardian phone (01819000001) for Tahmidur Rahman', async () => {
    const student = await studentRepository.findByIdWithDetails('ten-school-001', 'stu-school-001');
    assert.ok(student, 'Student stu-school-001 should exist');
    const guardianPhone = resolveStudentRecipientPhone(student, { target: 'GUARDIAN' });
    // Tahmidur's personal phone is 01712000001, but guardian phone is 01819000001!
    assert.strictEqual(guardianPhone, '8801819000001', 'Must resolve guardian phone, NOT student personal phone');
  });

  await itAsync('Resolves student personal phone when target="STUDENT" (01712000001 -> 8801712000001)', async () => {
    const student = await studentRepository.findByIdWithDetails('ten-school-001', 'stu-school-001');
    const studentPhone = resolveStudentRecipientPhone(student, { target: 'STUDENT' });
    assert.strictEqual(studentPhone, '8801712000001', 'Must resolve student phone when requested');
  });

  await itAsync('Extracts complete recipient details correctly', async () => {
    const student = await studentRepository.findByIdWithDetails('ten-school-001', 'stu-school-001');
    const details = extractRecipientDetails(student);
    assert.strictEqual(details.studentName, 'তাহমিদুর রহমান');
    assert.strictEqual(details.guardianPhoneE164, '8801819000001');
    assert.strictEqual(details.studentPhoneE164, '8801712000001');
    assert.ok(details.guardianName.includes('রহমান') || details.guardianName.includes('অভিভাবক'));
  });

  await itAsync('Resolves guardian phone for Afsana Mimi (stu-school-002 -> 8801819000003)', async () => {
    const student = await studentRepository.findByIdWithDetails('ten-school-001', 'stu-school-002');
    const guardianPhone = resolveStudentRecipientPhone(student, { target: 'GUARDIAN' });
    assert.strictEqual(guardianPhone, '8801819000003');
  });

  it('Returns null when no phone exists (never hardcoded 01712000001)', () => {
    const dummyStudent = {
      id: 'dummy-01',
      user: { fullName: 'No Phone Student' },
      guardians: [],
    };
    const phone = resolveStudentRecipientPhone(dummyStudent);
    assert.strictEqual(phone, null, 'Must be null, never hardcoded dummy number');
  });

  // -------------------------------------------------------------------------
  // Group 3: Event Dispatcher Dynamic Resolution
  // -------------------------------------------------------------------------
  console.log('\n--- Group 3: Event Dispatcher Dynamic Resolution ---');

  await itAsync('EventDispatcher resolves recipient from studentId without hardcoded fallback', async () => {
    const recipient = await eventDispatcher._resolveRecipient('ten-school-001', {
      studentId: 'stu-school-001',
    });
    assert.strictEqual(recipient.phone, '8801819000001');
    assert.strictEqual(recipient.studentName, 'তাহমিদুর রহমান');
  });

  await itAsync('EventDispatcher returns null when studentId is invalid and no phone given', async () => {
    const recipient = await eventDispatcher._resolveRecipient('ten-school-001', {
      studentId: 'non-existent-student-999',
    });
    assert.strictEqual(recipient.phone, null);
  });

  // -------------------------------------------------------------------------
  // Group 4: Gate Pass Dynamic Recipient Binding
  // -------------------------------------------------------------------------
  console.log('\n--- Group 4: Gate Pass OTP Dynamic Phone Binding ---');

  await itAsync('GatePassService binds authentic guardian phone (01819000001) for RMSC-2026-0001', async () => {
    const tenant = { id: 'ten-school-001', code: 'RMSC', name: 'Rajshahi Model School' };
    const result = await gatePassService.requestGatePass({
      tenantId: tenant.id,
      tenant,
      studentIdCode: 'RMSC-2026-0001',
      reason: 'Medical checkup',
    });

    assert.ok(result.pass, 'Pass must be created');
    assert.strictEqual(result.pass.guardianPhone, '8801819000001', 'Pass guardianPhone must be real guardian number');
    assert.notStrictEqual(result.pass.guardianPhone, '01712000001', 'Must NOT be old hardcoded number');
    assert.strictEqual(result.guardianPhoneMasked, '880*****001');
  });

  await itAsync('GatePassService throws clear error if student does not exist', async () => {
    let threw = false;
    try {
      await gatePassService.requestGatePass({
        tenantId: 'ten-school-001',
        studentIdCode: 'INVALID-99999',
        reason: 'Test',
      });
    } catch (err) {
      threw = true;
      assert.ok(err.message.includes('পাওয়া যায়নি'));
    }
    assert.ok(threw, 'Should throw error for non-existent student');
  });

  // -------------------------------------------------------------------------
  // Group 5: HTTP Endpoints & Live UI Student Binding
  // -------------------------------------------------------------------------
  console.log('\n--- Group 5: HTTP Endpoints & Live UI Student Binding ---');

  // Start express server
  const expressApp = require('./server');
  server = http.createServer(expressApp);
  await new Promise((resolve) => server.listen(TEST_PORT, '127.0.0.1', resolve));

  await itAsync('GET /gatepass/student-lookup returns authentic guardian phone', async () => {
    const res = await makeRequest('GET', '/gatepass/student-lookup?studentIdCode=RMSC-2026-0001');
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.data.success, true);
    assert.strictEqual(res.data.student.guardianPhoneE164, '8801819000001');
    assert.notStrictEqual(res.data.student.guardianPhoneE164, '01712000001');
  });

  await itAsync('GET /settings/communication injects real students for dynamic binding', async () => {
    const res = await makeRequest('GET', '/settings/communication');
    assert.strictEqual(res.status, 200);
    // HTML should contain dynamic student selector and E.164 auto-formatting
    assert.ok(res.text.includes('Dynamic Recipient Phone Binding'));
    assert.ok(res.text.includes('8801819000001'), 'Should contain Tahmidur real guardian phone in initial state');
    assert.ok(res.text.includes('selectedStudentId'));
    assert.ok(res.text.includes('onStudentSelect'));
  });

  await itAsync('POST /settings/communication/test-sms with studentId sends to genuine guardian phone', async () => {
    const res = await makeRequest('POST', '/settings/communication/test-sms', {
      studentId: 'stu-school-001',
      message: 'টেস্ট বার্তা',
    });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.data.success, true);
    assert.strictEqual(res.data.recipient, '8801819000001');
  });

  await itAsync('POST /settings/communication/test-whatsapp with studentId sends to genuine guardian phone', async () => {
    const res = await makeRequest('POST', '/settings/communication/test-whatsapp', {
      studentId: 'stu-school-001',
      message: 'টেস্ট বার্তা',
    });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.data.success, true);
    assert.strictEqual(res.data.recipient, '8801819000001');
  });

  await itAsync('POST /settings/communication/test-sms rejects non-BD or invalid phone gracefully', async () => {
    const res = await makeRequest('POST', '/settings/communication/test-sms', {
      recipient: '01199999999',
      message: 'টেস্ট বার্তা',
    });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.data.success, false);
    assert.ok(res.data.error.includes('Invalid Bangladeshi'));
  });

  await itAsync('POST /settings/communication/test-whatsapp rejects invalid phone gracefully', async () => {
    const res = await makeRequest('POST', '/settings/communication/test-whatsapp', {
      recipient: '123456',
      message: 'টেস্ট বার্তা',
    });
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.data.success, false);
    assert.ok(res.data.error.includes('Invalid Bangladeshi'));
  });

  // Close HTTP server
  server.close();

  console.log('\n============================================================');
  console.log(`📊 Step 16 Verification Results: ${passed} Passed, ${failed} Failed`);
  console.log('============================================================\n');

  if (failed > 0) {
    process.exit(1);
  } else {
    process.exit(0);
  }
}

runTests().catch((err) => {
  console.error('Fatal test error:', err);
  if (server && server.listening) server.close();
  process.exit(1);
});
