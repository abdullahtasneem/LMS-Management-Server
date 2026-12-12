/**
 * Step 2 Automated Verification Script
 * Tests all routes, admission conditional fields, ID card QR rendering,
 * class attendance, biometric hardware webhook punch, and Hifz tracker.
 */

const http = require('http');

process.env.NODE_ENV = 'test';
process.env.DB_DISABLED = 'true';
process.env.PORT = '3099';

const app = require('./server');

let server;

function makeRequest(path, options = {}) {
  return new Promise((resolve, reject) => {
    const defaultHeaders = {
      Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
    };

    const reqOptions = {
      hostname: '127.0.0.1',
      port: 3099,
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
  console.log('--- Starting Step 2 Verification Tests ---');

  server = app.listen(3099);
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

  // 1. Dashboards for 4 Tenants
  await test('School Dashboard (?tenant=school)', async () => {
    const res = await makeRequest('/?tenant=school');
    if (res.statusCode !== 200 || !res.body.includes('কিন্ডারগার্টেন ও মাধ্যমিক বিদ্যালয়')) {
      throw new Error(`Unexpected response: status ${res.statusCode}`);
    }
  });

  await test('College Dashboard (?tenant=college)', async () => {
    const res = await makeRequest('/?tenant=college');
    if (res.statusCode !== 200 || !res.body.includes('উচ্চ মাধ্যমিক')) {
      throw new Error(`Unexpected response: status ${res.statusCode}`);
    }
  });

  await test('Alia Madrasa Dashboard (?tenant=aliamadrasa)', async () => {
    const res = await makeRequest('/?tenant=aliamadrasa');
    if (res.statusCode !== 200 || !res.body.includes('মাদ্রাসা')) {
      throw new Error(`Unexpected response: status ${res.statusCode}`);
    }
  });

  await test('Qawmi Madrasa Dashboard (?tenant=qawmi)', async () => {
    const res = await makeRequest('/?tenant=qawmi');
    if (res.statusCode !== 200 || !res.body.includes('বেফাকুল মাদারিসিল আরাবিয়া')) {
      throw new Error(`Unexpected response: status ${res.statusCode}`);
    }
  });

  // 2. Student Directory & Admission Wizards
  await test('Student Directory list (?tenant=school)', async () => {
    const res = await makeRequest('/students?tenant=school');
    if (res.statusCode !== 200 || !res.body.includes('RMSC-2026-0001')) {
      throw new Error(`Student directory failed, status: ${res.statusCode}`);
    }
  });

  await test('Admission Wizard with School conditional fields (?tenant=school)', async () => {
    const res = await makeRequest('/students/admission?tenant=school');
    if (res.statusCode !== 200 || !res.body.includes('বিদ্যালয় বিশেষ তথ্য') || !res.body.includes('মাধ্যমিক ভার্সন')) {
      throw new Error(`School admission wizard failed conditional check`);
    }
  });

  await test('Admission Wizard with College conditional fields (?tenant=college)', async () => {
    const res = await makeRequest('/students/admission?tenant=college');
    if (res.statusCode !== 200 || !res.body.includes('৪র্থ ঐচ্ছিক বিষয়') || !res.body.includes('HSC Stream')) {
      throw new Error(`College admission wizard failed conditional check`);
    }
  });

  await test('Admission Wizard with Qawmi conditional fields (?tenant=qawmi)', async () => {
    const res = await makeRequest('/students/admission?tenant=qawmi');
    if (res.statusCode !== 200 || !res.body.includes('মারহালা / বিভাগ') || !res.body.includes('মুখস্থ পারা সংখ্যা')) {
      throw new Error(`Qawmi admission wizard failed conditional check`);
    }
  });

  // 3. Student Admission Submission & ID Generation
  let createdStudentId = null;
  await test('Submit New Admission (POST /students/admission JSON API)', async () => {
    const payload = {
      fullName: 'Tahmidur Rahman',
      fullNameBn: 'তাহমিদুর রহমান',
      dateOfBirth: '2012-08-15',
      gender: 'MALE',
      bloodGroup: 'A_POSITIVE',
      classId: 'cls-sch-01',
      stream: 'SCIENCE',
      fatherName: 'Mustafizur Rahman',
      fatherNameBn: 'মুস্তাফিজুর রহমান',
      fatherPhone: '01719998877',
      rfidCardNumber: 'RFID-RMSC-2026-TEST',
      biometricId: 'BIO-RMSC-901',
    };

    const res = await makeRequest('/students/admission?tenant=school', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: payload,
    });

    if (res.statusCode !== 201) {
      throw new Error(`Admission POST failed with status ${res.statusCode}: ${res.body}`);
    }

    const data = JSON.parse(res.body);
    if (!data.student || !data.student.studentIdCode.startsWith('RMSC-2026-')) {
      throw new Error(`ID pattern [TENANT_CODE]-[YEAR]-[ROLL] not matched: ${JSON.stringify(data)}`);
    }
    createdStudentId = data.student.id;
    console.log(`      Created Student ID Code: ${data.student.studentIdCode}`);
  });

  // 4. Digital ID Card & Testimonial Verification
  await test('Generate CR80 Digital ID Card with QR Code', async () => {
    const res = await makeRequest(`/students/stu-school-001/id-card?tenant=school`);
    if (res.statusCode !== 200 || !res.body.includes('STUDENT IDENTITY CARD') || !res.body.includes('data:image/svg+xml;base64,')) {
      throw new Error(`ID card rendering failed or missing QR code data URI`);
    }
  });

  await test('Generate Official Testimonial Certificate with QR Code', async () => {
    const res = await makeRequest(`/students/stu-school-001/testimonial?tenant=school`);
    if (res.statusCode !== 200 || !res.body.includes('প্রশংসাপত্র (TESTIMONIAL)') || !res.body.includes('data:image/svg+xml;base64,')) {
      throw new Error(`Testimonial rendering failed or missing QR code data URI`);
    }
  });

  await test('Public QR Code Verification Landing Page', async () => {
    const res = await makeRequest(`/verify/student/stu-school-001?tenant=school`);
    if (res.statusCode !== 200 || !res.body.includes('অফিসিয়ালি ভেরিফায়েড রেকর্ড')) {
      throw new Error(`Public verification failed`);
    }
  });

  // 5. Smart Attendance & Hardware Webhook Punches
  await test('Class Attendance Sheet UI (?tenant=school)', async () => {
    const res = await makeRequest('/attendance?tenant=school');
    if (res.statusCode !== 200 || !res.body.includes('দ্রুত নিয়ন্ত্রণ (Speed Toggle)')) {
      throw new Error(`Attendance sheet failed to render`);
    }
  });

  await test('Manual Attendance Submission (POST /attendance)', async () => {
    const payload = {
      classId: 'cls-sch-01',
      date: new Date().toISOString().split('T')[0],
      records: [
        { studentId: 'stu-school-001', status: 'PRESENT', remarks: 'Good' },
        { studentId: 'stu-school-002', status: 'LATE', remarks: 'Bus delay' },
      ],
    };

    const res = await makeRequest('/attendance?tenant=school', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: payload,
    });

    if (res.statusCode !== 200) {
      throw new Error(`Manual attendance save failed: ${res.statusCode} ${res.body}`);
    }
  });

  await test('Hardware Punch Webhook Endpoint (POST /api/v1/attendance/device-punch)', async () => {
    const punchPayload = [
      {
        deviceSn: 'ZK-FACE-GATE-01',
        userDeviceCode: 'RFID-RMSC-1001',
        punchTime: new Date().toISOString(),
        punchType: 'CHECK_IN',
        temperature: 36.5,
      },
      {
        deviceSn: 'ZK-FINGER-ROOM-02',
        userDeviceCode: 'BIO-RMSC-002',
        punchTime: new Date().toISOString(),
        punchType: 'CHECK_IN',
      },
    ];

    const res = await makeRequest('/api/v1/attendance/device-punch', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Tenant-Subdomain': 'school',
      },
      body: punchPayload,
    });

    if (res.statusCode !== 200) {
      throw new Error(`Device punch webhook failed with status ${res.statusCode}: ${res.body}`);
    }

    const json = JSON.parse(res.body);
    if (!json.success || json.totalReceived !== 2 || json.matchedCount < 1) {
      throw new Error(`Unexpected device punch response: ${JSON.stringify(json)}`);
    }
    console.log(`      Device punch webhook: ${json.matchedCount} punches matched students.`);
  });

  // 6. Qawmi Daily Hifz Tracker
  await test('Hifz Tracker Sheet UI (?tenant=qawmi)', async () => {
    const res = await makeRequest('/hifz?tenant=qawmi');
    if (res.statusCode !== 200 || !res.body.includes('ছবক (নতুন পড়া)') || !res.body.includes('মনজিল (রিভিশন)')) {
      throw new Error(`Hifz tracker sheet UI failed to render`);
    }
  });

  await test('Save Daily Hifz Logs (POST /hifz)', async () => {
    const hifzPayload = {
      classId: 'cls-qawmi-01',
      date: new Date().toISOString().split('T')[0],
      logs: [
        {
          studentId: 'stu-qawmi-001',
          sabaqPara: 20,
          sabaqPageNumber: 400,
          sabaqLinesCount: 16,
          sabaqRating: 'MUMTAZ',
          sabqiPara: 19,
          sabqiPagesCount: 10,
          sabqiRating: 'JAYYID_JIDDAN',
          manzilParaNumber: 9,
          manzilQuarter: 'Full Para',
          manzilRating: 'MUMTAZ',
          remarks: 'মাশাআল্লাহ চমৎকার তেলাওয়াত',
          isParentNotified: true,
        },
      ],
    };

    const res = await makeRequest('/hifz?tenant=qawmi', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: hifzPayload,
    });

    if (res.statusCode !== 200) {
      throw new Error(`Hifz log save failed with status ${res.statusCode}: ${res.body}`);
    }
  });

  await test('Student Hifz History & Progress (?tenant=qawmi)', async () => {
    const res = await makeRequest('/hifz/history/stu-qawmi-001?tenant=qawmi');
    if (res.statusCode !== 200 || !res.body.includes('হিফজ অগ্রগতি রেকর্ড') || !res.body.includes('মুমতাজ')) {
      throw new Error(`Student Hifz history failed to render`);
    }
  });

  server.close();

  console.log(`\n========================================`);
  console.log(`Verification Complete: ${passed} Passed, ${failed} Failed`);
  console.log(`========================================`);

  if (failed > 0) process.exit(1);
}

runTests().catch(err => {
  console.error('Test execution error:', err);
  if (server) server.close();
  process.exit(1);
});
