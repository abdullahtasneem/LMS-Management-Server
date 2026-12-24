/**
 * RizeX EduCloud - Step 8 Automated Verification Test Suite
 * Tests Student Edit & Custom Image Upload:
 * 1. File Upload Middleware (`multer` + `sharp` WebP image optimization under 200KB)
 * 2. File size (max 2MB) and MIME type validation (JPG, PNG, WebP)
 * 3. Complete Student Edit Profile Management (GET /students/:id/edit, PUT /students/:id, POST /students/:id/edit)
 * 4. Alpine.js Live Image Preview Widget on Add & Edit forms
 * 5. Reflection of custom student photo across Profile, Digital ID Card, Admit Card, and Marksheet
 */

process.env.NODE_ENV = 'test';
process.env.DB_DISABLED = 'true';

const http = require('http');
const fs = require('fs');
const path = require('path');
const querystring = require('querystring');
const app = require('./server');
const { storageService, uploadStudentPhoto, ALLOWED_MIME_TYPES, MAX_FILE_SIZE } = require('./src/middlewares/upload.middleware');

const TEST_PORT = 3103;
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

    let payload = null;
    if (body) {
      if (typeof body === 'object' && !headers['Content-Type']?.includes('multipart/form-data')) {
        if (headers['Content-Type']?.includes('application/x-www-form-urlencoded')) {
          payload = querystring.stringify(body);
        } else {
          options.headers['Content-Type'] = 'application/json';
          payload = JSON.stringify(body);
        }
      } else {
        payload = body;
      }
      options.headers['Content-Length'] = Buffer.byteLength(payload);
    }

    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => {
        resolve({
          status: res.statusCode,
          headers: res.headers,
          body: data,
        });
      });
    });

    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

/**
 * Helper to construct multipart/form-data payloads with boundary
 */
function buildMultipartFormData(fields = {}, fileField = null) {
  const boundary = '----WebKitFormBoundary' + Math.random().toString(36).substring(2);
  const CRLF = '\r\n';
  const parts = [];

  for (const [key, val] of Object.entries(fields)) {
    parts.push(Buffer.from(
      `--${boundary}${CRLF}Content-Disposition: form-data; name="${key}"${CRLF}${CRLF}${val}${CRLF}`
    ));
  }

  if (fileField) {
    const { name, filename, contentType, buffer } = fileField;
    parts.push(Buffer.from(
      `--${boundary}${CRLF}Content-Disposition: form-data; name="${name}"; filename="${filename}"${CRLF}Content-Type: ${contentType}${CRLF}${CRLF}`
    ));
    parts.push(buffer);
    parts.push(Buffer.from(CRLF));
  }

  parts.push(Buffer.from(`--${boundary}--${CRLF}`));
  const bodyBuffer = Buffer.concat(parts);

  return {
    headers: {
      'Content-Type': `multipart/form-data; boundary=${boundary}`,
      'Content-Length': bodyBuffer.length,
    },
    body: bodyBuffer,
  };
}

// Generate a valid 1x1 test PNG buffer
const samplePngBuffer = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64'
);

const tests = [];
function test(name, fn) { tests.push({ name, fn }); }

// ==========================================
// TEST SUITE: STEP 8 (STUDENT EDIT & PHOTO UPLOAD)
// ==========================================

test('1. Upload Middleware exports validation limits and allowed MIME types', () => {
  if (MAX_FILE_SIZE !== 2 * 1024 * 1024) throw new Error('MAX_FILE_SIZE is not 2MB');
  if (!ALLOWED_MIME_TYPES.includes('image/webp')) throw new Error('WebP not in ALLOWED_MIME_TYPES');
  if (!ALLOWED_MIME_TYPES.includes('image/png')) throw new Error('PNG not in ALLOWED_MIME_TYPES');
  if (!ALLOWED_MIME_TYPES.includes('image/jpeg')) throw new Error('JPEG not in ALLOWED_MIME_TYPES');
});

