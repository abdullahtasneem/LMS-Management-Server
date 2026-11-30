/**
 * Automated Verification Suite for Step 10:
 * Multi-Provider WhatsApp, Bangladeshi SMS, E.164 Phone Normalization & Live Tester
 */

const http = require('http');
const fs = require('fs');
const path = require('path');

process.env.NODE_ENV = 'test';
process.env.DB_DISABLED = 'true';

const app = require('./server');
const { formatBdPhoneNumber, isValidBdPhoneNumber } = require('./src/utils/phoneFormatter');
const communicationRepository = require('./src/repositories/communication.repository');
const whatsAppService = require('./src/services/whatsapp/whatsapp.service');
const smsService = require('./src/services/sms/sms.service');

const TEST_PORT = 3110;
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
    const reqHeaders = { ...defaultHeaders, ...options.headers };
    let payload = null;
    if (postData) {
      payload = typeof postData === 'string' ? postData : JSON.stringify(postData);
      reqHeaders['Content-Length'] = Buffer.byteLength(payload);
    }

    const reqOptions = {
      hostname: '127.0.0.1',
      port: TEST_PORT,
      path: options.path,
      method: options.method || 'GET',
      headers: reqHeaders,
    };

    const req = http.request(reqOptions, (res) => {
      let data = '';
      res.on('data', (chunk) => (data += chunk));
      res.on('end', () => {
        resolve({
          statusCode: res.statusCode,
          headers: res.headers,
          body: data,
        });
      });
    });

    req.on('error', reject);

    if (payload) {
      req.write(payload);
    }
    req.end();
  });
}

