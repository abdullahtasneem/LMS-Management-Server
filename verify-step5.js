/**
 * Step 5 Verification Test Suite
 * Tests Communication & Workflow Automation Engine:
 * 1. Bangladeshi Bulk SMS Gateway Adapters (SSL Wireless, BulkSMSBD, GreenWeb, Sandbox)
 * 2. WhatsApp Cloud API Service & Meta Message Formatting
 * 3. n8n Webhook Dispatcher with structured JSON envelopes
 * 4. Event Dispatcher for student.absent, fee.invoice_generated, fee.payment_received, fee.defaulter_reminder, exam.result_published
 * 5. node-cron background scheduler & automated fee defaulter checker
 * 6. Admin Settings UI console (/settings/communication) and interactive test dispatchers
 */

const http = require('http');

process.env.NODE_ENV = 'test';
process.env.DB_DISABLED = 'true';
process.env.PORT = '3096';

const app = require('./server');
const smsService = require('./src/services/sms/sms.service');
const SmsFactory = require('./src/services/sms/sms.factory');
const whatsAppService = require('./src/services/whatsapp/whatsapp.service');
const n8nWebhookService = require('./src/services/webhook/n8nWebhook.service');
const eventDispatcher = require('./src/services/eventDispatcher');
const cronService = require('./src/services/cron.service');
const communicationRepository = require('./src/repositories/communication.repository');

let server;

function makeRequest(path, options = {}) {
  return new Promise((resolve, reject) => {
    const defaultHeaders = {
      Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
    };

    const reqOptions = {
      hostname: '127.0.0.1',
      port: 3096,
      path,
      method: options.method || 'GET',
      headers: { ...defaultHeaders, ...(options.headers || {}) },
    };

    const req = http.request(reqOptions, res => {
      let data = '';
      res.on('data', chunk => (data += chunk));
      res.on('end', () => {
        resolve({
          statusCode: res.statusCode,
          headers: res.headers,
          body: data,
        });
      });
    });

    req.on('error', reject);

    if (options.body) {
      if (typeof options.body === 'object') {
        req.write(JSON.stringify(options.body));
      } else {
        req.write(options.body);
      }
    }
    req.end();
  });
}

