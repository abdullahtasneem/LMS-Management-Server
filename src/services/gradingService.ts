/**
 * Dynamic Grading & Subject Mark Component Service (Step 39)
 * Supports Institution-Level Defaults (SINGLE_TOTAL vs COMPONENT_BASED),
 * Subject-Level Component Overrides (CQ, MCQ, Practical, Oral/CT),
 * Custom EN/BN Labels, Absent Controls, and Adaptive Pass/Fail Validation.
 */

const { prisma } = require('../config/database');
const { toBanglaNumber } = require('../utils/helpers');
const _logger_mod = require('../utils/logger');

const logger = _logger_mod?.default || _logger_mod;

const memoryExamConfigs = new Map();

const DEFAULT_GPA_SCALE = [
  { min: 80, grade: 'A+', gradeBn: 'এ+', gpa: 5.0, remarks: 'Outstanding' },
  { min: 70, grade: 'A', gradeBn: 'এ', gpa: 4.0, remarks: 'Excellent' },
  { min: 60, grade: 'A-', gradeBn: 'এ-', gpa: 3.5, remarks: 'Very Good' },
  { min: 50, grade: 'B', gradeBn: 'বি', gpa: 3.0, remarks: 'Good' },
  { min: 40, grade: 'C', gradeBn: 'সি', gpa: 2.0, remarks: 'Satisfactory' },
  { min: 33, grade: 'D', gradeBn: 'ডি', gpa: 1.0, remarks: 'Pass' },
  { min: 0, grade: 'F', gradeBn: 'এফ', gpa: 0.0, remarks: 'Fail' },
];

const DEFAULT_MADRASA_TIERS = [
  { min: 80, division: 'Mumtaz', divisionBn: 'মুমতাজ', divisionAr: 'ممتاز', grade: 'Mumtaz', gradeBn: 'মুমতাজ', gpa: 5.0, remarks: '১ম বিভাগ (স্টার)' },
  { min: 65, division: 'Jayyid Jiddan', divisionBn: 'জায়্যিদ জিদ্দান', divisionAr: 'جيد جدا', grade: 'Jayyid Jiddan', gradeBn: 'জায়্যিদ জিদ্দান', gpa: 4.0, remarks: '১ম বিভাগ' },
  { min: 50, division: 'Jayyid', divisionBn: 'জায়্যিদ', divisionAr: 'جيد', grade: 'Jayyid', gradeBn: 'জায়্যিদ', gpa: 3.0, remarks: '২য় বিভাগ' },
  { min: 33, division: 'Maqbool', divisionBn: 'মাকবুল', divisionAr: 'مقبول', grade: 'Maqbool', gradeBn: 'মাকবুল', gpa: 1.0, remarks: '৩য় বিভাগ / উত্তীর্ণ' },
  { min: 0, division: 'Rasib', divisionBn: 'রাসিব', divisionAr: 'راسب', grade: 'Rasib', gradeBn: 'রাসিব', gpa: 0.0, remarks: 'অনুত্তীর্ণ (Fail)', isFail: true },
];

function parseJsonArray(val, fallback) {
  if (Array.isArray(val) && val.length > 0) return val;
  if (typeof val === 'string' && val.trim()) {
    try {
      const parsed = JSON.parse(val);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    } catch (_) {}
  }
  return fallback.map((x) => ({ ...x }));
}

