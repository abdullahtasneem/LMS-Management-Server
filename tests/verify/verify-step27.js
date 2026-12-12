/**
 * Step 27 Verification Suite:
 * Dual SaaS Billing Models (Fixed Monthly vs Per-Student Quota Pricing)
 * & Strict Student Capacity Quota Guard Enforcement
 */
const http = require('http');

const BASE_URL = 'http://localhost:3000';
let superAdminCookie = '';
let schoolAdminCookie = '';

function request(path, options = {}) {
  return new Promise((resolve, reject) => {
    const url = new URL(path, BASE_URL);
    const headers = { ...(options.headers || {}) };
    if (options.authCookie && !headers['Cookie'] && !headers['cookie']) {
      headers['Cookie'] = options.authCookie;
    }

    const reqOptions = {
      method: options.method || 'GET',
      headers,
    };

    const req = http.request(url, reqOptions, (res) => {
      let body = '';
      res.on('data', (chunk) => { body += chunk; });
      res.on('end', () => {
        let json = null;
        try {
          json = JSON.parse(body);
        } catch (e) {}
        resolve({
          status: res.statusCode,
          headers: res.headers,
          body,
          json,
        });
      });
    });

    req.on('error', reject);

    if (options.body) {
      req.write(typeof options.body === 'string' ? options.body : JSON.stringify(options.body));
    }
    req.end();
  });
}

