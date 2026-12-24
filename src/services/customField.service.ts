/**
 * Dynamic Custom Profile Fields Service
 * Allows Institute Admins / Super Admins to define custom profile fields
 * for Students & Staff with sanitized identifiers, guarded DDL column provisioning
 * (when PostgreSQL is active & allowed), and reliable JSON fallback.
 */

const { prisma } = require('../config/database');
const _logger_mod = require('../utils/logger');

const logger = _logger_mod?.default || _logger_mod;

const SAFE_KEY_RE = /^[a-z][a-z0-9_]{1,40}$/;
const ALLOWED_ENTITIES = new Set(['STUDENT', 'STAFF']);
const ALLOWED_TYPES = new Set(['TEXT', 'NUMBER', 'DATE', 'SELECT', 'BOOLEAN']);

const memoryFieldDefs = new Map(); // tenantId -> array of defs

function sanitizeFieldKey(raw) {
  const cleaned = String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, '_')
    .replace(/^_+|_+$/g, '');
  if (!SAFE_KEY_RE.test(cleaned)) {
    throw new Error('ফিল্ড কী অবশ্যই ছোট হাতের ইংরেজি অক্ষর দিয়ে শুরু হতে হবে (a-z, 0-9, _) এবং ২-৪১ অক্ষরের মধ্যে হতে হবে।');
  }
  return cleaned;
}

class CustomFieldService {
  async listFields(tenantId, entityType = null) {
    let list = memoryFieldDefs.get(tenantId) || [];
    if (process.env.DB_DISABLED !== 'true' && prisma && prisma.customProfileField) {
      try {
        const dbRows = await prisma.customProfileField.findMany({
          where: { tenantId, ...(entityType ? { entityType } : {}) },
          orderBy: { sortOrder: 'asc' },
        });
        if (dbRows.length > 0) list = dbRows;
      } catch (err) {
        logger.debug('[CustomFieldService] DB list fallback:', err.message);
      }
    }
    if (entityType) return list.filter((f) => f.entityType === entityType);
    return list;
  }

  async createField(tenantId, input = {}) {
    const entityType = String(input.entityType || 'STUDENT').toUpperCase();
    if (!ALLOWED_ENTITIES.has(entityType)) throw new Error('Invalid entityType');

    const fieldType = String(input.fieldType || 'TEXT').toUpperCase();
    if (!ALLOWED_TYPES.has(fieldType)) throw new Error('Invalid fieldType');

    const fieldKey = sanitizeFieldKey(input.fieldKey || input.labelEn);
    const labelEn = String(input.labelEn || fieldKey).trim();
    const labelBn = String(input.labelBn || labelEn).trim();
    const isRequired = Boolean(input.isRequired);
    const optionsJson = Array.isArray(input.options)
      ? input.options
      : (typeof input.options === 'string' && input.options.trim() ? input.options.split(',').map((s) => s.trim()).filter(Boolean) : []);

    const current = memoryFieldDefs.get(tenantId) || [];
    if (current.some((f) => f.entityType === entityType && f.fieldKey === fieldKey)) {
      throw new Error(`"${fieldKey}" ফিল্ডটি ইতিমধ্যে বিদ্যমান।`);
    }

    const record = {
      id: `cf-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      tenantId,
      entityType,
      fieldKey,
      labelEn,
      labelBn,
      fieldType,
      optionsJson,
      isRequired,
      isActive: true,
      sortOrder: current.length + 1,
      provisionedColumn: null,
      storageMode: 'JSON_FALLBACK',
      createdAt: new Date(),
    };

    // Guarded DDL column provisioning (strictly sanitized identifier; safe fallback to JSON)
    if (process.env.DB_DISABLED !== 'true' && process.env.ALLOW_DYNAMIC_DDL === 'true' && prisma && prisma.$executeRawUnsafe) {
      const table = entityType === 'STUDENT' ? 'student_profiles' : 'staff_members';
      const colName = `cf_${fieldKey}`;
      const sqlType = fieldType === 'NUMBER' ? 'DOUBLE PRECISION' : (fieldType === 'BOOLEAN' ? 'BOOLEAN' : 'TEXT');
      if (/^cf_[a-z][a-z0-9_]{1,40}$/.test(colName)) {
        try {
          await prisma.$executeRawUnsafe(`ALTER TABLE "${table}" ADD COLUMN IF NOT EXISTS "${colName}" ${sqlType};`);
          record.provisionedColumn = colName;
          record.storageMode = 'COLUMN_AND_JSON';
        } catch (ddlErr) {
          logger.warn(`[CustomFieldService] Guarded DDL skipped, using JSON fallback: ${ddlErr.message}`);
        }
      }
    }

    current.push(record);
    memoryFieldDefs.set(tenantId, current);

    if (process.env.DB_DISABLED !== 'true' && prisma && prisma.customProfileField) {
      try {
        await prisma.customProfileField.create({ data: record });
      } catch (err) {
        logger.debug('[CustomFieldService] DB create fallback:', err.message);
      }
    }
    return record;
  }

  async deleteField(tenantId, fieldId) {
    const current = memoryFieldDefs.get(tenantId) || [];
    const idx = current.findIndex((f) => f.id === fieldId);
    if (idx >= 0) current.splice(idx, 1);
    memoryFieldDefs.set(tenantId, current);

    if (process.env.DB_DISABLED !== 'true' && prisma && prisma.customProfileField) {
      try {
        await prisma.customProfileField.deleteMany({ where: { id: fieldId, tenantId } });
      } catch (err) {
        logger.debug('[CustomFieldService] DB delete fallback:', err.message);
      }
    }
    return true;
  }

  sanitizeValues(fields = [], rawValues = {}) {
    const out = {};
    for (const f of fields) {
      if (rawValues[f.fieldKey] !== undefined) {
        out[f.fieldKey] = String(rawValues[f.fieldKey]).trim();
      }
    }
    return out;
  }
}

export default new CustomFieldService();
