/**
 * Step 26 Verification Suite:
 * Global Tenant Search, Multi-Criteria Filtering & Super Admin Password Reset
 */
const http = require('http');

const BASE_URL = 'http://localhost:3000';
let authCookie = '';

function request(path, options = {}) {
  return new Promise((resolve, reject) => {
    const url = new URL(path, BASE_URL);
    const headers = { ...(options.headers || {}) };
    if (authCookie && !headers['Cookie'] && !headers['cookie']) {
      headers['Cookie'] = authCookie;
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
  console.log('=== Step 26 Verification Suite Starting ===\n');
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
    authCookie = setCookies.map((c) => c.split(';')[0]).join('; ');
    assert(loginRes.status === 200 || loginRes.status === 302, 'Super Admin logged in successfully');
    assert(authCookie.length > 0, 'Session/Auth cookie obtained');

    // 1. Browser HTML View Test
    console.log('\n--- Test 1: Super Admin Console HTML View ---');
    const htmlRes = await request('/super-admin', {
      headers: { 'Accept': 'text/html' },
    });
    assert(htmlRes.status === 200, 'GET /super-admin returns HTTP 200');
    assert(htmlRes.body.includes('name="q"'), 'HTML contains Search input name="q"');
    assert(htmlRes.body.includes('name="type"'), 'HTML contains Category Filter dropdown name="type"');
    assert(htmlRes.body.includes('name="status"'), 'HTML contains Status Filter dropdown name="status"');
    assert(htmlRes.body.includes('openResetPasswordModal'), 'HTML contains openResetPasswordModal trigger');
    assert(htmlRes.body.includes('resetPasswordModal'), 'HTML contains resetPasswordModal modal template');
    assert(htmlRes.body.includes('superadmin-tenants-json'), 'HTML contains safe JSON data island');
    assert(htmlRes.body.includes('superAdminConsole'), 'HTML initializes superAdminConsole component');

    // 2. Global Search by Institution Name
    console.log('\n--- Test 2: Search by Institution Name ---');
    const searchNameRes = await request('/super-admin?q=model', {
      headers: { 'Accept': 'application/json' },
    });
    assert(searchNameRes.status === 200, 'GET /super-admin?q=model returns 200');
    assert(searchNameRes.json && searchNameRes.json.success, 'Search response indicates success');
    assert(searchNameRes.json.tenants.length >= 1, `Found ${searchNameRes.json.tenants?.length} tenants for query "model"`);
    assert(searchNameRes.json.tenants[0].subdomain === 'school', 'First tenant matches school subdomain');

    // 3. Search by Subdomain
    console.log('\n--- Test 3: Search by Subdomain ---');
    const searchSubRes = await request('/super-admin?q=college', {
      headers: { 'Accept': 'application/json' },
    });
    assert(searchSubRes.status === 200, 'GET /super-admin?q=college returns 200');
    assert(searchSubRes.json.tenants.some(t => t.id === 'ten-college-002'), 'Found tenant ten-college-002');
    assert(searchSubRes.json.tenants.some(t => t.subdomain === 'college'), 'Matched tenant has subdomain "college"');

    // 4. Search by Institute Admin Email
    console.log('\n--- Test 4: Search by Institute Admin Email ---');
    const searchAdminEmailRes = await request('/super-admin?q=registrar@rizex.edu.bd', {
      headers: { 'Accept': 'application/json' },
    });
    assert(searchAdminEmailRes.status === 200, 'GET /super-admin?q=registrar@rizex.edu.bd returns 200');
    assert(searchAdminEmailRes.json.tenants.length === 1, 'Found University tenant by admin email');
    assert(searchAdminEmailRes.json.tenants[0].id === 'ten-university-005', 'Tenant matches ten-university-005');

    // 5. Search by Admin Phone
    console.log('\n--- Test 5: Search by Admin Phone ---');
    const searchPhoneRes = await request('/super-admin?q=01712000000', {
      headers: { 'Accept': 'application/json' },
    });
    assert(searchPhoneRes.status === 200, 'GET /super-admin?q=01712000000 returns 200');
    assert(searchPhoneRes.json.tenants.length >= 1, 'Found tenant by Institute Admin phone number');

    // 6. Filter by Institution Type
    console.log('\n--- Test 6: Filter by Type ---');
    const filterTypeRes = await request('/super-admin?type=ALIA_MADRASA', {
      headers: { 'Accept': 'application/json' },
    });
    assert(filterTypeRes.status === 200, 'GET /super-admin?type=ALIA_MADRASA returns 200');
    assert(filterTypeRes.json.tenants.length === 1, 'Found Alia Madrasa tenant');
    assert(filterTypeRes.json.tenants[0].instituteType === 'ALIA_MADRASA', 'Tenant instituteType is ALIA_MADRASA');

    // 7. Filter by Subscription Status
    console.log('\n--- Test 7: Filter by Status ---');
    const filterStatusRes = await request('/super-admin?status=EXPIRED', {
      headers: { 'Accept': 'application/json' },
    });
    assert(filterStatusRes.status === 200, 'GET /super-admin?status=EXPIRED returns 200');
    assert(filterStatusRes.json.tenants.length === 1, 'Found Expired tenant');
    assert(filterStatusRes.json.tenants[0].subscriptionStatus === 'EXPIRED', 'Tenant subscriptionStatus is EXPIRED');

    // 8. Server-Side Pagination
    console.log('\n--- Test 8: Server-Side Pagination ---');
    const page1Res = await request('/super-admin?page=1&limit=2', {
      headers: { 'Accept': 'application/json' },
    });
    assert(page1Res.status === 200, 'GET /super-admin?page=1&limit=2 returns 200');
    assert(page1Res.json.pagination.page === 1, 'Pagination page is 1');
    assert(page1Res.json.pagination.limit === 2, 'Pagination limit is 2');
    assert(page1Res.json.pagination.total >= 6, `Total tenants is ${page1Res.json.pagination.total} (>= 6)`);
    assert(page1Res.json.pagination.totalPages >= 3, `Total pages is ${page1Res.json.pagination.totalPages} (>= 3)`);
    assert(page1Res.json.tenants.length === 2, 'Page 1 returns exactly 2 tenants');

    const page2Res = await request('/super-admin?page=2&limit=2', {
      headers: { 'Accept': 'application/json' },
    });
    assert(page2Res.status === 200, 'GET /super-admin?page=2&limit=2 returns 200');
    assert(page2Res.json.pagination.page === 2, 'Pagination page is 2');
    assert(page2Res.json.tenants.length === 2, 'Page 2 returns exactly 2 tenants');
    assert(page1Res.json.tenants[0].id !== page2Res.json.tenants[0].id, 'Page 1 and Page 2 contain distinct tenants');

    // 9. Dedicated API Route /api/super-admin/tenants
    console.log('\n--- Test 9: Dedicated API Route /api/super-admin/tenants ---');
    const apiRes = await request('/api/super-admin/tenants?q=school');
    assert(apiRes.status === 200, 'GET /api/super-admin/tenants returns 200');
    assert(apiRes.json && apiRes.json.success, 'API response is success');
    assert(apiRes.json.tenants.length >= 1, 'API returns matched tenants');

    // 10. Super Admin Password Reset with Custom Password
    console.log('\n--- Test 10: Super Admin Password Reset (Custom Password) ---');
    const resetCustomRes = await request('/super-admin/tenants/ten-school-001/reset-password', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
      body: {
        password: 'SchoolAdmin@2026',
        autoGenerate: false,
      },
    });
    assert(resetCustomRes.status === 200, 'POST /super-admin/tenants/:id/reset-password returns 200');
    assert(resetCustomRes.json && resetCustomRes.json.success, 'Password reset indicates success');
    assert(resetCustomRes.json.newPassword === 'SchoolAdmin@2026', 'Response contains newPassword');
    assert(resetCustomRes.json.adminEmail === 'admin@school.rizexems.com', `Response contains admin email: ${resetCustomRes.json.adminEmail}`);

    // Verify end-to-end authentication with new password on running server
    const schoolLoginRes = await request('/auth/login?tenant=school', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
      body: {
        identifier: resetCustomRes.json.adminEmail || 'admin@school.rizexems.com',
        password: 'SchoolAdmin@2026',
      },
    });
    assert(schoolLoginRes.status === 200 || schoolLoginRes.status === 302, 'School Admin successfully authenticates with new password');

    // 11. Super Admin Password Reset with Auto-Generate
    console.log('\n--- Test 11: Super Admin Password Reset (Auto-Generate Strong Password) ---');
    const resetAutoRes = await request('/super-admin/tenants/ten-college-002/reset-password', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
      body: {
        autoGenerate: true,
      },
    });
    assert(resetAutoRes.status === 200, 'POST with autoGenerate: true returns 200');
    assert(resetAutoRes.json && resetAutoRes.json.success, 'Auto-generate reset indicates success');
    assert(resetAutoRes.json.newPassword.startsWith('RzX@'), 'Generated password starts with prefix RzX@');
    assert(resetAutoRes.json.newPassword.length >= 10, 'Generated password length >= 10 characters');

    // Verify end-to-end authentication with auto-generated password on running server
    const collegeLoginRes = await request('/auth/login?tenant=college', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
      body: {
        identifier: resetAutoRes.json.adminEmail || 'admin@college.rizexems.com',
        password: resetAutoRes.json.newPassword,
      },
    });
    assert(collegeLoginRes.status === 200 || collegeLoginRes.status === 302, 'College Admin successfully authenticates with auto-generated password');

    // 12. Password Reset Validation Error (< 6 chars)
    console.log('\n--- Test 12: Password Reset Validation Error ---');
    const resetShortRes = await request('/super-admin/tenants/ten-college-002/reset-password', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
      body: {
        password: '123',
        autoGenerate: false,
      },
    });
    assert(resetShortRes.status === 400, 'Password < 6 chars returns HTTP 400');
    assert(resetShortRes.json && !resetShortRes.json.success, 'Validation returns success: false');

    console.log(`\n========================================`);
    console.log(`Summary: ${passed} / ${total} tests passed!`);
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