async function runTests() {
  console.log('================================================================');
  console.log('  Running Step 27: Dual SaaS Pricing & Quota Guard Suite');
  console.log('================================================================\n');

  let passed = 0;
  let total = 0;

  function assert(condition, message) {
    total++;
    if (condition) {
      console.log(`  ✓ [PASS] ${message}`);
      passed++;
    } else {
      console.error(`  ✗ [FAIL] ${message}`);
    }
  }

  try {
    // 0. Super Admin Login
    console.log('--- Phase 0: Super Admin Authentication ---');
    const loginRes = await request('/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: { identifier: 'superadmin', password: 'admin123' },
    });
    const setCookies = loginRes.headers['set-cookie'] || [];
    superAdminCookie = setCookies.map((c) => c.split(';')[0]).join('; ');
    assert(loginRes.status === 200 || loginRes.status === 302, 'Super Admin logged in successfully');
    assert(superAdminCookie.length > 0, 'Super Admin session cookie obtained');

    // 1. Super Admin Dashboard Dual Billing & Quota UI Elements
    console.log('\n--- Phase 1: Super Admin UI & Dual Billing Calculator Elements ---');
    const dashboardHtmlRes = await request('/super-admin', {
      headers: { 'Accept': 'text/html' },
      authCookie: superAdminCookie,
    });
    assert(dashboardHtmlRes.status === 200, 'GET /super-admin returns HTTP 200');
    assert(dashboardHtmlRes.body.includes('billingModel'), 'HTML contains billingModel input toggle');
    assert(dashboardHtmlRes.body.includes('FIXED_MONTHLY'), 'HTML contains FIXED_MONTHLY option');
    assert(dashboardHtmlRes.body.includes('PER_STUDENT'), 'HTML contains PER_STUDENT option');
    assert(dashboardHtmlRes.body.includes('fixedMonthlyRate'), 'HTML contains fixedMonthlyRate field');
    assert(dashboardHtmlRes.body.includes('perStudentRate'), 'HTML contains perStudentRate field');
    assert(dashboardHtmlRes.body.includes('maxStudentsLimit'), 'HTML contains maxStudentsLimit field');
    assert(dashboardHtmlRes.body.includes('শিক্ষার্থী কোটা'), 'HTML contains Student Quota label/progress element');
    assert(dashboardHtmlRes.body.includes('provBillingModel'), 'Alpine state includes provBillingModel');
    assert(dashboardHtmlRes.body.includes('provFixedRate'), 'Alpine state includes provFixedRate');
    assert(dashboardHtmlRes.body.includes('provPerStudentRate'), 'Alpine state includes provPerStudentRate');

    // 2. Revenue Calculation Factoring in Fixed & Per-Student Models
    console.log('\n--- Phase 2: Dual Model Revenue Calculation ---');
    const revenueRes = await request('/api/super-admin/revenue', {
      headers: { 'Accept': 'application/json' },
      authCookie: superAdminCookie,
    });
    assert(revenueRes.status === 200, 'GET /api/super-admin/revenue returns HTTP 200');
    assert(revenueRes.json && revenueRes.json.success, 'Revenue response indicates success');
    assert(revenueRes.json.revenue.totalMRR >= 50000, `Total MRR >= 50,000 BDT (actual: ${revenueRes.json.revenue.totalMRR})`);

    const tenantListRes = await request('/api/super-admin/tenants', {
      headers: { 'Accept': 'application/json' },
      authCookie: superAdminCookie,
    });
    assert(tenantListRes.status === 200, 'GET /api/super-admin/tenants returns HTTP 200');
    const tenants = tenantListRes.json.tenants || [];
    const perStudentTenant = tenants.find(t => t.billingModel === 'PER_STUDENT');
    const fixedTenant = tenants.find(t => t.billingModel === 'FIXED_MONTHLY');
    assert(perStudentTenant !== undefined, `Found Per-Student billing tenant: ${perStudentTenant?.name} (${perStudentTenant?.subdomain})`);
    assert(fixedTenant !== undefined, `Found Fixed Monthly billing tenant: ${fixedTenant?.name} (${fixedTenant?.subdomain})`);
    assert(typeof perStudentTenant.activeStudentCount === 'number', 'Per-Student tenant has activeStudentCount enriched');
    assert(typeof fixedTenant.activeStudentCount === 'number', 'Fixed tenant has activeStudentCount enriched');

    // 3. Super Admin Provision New Tenant with Per-Student Quota Pricing
    console.log('\n--- Phase 3: Provision Tenant with Per-Student Quota Pricing ---');
    const testSubdomain = `quota-${Date.now().toString().slice(-4)}`;
    const provPayload = {
      name: `RizeX Quota Academy ${testSubdomain}`,
      nameBn: `রাইজএক্স কোটা একাডেমি`,
      subdomain: testSubdomain,
      instituteType: 'SCHOOL',
      billingModel: 'PER_STUDENT',
      maxStudentsLimit: 10,
      perStudentRate: 30, // 10 * 30 = 300 BDT/month
      billingCycle: 'MONTHLY',
      adminFullName: 'Quota Principal',
      adminEmail: `admin@${testSubdomain}.rizexems.com`,
      adminPhone: '01711223344',
      adminPassword: 'Password@2026',
    };

    const provRes = await request('/super-admin/tenants/provision', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
      authCookie: superAdminCookie,
      body: provPayload,
    });

    assert(provRes.status === 201, `POST /super-admin/tenants/provision returns 201 (got ${provRes.status})`);
    assert(provRes.json && provRes.json.success, 'Provisioning succeeded');
    const createdTenant = provRes.json.tenant;
    assert(createdTenant.billingModel === 'PER_STUDENT', 'Created tenant billingModel is PER_STUDENT');
    assert(createdTenant.maxStudentsLimit === 10, 'Created tenant maxStudentsLimit is 10');
    assert(createdTenant.perStudentRate === 30, 'Created tenant perStudentRate is 30');
    assert(createdTenant.rentAmount === 300, `Auto-calculated total monthly bill is 300 BDT (got ${createdTenant.rentAmount})`);

    // 4. Update Rental Terms & Set Low Quota for Enforcement Testing
    console.log('\n--- Phase 4: Set Low Student Quota (Limit = 2) on College Tenant ---');
    // ten-college-002 currently has 2 students
    const updateRentalRes = await request('/super-admin/tenants/ten-college-002/rental', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
      authCookie: superAdminCookie,
      body: {
        billingModel: 'PER_STUDENT',
        maxStudentsLimit: 2, // Quota capped at 2 students
        perStudentRate: 50,
      },
    });

    assert(updateRentalRes.status === 200, 'POST /super-admin/tenants/:id/rental returns 200');
    assert(updateRentalRes.json && updateRentalRes.json.success, 'Rental terms updated successfully');
    assert(updateRentalRes.json.tenant.maxStudentsLimit === 2, 'College tenant maxStudentsLimit updated to 2');
    assert(updateRentalRes.json.tenant.billingModel === 'PER_STUDENT', 'College tenant billingModel updated to PER_STUDENT');
    assert(updateRentalRes.json.tenant.rentAmount === 100, `Calculated rent is 100 BDT (2 × 50)`);

    // 5. Authenticate as College Admin
    console.log('\n--- Phase 5: Authenticate as College Admin ---');
    const collegeLogin = await request('/auth/login?tenant=college', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: { identifier: 'admissions@rizexcollege.edu.bd', password: 'admin123' },
    });
    const collegeCookies = collegeLogin.headers['set-cookie'] || [];
    schoolAdminCookie = collegeCookies.map((c) => c.split(';')[0]).join('; ');
    assert(collegeLogin.status === 200 || collegeLogin.status === 302, 'College Admin logged in');

    // 6. Institute Admin Dashboard & Admission Form Quota Progress Display
    console.log('\n--- Phase 6: Institute Admin Dashboard Quota Progress Banner ---');
    const collegeDashRes = await request('/dashboard?tenant=college', {
      headers: { 'Accept': 'text/html' },
      authCookie: schoolAdminCookie,
    });
    assert(collegeDashRes.status === 200, 'GET /dashboard?tenant=college returns 200');
    assert(collegeDashRes.body.includes('Students Used') || collegeDashRes.body.includes('শিক্ষার্থী ব্যবহৃত'), 'Dashboard renders Students Used progress banner');
    assert(collegeDashRes.body.includes('2 / 2') || collegeDashRes.body.includes('২ / ২') || collegeDashRes.body.includes('কোটা পূর্ণ'), 'Dashboard displays full quota indicator');

    const admissionPageRes = await request('/students/admission?tenant=college', {
      headers: { 'Accept': 'text/html' },
      authCookie: schoolAdminCookie,
    });
    assert(admissionPageRes.status === 200, 'GET /students/admission returns 200');
    assert(admissionPageRes.body.includes('সর্বোচ্চ শিক্ষার্থী সীমা') || admissionPageRes.body.includes('কোটা পূর্ণ'), 'Admission page renders Quota banner/alert');

    // 7. Strict Student Creation Quota Guard Enforcement (AJAX API call)
    console.log('\n--- Phase 7: Strict Student Creation Quota Guard Enforcement (API HTTP 403) ---');
    const newStudentData = {
      fullName: 'Overflow Student Candidate',
      fullNameBn: 'অতিরিক্ত শিক্ষার্থী প্রার্থী',
      student_email: 'overflow.student@rizexcollege.edu.bd',
      guardian_email: 'overflow.guardian@gmail.com',
      gender: 'MALE',
      dateOfBirth: '2008-05-15',
      emergencyPhone: '01799887766',
      academicYearId: 'ay-2026',
      classId: 'cls-c-11',
      sectionId: 'sec-c-a',
      stream: 'SCIENCE',
    };

    const quotaBlockedApiRes = await request('/admin/students/create?tenant=college', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
      authCookie: schoolAdminCookie,
      body: newStudentData,
    });

    assert(quotaBlockedApiRes.status === 403, `POST /admin/students/create blocked with HTTP 403 (got ${quotaBlockedApiRes.status})`);
    assert(quotaBlockedApiRes.json && !quotaBlockedApiRes.json.success, 'Response indicates success: false');
    assert(quotaBlockedApiRes.json.code === 'STUDENT_QUOTA_EXCEEDED', 'Response code is STUDENT_QUOTA_EXCEEDED');
    assert(
      quotaBlockedApiRes.json.message.includes('সর্বোচ্চ শিক্ষার্থী সীমা (২ জন) পূর্ণ হয়ে গেছে'),
      'Alert message contains "সর্বোচ্চ শিক্ষার্থী সীমা (২ জন) পূর্ণ হয়ে গেছে"'
    );
    assert(
      quotaBlockedApiRes.json.message.includes('RizeX সাপোর্টের সাথে যোগাযোগ করে প্যাকেজ আপগ্রেড করুন'),
      'Alert message advises contacting RizeX support for package upgrade'
    );

    // 8. Strict Quota Guard on /students/admission route as well
    console.log('\n--- Phase 8: Strict Quota Guard on /students/admission Route ---');
    const quotaBlockedAdmissionRes = await request('/students/admission?tenant=college', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
      authCookie: schoolAdminCookie,
      body: newStudentData,
    });
    assert(quotaBlockedAdmissionRes.status === 403, `POST /students/admission also blocked with HTTP 403 (got ${quotaBlockedAdmissionRes.status})`);
    assert(quotaBlockedAdmissionRes.json.code === 'STUDENT_QUOTA_EXCEEDED', 'Returns code STUDENT_QUOTA_EXCEEDED');

    // 9. Standard HTML Form Submission Redirect with Flash Message
    console.log('\n--- Phase 9: Standard HTML Form Submission Redirect Guard ---');
    const formParams = new URLSearchParams(newStudentData).toString();
    const quotaBlockedFormRes = await request('/admin/students/create?tenant=college', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'Accept': 'text/html,application/xhtml+xml',
      },
      authCookie: schoolAdminCookie,
      body: formParams,
    });
    assert(quotaBlockedFormRes.status === 302, 'Form POST redirects with HTTP 302');
    assert(
      quotaBlockedFormRes.headers.location?.includes('/admin/students/admission'),
      'Redirects back to admission page with flash warning'
    );

    // 10. Upgrade Quota (Super Admin increases limit to 500) & Verify Successful Creation
    console.log('\n--- Phase 10: Upgrade Quota (Limit = 500) & Verify Student Creation Allowed ---');
    const quotaUpgradeRes = await request('/super-admin/tenants/ten-college-002/rental', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
      authCookie: superAdminCookie,
      body: {
        billingModel: 'FIXED_MONTHLY',
        maxStudentsLimit: 500, // Upgraded limit
        fixedMonthlyRate: 12000,
      },
    });
    assert(quotaUpgradeRes.status === 200, 'Upgraded tenant quota successfully');
    assert(quotaUpgradeRes.json.tenant.maxStudentsLimit === 500, 'Tenant limit is now 500');

    // Now attempt creating student again
    const allowedStudentRes = await request('/admin/students/create?tenant=college', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
      authCookie: schoolAdminCookie,
      body: {
        ...newStudentData,
        fullName: 'New Valid Admitted Student',
        student_email: `student.${Date.now()}@rizexcollege.edu.bd`,
      },
    });
    assert(allowedStudentRes.status === 201, `Student creation allowed after quota upgrade (HTTP 201, got ${allowedStudentRes.status})`);
    assert(allowedStudentRes.json && allowedStudentRes.json.success, 'Student created successfully');
    assert(allowedStudentRes.json.student.studentIdCode.includes('RIC-'), 'Generated studentIdCode contains tenant code');

    console.log(`\n========================================`);
    console.log(`Summary: ${passed} / ${total} Step 27 tests passed!`);
    console.log(`========================================`);

    if (passed === total) {
      process.exit(0);
    } else {
      process.exit(1);
    }
  } catch (err) {
    console.error('Test execution failed with error:', err);
    process.exit(1);
  }
}

runTests();
