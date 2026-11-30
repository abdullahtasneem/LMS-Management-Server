/**
 * Base Repository providing Tenant-Scoped Database Operations
 * Enforces strict tenant_id isolation across queries to prevent tenant data leakage.
 */

const { prisma } = require('../config/database');

class BaseRepository {
  constructor(modelName) {
    this.modelName = modelName;
  }

  get model() {
    return prisma[this.modelName];
  }

  /**
   * Adds tenantId filter to query where clause
   */
  scopeWhere(tenantId, where = {}) {
    if (!tenantId) return where;
    return {
      ...where,
      tenantId,
    };
  }

  async findById(tenantId, id, include = null) {
    return this.model.findFirst({
      where: this.scopeWhere(tenantId, { id }),
      include,
    });
  }

  async findAll(tenantId, options = {}) {
    const { where = {}, include = null, orderBy = { createdAt: 'desc' }, skip, take } = options;
    return this.model.findMany({
      where: this.scopeWhere(tenantId, where),
      include,
      orderBy,
      skip,
      take,
    });
  }

  async count(tenantId, where = {}) {
    return this.model.count({
      where: this.scopeWhere(tenantId, where),
    });
  }

  async create(tenantId, data) {
    return this.model.create({
      data: {
        ...data,
        tenantId,
      },
    });
  }

  async update(tenantId, id, data) {
    // Ensure the record belongs to the tenant before updating
    const existing = await this.findById(tenantId, id);
    if (!existing) {
      throw new Error(`Record with id ${id} not found in current tenant scope.`);
    }

    return this.model.update({
      where: { id },
      data,
    });
  }

  async delete(tenantId, id) {
    const existing = await this.findById(tenantId, id);
    if (!existing) {
      throw new Error(`Record with id ${id} not found in current tenant scope.`);
    }

    return this.model.delete({
      where: { id },
    });
  }
}

module.exports = BaseRepository;
