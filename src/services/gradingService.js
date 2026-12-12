/**
 * Dynamic Grading & Subject Mark Component Service (Step 39)
 * Supports Institution-Level Defaults (SINGLE_TOTAL vs COMPONENT_BASED),
 * Subject-Level Component Overrides (CQ, MCQ, Practical, Oral/CT),
 * Custom EN/BN Labels, Absent Controls, and Adaptive Pass/Fail Validation.
 */

const { prisma } = require('../config/database');
const { toBanglaNumber } = require('../utils/helpers');
const logger = require('../utils/logger');

const memoryExamConfigs = new Map();

function buildDefaultConfig(tenant = {}) {
  const tenantId = tenant.id || 'ten-school-001';
  const isSingleDefault = tenant.instituteType === 'QAWMI_MADRASA';
  return {
    tenantId,
    markingMode: isSingleDefault ? 'SINGLE_TOTAL' : 'COMPONENT_BASED',
    enableCq: !isSingleDefault,
    enableMcq: !isSingleDefault,
    enablePractical: false,
    enableAssignmentOrOral: false,
    showAbsentCheckbox: true,
    cqLabelEn: 'CQ / Written',
    cqLabelBn: 'রচনামূলক (CQ)',
    mcqLabelEn: 'MCQ',
    mcqLabelBn: 'নৈর্ব্যক্তিক (MCQ)',
    practicalLabelEn: 'Practical',
    practicalLabelBn: 'ব্যবহারিক (Practical)',
    oralLabelEn: 'Oral / CT',
    oralLabelBn: 'মৌখিক / সি.টি',
  };
}

function isDbDisabled() {
  return process.env.DB_DISABLED === 'true' || !prisma || !prisma.tenantExamConfig;
}

class GradingService {
  async getTenantExamConfig(tenant) {
    const tenantId = tenant?.id || 'ten-school-001';
    if (isDbDisabled()) {
      if (!memoryExamConfigs.has(tenantId)) {
        memoryExamConfigs.set(tenantId, buildDefaultConfig(tenant));
      }
      return memoryExamConfigs.get(tenantId);
    }

    try {
      let cfg = await prisma.tenantExamConfig.findUnique({ where: { tenantId } });
      if (!cfg) {
        cfg = buildDefaultConfig(tenant);
      }
      return cfg;
    } catch (err) {
      logger.warn(`[GradingService] Memory fallback getTenantExamConfig: ${err.message}`);
      if (!memoryExamConfigs.has(tenantId)) {
        memoryExamConfigs.set(tenantId, buildDefaultConfig(tenant));
      }
      return memoryExamConfigs.get(tenantId);
    }
  }

  async saveTenantExamConfig(tenant, input = {}) {
    const tenantId = tenant?.id || 'ten-school-001';
    const current = await this.getTenantExamConfig(tenant);
    const toBool = (v, fallback) => (v === undefined ? fallback : (v === true || v === 'true' || v === 'on' || v === '1'));

    const updated = {
      ...current,
      tenantId,
      markingMode: input.markingMode === 'SINGLE_TOTAL' ? 'SINGLE_TOTAL' : 'COMPONENT_BASED',
      enableCq: toBool(input.enableCq, current.enableCq),
      enableMcq: toBool(input.enableMcq, current.enableMcq),
      enablePractical: toBool(input.enablePractical, current.enablePractical),
      enableAssignmentOrOral: toBool(input.enableAssignmentOrOral, current.enableAssignmentOrOral),
      showAbsentCheckbox: toBool(input.showAbsentCheckbox, current.showAbsentCheckbox),
      cqLabelEn: String(input.cqLabelEn || current.cqLabelEn).trim(),
      cqLabelBn: String(input.cqLabelBn || current.cqLabelBn).trim(),
      mcqLabelEn: String(input.mcqLabelEn || current.mcqLabelEn).trim(),
      mcqLabelBn: String(input.mcqLabelBn || current.mcqLabelBn).trim(),
      practicalLabelEn: String(input.practicalLabelEn || current.practicalLabelEn).trim(),
      practicalLabelBn: String(input.practicalLabelBn || current.practicalLabelBn).trim(),
      oralLabelEn: String(input.oralLabelEn || current.oralLabelEn).trim(),
      oralLabelBn: String(input.oralLabelBn || current.oralLabelBn).trim(),
    };

    memoryExamConfigs.set(tenantId, updated);

    if (!isDbDisabled()) {
      try {
        await prisma.tenantExamConfig.upsert({
          where: { tenantId },
          create: updated,
          update: updated,
        });
      } catch (err) {
        logger.warn(`[GradingService] DB upsert skipped: ${err.message}`);
      }
    }
    return updated;
  }

