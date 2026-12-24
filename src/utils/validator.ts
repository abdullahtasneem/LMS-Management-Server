/**
 * Lightweight Strict Input Validator (Zero-Dependency)
 * Validates required fields, types, enums, min/max bounds, and trims strings.
 */

export interface ValidationRule {
  required?: boolean;
  label?: string;
  default?: unknown;
  type?: 'string' | 'number' | 'boolean' | 'enum';
  min?: number;
  max?: number;
  maxLength?: number;
  values?: string[];
}

export function validatePayload(
  payload: Record<string, unknown> = {},
  rules: Record<string, ValidationRule> = {}
): { valid: boolean; errors: string[]; data: Record<string, unknown> } {
  const errors: string[] = [];
  const clean: Record<string, unknown> = {};

  for (const [field, rule] of Object.entries(rules)) {
    let val = payload[field];
    if (typeof val === 'string') val = val.trim();

    const isEmpty = val === undefined || val === null || val === '';
    if (rule.required && isEmpty) {
      errors.push(`${rule.label || field} is required`);
      continue;
    }

    if (isEmpty) {
      if (rule.default !== undefined) clean[field] = rule.default;
      else clean[field] = null;
      continue;
    }

    if (rule.type === 'number') {
      const num = Number(val);
      if (Number.isNaN(num)) {
        errors.push(`${rule.label || field} must be a valid number`);
        continue;
      }
      if (rule.min !== undefined && num < rule.min) {
        errors.push(`${rule.label || field} must be at least ${rule.min}`);
        continue;
      }
      if (rule.max !== undefined && num > rule.max) {
        errors.push(`${rule.label || field} must be at most ${rule.max}`);
        continue;
      }
      clean[field] = num;
    } else if (rule.type === 'boolean') {
      clean[field] = val === true || val === 'true' || val === '1' || val === 'on';
    } else if (rule.type === 'enum' && Array.isArray(rule.values)) {
      if (!rule.values.includes(String(val))) {
        errors.push(`${rule.label || field} has an invalid value`);
        continue;
      }
      clean[field] = String(val);
    } else {
      const str = String(val);
      if (rule.maxLength && str.length > rule.maxLength) {
        errors.push(`${rule.label || field} exceeds ${rule.maxLength} characters`);
        continue;
      }
      clean[field] = str;
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    data: clean,
  };
}