function buildDefaultConfig(tenant = {}) {
  const tenantId = tenant.id || 'ten-school-001';
  const isSingleDefault = tenant.instituteType === 'QAWMI_MADRASA';
  const isMadrasa = tenant.instituteType === 'QAWMI_MADRASA' || tenant.instituteType === 'ALIA_MADRASA';
  return {
    tenantId,
    markingMode: isSingleDefault ? 'SINGLE_TOTAL' : 'COMPONENT_BASED',
    gradingMode: isMadrasa ? 'MADRASA_DIVISION' : 'GPA_LETTER',
    gradingScaleJson: DEFAULT_GPA_SCALE.map((x) => ({ ...x })),
    madrasaTiersJson: DEFAULT_MADRASA_TIERS.map((x) => ({ ...x })),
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
      gradingMode: input.gradingMode === 'MADRASA_DIVISION' ? 'MADRASA_DIVISION' : 'GPA_LETTER',
      gradingScaleJson: input.gradingScaleJson !== undefined
        ? parseJsonArray(input.gradingScaleJson, current.gradingScaleJson || DEFAULT_GPA_SCALE)
        : (current.gradingScaleJson || DEFAULT_GPA_SCALE.map((x) => ({ ...x }))),
      madrasaTiersJson: input.madrasaTiersJson !== undefined
        ? parseJsonArray(input.madrasaTiersJson, current.madrasaTiersJson || DEFAULT_MADRASA_TIERS)
        : (current.madrasaTiersJson || DEFAULT_MADRASA_TIERS.map((x) => ({ ...x }))),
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

  /**
   * Adaptive Pass/Fail & GPA evaluation for a student's subject mark
   */
  evaluateStudentSubjectMark({ tenantConfig, subject = {}, markInput = {} }) {
    const resolved = this.resolveEffectiveComponents(tenantConfig, subject);
    const isAbsent = resolved.showAbsentCheckbox && Boolean(markInput.isAbsent);
    const isMadrasaMode = tenantConfig?.gradingMode === 'MADRASA_DIVISION';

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
        division: isMadrasaMode ? 'Absent' : null,
        divisionBn: isMadrasaMode ? 'অনুপস্থিত' : null,
      };
    }

    if (resolved.isSingleTotal) {
      const total = Math.min(resolved.fullMarks, Math.max(0, Number(markInput.totalMarks ?? markInput.cqMarks ?? 0)));
      const passed = total >= resolved.passMarks;
      const pct = resolved.fullMarks > 0 ? (total / resolved.fullMarks) * 100 : 0;
      const g = passed
        ? this.calculateGradeFromPercentage(pct, tenantConfig)
        : (isMadrasaMode
          ? { grade: 'Rasib', gpa: 0.0, gradeBn: 'রাসিব', division: 'Rasib', divisionBn: 'রাসিব' }
          : { grade: 'F', gpa: 0.0, gradeBn: 'এফ', division: null, divisionBn: null });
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
    const g = passed
      ? this.calculateGradeFromPercentage(pct, tenantConfig)
      : (isMadrasaMode
        ? { grade: 'Rasib', gpa: 0.0, gradeBn: 'রাসিব', division: 'Rasib', divisionBn: 'রাসিব' }
        : { grade: 'F', gpa: 0.0, gradeBn: 'এফ', division: null, divisionBn: null });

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

  getPreset(mode = 'GPA_LETTER') {
    if (mode === 'MADRASA_DIVISION') {
      return DEFAULT_MADRASA_TIERS.map((x) => ({ ...x }));
    }
    return DEFAULT_GPA_SCALE.map((x) => ({ ...x }));
  }

  getGradeScale(instituteTypeOrConfig = 'SCHOOL', customScale = null) {
    if (Array.isArray(customScale) && customScale.length > 0) {
      return [...customScale].sort((a, b) => Number(b.min || 0) - Number(a.min || 0));
    }
    if (instituteTypeOrConfig && typeof instituteTypeOrConfig === 'object') {
      if (instituteTypeOrConfig.gradingMode === 'MADRASA_DIVISION') {
        const tiers = parseJsonArray(instituteTypeOrConfig.madrasaTiersJson, DEFAULT_MADRASA_TIERS);
        return [...tiers].sort((a, b) => Number(b.min || 0) - Number(a.min || 0));
      }
      const scale = parseJsonArray(instituteTypeOrConfig.gradingScaleJson, DEFAULT_GPA_SCALE);
      return [...scale].sort((a, b) => Number(b.min || 0) - Number(a.min || 0));
    }
    const instituteType = instituteTypeOrConfig;
    if (instituteType === 'QAWMI_MADRASA' || instituteType === 'ALIA_MADRASA') {
      return DEFAULT_MADRASA_TIERS.map((x) => ({ ...x }));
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
    return DEFAULT_GPA_SCALE.map((x) => ({ ...x }));
  }

  calculateMadrasaDivision(percentage, tenantConfig = null) {
    const pct = Number(percentage || 0);
    const tiers = parseJsonArray(tenantConfig?.madrasaTiersJson, DEFAULT_MADRASA_TIERS)
      .sort((a, b) => Number(b.min || 0) - Number(a.min || 0));
    for (const tier of tiers) {
      if (pct >= Number(tier.min || 0)) {
        return {
          division: tier.division || tier.grade,
          divisionBn: tier.divisionBn || tier.gradeBn,
          divisionAr: tier.divisionAr || '',
          grade: tier.division || tier.grade,
          gradeBn: tier.divisionBn || tier.gradeBn,
          gpa: Number(tier.gpa ?? 0),
          remarks: tier.remarks || '',
        };
      }
    }
    const last = tiers[tiers.length - 1] || DEFAULT_MADRASA_TIERS[DEFAULT_MADRASA_TIERS.length - 1];
    return {
      division: last.division || 'Rasib',
      divisionBn: last.divisionBn || 'রাসিব',
      divisionAr: last.divisionAr || 'راسب',
      grade: last.division || 'Rasib',
      gradeBn: last.divisionBn || 'রাসিব',
      gpa: Number(last.gpa ?? 0),
      remarks: last.remarks || '',
    };
  }

  calculateGradeFromPercentage(pct, instituteTypeOrConfig = 'SCHOOL', customScale = null) {
    const percentage = Number(pct || 0);
    const isConfigObj = instituteTypeOrConfig && typeof instituteTypeOrConfig === 'object';
    const isMadrasaMode = isConfigObj
      ? instituteTypeOrConfig.gradingMode === 'MADRASA_DIVISION'
      : (instituteTypeOrConfig === 'QAWMI_MADRASA' || instituteTypeOrConfig === 'ALIA_MADRASA');

    if (isMadrasaMode) {
      const div = this.calculateMadrasaDivision(percentage, isConfigObj ? instituteTypeOrConfig : null);
      return { ...div, gradingMode: 'MADRASA_DIVISION' };
    }

    const scale = this.getGradeScale(instituteTypeOrConfig, customScale);
    for (const band of scale) {
      if (percentage >= Number(band.min || 0)) {
        return {
          grade: band.grade,
          gpa: Number(band.gpa ?? 0),
          gradeBn: band.gradeBn || band.grade,
          remarks: band.remarks || '',
          division: null,
          divisionBn: null,
          gradingMode: 'GPA_LETTER',
        };
      }
    }
    const last = scale[scale.length - 1] || { grade: 'F', gpa: 0.0, gradeBn: 'এফ', remarks: 'Fail' };
    return {
      grade: last.grade,
      gpa: Number(last.gpa ?? 0),
      gradeBn: last.gradeBn || last.grade,
      remarks: last.remarks || '',
      division: null,
      divisionBn: null,
      gradingMode: 'GPA_LETTER',
    };
  }
}

export default new GradingService();