  /**
   * Resolves effective mark components for a given subject + tenant exam config
   */
  resolveEffectiveComponents(tenantConfig, subject = {}) {
    const cfg = tenantConfig || buildDefaultConfig({});
    const showAbsentCheckbox = cfg.showAbsentCheckbox !== false;
    const fullMarks = Number(subject?.fullMarks ?? 100);
    const passMarks = Number(subject?.passMarks ?? Math.ceil(fullMarks * 0.33));

    if (cfg.markingMode === 'SINGLE_TOTAL') {
      return {
        isSingleTotal: true,
        showAbsentCheckbox,
        fullMarks,
        passMarks,
        hasCq: false,
        hasMcq: false,
        hasPractical: false,
        hasOralOrCt: false,
        components: [],
      };
    }

    // Subject-level explicit booleans take precedence when defined; otherwise derive from legacy mark limits + tenant defaults
    const hasCq = subject?.hasCq !== undefined
      ? Boolean(subject.hasCq)
      : (cfg.enableCq && Number(subject?.cqFullMarks ?? subject?.cqMarks ?? subject?.theoryMarks ?? 70) > 0);
    const hasMcq = subject?.hasMcq !== undefined
      ? Boolean(subject.hasMcq)
      : (cfg.enableMcq && Number(subject?.mcqFullMarks ?? subject?.mcqMarks ?? 0) > 0);
    const hasPractical = subject?.hasPractical !== undefined
      ? Boolean(subject.hasPractical)
      : (Number(subject?.practicalFullMarks ?? subject?.practicalMarks ?? 0) > 0);
    const hasOralOrCt = subject?.hasOralOrCt !== undefined
      ? Boolean(subject.hasOralOrCt)
      : Boolean(cfg.enableAssignmentOrOral && Number(subject?.oralFullMarks ?? 0) > 0);

    if (!hasCq && !hasMcq && !hasPractical && !hasOralOrCt) {
      return {
        isSingleTotal: true,
        showAbsentCheckbox,
        fullMarks,
        passMarks,
        hasCq: false,
        hasMcq: false,
        hasPractical: false,
        hasOralOrCt: false,
        components: [],
      };
    }

    const components = [];
    if (hasCq) {
      const fm = Number(subject?.cqFullMarks ?? subject?.cqMarks ?? subject?.theoryMarks ?? fullMarks);
      components.push({
        key: 'cq',
        field: 'cqMarks',
        labelEn: cfg.cqLabelEn || 'CQ / Written',
        labelBn: cfg.cqLabelBn || 'রচনামূলক (CQ)',
        fullMarks: fm,
        passMarks: Number(subject?.cqPassMarks ?? Math.floor(fm * 0.33)),
      });
    }
    if (hasMcq) {
      const fm = Number(subject?.mcqFullMarks ?? subject?.mcqMarks ?? 30);
      components.push({
        key: 'mcq',
        field: 'mcqMarks',
        labelEn: cfg.mcqLabelEn || 'MCQ',
        labelBn: cfg.mcqLabelBn || 'নৈর্ব্যক্তিক (MCQ)',
        fullMarks: fm,
        passMarks: Number(subject?.mcqPassMarks ?? Math.floor(fm * 0.33)),
      });
    }
    if (hasPractical) {
      const fm = Number(subject?.practicalFullMarks ?? subject?.practicalMarks ?? 25);
      components.push({
        key: 'practical',
        field: 'practicalMarks',
        labelEn: cfg.practicalLabelEn || 'Practical',
        labelBn: cfg.practicalLabelBn || 'ব্যবহারিক (Practical)',
        fullMarks: fm,
        passMarks: Number(subject?.practicalPassMarks ?? Math.floor(fm * 0.33)),
      });
    }
    if (hasOralOrCt) {
      const fm = Number(subject?.oralFullMarks ?? 20);
      components.push({
        key: 'oral',
        field: 'oralMarks',
        labelEn: cfg.oralLabelEn || 'Oral / CT',
        labelBn: cfg.oralLabelBn || 'মৌখিক / সি.টি',
        fullMarks: fm,
        passMarks: Number(subject?.oralPassMarks ?? Math.floor(fm * 0.33)),
      });
    }

    return {
      isSingleTotal: false,
      showAbsentCheckbox,
      fullMarks,
      passMarks,
      hasCq,
      hasMcq,
      hasPractical,
      hasOralOrCt,
      components,
    };
  }

