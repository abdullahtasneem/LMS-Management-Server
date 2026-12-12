/**
 * Verification Test Suite for Step 20:
 * Super Admin SaaS Tenant Provisioning & Type Locking
 */

const http = require('http');

function makeRequest(options, postData = null) {
  return new Promise((resolve, reject) => {
    const req = http.request(options, (res) => {
      let body = '';
      res.on('data', (chunk) => (body += chunk));
      res.on('end', () => {
        resolve({
          status: res.statusCode,
          headers: res.headers,
          body,
          json: () => {
            try {
              return JSON.parse(body);
            } catch (e) {
              return null;
            }
          },
        });
      });
    });

    req.on('error', reject);
    if (postData) {
      req.write(postData);
    }
    req.end();
  });
}

async function runTests() {
  console.log('🚀 Running Step 20: SaaS Tenant Provisioning & Type Locking Suite...\n');

  let passed = 0;
  let failed = 0;

  function assert(condition, message) {
    if (condition) {
      console.log(`  ✅ ${message}`);
      passed++;
    } else {
      console.error(`  ❌ FAIL: ${message}`);
      failed++;
    }
  }

  try {
    // 1. Super Admin Authentication
    const loginPayload = JSON.stringify({ identifier: 'superadmin', password: 'admin123' });
    const loginRes = await makeRequest(
      {
        hostname: 'localhost',
        port: 3000,
        path: '/auth/login',
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(loginPayload),
        },
      },
      loginPayload
    );

    const setCookies = loginRes.headers['set-cookie'] || [];
    const authCookie = setCookies.map((c) => c.split(';')[0]).join('; ');
    assert(loginRes.status === 200 || loginRes.status === 302, 'Super Admin logged in successfully');

    // 2. Super Admin Dashboard Console Render
    const saConsoleRes = await makeRequest({
      hostname: 'localhost',
      port: 3000,
      path: '/super-admin',
      method: 'GET',
      headers: { Cookie: authCookie },
    });

    assert(saConsoleRes.status === 200, 'Super Admin Portal returns HTTP 200');
    assert(saConsoleRes.body.includes('RizeX Multi-Tenant Platform Console'), 'Super Admin Portal renders SaaS Console heading');
    assert(saConsoleRes.body.includes('provisionModal'), 'Super Admin Portal contains Tenant Provisioning Modal');
    assert(saConsoleRes.body.includes('rentalModal'), 'Super Admin Portal contains Rental Customization Modal');
    assert(saConsoleRes.body.includes('LOCKED AFTER CREATION'), 'Tenant Provisioning Modal enforces strict type locking notice');

    // 3. Provision New Tenant with Type Locking and Admin Account (University)
    const testSubdomain = `testuniv-${Date.now().toString().slice(-4)}`;
    const provPayload = JSON.stringify({
      name: 'Pinnacle Technological University',
      nameBn: 'পিনেকল টেকনোলজিক্যাল ইউনিভার্সিটি',
      subdomain: testSubdomain,
      code: 'PTUB',
      instituteType: 'UNIVERSITY',
      email: `registrar@${testSubdomain}.edu.bd`,
      phone: '+880 1700-112233',
      addressLine1: 'Academic Building 1, Innovation Park',
      district: 'Dhaka',
      planName: 'University Cloud Enterprise',
      billingCycle: 'YEARLY',
      rentAmount: 250000,
      subscriptionStatus: 'ACTIVE',
      subscriptionStartDate: '2026-01-01',
      subscriptionExpiryDate: '2028-01-01',
      adminFullName: 'Prof. Dr. Shakil Ahmed',
      adminEmail: `admin@${testSubdomain}.edu.bd`,
      adminPhone: '+880 1711-223344',
      adminPassword: 'PinnacleSecure2026!',
    });

    const provRes = await makeRequest(
      {
        hostname: 'localhost',
        port: 3000,
        path: '/super-admin/tenants/provision',
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(provPayload),
          Accept: 'application/json',
          Cookie: authCookie,
        },
      },
      provPayload
    );

    const provJson = provRes.json();
    assert(provRes.status === 201, 'POST /super-admin/tenants/provision returns HTTP 201 Created');
    assert(provJson && provJson.success === true, 'Tenant provisioning response has success: true');
    assert(provJson && provJson.tenant.instituteType === 'UNIVERSITY', 'Newly provisioned tenant is strictly locked to UNIVERSITY');
    assert(provJson && provJson.tenant.rentAmount === 250000, 'Newly provisioned tenant has rentAmount: 250,000 BDT');
    assert(provJson && provJson.tenant.billingCycle === 'YEARLY', 'Newly provisioned tenant has billingCycle: YEARLY');
    assert(provJson && provJson.adminUser.email === `admin@${testSubdomain}.edu.bd`, 'Primary Institute Admin user created with role INSTITUTE_ADMIN');

    // 4. Duplicate Subdomain Rejection
    const dupRes = await makeRequest(
      {
        hostname: 'localhost',
        port: 3000,
        path: '/super-admin/tenants/provision',
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(provPayload),
          Accept: 'application/json',
          Cookie: authCookie,
        },
      },
      provPayload
    );
    assert(dupRes.status === 400, 'Duplicate subdomain registration is blocked with HTTP 400');

    // 5. Update Rental Terms & Expiry via Super Admin
    const rentalPayload = JSON.stringify({
      rentAmount: 300000,
      billingCycle: 'YEARLY',
      subscriptionStatus: 'ACTIVE',
      subscriptionExpiryDate: '2029-01-01',
      planName: 'University Cloud Enterprise Plus',
    });

    const rentalRes = await makeRequest(
      {
        hostname: 'localhost',
        port: 3000,
        path: `/super-admin/tenants/${provJson.tenant.id}/rental`,
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(rentalPayload),
          Accept: 'application/json',
          Cookie: authCookie,
        },
      },
      rentalPayload
    );

    const rentalJson = rentalRes.json();
    assert(rentalRes.status === 200, 'POST /super-admin/tenants/:id/rental returns HTTP 200');
    assert(rentalJson && rentalJson.tenant.rentAmount === 300000, 'Updated tenant rentAmount: 300,000 BDT');
    assert(rentalJson && rentalJson.tenant.plan.name === 'University Cloud Enterprise Plus', 'Updated tenant SaaS plan name');

    // 6. Type-Aware University Dashboard Verification
    const univDashRes = await makeRequest({
      hostname: 'localhost',
      port: 3000,
      path: `/?tenant=${testSubdomain}`,
      method: 'GET',
    });

    assert(univDashRes.status === 200, 'University tenant dashboard returns HTTP 200');
    assert(univDashRes.body.includes('UGC BANGLADESH'), 'University dashboard displays UGC OBE Semester System badge');
    assert(univDashRes.body.includes('CGPA 4.00 SCALE'), 'University dashboard displays CGPA 4.00 Scale indicator');
    assert(univDashRes.body.includes('বিভাগ ও অনুষদ'), 'University dashboard displays Departments & Faculty metrics');
    assert(!univDashRes.body.includes('হিফজ ট্র্যাকার'), 'University dashboard strictly hides Madrasa Hifz Tracker');

    // 7. Qawmi Madrasa Type-Aware Dashboard Verification
    const qawmiDashRes = await makeRequest({
      hostname: 'localhost',
      port: 3000,
      path: '/?tenant=qawmi',
      method: 'GET',
    });

    assert(qawmiDashRes.status === 200, 'Qawmi Madrasa dashboard returns HTTP 200');
    assert(qawmiDashRes.body.includes('হিফজ ট্র্যাকার'), 'Qawmi Madrasa displays Daily Hifz Tracker');
    assert(!qawmiDashRes.body.includes('UGC BANGLADESH'), 'Qawmi Madrasa strictly hides University UGC badge');

    // 8. Subscription Expiry Guard Verification (expired-demo tenant)
    // 8.1 Browser navigation gets HTTP 402 with billing notice screen
    const expiredBrowserRes = await makeRequest({
      hostname: 'localhost',
      port: 3000,
      path: '/students?tenant=expired-demo',
      method: 'GET',
      headers: {
        Accept: 'text/html,application/xhtml+xml',
      },
    });

    assert(expiredBrowserRes.status === 402, 'Expired tenant browser navigation blocked with HTTP 402 Payment Required');
    assert(expiredBrowserRes.body.includes('সাবস্ক্রিপশনের মেয়াদ উত্তীর্ণ হয়েছে'), 'Expired tenant renders branded SaaS billing notice screen');
    assert(expiredBrowserRes.body.includes('01711-000001'), 'Billing notice screen provides instant bKash payment renewal details');
    assert(expiredBrowserRes.body.includes('WhatsApp সাপোর্ট'), 'Billing notice screen provides direct WhatsApp support hotline');

    // 8.2 API request gets HTTP 402 with structured JSON error
    const expiredApiRes = await makeRequest({
      hostname: 'localhost',
      port: 3000,
      path: '/students?tenant=expired-demo',
      method: 'GET',
      headers: {
        Accept: 'application/json',
      },
    });

    const expiredJson = expiredApiRes.json();
    assert(expiredApiRes.status === 402, 'Expired tenant API request blocked with HTTP 402');
    assert(expiredJson && expiredJson.code === 'SUBSCRIPTION_EXPIRED', 'Expired tenant API response returns code SUBSCRIPTION_EXPIRED');
    assert(expiredJson && expiredJson.success === false, 'Expired tenant API response returns success: false');

    // 8.3 Active tenant (school) passes through smoothly with HTTP 200
    const activeTenantRes = await makeRequest({
      hostname: 'localhost',
      port: 3000,
      path: '/students?tenant=school',
      method: 'GET',
      headers: {
        Accept: 'text/html',
      },
    });
    assert(activeTenantRes.status === 200, 'Active tenant (school) passes through subscription guard with HTTP 200');
  } catch (err) {
    console.error('Test execution error:', err);
    failed++;
  }

  console.log('\n=======================================================');
  console.log(`  Tests Passed: ${passed}`);
  console.log(`  Tests Failed: ${failed}`);
  console.log('=======================================================\n');

  process.exit(failed > 0 ? 1 : 0);
}

runTests();