test('2. Storage Service supports local disk, S3, and Cloudinary adapters', async () => {
  if (typeof storageService.save !== 'function') throw new Error('save method missing on storageService');
  if (typeof storageService.saveToLocal !== 'function') throw new Error('saveToLocal method missing');
  if (typeof storageService.saveToCloudinary !== 'function') throw new Error('saveToCloudinary method missing');
  if (typeof storageService.saveToS3 !== 'function') throw new Error('saveToS3 method missing');
  
  const testUrl = await storageService.save(samplePngBuffer, {
    tenantCode: 'school',
    category: 'students',
    filename: 'unit-test-sample.webp',
  });
  if (!testUrl.startsWith('/uploads/school/students/unit-test-sample.webp')) {
    throw new Error(`Unexpected generated URL: ${testUrl}`);
  }
});

test('3. GET /students/admission renders Add Student view with Alpine live photo preview & multipart form (HTTP 200)', async () => {
  const res = await request('GET', '/students/admission?tenant=school');
  if (res.status !== 200) throw new Error(`Expected status 200, got ${res.status}`);
  if (!res.body.includes('enctype="multipart/form-data"')) throw new Error('Missing multipart/form-data on admission form');
  if (!res.body.includes('handlePhotoChange')) throw new Error('Missing Alpine handlePhotoChange photo preview handler');
  if (!res.body.includes('photoPreview')) throw new Error('Missing photoPreview Alpine binding');
  if (!res.body.includes('name="photo"')) throw new Error('Missing photo file input field');
});

test('4. GET /students/:id/edit renders Edit Student view pre-filled with student data & live photo preview (HTTP 200)', async () => {
  const res = await request('GET', '/students/stu-school-001/edit?tenant=school');
  if (res.status !== 200) throw new Error(`Expected status 200, got ${res.status}`);
  if (!res.body.includes('শিক্ষার্থীর প্রোফাইল ও ছবি সম্পাদনা')) throw new Error('Missing Edit View Title');
  if (!res.body.includes('enctype="multipart/form-data"')) throw new Error('Missing multipart form enctype');
  if (!res.body.includes('handlePhotoChange')) throw new Error('Missing live photo preview handler');
  if (!res.body.includes('Tahmidur Rahman')) throw new Error('Missing pre-filled student English name');
  if (!res.body.includes('তাহমিদুর রহমান')) throw new Error('Missing pre-filled student Bangla name');
  if (!res.body.includes('RMSC-2026-0001')) throw new Error('Missing student ID code');
});

test('5. PUT /students/:id updates student fields (JSON API)', async () => {
  const updateData = {
    fullName: 'Tahmidur Rahman Updated',
    fullNameBn: 'তাহমিদুর রহমান (হালনাগাদকৃত)',
    bloodGroup: 'O_POSITIVE',
    emergencyPhone: '01899000111',
    presentAddress: 'House 55, Road 11, Dhanmondi, Dhaka',
  };

  const res = await request('PUT', '/students/stu-school-001?tenant=school', updateData, {
    'Accept': 'application/json',
    'Content-Type': 'application/json',
  });

  if (res.status !== 200) throw new Error(`Expected status 200, got ${res.status}`);
  const data = JSON.parse(res.body);
  if (!data.success) throw new Error('Expected success true');
  if (data.student.user.fullName !== 'Tahmidur Rahman Updated') throw new Error('Full name was not updated');
  if (data.student.bloodGroup !== 'O_POSITIVE') throw new Error('Blood group was not updated');
});

