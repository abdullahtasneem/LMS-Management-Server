const assert = require('assert');
const fs = require('fs');
const path = require('path');

process.env.DB_DISABLED = 'true';
process.env.NODE_ENV = 'test';

const app = require('../../server');
const examRepository = require('../../src/repositories/exam.repository');
const payrollRepository = require('../../src/repositories/payroll.repository');
const customFieldService = require('../../src/services/customField.service');
const hrRepository = require('../../src/repositories/hr.repository');

async function run() {
  console.log('=== Batch A: Profile Hub & Non-SuperAdmin Switcher Guard ===');
  const sidebarNavPath = path.join(__dirname, '../../src/views/partials/sidebarNavItems.ejs');
  const sidebarNavSrc = fs.readFileSync(sidebarNavPath, 'utf8');
  assert(!sidebarNavSrc.includes('<% if (_isAdminStaff) { %>\n      <div class="px-3 py-2.5 rounded-lg bg-slate-50'), 'Tenant switcher must not be visible to _isAdminStaff');
  assert(sidebarNavSrc.includes("currentUser.role === 'SUPER_ADMIN'"), 'Tenant switcher must be gated to SUPER_ADMIN');

  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;

  const loginRes = await fetch(`${baseUrl}/auth/login?tenant=school`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ username: 'admin', password: 'admin123' }),
  });
  const setCookies = loginRes.headers.getSetCookie ? loginRes.headers.getSetCookie() : [loginRes.headers.get('set-cookie')].filter(Boolean);
  const cookieHeader = setCookies.map((c) => c.split(';')[0]).join('; ');
  const headers = { Cookie: cookieHeader };

  const profilePage = await fetch(`${baseUrl}/profile?tenant=school`, { headers });
  assert.strictEqual(profilePage.status, 200, 'GET /profile must return 200');
  const profileHtml = await profilePage.text();
  assert(profileHtml.includes('profileHubApp'), 'Profile Hub Alpine component must render');
  assert(!profileHtml.includes('Switch Tenant') && !profileHtml.includes('প্রতিষ্ঠান পরিবর্তন'), 'Non-SUPER_ADMIN must NOT see Switch Tenant in sidebar');
  console.log('PASS: Batch A');

  console.log('=== Batch B: Multi-Script Academic Session (Hijri/BN/EN) & Brand Vars ===');
  const ses = await examRepository.createAcademicSession('ten-school-001', {
    nameEn: '2027-Test',
    nameBn: 'শিক্ষাবর্ষ ২০২৭',
    nameHijri: '১৪৪৮ হিজরি',
    isCurrent: false,
  });
  assert.strictEqual(ses.nameHijri, '১৪৪৮ হিজরি');
  await examRepository.updateAcademicSession('ten-school-001', ses.id, { nameHijri: '১৪৪৯ হিজরি' });
  assert.strictEqual(ses.nameHijri, '১৪৪৯ হিজরি');
  console.log('PASS: Batch B');

  console.log('=== Batch C: Payroll Advances, Unpaid Carry-Over & Custom Profile Fields ===');
  const profiles = await payrollRepository.getStaffProfiles('ten-school-001');
  const testProfileId = profiles[0].id;
  await payrollRepository.createStaffAdvance('ten-school-001', {
    profileId: testProfileId,
    staffName: profiles[0].staffName,
    amount: 5000,
    monthlyInstallment: 2500,
  });
  const month1 = await payrollRepository.generateMonthlyPayroll('ten-school-001', 'RMSC', 1, 2027, {});
  const sp1M1 = month1.find((s) => s.profileId === testProfileId);
  assert(sp1M1.advanceLoanDeduction >= 2500, 'Scheduled advance deduction must apply');
  // Leave sp1M1 unpaid (DRAFT), then generate Month 2 and verify priorMonthDue carry-over
  const month2 = await payrollRepository.generateMonthlyPayroll('ten-school-001', 'RMSC', 2, 2027, {});
  const sp1M2 = month2.find((s) => s.profileId === testProfileId);
  assert.strictEqual(sp1M2.priorMonthDue, sp1M1.netPayable, 'Unpaid prior month salary must carry over');
  assert.strictEqual(sp1M2.netPayable, sp1M2.currentMonthNet + sp1M2.priorMonthDue);

  const cf = await customFieldService.createField('ten-school-001', {
    entityType: 'STUDENT',
    fieldKey: 'blood_donor_id',
    labelEn: 'Blood Donor ID',
    labelBn: 'রক্তদাতা আইডি',
    fieldType: 'TEXT',
  });
  assert.strictEqual(cf.fieldKey, 'blood_donor_id');
  console.log('PASS: Batch C');

  console.log('=== Batch D: Tiered Leave Approvals, QR-Only, GatePass QR & Permissions ===');
  const directLeave = await hrRepository.applyLeave('ten-school-001', testProfileId, {
    startDate: '2026-12-21',
    endDate: '2026-12-22', // 2 days <= 2
    autoApprove: true,
    maxDirectGrantDays: 2,
  });
  assert.strictEqual(directLeave.approvalTier, 'TIER_1_DIRECT');
  assert.strictEqual(directLeave.status, 'APPROVED');

  const excessLeave = await hrRepository.applyLeave('ten-school-001', testProfileId, {
    startDate: '2026-12-21',
    endDate: '2026-12-25', // 5 days > 2
    autoApprove: true,
    maxDirectGrantDays: 2,
  });
  assert.strictEqual(excessLeave.approvalTier, 'TIER_2_APPROVER');
  assert.strictEqual(excessLeave.status, 'PENDING_APPROVER');

  const idCardSrc = fs.readFileSync(path.join(__dirname, '../../src/views/students/id-card.ejs'), 'utf8');
  assert(!idCardSrc.includes('<%= verifyUrl %>'), 'id-card.ejs must not render raw verifyUrl text');
  const slipSrc = fs.readFileSync(path.join(__dirname, '../../src/views/gatepass/slip.ejs'), 'utf8');
  assert(slipSrc.includes('qrCodeDataURI'), 'gatepass/slip.ejs must render real qrCodeDataURI');

  const permPage = await fetch(`${baseUrl}/settings/permissions?tenant=school`, { headers });
  assert.strictEqual(permPage.status, 200, 'GET /settings/permissions must return 200');
  console.log('PASS: Batch D');

  server.close();
  console.log('ALL BATCHES A-D VERIFIED CLEANLY!');
}

run().catch((err) => {
  console.error('BATCH VERIFICATION FAILED:', err);
  process.exit(1);
});