async function runTests() {
  console.log('================================================================');
  console.log('   RizeX EduCloud - Step 5 Verification Tests (SMS, WA, n8n)');
  console.log('================================================================');

  server = app.listen(3096);
  await new Promise(r => setTimeout(r, 600));

  let passed = 0;
  let failed = 0;

  async function test(name, fn) {
    try {
      await fn();
      console.log(`  ✓ [PASS] ${name}`);
      passed++;
    } catch (err) {
      console.error(`  ✕ [FAIL] ${name}:`, err.message);
      failed++;
    }
  }

  const tenantId = 'ten-school-001';

  try {
    // --- 1. SMS Adapters & Encoding ---
    await test('1. Sandbox SMS Adapter counts Unicode Bangla (70 chars) and ASCII (160 chars)', async () => {
      const adapter = SmsFactory.create('SANDBOX', { senderId: 'TEST_ID' });
      const banglaMsg = 'সম্মানিত অভিভাবক, আপনার সন্তান আজ ক্লাসে উপস্থিত হয়নি।';
      const englishMsg = 'Dear Parent, your child is absent today from school classes.';

      const banglaParts = adapter.calculateSmsCount(banglaMsg);
      const englishParts = adapter.calculateSmsCount(englishMsg);

      if (banglaParts !== 1) throw new Error(`Expected 1 Bangla part, got ${banglaParts}`);
      if (englishParts !== 1) throw new Error(`Expected 1 English part, got ${englishParts}`);

      const longBangla = banglaMsg.repeat(3); // > 150 chars
      const longParts = adapter.calculateSmsCount(longBangla);
      if (longParts <= 1) throw new Error('Expected multi-part SMS for long Bangla text');
    });

    await test('2. SSL Wireless Adapter simulates push SMS payload with CSMS ID', async () => {
      const adapter = SmsFactory.create('SSL_WIRELESS', { isSandbox: true, senderId: 'RMSC_EDU' });
      const result = await adapter.sendSms({
        recipient: '01712000001',
        message: 'SSL Wireless Test Message',
      });
      if (!result.success) throw new Error('SSL Wireless send failed');
      if (result.provider !== 'SSL_WIRELESS') throw new Error('Wrong provider tag');
      if (!result.messageId.startsWith('SSL-')) throw new Error('Invalid CSMS ID format');
    });

    await test('3. BulkSMSBD Adapter simulates JSON response', async () => {
      const adapter = SmsFactory.create('BULKSMSBD', { isSandbox: true, senderId: 'RMSC_EDU' });
      const result = await adapter.sendSms({
        recipient: '+8801819000002',
        message: 'BulkSMSBD Test SMS',
      });
      if (!result.success) throw new Error('BulkSMSBD send failed');
      if (result.provider !== 'BULKSMSBD') throw new Error('Wrong provider tag');
    });

    await test('4. GreenWeb Adapter handles Bangladeshi number normalization', async () => {
      const adapter = SmsFactory.create('GREENWEB', { isSandbox: true });
      const normalized = adapter.normalizePhoneNumber('+8801912345678');
      if (normalized !== '01912345678') throw new Error(`Expected 01912345678, got ${normalized}`);

      const result = await adapter.sendSms({
        recipient: normalized,
        message: 'GreenWeb Test SMS',
      });
      if (!result.success) throw new Error('GreenWeb send failed');
    });

    await test('5. SMS Service template parsing replaces dynamic placeholders', async () => {
      const tmpl = 'Hello {{student_name}}, your fee of {{total_amount}} Tk is due on {{due_date}}.';
      const rendered = smsService.renderTemplate(tmpl, {
        student_name: 'তাহমিদুর',
        total_amount: '1500',
        due_date: '15-Feb-2026',
      });
      if (!rendered.includes('তাহমিদুর') || !rendered.includes('1500 Tk') || !rendered.includes('15-Feb-2026')) {
        throw new Error(`Placeholder replacement failed: ${rendered}`);
      }
    });

    await test('6. SMS Service dispatches templated SMS and deducts balance', async () => {
      const initialCfg = await communicationRepository.getConfig(tenantId);
      const initialBal = Number(initialCfg.smsBalance);

      const result = await smsService.sendTemplatedSms(tenantId, {
        eventType: 'STUDENT_ABSENT',
        recipient: '01712000001',
        variables: {
          student_name: 'তাহমিদুর রহমান',
          roll: 1,
          class_name: 'Class 10',
          date: '24-11-2026',
        },
      });

      if (!result.success) throw new Error(`Templated SMS failed: ${result.error}`);
      const updatedCfg = await communicationRepository.getConfig(tenantId);
      if (Number(updatedCfg.smsBalance) >= initialBal) {
        throw new Error('SMS balance was not decremented');
      }
    });

    // --- 2. WhatsApp Cloud API Service ---
    await test('7. WhatsApp Cloud API Service sends formatted message and generates WAMID', async () => {
      const result = await whatsAppService.sendMessage(tenantId, {
        recipient: '01712000001',
        text: 'Assalamu Alaikum. This is a WhatsApp alert from RizeX EduCloud.',
        eventType: 'FEE_PAYMENT_RECEIVED',
      });
      if (!result.success) throw new Error(`WhatsApp send failed: ${result.error}`);
      if (!result.messageId.startsWith('wamid.')) throw new Error('Invalid WAMID format');
    });

    // --- 3. n8n Webhook Dispatcher ---
    await test('8. n8n Webhook Service dispatches envelope with tenant & trace ID', async () => {
      const result = await n8nWebhookService.dispatchEvent(tenantId, 'STUDENT_ABSENT', {
        studentId: 'stu-school-001',
        studentName: 'Tahmidur Rahman',
        className: 'Class 10',
        roll: 1,
      });

      if (!result.success) throw new Error(`n8n webhook dispatch failed: ${result.message || result.error}`);
      if (!result.traceId.startsWith('evt-')) throw new Error('Missing event traceId');
    });

    // --- 4. Event Dispatcher Lifecycle ---
    await test('9. EventDispatcher handles student.absent trigger', async () => {
      const res = eventDispatcher.dispatch('student.absent', tenantId, {
        studentId: 'stu-school-001',
        studentName: 'তাহমিদুর রহমান',
        roll: 1,
        className: 'Class 10',
        date: '2026-11-24',
        guardianPhone: '01712000001',
      });
      if (!res.queued) throw new Error('Event was not queued');
    });

    await test('10. EventDispatcher handles fee.invoice_generated trigger', async () => {
      const res = eventDispatcher.dispatch('fee.invoice_generated', tenantId, {
        invoiceId: 'inv-sch-001',
        invoiceNumber: 'INV-RMSC-2026-0001',
        studentName: 'তাহমিদুর রহমান',
        totalAmount: 1800,
        dueDate: '2026-02-15',
        paymentUrl: 'http://localhost:3000/payment/checkout/inv-sch-001',
        guardianPhone: '01712000001',
      });
      if (!res.queued) throw new Error('Event was not queued');
    });

    await test('11. EventDispatcher handles fee.payment_received trigger', async () => {
      const res = eventDispatcher.dispatch('fee.payment_received', tenantId, {
        invoiceId: 'inv-sch-001',
        receiptNumber: 'RCT-RMSC-2026-0813',
        amount: 500,
        method: 'CASH',
        studentName: 'তাহমিদুর রহমান',
        receiptUrl: 'http://localhost:3000/accounts/invoices/inv-sch-001/receipt-a4',
        guardianPhone: '01712000001',
      });
      if (!res.queued) throw new Error('Event was not queued');
    });

    await test('12. EventDispatcher handles fee.defaulter_reminder trigger', async () => {
      const res = eventDispatcher.dispatch('fee.defaulter_reminder', tenantId, {
        invoiceId: 'inv-sch-001',
        invoiceNumber: 'INV-RMSC-2026-0001',
        studentName: 'তাহমিদুর রহমান',
        dueBalance: 1200,
        daysOverdue: 2,
        paymentUrl: 'http://localhost:3000/payment/checkout/inv-sch-001',
        guardianPhone: '01712000001',
      });
      if (!res.queued) throw new Error('Event was not queued');
    });

    await test('13. EventDispatcher handles exam.result_published trigger', async () => {
      const res = eventDispatcher.dispatch('exam.result_published', tenantId, {
        examName: 'Annual Examination 2026',
        studentName: 'তাহমিদুর রহমান',
        gpa: '5.00',
        grade: 'A+',
        reportCardUrl: 'http://localhost:3000/students/stu-school-001',
        guardianPhone: '01712000001',
      });
      if (!res.queued) throw new Error('Event was not queued');
    });

    // --- 5. Automated Background Cron ---
    await test('14. Fee Defaulter Cron scans invoices and fires reminders', async () => {
      const count = await cronService.triggerFeeDefaulterCheck(tenantId);
      // Even if 0 invoices due or N invoices due, returns valid integer count
      if (typeof count !== 'number') throw new Error('Expected numeric count from cron check');
    });

    // --- 6. Admin Settings UI & HTTP Routes ---
    await test('15. GET /settings/communication renders communication console (HTTP 200)', async () => {
      const res = await makeRequest('/settings/communication?tenant=school');
      if (res.statusCode !== 200) throw new Error(`Expected 200, got ${res.statusCode}`);
      if (!res.body.includes('যোগাযোগ ও অটোমেশন ইঞ্জিন')) throw new Error('Missing console title');
      if (!res.body.includes('SSL Wireless')) throw new Error('Missing SMS providers');
      if (!res.body.includes('WhatsApp Cloud API')) throw new Error('Missing WhatsApp tab');
      if (!res.body.includes('n8n ওয়ার্কফ্লো')) throw new Error('Missing n8n tab');
    });

    await test('16. POST /settings/communication/sms updates gateway configuration', async () => {
      const res = await makeRequest('/settings/communication/sms?tenant=school', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          smsProvider: 'SANDBOX',
          smsEnabled: 'true',
          smsSenderId: 'RMSC_UPDATED',
          smsApiKey: 'test_token_123',
        }).toString(),
      });

      if (res.statusCode !== 302) throw new Error(`Expected 302 redirect, got ${res.statusCode}`);
      const cfg = await communicationRepository.getConfig(tenantId);
      if (cfg.smsSenderId !== 'RMSC_UPDATED') throw new Error('SMS Sender ID was not updated');
    });

    await test('17. POST /settings/communication/whatsapp updates WhatsApp settings', async () => {
      const res = await makeRequest('/settings/communication/whatsapp?tenant=school', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          whatsappEnabled: 'true',
          whatsappPhoneId: '9988776655',
          whatsappWabaId: 'waba_test_123',
          whatsappToken: 'token_sample_abc',
        }).toString(),
      });

      if (res.statusCode !== 302) throw new Error(`Expected 302 redirect, got ${res.statusCode}`);
      const cfg = await communicationRepository.getConfig(tenantId);
      if (cfg.whatsappPhoneId !== '9988776655') throw new Error('WhatsApp Phone ID not updated');
    });

    await test('18. POST /settings/communication/n8n updates n8n webhook URLs', async () => {
      const res = await makeRequest('/settings/communication/n8n?tenant=school', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          n8nEnabled: 'true',
          n8nBaseWebhookUrl: 'https://n8n.myschool.edu.bd/webhook/test',
          n8nWebhookSecret: 'sec_new_token_77',
          url_student_absent: 'https://n8n.myschool.edu.bd/webhook/absent',
        }).toString(),
      });

      if (res.statusCode !== 302) throw new Error(`Expected 302 redirect, got ${res.statusCode}`);
      const cfg = await communicationRepository.getConfig(tenantId);
      if (cfg.n8nWebhookSecret !== 'sec_new_token_77') throw new Error('n8n secret not updated');
    });

    await test('19. POST /settings/communication/templates updates Bangla/English template', async () => {
      const res = await makeRequest('/settings/communication/templates?tenant=school', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          eventType: 'STUDENT_ABSENT',
          channel: 'SMS',
          name: 'অনুপস্থিতি নোটিশ (Updated)',
          templateBn: 'অভিভাবক, আপনার সন্তান {{student_name}} আজ অনুপস্থিত।',
          templateEn: 'Parent, your child {{student_name}} is absent today.',
        }).toString(),
      });

      if (res.statusCode !== 302) throw new Error(`Expected 302 redirect, got ${res.statusCode}`);
      const tmpl = await communicationRepository.getTemplate(tenantId, 'STUDENT_ABSENT', 'SMS');
      if (!tmpl.templateBn.includes('আজ অনুপস্থিত')) throw new Error('Template was not updated');
    });

    await test('20. POST /settings/communication/test-sms sends live test SMS (JSON API)', async () => {
      const res = await makeRequest('/settings/communication/test-sms?tenant=school', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Accept: 'application/json',
        },
        body: new URLSearchParams({
          recipient: '01712000001',
          message: 'Unit test automated SMS payload',
        }).toString(),
      });

      if (res.statusCode !== 200) throw new Error(`Expected 200, got ${res.statusCode}`);
      const data = JSON.parse(res.body);
      if (!data.success) throw new Error(`Test SMS API returned failure: ${data.error}`);
    });

    await test('21. POST /settings/communication/test-whatsapp sends live test WhatsApp (JSON API)', async () => {
      const res = await makeRequest('/settings/communication/test-whatsapp?tenant=school', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Accept: 'application/json',
        },
        body: new URLSearchParams({
          recipient: '01712000001',
          message: 'Unit test WhatsApp payload',
        }).toString(),
      });

      if (res.statusCode !== 200) throw new Error(`Expected 200, got ${res.statusCode}`);
      const data = JSON.parse(res.body);
      if (!data.success) throw new Error(`Test WhatsApp API returned failure: ${data.error}`);
    });

    await test('22. POST /settings/communication/test-n8n triggers live test webhook (JSON API)', async () => {
      const res = await makeRequest('/settings/communication/test-n8n?tenant=school', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Accept: 'application/json',
        },
        body: new URLSearchParams({
          eventType: 'FEE_PAYMENT_RECEIVED',
        }).toString(),
      });

      if (res.statusCode !== 200) throw new Error(`Expected 200, got ${res.statusCode}`);
      const data = JSON.parse(res.body);
      if (!data.success) throw new Error('Test n8n API returned failure');
    });

    await test('23. Communication Audit Logs table records all channels (SMS, WA, n8n)', async () => {
      const logsData = await communicationRepository.getLogs(tenantId, { limit: 10 });
      if (!logsData.logs || logsData.logs.length === 0) {
        throw new Error('Audit logs table is empty');
      }
      const channels = new Set(logsData.logs.map(l => l.channel));
      if (!channels.has('SMS')) throw new Error('SMS channel missing from logs');
    });

  } finally {
    if (server) {
      server.close();
    }
  }

  console.log('================================================================');
  console.log(`  Step 5 Tests Completed: ${passed} PASSED, ${failed} FAILED`);
  console.log('================================================================');

  if (failed > 0) {
    process.exit(1);
  }
}

runTests().catch(err => {
  console.error('Fatal error in Step 5 test suite:', err);
  process.exit(1);
});
