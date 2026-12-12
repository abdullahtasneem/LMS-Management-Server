/**
 * Step 4 Verification Test Suite
 * Tests Accounts, Fee Collection, Invoicing, bKash/Nagad/SSLCommerz Payment Gateways,
 * Thermal & A4 Receipts, Expense Ledger, Balance Sheet, and Staff Payroll.
 */

const http = require('http');

process.env.NODE_ENV = 'test';
process.env.DB_DISABLED = 'true';
process.env.PORT = '3098';

const app = require('./server');

let server;

function makeRequest(path, options = {}) {
  return new Promise((resolve, reject) => {
    const defaultHeaders = {
      Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
    };

    const reqOptions = {
      hostname: '127.0.0.1',
      port: 3098,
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
  console.log('--- Starting Step 4 (Accounts, Fees & Payroll) Verification Tests ---');

  server = app.listen(3098);
  await new Promise(r => setTimeout(r, 600));

  let passed = 0;
  let failed = 0;

  async function test(name, fn) {
    try {
      await fn();
      console.log(`  ✓ [PASS] ${name}`);
      passed++;
    } catch (err) {
      console.error(`  ✗ [FAIL] ${name}:`, err.message);
      failed++;
    }
  }

  // 1. Fee Invoices Directory & Views
  await test('Invoices Directory List View (?tenant=school)', async () => {
    const res = await makeRequest('/accounts/invoices?tenant=school');
    if (res.statusCode !== 200 || !res.body.includes('INV-RMSC-2026-0001')) {
      throw new Error(`Invoices list failed to load: status ${res.statusCode}`);
    }
  });

  await test('Create Invoice Wizard View (?tenant=school)', async () => {
    const res = await makeRequest('/accounts/invoices/create?tenant=school');
    if (res.statusCode !== 200 || !res.body.includes('ইনভয়েস জেনারেশন পোর্টাল')) {
      throw new Error(`Create invoice view failed: status ${res.statusCode}`);
    }
  });

  // 2. Invoicing Operations (Bulk Class Generation & Single Invoice)
  let createdInvoiceId = null;
  await test('Bulk Class Monthly Invoices Generator (POST /accounts/invoices/bulk-generate)', async () => {
    const payload = {
      classId: 'c-05',
      month: 3,
      year: 2026,
    };

    const res = await makeRequest('/accounts/invoices/bulk-generate?tenant=school', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: payload,
    });

    if (res.statusCode !== 200) {
      throw new Error(`Bulk invoice failed with status ${res.statusCode}: ${res.body}`);
    }
    const data = JSON.parse(res.body);
    if (!data.success || data.count < 1) {
      throw new Error(`Unexpected bulk invoice response: ${JSON.stringify(data)}`);
    }
    createdInvoiceId = data.invoices[0].id;
    console.log(`      Generated ${data.count} class monthly invoices, sample ID: ${createdInvoiceId}`);
  });

  await test('Create Single Invoice with Line Items & Waiver (POST /accounts/invoices)', async () => {
    const payload = {
      studentIdCode: 'RMSC-2026-0001',
      studentName: 'Tahmidur Rahman',
      title: 'Lab & Science Practical Fee',
      month: 3,
      year: 2026,
      items: [
        { title: 'Computer Lab Fee', amount: 500 },
        { title: 'Physics Lab Fee', amount: 300 },
      ],
      waiverAmount: 100, // 100 BDT discount
    };

    const res = await makeRequest('/accounts/invoices?tenant=school', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: payload,
    });

    if (res.statusCode !== 201) {
      throw new Error(`Single invoice create failed with status ${res.statusCode}: ${res.body}`);
    }
    const data = JSON.parse(res.body);
    if (!data.invoice || data.invoice.totalAmount !== 700) {
      throw new Error(`Calculation error: expected total 700 (800 - 100), got ${data.invoice.totalAmount}`);
    }
    console.log(`      Created Invoice ${data.invoice.invoiceNumber}: Subtotal 800 - Waiver 100 = Total 700`);
  });

  // 3. Invoice Details & Cash Collection
  await test('Invoice Details View with breakdown (?tenant=school)', async () => {
    const res = await makeRequest(`/accounts/invoices/${createdInvoiceId}?tenant=school`);
    if (res.statusCode !== 200 || !res.body.includes('ফি বিবরণী')) {
      throw new Error(`Invoice details view failed: status ${res.statusCode}`);
    }
  });

  await test('Cash Payment at Counter (POST /accounts/invoices/:id/collect-cash)', async () => {
    const res = await makeRequest(`/accounts/invoices/${createdInvoiceId}/collect-cash?tenant=school`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: { amount: 500, notes: 'Cash paid at reception' },
    });

    if (res.statusCode !== 200) {
      throw new Error(`Cash payment failed with status ${res.statusCode}: ${res.body}`);
    }
    const data = JSON.parse(res.body);
    if (!data.success || !data.receiptNumber.startsWith('RCT-RMSC-')) {
      throw new Error(`Receipt number format error: ${JSON.stringify(data)}`);
    }
    console.log(`      Issued Cash Money Receipt: ${data.receiptNumber}, Amount: 500`);
  });

  // 4. Receipts (80mm POS Thermal & A4 Official Receipt with QR codes)
  await test('Generate 80mm POS Thermal Receipt with QR Code', async () => {
    const res = await makeRequest(`/accounts/invoices/${createdInvoiceId}/receipt-thermal?tenant=school`);
    if (res.statusCode !== 200 || !res.body.includes('MONEY RECEIPT') || !res.body.includes('data:image/svg+xml;base64,')) {
      throw new Error(`Thermal receipt failed to render or missing QR code Data URI`);
    }
  });

  await test('Generate Official A4 Money Receipt (Student & Office Copy) with QR Code', async () => {
    const res = await makeRequest(`/accounts/invoices/${createdInvoiceId}/receipt-a4?tenant=school`);
    if (res.statusCode !== 200 || !res.body.includes('STUDENT COPY') || !res.body.includes('OFFICE COPY') || !res.body.includes('data:image/svg+xml;base64,')) {
      throw new Error(`A4 money receipt failed to render or missing QR code Data URI`);
    }
  });

  // 5. Parent / Student Public Online Checkout
  await test('Public Online Checkout Portal View (/payment/checkout/:id)', async () => {
    const res = await makeRequest(`/payment/checkout/${createdInvoiceId}?tenant=school`);
    if (res.statusCode !== 200 || !res.body.includes('নিরাপদ অনলাইন ফি পরিশোধ') || !res.body.includes('bKash') || !res.body.includes('Nagad')) {
      throw new Error(`Public checkout view failed to render: status ${res.statusCode}`);
    }
  });

  // 6. Online Payment Gateways (bKash, Nagad, SSLCommerz)
  await test('bKash Tokenized Checkout Initiate & Execution Callback', async () => {
    // A. Initiate
    const initRes = await makeRequest('/api/v1/payment/bkash/initiate?tenant=school', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: { invoiceId: createdInvoiceId, payerPhone: '01712000001' },
    });

    if (initRes.statusCode !== 200) throw new Error(`bKash initiate failed: ${initRes.statusCode}`);
    const initData = JSON.parse(initRes.body);
    if (!initData.paymentID || !initData.redirectURL) throw new Error('bKash initiate did not return paymentID');

    // B. Callback Webhook execution
    const cbRes = await makeRequest('/api/v1/payment/bkash/callback?tenant=school', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: {
        paymentID: initData.paymentID,
        invoiceId: createdInvoiceId,
        trxID: 'BKH99482019',
        status: 'SUCCESS',
      },
    });

    if (cbRes.statusCode !== 302 && cbRes.statusCode !== 200) {
      throw new Error(`bKash callback execution failed with status ${cbRes.statusCode}`);
    }
    console.log(`      bKash payment verified successfully with TrxID: BKH99482019`);
  });

  await test('Nagad Checkout Initiate & Execution Callback', async () => {
    const initRes = await makeRequest('/api/v1/payment/nagad/initiate?tenant=school', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: { invoiceId: 'inv-sch-002', payerPhone: '01819000002' },
    });

    if (initRes.statusCode !== 200) throw new Error(`Nagad initiate failed: ${initRes.statusCode}`);
    const initData = JSON.parse(initRes.body);

    const cbRes = await makeRequest('/api/v1/payment/nagad/callback?tenant=school', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: {
        orderId: initData.orderId,
        invoiceId: 'inv-sch-002',
        trxID: 'NGD7739102',
        status: 'SUCCESS',
      },
    });

    if (cbRes.statusCode !== 302 && cbRes.statusCode !== 200) {
      throw new Error(`Nagad callback execution failed with status ${cbRes.statusCode}`);
    }
    console.log(`      Nagad payment verified successfully with TrxID: NGD7739102`);
  });

  await test('SSLCommerz Session Initiate & Callback', async () => {
    const initRes = await makeRequest('/api/v1/payment/sslcommerz/initiate?tenant=college', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: { invoiceId: 'inv-col-001', payerPhone: '01912000003' },
    });

    if (initRes.statusCode !== 200) throw new Error(`SSLCommerz initiate failed: ${initRes.statusCode}`);
    const initData = JSON.parse(initRes.body);

    const cbRes = await makeRequest('/api/v1/payment/sslcommerz/callback?tenant=college', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: {
        sessionkey: initData.sessionKey,
        invoiceId: 'inv-col-001',
        status: 'VALID',
      },
    });

    if (cbRes.statusCode !== 302 && cbRes.statusCode !== 200) {
      throw new Error(`SSLCommerz callback execution failed with status ${cbRes.statusCode}`);
    }
    console.log(`      SSLCommerz payment session validated successfully`);
  });

  // 7. Fee Structures & Waivers
  await test('Class Fee Structures View (?tenant=school)', async () => {
    const res = await makeRequest('/accounts/fees/structures?tenant=school');
    if (res.statusCode !== 200 || !res.body.includes('ফি স্ট্রাকচার ও স্কলারশিপ কনফিগারেশন')) {
      throw new Error(`Fee structures view failed to render`);
    }
  });

  await test('Save Class Fee Structure (POST /accounts/fees/structures)', async () => {
    const res = await makeRequest('/accounts/fees/structures?tenant=school', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: { feeHeadId: 'fh-02', classId: 'cls-sch-01', amount: 1600, lateFeeDaily: 15, gracePeriodDays: 10 },
    });

    if (res.statusCode !== 200) throw new Error(`Save fee structure failed: ${res.statusCode}`);
  });

  // 8. Expense Ledger & Balance Sheet
  await test('Daily Expense Ledger View (?tenant=school)', async () => {
    const res = await makeRequest('/accounts/expenses?tenant=school');
    if (res.statusCode !== 200 || !res.body.includes('দৈনিক আয়-ব্যয় খতিয়ান')) {
      throw new Error(`Expense ledger view failed to render`);
    }
  });

  await test('Record Expense Voucher (POST /accounts/expenses)', async () => {
    const res = await makeRequest('/accounts/expenses?tenant=school', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: {
        categoryId: 'ec-01',
        title: 'Monthly Internet Broadband Bill',
        amount: 3500,
        paymentMethod: 'BKASH',
        payeeName: 'Carnival Internet',
      },
    });

    if (res.statusCode !== 201) throw new Error(`Create voucher failed: ${res.statusCode}`);
    const data = JSON.parse(res.body);
    if (!data.voucher.voucherNumber.startsWith('VCH-RMSC-')) throw new Error('Voucher number format error');
    console.log(`      Recorded Expense Voucher: ${data.voucher.voucherNumber}, Amount: BDT 3500`);
  });

  await test('Institutional Balance Sheet Statement View (?tenant=school)', async () => {
    const res = await makeRequest('/accounts/balance-sheet?tenant=school');
    if (res.statusCode !== 200 || !res.body.includes('ব্যালেন্স শিট') || !res.body.includes('সর্বমোট আয়')) {
      throw new Error(`Balance sheet view failed to render`);
    }
  });

  // 9. Staff Payroll & Biometric Deduction Calculations
  await test('Staff Payroll List View (?tenant=school)', async () => {
    const res = await makeRequest('/accounts/payroll?tenant=school');
    if (res.statusCode !== 200 || !res.body.includes('কর্মকর্তা ও শিক্ষক বেতন ব্যবস্থাপনা')) {
      throw new Error(`Payroll view failed to render`);
    }
  });

  let generatedPayslipId = null;
  await test('Generate Monthly Payroll with Biometric Attendance Deductions', async () => {
    const res = await makeRequest('/accounts/payroll/generate?tenant=school', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: { month: 2, year: 2026 },
    });

    if (res.statusCode !== 200) throw new Error(`Generate payroll failed: ${res.statusCode}`);
    const data = JSON.parse(res.body);
    if (!data.success || data.count < 1) throw new Error('No payroll sheets generated');
    generatedPayslipId = data.sheets[0].id;
    console.log(`      Generated monthly salary sheets for ${data.count} staff members (Sample: ${data.sheets[0].payslipNumber}, Net: ${data.sheets[0].netPayable})`);
  });

  await test('Disburse Staff Salary (POST /accounts/payroll/:id/disburse)', async () => {
    const res = await makeRequest(`/accounts/payroll/${generatedPayslipId}/disburse?tenant=school`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: { paymentMethod: 'BANK_TRANSFER' },
    });

    if (res.statusCode !== 200) throw new Error(`Disburse salary failed: ${res.statusCode}`);
    const data = JSON.parse(res.body);
    if (data.sheet.status !== 'DISBURSED') throw new Error('Salary status not updated to DISBURSED');
  });

  await test('Printable Official Staff Salary Slip with QR Code', async () => {
    const res = await makeRequest(`/accounts/payroll/${generatedPayslipId}/payslip?tenant=school`);
    if (res.statusCode !== 200 || !res.body.includes('MONTHLY SALARY SLIP') || !res.body.includes('data:image/svg+xml;base64,')) {
      throw new Error(`Salary slip failed to render or missing QR code Data URI`);
    }
  });

  server.close();

  console.log(`\n========================================`);
  console.log(`Step 4 Verification Complete: ${passed} Passed, ${failed} Failed`);
  console.log(`========================================`);

  if (failed > 0) process.exit(1);
}

runTests().catch(err => {
  console.error('Test execution error:', err);
  if (server) server.close();
  process.exit(1);
});