async function runTests() {
  console.log('\n================================================================');
  console.log('  RizeX Step 10: Multi-Provider WhatsApp, SMS & Live Tester Suite');
  console.log('================================================================\n');

  try {
    // -----------------------------------------------------------------
    // 1. Bangladeshi Phone Number Formatter & Validator Unit Tests
    // -----------------------------------------------------------------
    console.log('--- 1. Phone Number Normalization to International E.164 (8801XXXXXXXXX) ---');
    assert(formatBdPhoneNumber('01712000001') === '8801712000001', 'Normalizes 11-digit local mobile number (01712000001 -> 8801712000001)');
    assert(formatBdPhoneNumber('+8801819000001') === '8801819000001', 'Normalizes +88 prefix (+8801819000001 -> 8801819000001)');
    assert(formatBdPhoneNumber('01911-223344') === '8801911223344', 'Strips hyphens and spaces (01911-223344 -> 8801911223344)');
    assert(formatBdPhoneNumber('1712000001') === '8801712000001', 'Handles 10-digit number missing leading 0 (1712000001 -> 8801712000001)');
    assert(formatBdPhoneNumber('০১৭১২-০০০০০১') === '8801712000001', 'Converts Bengali numerals to English E.164 (০১৭১২-০০০০০১ -> 8801712000001)');
    assert(formatBdPhoneNumber('01712000001', true) === '+8801712000001', 'Supports explicit plus prefix formatting (+8801712000001)');

    assert(isValidBdPhoneNumber('01712000001') === true, 'Validates Grameenphone prefix (017)');
    assert(isValidBdPhoneNumber('01300000001') === true, 'Validates Skitto/GP prefix (013)');
    assert(isValidBdPhoneNumber('01819000001') === true, 'Validates Robi prefix (018)');
    assert(isValidBdPhoneNumber('01600000001') === true, 'Validates Airtel prefix (016)');
    assert(isValidBdPhoneNumber('01911000001') === true, 'Validates Banglalink prefix (019)');
    assert(isValidBdPhoneNumber('01500000001') === true, 'Validates Teletalk prefix (015)');
    assert(isValidBdPhoneNumber('12345') === false, 'Rejects invalid short numbers');
    assert(isValidBdPhoneNumber('02888888') === false, 'Rejects non-mobile landline numbers');

    // -----------------------------------------------------------------
    // 2. WhatsApp Multi-Provider: Option A (Meta Cloud API)
    // -----------------------------------------------------------------
    console.log('\n--- 2. WhatsApp Option A: Official Meta WhatsApp Cloud API ---');
    const tenantId = 'ten-school-001';

    // Configure tenant for Option A
    await communicationRepository.saveConfig(tenantId, {
      whatsappEnabled: true,
      whatsappProvider: 'META_CLOUD',
      whatsappPhoneId: '1099238472910',
      whatsappWabaId: 'waba_99210291',
      whatsappToken: 'eaab_test_token_live',
    });

    const metaRes = await whatsAppService.sendMessage(tenantId, {
      recipient: '01712-000001',
      text: 'সম্মানিত অভিভাবক, এটি মেটা ক্লাউড এপিআই টেস্ট বার্তা।',
      studentName: 'তাহমিদুর রহমান',
      pdfUrl: 'https://school.rizexems.com/receipt/inv-001',
    });

    assert(metaRes.success === true, 'Option A dispatches successfully via Meta Cloud API simulator');
    assert(metaRes.provider === 'META_CLOUD', 'Option A reports provider as META_CLOUD');
    assert(metaRes.recipient === '8801712000001', 'Option A normalizes recipient to 8801712000001');
    assert(metaRes.messageId && metaRes.messageId.startsWith('wamid.'), 'Option A returns valid WhatsApp Message ID (wamid)');
    assert(metaRes.providerResponse && metaRes.providerResponse.messaging_product === 'whatsapp', 'Option A returns Meta Graph API response payload');

    // -----------------------------------------------------------------
    // 3. WhatsApp Multi-Provider: Option B (n8n Webhook Bridge)
    // -----------------------------------------------------------------
    console.log('\n--- 3. WhatsApp Option B: n8n Webhook Bridge ---');
    // Configure tenant for Option B
    await communicationRepository.saveConfig(tenantId, {
      whatsappEnabled: true,
      whatsappProvider: 'N8N_BRIDGE',
      whatsappN8nWebhookUrl: 'https://n8n.rizexems.com/webhook/whatsapp-bridge-test',
    });

    const n8nRes = await whatsAppService.sendMessage(tenantId, {
      recipient: '01819-000002',
      text: 'সম্মানিত অভিভাবক, এটি n8n ব্রিজ টেস্ট নোটিফিকেশন।',
      studentName: 'ফারহানা চৌধুরী',
      pdfUrl: 'https://school.rizexems.com/report/card-001',
    });

    assert(n8nRes.success === true, 'Option B dispatches successfully via n8n Webhook Bridge');
    assert(n8nRes.provider === 'N8N_BRIDGE', 'Option B reports provider as N8N_BRIDGE');
    assert(n8nRes.recipient === '8801819000002', 'Option B normalizes recipient to 8801819000002');
    assert(n8nRes.providerResponse && n8nRes.providerResponse.bridge === 'n8n_webhook', 'Option B confirms n8n bridge delivery');
    
    // Verify required payload structure
    const deliveredPayload = n8nRes.providerResponse.deliveredPayload;
    assert(deliveredPayload && deliveredPayload.event === 'whatsapp.send', 'Option B payload contains event: "whatsapp.send"');
    assert(deliveredPayload.phone === '8801819000002', 'Option B payload contains E.164 phone: "8801819000002"');
    assert(deliveredPayload.student_name === 'ফারহানা চৌধুরী', 'Option B payload contains student_name');
    assert(deliveredPayload.pdf_url === 'https://school.rizexems.com/report/card-001', 'Option B payload contains pdf_url');
    assert(deliveredPayload.tenant_id === tenantId, 'Option B payload contains tenant_id');

    // Test Option B error handling when webhook URL is missing
    await communicationRepository.saveConfig(tenantId, {
      whatsappEnabled: true,
      whatsappProvider: 'N8N_BRIDGE',
      whatsappN8nWebhookUrl: '',
      n8nBaseWebhookUrl: '',
    });
    const missingUrlRes = await whatsAppService.sendMessage(tenantId, {
      recipient: '01712000001',
      text: 'Test message',
    });
    assert(missingUrlRes.success === false, 'Option B gracefully fails when n8n Webhook URL is missing');
    assert(missingUrlRes.error.includes('n8n Webhook URL is not configured'), 'Option B returns actionable troubleshooting error');

    // -----------------------------------------------------------------
    // 4. SMS Service with E.164 Phone Normalization
    // -----------------------------------------------------------------
    console.log('\n--- 4. Bangladeshi SMS Service & E.164 Normalization ---');
    await communicationRepository.saveConfig(tenantId, {
      smsEnabled: true,
      smsProvider: 'SANDBOX',
      smsSenderId: 'RMSC_EDU',
      smsBalance: 500.0,
    });

    const smsRes = await smsService.sendSms(tenantId, {
      recipient: '01911-334455',
      message: 'এটি টেস্ট এসএমএস বার্তা।',
      studentName: 'তাহমিদুর রহমান',
    });

    assert(smsRes.success === true, 'SMS dispatches successfully in sandbox/live mode');
    assert(smsRes.recipient === '8801911334455', 'SMS normalizes recipient to 8801911334455');
    assert(smsRes.messageId && smsRes.messageId.startsWith('SBX-'), 'SMS returns gateway message ID');

    // Rejects invalid phone numbers
    const invalidPhoneRes = await smsService.sendSms(tenantId, {
      recipient: '02888888',
      message: 'Invalid number test',
    });
    assert(invalidPhoneRes.success === false, 'SMS rejects invalid non-mobile numbers');

    // -----------------------------------------------------------------
    // 5. MessageLog Persistence & Audit Queries
    // -----------------------------------------------------------------
    console.log('\n--- 5. MessageLog Audit Logging & Filtering ---');
    const logsData = await communicationRepository.getMessageLogs(tenantId, { limit: 10 });
    assert(logsData.logs && logsData.logs.length > 0, 'MessageLogs persisted and retrievable via repository');

    const latestLog = logsData.logs[0];
    assert(latestLog.status === 'SENT' || latestLog.status === 'FAILED', 'MessageLog records standardized status (SENT / FAILED)');
    assert(latestLog.providerResponse !== undefined, 'MessageLog records full provider_response');
    assert(latestLog.timestamp !== undefined, 'MessageLog records timestamp');
    assert(latestLog.recipient !== undefined, 'MessageLog records normalized recipient');

    // Filter by channel
    const waLogs = await communicationRepository.getMessageLogs(tenantId, { channel: 'WHATSAPP' });
    assert(waLogs.logs.every(l => l.channel === 'WHATSAPP'), 'Filtering by channel=WHATSAPP returns only WhatsApp logs');

    // Filter by status
    const sentLogs = await communicationRepository.getMessageLogs(tenantId, { status: 'SENT' });
    assert(sentLogs.logs.every(l => l.status === 'SENT'), 'Filtering by status=SENT returns only successful logs');

    // -----------------------------------------------------------------
    // 6. Messaging Settings & Live Tester UI & HTTP Endpoints
    // -----------------------------------------------------------------
    console.log('\n--- 6. Messaging Settings & Live Tester Endpoints ---');

    // Re-enable Option A for school
    await communicationRepository.saveConfig(tenantId, {
      whatsappEnabled: true,
      whatsappProvider: 'META_CLOUD',
      whatsappPhoneId: '1099238472910',
      whatsappWabaId: 'waba_99210291',
      whatsappToken: 'eaab_test_token_live',
    });

    // Test Live Tester WhatsApp Endpoint
    const testWaHttp = await request({
      path: '/settings/communication/test-whatsapp?tenant=school',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
    }, {
      recipient: '01712000001',
      message: 'Live tester WhatsApp verification',
      studentName: 'তাহমিদুর রহমান',
    });

    assert(testWaHttp.statusCode === 200, 'POST /settings/communication/test-whatsapp returns 200 OK');
    const waHttpData = JSON.parse(testWaHttp.body);
    assert(waHttpData.success === true, 'Live WhatsApp tester returns success: true');
    assert(waHttpData.recipient === '8801712000001', 'Live WhatsApp tester returns normalized recipient (8801712000001)');
    assert(waHttpData.providerResponse !== undefined, 'Live WhatsApp tester returns providerResponse for UI inspection');

    // Test Live Tester SMS Endpoint
    const testSmsHttp = await request({
      path: '/settings/communication/test-sms?tenant=school',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
    }, {
      recipient: '01819000002',
      message: 'Live tester SMS verification',
    });

    assert(testSmsHttp.statusCode === 200, 'POST /settings/communication/test-sms returns 200 OK');
    const smsHttpData = JSON.parse(testSmsHttp.body);
    assert(smsHttpData.success === true, 'Live SMS tester returns success: true');
    assert(smsHttpData.recipient === '8801819000002', 'Live SMS tester returns normalized recipient (8801819000002)');

    // Test Live Tester n8n Endpoint
    const testN8nHttp = await request({
      path: '/settings/communication/test-n8n?tenant=school',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
    }, {
      eventType: 'STUDENT_ABSENT',
    });

    assert(testN8nHttp.statusCode === 200, 'POST /settings/communication/test-n8n returns 200 OK');
    const n8nHttpData = JSON.parse(testN8nHttp.body);
    assert(n8nHttpData.success === true && n8nHttpData.traceId, 'Live n8n tester returns success: true with traceId');

    // Test UI Rendering of Settings & Tester
    const pageView = await request({
      path: '/settings/communication?tenant=school',
      headers: { 'Accept': 'text/html' },
    });
    assert(pageView.statusCode === 200, 'GET /settings/communication renders 200 OK');
    assert(pageView.body.includes('Option A: Official Meta Cloud'), 'UI renders Option A Meta Cloud API choice');
    assert(pageView.body.includes('Option B: n8n Webhook Bridge'), 'UI renders Option B n8n Webhook Bridge choice');
    assert(pageView.body.includes('মেসেজিং লাইভ টেস্টার'), 'UI renders Live Tester & Diagnostics Console');
    assert(pageView.body.includes('runLiveTest'), 'UI includes Alpine.js live asynchronous testing driver');
    assert(pageView.body.includes('MessageLog') || pageView.body.includes('অডিট হিস্টোরি'), 'UI renders MessageLog history table');

    console.log('\n================================================================');
    console.log(`  Step 10 Verification Complete: ${passed} Passed, ${failed} Failed`);
    console.log('================================================================\n');

    if (failed > 0) {
      process.exit(1);
    }
  } catch (err) {
    console.error('Test execution error:', err);
    process.exit(1);
  } finally {
    if (server) server.close();
  }
}

server = app.listen(TEST_PORT, () => {
  runTests();
});
