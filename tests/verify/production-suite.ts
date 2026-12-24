import 'dotenv/config';
import assert from 'node:assert/strict';
import { sql } from 'drizzle-orm';
import { pool } from '../../src/db';
import { withTransaction } from '../../src/db/transaction';
import { signStatelessToken, verifyStatelessToken } from '../../src/middlewares/jwtGuard';
import { requireTenantContext } from '../../src/middlewares/tenantGuard';

import institutePolicyService from '../../src/services/institutePolicy.service';
import phase3Service from '../../src/services/phase3Extensions.service';
import gradingService from '../../src/services/gradingService';

async function run() {
  console.log('--- Running Production-Level Verification Suite ---');

  // 1. Drizzle + Neon Pooler + ACID Transaction
  const txResult = await withTransaction(async (tx) => {
    const res = await tx.execute(sql`SELECT 1 AS ok`);
    return res.rows[0];
  });
  assert.equal((txResult as { ok: number }).ok, 1, 'Drizzle transaction failed');
  console.log('[PASS] 1. Drizzle + Neon Pooler + ACID Transaction');

  // 2. Stateless JWT Sign & Verify
  const token = signStatelessToken({ id: 'usr-1', tenantId: 'ten-1', role: 'INSTITUTE_ADMIN' });
  const decoded = verifyStatelessToken(token);
  assert.equal(decoded?.id, 'usr-1');
  assert.equal(decoded?.tenantId, 'ten-1');
  assert.equal(verifyStatelessToken('invalid.token.here'), null);
  console.log('[PASS] 2. Stateless JWT Sign & Verify');

  // 3. Multi-Tenant Isolation Guard
  let blockedStatus = 0;
  let nextCalled = false;
  requireTenantContext(
    {} as any,
    {
      status(code: number) {
        blockedStatus = code;
        return { json: () => {} };
      },
    } as any,
    () => {
      nextCalled = true;
    }
  );
  assert.equal(blockedStatus, 403);
  assert.equal(nextCalled, false);
  console.log('[PASS] 3. Multi-Tenant Isolation Guard (403 without tenant)');

  // 4. Dynamic Grading Scales
  assert.equal(gradingService.calculateGradeFromPercentage(85, 'QAWMI_MADRASA').grade, 'Mumtaz');
  assert.equal(gradingService.calculateGradeFromPercentage(85, 'SCHOOL').grade, 'A+');
  assert.equal(gradingService.calculateGradeFromPercentage(76, 'UNIVERSITY').gpa, 3.75);
  console.log('[PASS] 4. Dynamic Grading Scales (Madrasa / School / University)');

  // 5. Institute Menu Filtering & Billing Policy
  assert.equal(institutePolicyService.getAllowedMenus('QAWMI_MADRASA').showSchoolMenus, false);
  assert.equal(
    phase3Service.calculateBillableMonths('2026-07-10', 'ADMISSION_MONTH').startMonth,
    7
  );
  console.log('[PASS] 5. Institute Menu Filtering & Admission-Month Billing');

  // 6. Staff Partial & Full Payment History
  const p1 = phase3Service.recordStaffPayment({ staffId: 'st-prod-1', totalSalary: 10000, paidAmount: 4000 });
  assert.equal(p1.entry.status, 'PARTIAL');
  assert.equal(p1.entry.dueAmount, 6000);
  const p2 = phase3Service.recordStaffPayment({ staffId: 'st-prod-1', totalSalary: 10000, paidAmount: 6000 });
  assert.equal(p2.entry.status, 'FULL');
  assert.equal(p2.history.length, 2);
  console.log('[PASS] 6. Staff Partial/Full Payment & Persistent History');

  await pool.end();
  console.log('ALL_PRODUCTION_TESTS_PASSED');
}

run().catch(async (err) => {
  console.error('TEST_FAILED:', err);
  await pool.end();
  process.exit(1);
});
