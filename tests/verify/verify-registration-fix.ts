/**
 * Verification Test: Registration & Tenant Resolution Fix
 * Verifies that:
 * 1. 404 / Non-existent tenant page renders cleanly without 'tenant is not defined' crash.
 * 2. New Institute registration via POST /auth/register succeeds and creates tenant & admin user.
 * 3. Newly registered tenant is immediately resolvable by subdomain and code.
 * 4. Navigating to /admin?tenant=<subdomain> returns 200 OK without errors.
 * 5. Logging in with new admin credentials works and routes to the admin portal.
 */

process.env.NODE_ENV = 'test';
process.env.DB_DISABLED = 'true';

const http = require('http');
const app = require('./server');

const TEST_PORT = 3119;
let server;

function makeRequest(path, options = {}) {
  return new Promise((resolve, reject) => {
    const reqOptions = {
      hostname: '127.0.0.1',
      port: TEST_PORT,
      path: path,
      method: options.method || 'GET',
      headers: options.headers || {},
    };

    const req = http.request(reqOptions, (res) => {
      let data = '';
      res.on('data', (chunk) => { data += chunk; });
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
      req.write(options.body);
    }
    req.end();
  });
}

async function run() {
  await new Promise((resolve) => {
    server = app.listen(TEST_PORT, '127.0.0.1', resolve);
  });
  console.log('--- Starting Verification for Tenant Undefined & Registration Fix ---\n');
  let passCount = 0;
  let failCount = 0;

  function assert(condition, message) {
    if (condition) {
      console.log(`  [PASS] ${message}`);
      passCount++;
    } else {
      console.error(`  [FAIL] ${message}`);
      failCount++;
    }
  }

  try {
    // Test 1: Non-existent tenant should return 404 without crashing
    console.log('[Test 1] Testing non-existent tenant error handling...');
    const nonExistentRes = await makeRequest('/?tenant=random-non-existent-subdomain');
    assert(nonExistentRes.statusCode === 404, `Status code is 404 (received: ${nonExistentRes.statusCode})`);
    assert(!nonExistentRes.body.includes('tenant is not defined'), 'Response does NOT contain "tenant is not defined"');
    assert(nonExistentRes.body.includes('404') || nonExistentRes.body.includes('Institution Not Found') || nonExistentRes.body.includes('Not Found'), 'Renders 404 error page');

    // Test 2: GET /auth/register renders form
    console.log('\n[Test 2] Testing GET /auth/register form rendering...');
    const registerGetRes = await makeRequest('/auth/register');
    assert(registerGetRes.statusCode === 200, `GET /auth/register status is 200 (received: ${registerGetRes.statusCode})`);
    assert(registerGetRes.body.includes('নতুন প্রতিষ্ঠান অনবোর্ডিং রেজিস্ট্রেশন'), 'Form title renders correctly in Bangla');
    assert(registerGetRes.body.includes('name="instituteName"'), 'Contains instituteName input field');
    assert(registerGetRes.body.includes('name="subdomain"'), 'Contains subdomain input field');

    // Test 3: POST /auth/register onboarding a new school
    console.log('\n[Test 3] Testing POST /auth/register new institute onboarding...');
    const testSubdomain = `test-school-${Date.now().toString().slice(-4)}`;
    const postData = new URLSearchParams({
      instituteName: 'পরীক্ষামূলক মডেল স্কুল অ্যান্ড কলেজ',
      instituteType: 'KINDERGARTEN_HIGH_SCHOOL',
      subdomain: testSubdomain,
      adminFullName: 'প্রফেসর ড. পরীক্ষক আহমেদ',
      contactPhone: '01799887766',
      contactEmail: `admin@${testSubdomain}.edu.bd`,
      password: 'adminPassword123!',
    }).toString();

    const registerPostRes = await makeRequest('/auth/register', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'Content-Length': Buffer.byteLength(postData),
      },
      body: postData,
    });

    assert(registerPostRes.statusCode === 302, `POST /auth/register redirects with 302 (received: ${registerPostRes.statusCode})`);
    const redirectLocation = registerPostRes.headers.location || '';
    assert(
      redirectLocation.includes(testSubdomain),
      `Redirect target contains new subdomain: "${redirectLocation}"`
    );

    const cookies = registerPostRes.headers['set-cookie'] || [];
    const cookieHeader = cookies.map(c => c.split(';')[0]).join('; ');
    assert(cookieHeader.includes('rizex_token='), 'JWT authentication cookie is set for new admin user');

    // Test 4: Accessing newly created institute portal with the received session/cookie
    console.log('\n[Test 4] Accessing newly registered institute admin portal...');
    const portalRes = await makeRequest(`/admin?tenant=${testSubdomain}`, {
      headers: {
        Cookie: cookieHeader,
      },
    });

    assert(portalRes.statusCode === 200, `GET /admin?tenant=${testSubdomain} returns 200 OK (received: ${portalRes.statusCode})`);
    assert(!portalRes.body.includes('tenant is not defined'), 'Admin dashboard does NOT crash with "tenant is not defined"');
    assert(
      portalRes.body.includes('পরীক্ষামূলক মডেল স্কুল') || portalRes.body.includes(testSubdomain.toUpperCase().slice(0, 4)),
      'Admin portal contains newly registered institute name / code'
    );

    // Test 5: Logging out and logging in with the newly created credentials
    console.log('\n[Test 5] Testing Login with newly created credentials...');
    const loginData = new URLSearchParams({
      identifier: `admin@${testSubdomain}.edu.bd`,
      password: 'adminPassword123!',
    }).toString();

    const loginRes = await makeRequest(`/auth/login?tenant=${testSubdomain}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'Content-Length': Buffer.byteLength(loginData),
      },
      body: loginData,
    });

    assert(loginRes.statusCode === 302, `Login redirects with 302 (received: ${loginRes.statusCode})`);
    const loginRedirect = loginRes.headers.location || '';
    assert(
      loginRedirect.includes('/admin'),
      `Login redirects to /admin portal (received: "${loginRedirect}")`
    );

    console.log('\n=============================================');
    console.log(`Results: ${passCount} Passed, ${failCount} Failed`);
    console.log('=============================================');
    if (server) server.close();
    process.exit(failCount === 0 ? 0 : 1);
  } catch (err) {
    console.error('Test execution failed:', err);
    if (server) server.close();
    process.exit(1);
  }
}

run();
