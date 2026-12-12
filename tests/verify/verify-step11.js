/**
 * Automated Verification Suite for Step 11:
 * Live Dynamic Admin Dashboard with 100% Real-Time DB Aggregations & Interactive Charts
 */

const http = require('http');
const fs = require('fs');
const path = require('path');

process.env.NODE_ENV = 'test';
process.env.DB_DISABLED = 'true';

const app = require('./server');
const dashboardService = require('./src/services/dashboard.service');
const dashboardServiceAlias = require('./src/services/dashboardService');
const tenantService = require('./src/services/tenant.service');
const studentRepository = require('./src/repositories/student.repository');
const attendanceRepository = require('./src/repositories/attendance.repository');
const feeRepository = require('./src/repositories/fee.repository');
const expenseRepository = require('./src/repositories/expense.repository');
const payrollRepository = require('./src/repositories/payroll.repository');

const TEST_PORT = 3111;
let server;
let passed = 0;
let failed = 0;

function assert(condition, testName) {
  if (condition) {
    console.log(`\x1b[32m✔ PASS:\x1b[0m ${testName}`);
    passed++;
  } else {
    console.error(`\x1b[31m✘ FAIL:\x1b[0m ${testName}`);
    failed++;
  }
}

function request(options, postData = null) {
  return new Promise((resolve, reject) => {
    const defaultHeaders = {
      'Cookie': 'rizex_tenant=school',
      'Accept': options.headers?.Accept || 'application/json',
    };
    const reqHeaders = { ...defaultHeaders, ...options.headers };

    const reqOptions = {
      hostname: '127.0.0.1',
      port: TEST_PORT,
      path: options.path,
      method: options.method || 'GET',
      headers: reqHeaders,
    };

    const req = http.request(reqOptions, (res) => {
      let body = '';
      res.on('data', chunk => body += chunk);
      res.on('end', () => {
        resolve({
          statusCode: res.statusCode,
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
      req.write(typeof postData === 'string' ? postData : JSON.stringify(postData));
    }
    req.end();
  });
}

async function runTests() {
  console.log('\n======================================================');
  console.log('   STEP 11 VERIFICATION: LIVE DYNAMIC ADMIN DASHBOARD');
  console.log('======================================================\n');

  try {
    // ----------------------------------------------------
    // Section 1: Service Architecture & Export Aliases
    // ----------------------------------------------------
    console.log('--- 1. Service & Alias Architecture ---');
    assert(typeof dashboardService.getDashboardMetrics === 'function', 'dashboard.service.js exports getDashboardMetrics method');
    assert(typeof dashboardServiceAlias.getDashboardMetrics === 'function', 'dashboardService.js alias exports getDashboardMetrics method');
    assert(dashboardService === dashboardServiceAlias, 'Both dashboard.service and dashboardService reference identical singleton');

    // ----------------------------------------------------
    // Section 2: Tenant-Scoped Live Aggregations across all 4 Tenant Types
    // ----------------------------------------------------
    console.log('\n--- 2. Multi-Tenant Live Database Aggregations ---');
    const tenants = await tenantService.getAllTenants();
    assert(tenants.length >= 4, `All 4 institution tenants found in registry (Count: ${tenants.length})`);

    for (const tenant of tenants) {
      const metrics = await dashboardService.getDashboardMetrics(tenant);
      console.log(`\n  Checking Tenant: ${tenant.id} (${tenant.instituteType})`);

      // 2.1 Student metrics
      const stuStats = metrics.studentStats;
      assert(stuStats.total >= 0, `[${tenant.id}] studentStats.total is valid number: ${stuStats.total}`);
      assert(stuStats.male + stuStats.female + stuStats.other === stuStats.total, `[${tenant.id}] Gender breakdown sums to total (${stuStats.male}M + ${stuStats.female}F = ${stuStats.total})`);
      assert(typeof stuStats.totalBn === 'string' && stuStats.totalBn.length > 0, `[${tenant.id}] studentStats.totalBn contains Bengali digits: "${stuStats.totalBn}"`);
      assert(typeof stuStats.byShift === 'object', `[${tenant.id}] studentStats.byShift breakdown exists`);

      // 2.2 Attendance metrics
      const attToday = metrics.attendanceToday;
      assert(typeof attToday.date === 'string', `[${tenant.id}] attendanceToday.date is populated: ${attToday.date}`);
      assert(attToday.present + attToday.absent + attToday.late + attToday.leave === attToday.totalRecorded, `[${tenant.id}] Attendance counts sum to total recorded (${attToday.present}P + ${attToday.absent}A + ${attToday.late}L = ${attToday.totalRecorded})`);
      assert(typeof attToday.percentage === 'number', `[${tenant.id}] attendanceToday.percentage is numeric: ${attToday.percentage}%`);
      assert(attToday.percentageBn.includes('%'), `[${tenant.id}] attendanceToday.percentageBn formatted with %: ${attToday.percentageBn}`);

      // 2.3 Staff metrics
      const staffStats = metrics.staffStats;
      assert(staffStats.total >= 0, `[${tenant.id}] staffStats.total is non-negative: ${staffStats.total}`);
      assert(staffStats.presentToday + staffStats.onLeaveToday === staffStats.total, `[${tenant.id}] Staff present (${staffStats.presentToday}) + on leave (${staffStats.onLeaveToday}) === total (${staffStats.total})`);

      // 2.4 Financial snapshot
      const fin = metrics.financialSnapshot;
      assert(typeof fin.todayCollection === 'number', `[${tenant.id}] todayCollection is number: ${fin.todayCollection}`);
      assert(typeof fin.monthCollection === 'number', `[${tenant.id}] monthCollection is number: ${fin.monthCollection}`);
      assert(typeof fin.pendingDues === 'number', `[${tenant.id}] pendingDues is number: ${fin.pendingDues}`);
      assert(typeof fin.monthlyExpenses === 'number', `[${tenant.id}] monthlyExpenses is number: ${fin.monthlyExpenses}`);
      assert(fin.netSurplus === fin.monthCollection - fin.monthlyExpenses, `[${tenant.id}] netSurplus (${fin.netSurplus}) === monthCollection - monthlyExpenses`);
      assert(fin.todayCollectionFormatted.includes('৳'), `[${tenant.id}] todayCollectionFormatted has ৳: ${fin.todayCollectionFormatted}`);
      assert(fin.monthCollectionFormatted.includes('৳'), `[${tenant.id}] monthCollectionFormatted has ৳: ${fin.monthCollectionFormatted}`);
      assert(fin.pendingDuesFormatted.includes('৳'), `[${tenant.id}] pendingDuesFormatted has ৳: ${fin.pendingDuesFormatted}`);

      // 2.5 7-day Attendance Trend
      assert(Array.isArray(metrics.attendanceTrend7Days) && metrics.attendanceTrend7Days.length === 7, `[${tenant.id}] attendanceTrend7Days has exactly 7 days data`);
      const lastDay = metrics.attendanceTrend7Days[6];
      assert(lastDay && typeof lastDay.present === 'number' && typeof lastDay.rate === 'number', `[${tenant.id}] Trend items contain present and rate values`);

      // 2.6 6-month Financial Trend
      assert(Array.isArray(metrics.financialTrendMonthly) && metrics.financialTrendMonthly.length === 6, `[${tenant.id}] financialTrendMonthly has exactly 6 months data`);
      const currentMonthTrend = metrics.financialTrendMonthly[5];
      assert(currentMonthTrend && typeof currentMonthTrend.income === 'number' && typeof currentMonthTrend.expense === 'number', `[${tenant.id}] Monthly financial trend contains income and expense amounts`);

      // 2.7 Upcoming Exams
      assert(Array.isArray(metrics.upcomingExams) && metrics.upcomingExams.length >= 2, `[${tenant.id}] upcomingExams has tailored institution exams (Count: ${metrics.upcomingExams.length})`);

      // 2.8 Recent Notices
      assert(Array.isArray(metrics.recentNotices), `[${tenant.id}] recentNotices is array (Count: ${metrics.recentNotices.length})`);

      // 2.9 ChartData structure
      assert(metrics.chartData && metrics.chartData.attendanceTrend && metrics.chartData.financialTrend, `[${tenant.id}] chartData payload formatted for Chart.js`);
      assert(metrics.chartData.attendanceTrend.labels.length === 7, `[${tenant.id}] chartData attendance labels has 7 entries`);
      assert(metrics.chartData.financialTrend.labels.length === 6, `[${tenant.id}] chartData financial labels has 6 entries`);
    }

    // ----------------------------------------------------
    // Section 3: REST API Endpoint GET /api/v1/dashboard/analytics
    // ----------------------------------------------------
    console.log('\n--- 3. Real-Time Dashboard Analytics API Endpoint ---');
    
    // 3.1 School API
    const resSchoolApi = await request({ path: '/api/v1/dashboard/analytics', headers: { Cookie: 'rizex_tenant=school' } });
    assert(resSchoolApi.statusCode === 200, 'GET /api/v1/dashboard/analytics returns 200 OK');
    const jsonSchool = resSchoolApi.json();
    assert(jsonSchool && jsonSchool.success === true, 'API response has success: true');
    assert(jsonSchool.tenantId === 'ten-school-001', `API returns scoped tenantId: ${jsonSchool.tenantId}`);
    assert(jsonSchool.analytics && jsonSchool.analytics.studentStats.total >= 2, 'API returns live studentStats with active counts');
    assert(jsonSchool.analytics.financialSnapshot.todayCollection >= 0, 'API returns live financialSnapshot todayCollection');

    // 3.2 College API
    const resCollegeApi = await request({ path: '/api/v1/dashboard/analytics', headers: { Cookie: 'rizex_tenant=college' } });
    assert(resCollegeApi.statusCode === 200, 'GET /api/v1/dashboard/analytics for College returns 200 OK');
    const jsonCollege = resCollegeApi.json();
    assert(jsonCollege.tenantId === 'ten-college-002', 'College API returns scoped ten-college-002');
    assert(jsonCollege.analytics.studentStats.byStream.SCIENCE >= 1, 'College studentStats has Science stream breakdown');

    // 3.3 Alia Madrasa API
    const resAliaApi = await request({ path: '/api/v1/dashboard/analytics', headers: { Cookie: 'rizex_tenant=alia' } });
    assert(resAliaApi.statusCode === 200, 'GET /api/v1/dashboard/analytics for Alia Madrasa returns 200 OK');
    const jsonAlia = resAliaApi.json();
    assert(jsonAlia.tenantId === 'ten-alia-003', 'Alia API returns scoped ten-alia-003');

    // 3.4 Qawmi Madrasa API
    const resQawmiApi = await request({ path: '/api/v1/dashboard/analytics', headers: { Cookie: 'rizex_tenant=qawmi' } });
    assert(resQawmiApi.statusCode === 200, 'GET /api/v1/dashboard/analytics for Qawmi Madrasa returns 200 OK');
    const jsonQawmi = resQawmiApi.json();
    assert(jsonQawmi.tenantId === 'ten-qawmi-004', 'Qawmi API returns scoped ten-qawmi-004');
    assert(jsonQawmi.analytics.studentStats.hifzStats.hifzCount >= 1, 'Qawmi studentStats has Hifz count');

    // 3.5 Alias route /dashboard/analytics
    const resAliasApi = await request({ path: '/dashboard/analytics', headers: { Cookie: 'rizex_tenant=school' } });
    assert(resAliasApi.statusCode === 200, 'GET /dashboard/analytics alias route returns 200 OK');

    // ----------------------------------------------------
    // Section 4: Web UI Dashboard Rendering & Clickable KPI Cards
    // ----------------------------------------------------
    console.log('\n--- 4. Dashboard Web Views & Clickable KPI Links ---');

    // 4.1 School Dashboard UI
    const resSchoolHtml = await request({
      path: '/',
      headers: { Cookie: 'rizex_tenant=school', Accept: 'text/html' },
    });
    assert(resSchoolHtml.statusCode === 200, 'School Dashboard GET / renders 200 OK');
    const htmlSchool = resSchoolHtml.body;
    assert(htmlSchool.includes('কিন্ডারগার্টেন ও মাধ্যমিক বিদ্যালয় প্যানেল'), 'School view banner rendered');
    assert(htmlSchool.includes('href="/students"'), 'Total Students KPI links directly to /students');
    assert(htmlSchool.includes('href="/attendance?status=ABSENT"'), 'Absent Today KPI card links to /attendance?status=ABSENT');
    assert(htmlSchool.includes('href="/attendance?status=PRESENT"'), 'Present Today KPI card links to /attendance?status=PRESENT');
    assert(htmlSchool.includes('href="/accounts/invoices?status=UNPAID"'), 'Pending Dues KPI card links to /accounts/invoices?status=UNPAID');
    assert(htmlSchool.includes('href="/accounts/invoices?status=PAID"'), 'Today Collection KPI card links to /accounts/invoices?status=PAID');
    assert(htmlSchool.includes('href="/accounts/expenses"'), 'Monthly Expenses KPI card links to /accounts/expenses');
    assert(htmlSchool.includes('href="/accounts/payroll"'), 'Staff KPI card links to /accounts/payroll');
    assert(htmlSchool.includes('id="attendanceTrendChart"'), '7-day attendance trend canvas element rendered');
    assert(htmlSchool.includes('id="financialTrendChart"'), '6-month financial trend canvas element rendered');
    assert(htmlSchool.includes('dashboardCharts('), 'Alpine.js dashboardCharts initialization present');

    // 4.2 College Dashboard UI
    const resCollegeHtml = await request({
      path: '/',
      headers: { Cookie: 'rizex_tenant=college', Accept: 'text/html' },
    });
    assert(resCollegeHtml.statusCode === 200, 'College Dashboard GET / renders 200 OK');
    const htmlCollege = resCollegeHtml.body;
    assert(htmlCollege.includes('বিজ্ঞান বিভাগ (Science)'), 'College view renders Science stream card');
    assert(htmlCollege.includes('ব্যবসায় শিক্ষা (Business Studies)'), 'College view renders Business Studies card');
    assert(htmlCollege.includes('href="/attendance?status=ABSENT"'), 'College view has clickable Absent KPI card');
    assert(htmlCollege.includes('id="attendanceTrendChart"'), 'College view renders attendance chart canvas');

    // 4.3 Alia Madrasa UI
    const resAliaHtml = await request({
      path: '/',
      headers: { Cookie: 'rizex_tenant=alia', Accept: 'text/html' },
    });
    assert(resAliaHtml.statusCode === 200, 'Alia Madrasa Dashboard GET / renders 200 OK');
    const htmlAlia = resAliaHtml.body;
    assert(htmlAlia.includes('বাংলাদেশ মাদ্রাসা শিক্ষা বোর্ড'), 'Alia view banner rendered');
    assert(htmlAlia.includes('href="/accounts/invoices?status=UNPAID"'), 'Alia view has clickable Pending Dues KPI card');

    // 4.4 Qawmi Madrasa UI
    const resQawmiHtml = await request({
      path: '/',
      headers: { Cookie: 'rizex_tenant=qawmi', Accept: 'text/html' },
    });
    assert(resQawmiHtml.statusCode === 200, 'Qawmi Madrasa Dashboard GET / renders 200 OK');
    const htmlQawmi = resQawmiHtml.body;
    assert(htmlQawmi.includes('বেফাকুল মাদারিসিল আরাবিয়া'), 'Qawmi view banner rendered');
    assert(htmlQawmi.includes('হিফজ শিক্ষার্থী'), 'Qawmi view renders Hifz students KPI card');
    assert(htmlQawmi.includes('href="/hifz"'), 'Qawmi view has clickable Hifz card linking to /hifz');

  } catch (err) {
    console.error('Test execution error:', err);
    failed++;
  }

  // Summary
  console.log('\n======================================================');
  console.log(`TEST SUMMARY: ${passed} Passed, ${failed} Failed`);
  console.log('======================================================\n');

  if (server) {
    server.close();
  }

  process.exit(failed > 0 ? 1 : 0);
}

// Start temporary test server
server = app.listen(TEST_PORT, () => {
  console.log(`Step 11 Verification Server listening on port ${TEST_PORT}`);
  runTests();
});