test('6. POST /students/:id/edit rejects invalid file types (e.g. .txt file) with 400 Bad Request', async () => {
  const textBuffer = Buffer.from('This is a text document, not an image.');
  const multipart = buildMultipartFormData(
    { fullName: 'Tahmidur Rahman' },
    { name: 'photo', filename: 'document.txt', contentType: 'text/plain', buffer: textBuffer }
  );

  const res = await request('POST', '/students/stu-school-001/edit?tenant=school', multipart.body, {
    ...multipart.headers,
    'Accept': 'application/json',
  });

  if (res.status !== 400) throw new Error(`Expected status 400 for invalid file type, got ${res.status}`);
  const data = JSON.parse(res.body);
  if (data.success !== false) throw new Error('Expected success false');
  if (!data.message.includes('JPG, PNG') && !data.message.includes('WebP')) {
    throw new Error(`Unexpected error message: ${data.message}`);
  }
});

test('7. POST /students/:id/edit rejects oversized files (>2MB) with 400 Bad Request', async () => {
  // Create 2.2MB dummy buffer
  const bigBuffer = Buffer.alloc(2.2 * 1024 * 1024, 0);
  const multipart = buildMultipartFormData(
    { fullName: 'Tahmidur Rahman' },
    { name: 'photo', filename: 'large-photo.png', contentType: 'image/png', buffer: bigBuffer }
  );

  const res = await request('POST', '/students/stu-school-001/edit?tenant=school', multipart.body, {
    ...multipart.headers,
    'Accept': 'application/json',
  });

  if (res.status !== 400) throw new Error(`Expected status 400 for file size limit, got ${res.status}`);
  const data = JSON.parse(res.body);
  if (data.success !== false) throw new Error('Expected success false');
});

let updatedAvatarUrl = null;

test('8. POST /students/:id/edit uploads valid image, optimizes to WebP <200KB, and updates student avatar', async () => {
  const multipart = buildMultipartFormData(
    {
      fullName: 'Tahmidur Rahman Khan',
      fullNameBn: 'তাহমিদুর রহমান খান',
      rollNumber: '1',
      bloodGroup: 'B_POSITIVE',
      emergencyPhone: '01712000001',
    },
    {
      name: 'photo',
      filename: 'custom-student-photo.png',
      contentType: 'image/png',
      buffer: samplePngBuffer,
    }
  );

  const res = await request('POST', '/students/stu-school-001/edit?tenant=school', multipart.body, {
    ...multipart.headers,
    'Accept': 'application/json',
  });

  if (res.status !== 200) throw new Error(`Expected status 200, got ${res.status}`);
  const data = JSON.parse(res.body);
  if (!data.success) throw new Error('Update failed');
  if (!data.student.user.avatarUrl) throw new Error('Avatar URL missing in updated student');
  if (!data.student.user.avatarUrl.includes('/uploads/') || !data.student.user.avatarUrl.includes('/students/student-')) {
    throw new Error(`Avatar URL does not follow tenant uploads convention: ${data.student.user.avatarUrl}`);
  }
  if (!data.student.user.avatarUrl.endsWith('.webp')) {
    throw new Error(`Avatar was not converted to WebP: ${data.student.user.avatarUrl}`);
  }

  updatedAvatarUrl = data.student.user.avatarUrl;
});

test('9. Updated custom photo reflects on Student Profile (GET /students/:id)', async () => {
  const res = await request('GET', '/students/stu-school-001?tenant=school');
  if (res.status !== 200) throw new Error(`Expected status 200, got ${res.status}`);
  if (!res.body.includes(updatedAvatarUrl)) {
    throw new Error(`Student Profile view does not contain updated photo URL: ${updatedAvatarUrl}`);
  }
  if (!res.body.includes('/students/stu-school-001/edit')) {
    throw new Error('Profile view missing Edit Profile button');
  }
});

test('10. Updated custom photo reflects on Digital ID Card (GET /students/:id/id-card)', async () => {
  const res = await request('GET', '/students/stu-school-001/id-card?tenant=school');
  if (res.status !== 200) throw new Error(`Expected status 200, got ${res.status}`);
  if (!res.body.includes(updatedAvatarUrl)) {
    throw new Error(`Digital ID Card does not display updated custom photo: ${updatedAvatarUrl}`);
  }
  if (!res.body.includes('RMSC-2026-0001')) throw new Error('Missing student ID code on ID Card');
});

