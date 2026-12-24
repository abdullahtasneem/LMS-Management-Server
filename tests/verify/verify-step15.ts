/**
 * Step 15 Automated Verification Suite: Workable QR Codes & Public Verification System
 * Tests:
 * 1. QR Code Generator Service (qrService.js) with real qrcode library & crypto tokens
 * 2. Public Student ID Card Verification (/verify/student/:token)
 * 3. Public Exam Admit Card Verification (/verify/admit/:exam_id/:token)
 * 4. Public Money Receipt Verification (/verify/receipt/:receipt_no)
 * 5. Public Certificate / Testimonial Verification (/verify/certificate/:cert_no)
 * 6. Anti-Forgery & Fraud Protection for invalid / forged QR codes
 * 7. JSON API responses for third-party scanners / automated gates
 */

process.env.NODE_ENV = 'test';
process.env.DB_DISABLED = 'true';

const http = require('http');
const app = require('./server');
const { qrService, generateQRCodeDataURI } = require('./src/services/qrService');

const TEST_PORT = 3115;
let server;

function request(method, path, body = null, headers = {}) {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: '127.0.0.1',
      port: TEST_PORT,
      path,
      method,
      headers: {
        'Accept': 'text/html,application/xhtml+xml,application/json',
        ...headers,
      },
    };

    const req = http.request(options, (res) => {
      res.setEncoding('utf8');
      let data = '';
      res.on('data', chunk => { data += chunk; });
      res.on('end', () => {
        let json = null;
        try {
          json = JSON.parse(data);
        } catch (e) {}

        resolve({
          statusCode: res.statusCode,
          headers: res.headers,
          body: data,
          json,
        });
      });
    });

    req.on('error', reject);

    if (body) {
      req.write(typeof body === 'string' ? body : JSON.stringify(body));
    }
    req.end();
  });
}

