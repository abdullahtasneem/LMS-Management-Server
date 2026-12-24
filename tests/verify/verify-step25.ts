/**
 * Verification Suite for Step 25:
 * Inspect & Fix All Syntax Errors, Unclosed Tags, Duplicate Declarations,
 * Broken Imports, and Empty Data Immunity across Super Admin Routes, Controllers, and Views.
 */

const http = require('http');
const fs = require('fs');
const path = require('path');
const ejs = require('ejs');

let passedTests = 0;
let failedTests = 0;

function assert(condition, testName) {
  if (condition) {
    passedTests++;
    console.log(`  [PASS] ${testName}`);
  } else {
    failedTests++;
    console.error(`  [FAIL] ${testName}`);
  }
}

function makeRequest(options, postData = null) {
  return new Promise((resolve, reject) => {
    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => { data += chunk; });
      res.on('end', () => {
        resolve({
          status: res.statusCode,
          headers: res.headers,
          body: data,
          json: () => {
            try {
              return JSON.parse(data);
            } catch (e) {
              return null;
            }
          },
        });
      });
    });

    req.on('error', (err) => reject(err));
    if (postData) {
      req.write(postData);
    }
    req.end();
  });
}

async function runStep25Verification() {
  console.log('================================================================');
  console.log('  Running Step 25 Verification: Super Admin Syntax & Views Audit');
  console.log('================================================================\n');

  try {
    // Phase 1: Module & Alias Imports Check
    console.log('--- Phase 1: Route & Controller Module Imports & Aliases ---');
    const superAdminRoutes = require('./src/routes/superadmin.routes');
    const superAdminRoutesAlias = require('./src/routes/superAdminRoutes');
    assert(typeof superAdminRoutes === 'function', 'src/routes/superadmin.routes exports Express Router');
    assert(superAdminRoutesAlias === superAdminRoutes, 'src/routes/superAdminRoutes re-exports canonical router');

    const superAdminController = require('./src/controllers/superadmin.controller');
    const superAdminControllerAlias = require('./src/controllers/superAdminController');
    assert(typeof superAdminController.index === 'function', 'superadmin.controller has index()');
    assert(typeof superAdminController.getRevenueStats === 'function', 'superadmin.controller has getRevenueStats()');
    assert(typeof superAdminController.getRevenueStatsJson === 'function', 'superadmin.controller has getRevenueStatsJson()');
    assert(typeof superAdminController.provisionTenant === 'function', 'superadmin.controller has provisionTenant()');
    assert(typeof superAdminController.updateTenantRental === 'function', 'superadmin.controller has updateTenantRental()');
    assert(typeof superAdminController.updateTenantPlan === 'function', 'superadmin.controller has updateTenantPlan()');
    assert(typeof superAdminController.updateTenantFeatures === 'function', 'superadmin.controller has updateTenantFeatures()');
    assert(typeof superAdminController.updateTenantStatus === 'function', 'superadmin.controller has updateTenantStatus()');
    assert(typeof superAdminController.impersonateTenant === 'function', 'superadmin.controller has impersonateTenant()');
    assert(superAdminControllerAlias === superAdminController, 'src/controllers/superAdminController re-exports canonical controller');

    // Phase 2: EJS Syntax & Template Compilation Check
    console.log('\n--- Phase 2: EJS Syntax Compilation ---');
    const viewFiles = [
      'src/views/layouts/superadmin.ejs',
      'src/views/superadmin/index.ejs',
      'src/views/superadmin/revenue.ejs',
      'src/views/super-admin/index.ejs',
      'src/views/super-admin/revenue.ejs',
    ];

    for (const f of viewFiles) {
      const fullPath = path.join(__dirname, f);
      assert(fs.existsSync(fullPath), `File exists: ${f}`);
      const content = fs.readFileSync(fullPath, 'utf8');
      let compiled = null;
      try {
        compiled = ejs.compile(content, { filename: fullPath });
      } catch (e) {
        compiled = null;
      }
      assert(compiled !== null, `EJS compiles without syntax error: ${f}`);
    }

    // Phase 3: Empty Data Immunity Check (Zero ReferenceError on empty data)
    console.log('\n--- Phase 3: Empty Template Data Immunity (Zero ReferenceError) ---');
    for (const f of viewFiles.filter(p => !p.includes('layout'))) {
      const fullPath = path.join(__dirname, f);
      const content = fs.readFileSync(fullPath, 'utf8');
      const fn = ejs.compile(content, { filename: fullPath });
      
      // Render with literally {}
      let emptyErr = null;
      let renderedEmpty = '';
      try {
        renderedEmpty = fn({});
      } catch (e) {
        emptyErr = e;
      }
      assert(emptyErr === null, `Renders cleanly with empty object {} without crashing: ${f}`);
      assert(renderedEmpty.length > 0, `Output produced for empty render: ${f}`);

      // Render with explicit empty values
      let explicitErr = null;
      let renderedExplicit = '';
      try {
        renderedExplicit = fn({
          tenants: [],
          stats: {},
          revenue: {},
          filters: {},
          instituteMetadata: {},
          currentUser: null,
        });
      } catch (e) {
        explicitErr = e;
      }
      assert(explicitErr === null, `Renders cleanly with explicit empty fields: ${f}`);
      assert(renderedExplicit.length > 0, `Output produced for explicit empty render: ${f}`);
    }

    // Phase 4: HTML Tag Balancing & Attribute Safety Check
    console.log('\n--- Phase 4: HTML Tag Balancing & Attribute Boundary Safety ---');
    function validateTags(filePath) {
      let content = fs.readFileSync(filePath, 'utf8');
      content = content.replace(/<%(?:=|-|#)?[\s\S]*?%>/g, '');
      content = content.replace(/<script[\s\S]*?<\/script>/gi, '');
      const selfClosing = new Set(['input', 'img', 'br', 'hr', 'meta', 'link', 'path', 'circle', 'line', 'polyline', 'rect']);
      const tagStack = [];
      const tagRegex = /<\/?([a-z0-9-]+)(?:[^>]*?)>/gi;
      let match;
      let balanced = true;

      while ((match = tagRegex.exec(content)) !== null) {
        const fullTag = match[0];
        const tagName = match[1].toLowerCase();
        if (selfClosing.has(tagName) || fullTag.endsWith('/>')) continue;

        if (fullTag.startsWith('</')) {
          if (tagStack.length === 0 || tagStack.pop() !== tagName) {
            balanced = false;
            break;
          }
        } else {
          tagStack.push(tagName);
        }
      }
      return balanced && tagStack.length === 0;
    }

    assert(validateTags(path.join(__dirname, 'src/views/superadmin/index.ejs')), 'HTML tags perfectly balanced in superadmin/index.ejs');
    assert(validateTags(path.join(__dirname, 'src/views/superadmin/revenue.ejs')), 'HTML tags perfectly balanced in superadmin/revenue.ejs');

    // Confirm no raw JSON interpolation unescaped inside inline attributes
    const indexContent = fs.readFileSync(path.join(__dirname, 'src/views/superadmin/index.ejs'), 'utf8');
    const hasUnsafeJsonAttribute = /@[a-z]+="[^"]*<%\s*=\s*JSON\.stringify/i.test(indexContent);
    assert(!hasUnsafeJsonAttribute, 'Zero unescaped JSON.stringify calls inside double-quoted inline event attributes');

    // Phase 5: Live Authentication & Page Route Verification
    console.log('\n--- Phase 5: Live HTTP Dashboard Routes & API Endpoints ---');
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
    assert(authCookie.length > 0, 'Auth cookie obtained');

    // GET /super-admin (HTML View)
    const saDashboardRes = await makeRequest({
      hostname: 'localhost',
      port: 3000,
      path: '/super-admin',
      method: 'GET',
      headers: {
        Cookie: authCookie,
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      },
    });
    assert(saDashboardRes.status === 200, 'GET /super-admin returns HTTP 200');
    assert((saDashboardRes.headers['content-type'] || '').includes('text/html'), 'GET /super-admin returns text/html');
    assert(saDashboardRes.body.includes('RizeX Multi-Tenant Platform Console'), 'Dashboard renders SaaS Console heading');
    assert(saDashboardRes.body.includes('superAdminConsole'), 'Dashboard initializes registered superAdminConsole Alpine component');
    assert(saDashboardRes.body.includes('provisionModal'), 'Dashboard provides Tenant Provisioning Modal');

    // GET /superadmin (Alias)
    const saAliasRes = await makeRequest({
      hostname: 'localhost',
      port: 3000,
      path: '/superadmin',
      method: 'GET',
      headers: {
        Cookie: authCookie,
        Accept: 'text/html,*/*',
      },
    });
    assert(saAliasRes.status === 200 || saAliasRes.status === 302, 'GET /superadmin returns HTTP 200/302');

    // GET /super-admin/revenue (HTML View)
    const saRevenueRes = await makeRequest({
      hostname: 'localhost',
      port: 3000,
      path: '/super-admin/revenue',
      method: 'GET',
      headers: {
        Cookie: authCookie,
        Accept: 'text/html,*/*',
      },
    });
    assert(saRevenueRes.status === 200, 'GET /super-admin/revenue returns HTTP 200');
    assert((saRevenueRes.headers['content-type'] || '').includes('text/html'), 'GET /super-admin/revenue returns text/html');
    assert(saRevenueRes.body.includes('প্ল্যাটফর্ম রেভিনিউ ও SaaS অ্যানালিটিক্স'), 'Revenue page renders Bangla heading');
    assert(saRevenueRes.body.includes('Standard School Pro'), 'Revenue page contains Standard School Pro');
    assert(saRevenueRes.body.includes('University Cloud Enterprise'), 'Revenue page contains University Cloud Enterprise');

    // GET /super-admin API (JSON Request)
    const saJsonRes = await makeRequest({
      hostname: 'localhost',
      port: 3000,
      path: '/super-admin',
      method: 'GET',
      headers: {
        Cookie: authCookie,
        Accept: 'application/json',
      },
    });
    assert(saJsonRes.status === 200, 'GET /super-admin with Accept: application/json returns HTTP 200');
    assert((saJsonRes.headers['content-type'] || '').includes('application/json'), 'Returns application/json');
    const saJsonData = saJsonRes.json();
    assert(saJsonData && saJsonData.success === true, 'JSON response has success: true');
    assert(Array.isArray(saJsonData.tenants), 'JSON response includes tenants array');
    assert(typeof saJsonData.revenue === 'object', 'JSON response includes revenue object');

    // GET /api/super-admin/revenue (Dedicated API)
    const saApiRevRes = await makeRequest({
      hostname: 'localhost',
      port: 3000,
      path: '/api/super-admin/revenue',
      method: 'GET',
      headers: { Cookie: authCookie },
    });
    assert(saApiRevRes.status === 200, 'GET /api/super-admin/revenue returns HTTP 200');
    assert((saApiRevRes.headers['content-type'] || '').includes('application/json'), 'Returns application/json');
    const saApiRevData = saApiRevRes.json();
    assert(saApiRevData && saApiRevData.success === true, 'API revenue response has success: true');

    console.log('\n================================================================');
    console.log(`  STEP 25 VERIFICATION RESULTS: ${passedTests} PASSED, ${failedTests} FAILED`);
    console.log('================================================================\n');

    if (failedTests > 0) {
      process.exit(1);
    }
  } catch (err) {
    console.error('Fatal error in Step 25 verification:', err);
    process.exit(1);
  }
}

runStep25Verification();