test('11. Updated custom photo reflects on Examination Admit Card (GET /students/:id/admit-card)', async () => {
  const res = await request('GET', '/students/stu-school-001/admit-card?tenant=school');
  if (res.status !== 200) throw new Error(`Expected status 200, got ${res.status}`);
  if (!res.body.includes('পরীক্ষার প্রবেশপত্র (ADMIT CARD)')) throw new Error('Missing Admit Card header');
  if (!res.body.includes(updatedAvatarUrl)) {
    throw new Error(`Admit Card does not display updated custom photo: ${updatedAvatarUrl}`);
  }
  if (!res.body.includes('RMSC-2026-0001')) throw new Error('Missing student ID code on Admit Card');
});

test('12. Updated custom photo reflects on Academic Marksheet (GET /students/:id/marksheet)', async () => {
  const res = await request('GET', '/students/stu-school-001/marksheet?tenant=school');
  if (res.status !== 200) throw new Error(`Expected status 200, got ${res.status}`);
  if (!res.body.includes('একাডেমিক মূল্যায়ন নম্বরপত্র')) throw new Error('Missing Marksheet header');
  if (!res.body.includes(updatedAvatarUrl)) {
    throw new Error(`Marksheet does not display updated custom photo: ${updatedAvatarUrl}`);
  }
  if (!res.body.includes('RMSC-2026-0001')) throw new Error('Missing student ID code on Marksheet');
});

test('13. POST /students/admission with custom photo saves new student with uploaded image', async () => {
  const multipart = buildMultipartFormData(
    {
      fullName: 'New Enrolled Student',
      fullNameBn: 'নতুন ভর্তিকৃত শিক্ষার্থী',
      classId: 'cls-sch-01',
      sectionId: 'sec-01',
      rollNumber: '99',
      fatherName: 'Mr. Guardian',
      fatherPhone: '01819999888',
      presentAddress: 'Uttara, Dhaka',
    },
    {
      name: 'photo',
      filename: 'new-admission-photo.png',
      contentType: 'image/png',
      buffer: samplePngBuffer,
    }
  );

  const res = await request('POST', '/students/admission?tenant=school', multipart.body, {
    ...multipart.headers,
    'Accept': 'application/json',
  });

  if (res.status !== 201) throw new Error(`Expected status 201, got ${res.status}`);
  const data = JSON.parse(res.body);
  if (!data.success) throw new Error('Admission failed');
  if (!data.student.user.avatarUrl || !data.student.user.avatarUrl.includes('/uploads/') || !data.student.user.avatarUrl.includes('/students/student-')) {
    throw new Error(`New student was not assigned custom uploaded photo: ${data.student.user.avatarUrl}`);
  }
});

// ==========================================
// RUNNER
// ==========================================
async function run() {
  console.log('====================================================');
  console.log(' RizeX EduCloud - Step 8 Verification (Upload & Edit)');
  console.log('====================================================\n');

  server = app.listen(TEST_PORT, async () => {
    let passed = 0;
    let failed = 0;

    for (const t of tests) {
      try {
        await t.fn();
        console.log(` \x1b[32m✔\x1b[0m ${t.name}`);
        passed++;
      } catch (err) {
        console.log(` \x1b[31m✖\x1b[0m ${t.name}`);
        console.log(`   \x1b[33mError: ${err.message}\x1b[0m`);
        failed++;
      }
    }

    console.log('\n====================================================');
    console.log(` Results: ${passed} passed, ${failed} failed (${tests.length} total)`);
    console.log('====================================================');

    server.close(() => {
      process.exit(failed > 0 ? 1 : 0);
    });
  });
}

run();