async function runTests() {
  await new Promise(resolve => {
    server = app.listen(TEST_PORT, '127.0.0.1', resolve);
  });

  console.log('\n=============================================================');
  console.log('   RizeX EduCloud - Step 15 Workable QR Codes & Verification');
  console.log('=============================================================\n');

  let passed = 0;
  let failed = 0;

  function assert(condition, message) {
    if (condition) {
      console.log(`  [PASS] ${message}`);
      passed++;
    } else {
      console.error(`  [FAIL] ${message}`);
      failed++;
    }
  }

  try {
    // --- 1. QR Code Service Unit Tests ---
    console.log('--- 1. Testing QR Code Generator Service (qrService.js) ---');
    
    const mockStudent = { id: 'stu-school-001', studentIdCode: 'RMSC-2026-0001', fullName: 'Tahmidur Rahman' };
    const mockTenant = { id: 'ten-school-001', code: 'RMSC', subdomain: 'school' };

    const studentQR = await qrService.generateStudentIdCardQR(mockStudent, mockTenant);
    assert(studentQR.token && studentQR.token.startsWith('v1_'), 'Generates cryptographic token with "v1_" prefix');
    assert(studentQR.verifyUrl.includes('/verify/student/'), `Verification URL is structured: ${studentQR.verifyUrl}`);
    assert(studentQR.qrCodeDataURI.startsWith('data:image/png;base64,'), 'Generates high-contrast PNG Data URL QR code');
    assert(studentQR.qrCodeDataURI.length > 500, `QR Code payload is substantial (${studentQR.qrCodeDataURI.length} bytes)`);

    const legacyDataURI = generateQRCodeDataURI('http://localhost:3000/verify/student/test');
    assert(legacyDataURI.startsWith('data:image/'), 'Backward-compatible generateQRCodeDataURI produces valid image data URI');

    // Token Lookup Test
    const lookedUp = qrService.lookupToken('student', studentQR.token);
    assert(lookedUp && lookedUp.id === 'RMSC-2026-0001', 'Cryptographic token registry resolves student identifier');

    // --- 2. Public Student ID Card Verification ---
    console.log('\n--- 2. Testing Public Student ID Card Verification ---');
    
    // Test HTML View
    const studentVerifyRes = await request('GET', `/verify/student/${studentQR.token}`);
    assert(studentVerifyRes.statusCode === 200, `GET /verify/student/:token returns HTTP 200 (received: ${studentVerifyRes.statusCode})`);
    assert(studentVerifyRes.body.includes('যাচাইকৃত শিক্ষার্থী পরিচয়পত্র') || studentVerifyRes.body.includes('OFFICIAL VERIFIED'), 'Renders official "VERIFIED" badge');
    assert(studentVerifyRes.body.includes('তাহমিদুর রহমান') || studentVerifyRes.body.includes('Tahmidur Rahman'), 'Contains authentic student name');
    assert(studentVerifyRes.body.includes('RMSC-2026-0001'), 'Contains authentic Student ID Code');
    assert(studentVerifyRes.body.includes('সক্রিয় ও বৈধ শিক্ষার্থী') || studentVerifyRes.body.includes('ACTIVE'), 'Shows valid enrollment status');

    // Direct Lookup by Student ID Code
    const studentDirectRes = await request('GET', '/verify/student/RMSC-2026-0001');
    assert(studentDirectRes.statusCode === 200, 'Direct lookup by studentIdCode (/verify/student/RMSC-2026-0001) returns HTTP 200');

    // Test JSON API Response
    const studentJsonRes = await request('GET', `/verify/student/${studentQR.token}?format=json`, null, { Accept: 'application/json' });
    assert(studentJsonRes.statusCode === 200, 'JSON format request returns HTTP 200');
    assert(studentJsonRes.json && studentJsonRes.json.verified === true, 'JSON response has verified: true');
    assert(studentJsonRes.json && studentJsonRes.json.type === 'STUDENT_ID_CARD', 'JSON response identifies type: STUDENT_ID_CARD');
    assert(studentJsonRes.json?.student?.studentIdCode === 'RMSC-2026-0001', 'JSON payload contains student details');

    // --- 3. Public Exam Admit Card Verification ---
    console.log('\n--- 3. Testing Public Exam Admit Card Verification ---');
    
    const mockExam = { id: 'exam-annual-2026', title: 'বার্ষিক পরীক্ষা ২০২৬' };
    const admitQR = await qrService.generateAdmitCardQR(mockStudent, mockExam, mockTenant);
    assert(admitQR.verifyUrl.includes('/verify/admit/'), `Admit card QR encodes verification URL: ${admitQR.verifyUrl}`);

    const admitVerifyRes = await request('GET', `/verify/admit/exam-annual-2026/${admitQR.token}`);
    assert(admitVerifyRes.statusCode === 200, `GET /verify/admit/:exam_id/:token returns HTTP 200 (received: ${admitVerifyRes.statusCode})`);
    assert(admitVerifyRes.body.includes('প্রবেশপত্র সত্যতা যাচাই') || admitVerifyRes.body.includes('ADMIT CARD VERIFIED'), 'Renders Admit Card Verified header');
    assert(admitVerifyRes.body.includes('পরীক্ষায় অংশগ্রহণের জন্য অনুমোদিত') || admitVerifyRes.body.includes('EXAM ELIGIBLE'), 'Shows candidate exam eligibility status');
    assert(admitVerifyRes.body.includes('RMSC-2026-0001'), 'Displays candidate student ID code');

    // Direct Lookup by student ID code
    const admitDirectRes = await request('GET', '/verify/admit/exam-annual-2026/RMSC-2026-0001');
    assert(admitDirectRes.statusCode === 200, 'Direct lookup by candidate code (/verify/admit/exam/RMSC-2026-0001) returns HTTP 200');

    const admitJsonRes = await request('GET', `/verify/admit/exam-annual-2026/${admitQR.token}?format=json`);
    assert(admitJsonRes.json && admitJsonRes.json.verified === true && admitJsonRes.json.type === 'ADMIT_CARD', 'Admit Card JSON API returns verified: true');

    // --- 4. Public Money Receipt Verification ---
    console.log('\n--- 4. Testing Public Money Receipt Verification ---');
    
    const receiptVerifyRes = await request('GET', '/verify/receipt/RCT-RMSC-2026-0001');
    assert(receiptVerifyRes.statusCode === 200, `GET /verify/receipt/RCT-RMSC-2026-0001 returns HTTP 200 (received: ${receiptVerifyRes.statusCode})`);
    assert(receiptVerifyRes.body.includes('মানি রসিদ ও পেমেন্ট নিশ্চিতকরণ') || receiptVerifyRes.body.includes('PAID & VERIFIED'), 'Renders Paid & Verified header');
    assert(receiptVerifyRes.body.includes('RCT-RMSC-2026-0001'), 'Displays matching official Receipt Number');
    assert(receiptVerifyRes.body.includes('১,৮০০') || receiptVerifyRes.body.includes('1800') || receiptVerifyRes.body.includes('১,৫০০') || receiptVerifyRes.body.includes('1500'), 'Displays paid amount');
    assert(receiptVerifyRes.body.includes('সম্পূর্ণ পরিশোধিত') || receiptVerifyRes.body.includes('PAID IN FULL'), 'Displays official Paid in full status');

    const receiptJsonRes = await request('GET', '/verify/receipt/RCT-RMSC-2026-0001?format=json');
    assert(receiptJsonRes.json && receiptJsonRes.json.verified === true, 'Receipt JSON API returns verified: true');
    assert(receiptJsonRes.json?.receipt?.receiptNumber === 'RCT-RMSC-2026-0001', 'Receipt JSON payload contains receiptNumber');

    // --- 5. Public Certificate / Testimonial Verification ---
    console.log('\n--- 5. Testing Public Certificate & Testimonial Verification ---');
    
    const certSerial = 'TEST-RMSC-2026-0001';
    const certVerifyRes = await request('GET', `/verify/certificate/${certSerial}`);
    assert(certVerifyRes.statusCode === 200, `GET /verify/certificate/:cert_no returns HTTP 200 (received: ${certVerifyRes.statusCode})`);
    assert(certVerifyRes.body.includes('অফিসিয়াল প্রশংসাপত্র / সনদ যাচাই') || certVerifyRes.body.includes('AUTHENTIC CERTIFICATE'), 'Renders Authentic Certificate header');
    assert(certVerifyRes.body.includes(certSerial), 'Displays authentic Certificate Serial');
    assert(certVerifyRes.body.includes('GPA') || certVerifyRes.body.includes('৫.০০'), 'Displays verified GPA');
    assert(certVerifyRes.body.includes('উত্তম') || certVerifyRes.body.includes('Excellent'), 'Displays verified student conduct');

    // Backward-compatibility route /verify/testimonial/:id
    const testimonialAliasRes = await request('GET', `/verify/testimonial/${certSerial}`);
    assert(testimonialAliasRes.statusCode === 200, 'Alias route /verify/testimonial/:cert_no returns HTTP 200');

    // --- 6. Anti-Forgery & Tamper Protection for Fraudulent / Non-Existent Records ---
    console.log('\n--- 6. Testing Anti-Forgery & Tamper Warning for Invalid Records ---');
    
    const fakeStudentRes = await request('GET', '/verify/student/fake_forged_token_9999');
    assert(fakeStudentRes.statusCode === 404, `Forged student token returns HTTP 404 (received: ${fakeStudentRes.statusCode})`);
    assert(fakeStudentRes.body.includes('নথি যাচাইকরণ ব্যর্থ') || fakeStudentRes.body.includes('VERIFICATION FAILED'), 'Displays anti-forgery warning banner');
    assert(fakeStudentRes.body.includes('অননুমোদিত নথি') || fakeStudentRes.body.includes('Unverified'), 'Warns user of unverified document');

    const fakeReceiptRes = await request('GET', '/verify/receipt/FAKE-RCT-99999');
    assert(fakeReceiptRes.statusCode === 404, `Forged receipt number returns HTTP 404 (received: ${fakeReceiptRes.statusCode})`);

    const fakeJsonRes = await request('GET', '/verify/student/fake_token?format=json');
    assert(fakeJsonRes.statusCode === 404, 'Forged JSON API query returns HTTP 404');
    assert(fakeJsonRes.json && fakeJsonRes.json.verified === false, 'Forged JSON response has verified: false');

    // --- 7. Live Print View QR Code Rendering ---
    console.log('\n--- 7. Testing Live Print View QR Code Integration ---');
    
    // Test Student ID Card View with Cookie / Mock
    const idCardRes = await request('GET', '/students/stu-school-001/id-card?tenant=school');
    assert(idCardRes.statusCode === 200, 'GET /students/:id/id-card renders HTTP 200');
    assert(idCardRes.body.includes('data:image/'), 'ID Card view embeds genuine QR Code Data URL');
    assert(idCardRes.body.includes('/verify/student/'), 'ID Card QR encodes public /verify/student/ endpoint');

    // Test Testimonial View
    const testimonialRes = await request('GET', '/students/stu-school-001/testimonial?tenant=school');
    assert(testimonialRes.statusCode === 200, 'GET /students/:id/testimonial renders HTTP 200');
    assert(testimonialRes.body.includes('data:image/'), 'Testimonial view embeds genuine QR Code Data URL');

    // Test Money Receipt View
    const receiptViewRes = await request('GET', '/accounts/invoices/inv-sch-001/receipt-thermal?tenant=school');
    assert(receiptViewRes.statusCode === 200, 'GET /accounts/invoices/:id/receipt-thermal renders HTTP 200');
    assert(receiptViewRes.body.includes('data:image/'), 'Thermal POS receipt embeds genuine QR Code Data URL');

    console.log('\n=============================================================');
    console.log(`Results: ${passed} Passed, ${failed} Failed (${passed + failed} Total)`);
    console.log('=============================================================\n');

    server.close();
    process.exit(failed === 0 ? 0 : 1);
  } catch (err) {
    console.error('Test execution error:', err);
    if (server) server.close();
    process.exit(1);
  }
}

runTests();