  calculateGradeFromPercentage(percentage) {
    const pct = Number(percentage || 0);
    if (pct >= 80) return { grade: 'A+', gpa: 5.0, gradeBn: 'এ+' };
    if (pct >= 70) return { grade: 'A', gpa: 4.0, gradeBn: 'এ' };
    if (pct >= 60) return { grade: 'A-', gpa: 3.5, gradeBn: 'এ-' };
    if (pct >= 50) return { grade: 'B', gpa: 3.0, gradeBn: 'বি' };
    if (pct >= 40) return { grade: 'C', gpa: 2.0, gradeBn: 'সি' };
    if (pct >= 33) return { grade: 'D', gpa: 1.0, gradeBn: 'ডি' };
    return { grade: 'F', gpa: 0.0, gradeBn: 'এফ' };
  }

  /**
   * Adaptive Pass/Fail & GPA evaluation for a student's subject mark
   */
  evaluateStudentSubjectMark({ tenantConfig, subject = {}, markInput = {} }) {
    const resolved = this.resolveEffectiveComponents(tenantConfig, subject);
    const isAbsent = resolved.showAbsentCheckbox && Boolean(markInput.isAbsent);

    if (isAbsent) {
      return {
        cqMarks: 0,
        mcqMarks: 0,
        practicalMarks: 0,
        oralMarks: 0,
        totalMarks: 0,
        isAbsent: true,
        isPassed: false,
        grade: 'ABS',
        gpa: 0.0,
        gradeBn: 'অনুপস্থিত',
      };
    }

    if (resolved.isSingleTotal) {
      const total = Math.min(resolved.fullMarks, Math.max(0, Number(markInput.totalMarks ?? markInput.cqMarks ?? 0)));
      const passed = total >= resolved.passMarks;
      const pct = resolved.fullMarks > 0 ? (total / resolved.fullMarks) * 100 : 0;
      const g = passed ? this.calculateGradeFromPercentage(pct) : { grade: 'F', gpa: 0.0, gradeBn: 'এফ' };
      return {
        cqMarks: total,
        mcqMarks: 0,
        practicalMarks: 0,
        oralMarks: 0,
        totalMarks: total,
        isAbsent: false,
        isPassed: passed,
        ...g,
      };
    }

    const cqMarks = resolved.hasCq ? Math.max(0, Number(markInput.cqMarks || 0)) : 0;
    const mcqMarks = resolved.hasMcq ? Math.max(0, Number(markInput.mcqMarks || 0)) : 0;
    const practicalMarks = resolved.hasPractical ? Math.max(0, Number(markInput.practicalMarks || 0)) : 0;
    const oralMarks = resolved.hasOralOrCt ? Math.max(0, Number(markInput.oralMarks || 0)) : 0;
    const totalMarks = cqMarks + mcqMarks + practicalMarks + oralMarks;

    let componentFailed = false;
    for (const comp of resolved.components) {
      const val = comp.key === 'cq' ? cqMarks : (comp.key === 'mcq' ? mcqMarks : (comp.key === 'practical' ? practicalMarks : oralMarks));
      if (val < comp.passMarks) {
        componentFailed = true;
        break;
      }
    }

    const passed = !componentFailed && totalMarks >= resolved.passMarks;
    const pct = resolved.fullMarks > 0 ? (totalMarks / resolved.fullMarks) * 100 : 0;
    const g = passed ? this.calculateGradeFromPercentage(pct) : { grade: 'F', gpa: 0.0, gradeBn: 'এফ' };

    return {
      cqMarks,
      mcqMarks,
      practicalMarks,
      oralMarks,
      totalMarks,
      isAbsent: false,
      isPassed: passed,
      ...g,
    };
  }
  getGradeScale(instituteType = 'SCHOOL', customScale = null) {
    if (Array.isArray(customScale) && customScale.length > 0) {
      return customScale;
    }
    if (instituteType === 'QAWMI_MADRASA' || instituteType === 'ALIA_MADRASA') {
      return [
        { min: 80, grade: 'Mumtaz', gradeBn: 'মুমতাজ', gpa: 5.0 },
        { min: 65, grade: 'Jayyid Jiddan', gradeBn: 'জায়্যিদ জিদ্দান', gpa: 4.0 },
        { min: 50, grade: 'Jayyid', gradeBn: 'জায়্যিদ', gpa: 3.0 },
        { min: 33, grade: 'Maqbul', gradeBn: 'মাকবুল', gpa: 2.0 },
        { min: 0, grade: 'Rasib', gradeBn: 'রাসিব', gpa: 0.0 },
      ];
    }
    if (instituteType === 'UNIVERSITY') {
      return [
        { min: 80, grade: 'A+', gradeBn: 'এ+', gpa: 4.0 },
        { min: 75, grade: 'A', gradeBn: 'এ', gpa: 3.75 },
        { min: 70, grade: 'A-', gradeBn: 'এ-', gpa: 3.5 },
        { min: 65, grade: 'B+', gradeBn: 'বি+', gpa: 3.25 },
        { min: 60, grade: 'B', gradeBn: 'বি', gpa: 3.0 },
        { min: 55, grade: 'B-', gradeBn: 'বি-', gpa: 2.75 },
        { min: 50, grade: 'C+', gradeBn: 'সি+', gpa: 2.5 },
        { min: 45, grade: 'C', gradeBn: 'সি', gpa: 2.25 },
        { min: 40, grade: 'D', gradeBn: 'ডি', gpa: 2.0 },
        { min: 0, grade: 'F', gradeBn: 'এফ', gpa: 0.0 },
      ];
    }
    // Default: SCHOOL, KINDERGARTEN_HIGH_SCHOOL, COLLEGE
    return [
      { min: 80, grade: 'A+', gradeBn: 'এ+', gpa: 5.0 },
      { min: 70, grade: 'A', gradeBn: 'এ', gpa: 4.0 },
      { min: 60, grade: 'A-', gradeBn: 'এ-', gpa: 3.5 },
      { min: 50, grade: 'B', gradeBn: 'বি', gpa: 3.0 },
      { min: 40, grade: 'C', gradeBn: 'সি', gpa: 2.0 },
      { min: 33, grade: 'D', gradeBn: 'ডি', gpa: 1.0 },
      { min: 0, grade: 'F', gradeBn: 'এফ', gpa: 0.0 },
    ];
  }

  calculateGradeFromPercentage(pct, instituteType = 'SCHOOL', customScale = null) {
    const scale = this.getGradeScale(instituteType, customScale);
    for (const band of scale) {
      if (pct >= band.min) {
        return { grade: band.grade, gpa: band.gpa, gradeBn: band.gradeBn };
      }
    }
    const last = scale[scale.length - 1] || { grade: 'F', gpa: 0.0, gradeBn: 'এফ' };
    return { grade: last.grade, gpa: last.gpa, gradeBn: last.gradeBn };
  }
}

module.exports = new GradingService();
