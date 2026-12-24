/**
 * In-App Notification Repository
 * Tenant- and user-scoped real-time alerts with PostgreSQL Prisma + memory fallback.
 */

const crypto = require('crypto');
const { prisma } = require('../config/database');
const _logger_mod = require('../utils/logger');

const logger = _logger_mod?.default || _logger_mod;

const memoryNotifications = [];

class NotificationRepository {
  async createMany(items = []) {
    if (!Array.isArray(items) || items.length === 0) return [];

    if (process.env.DB_DISABLED === 'true' || !prisma || !prisma.notification) {
      const created = items.map((item) => {
        const record = {
          id: item.id || `ntf-${crypto.randomUUID()}`,
          tenantId: item.tenantId,
          userId: item.userId,
          studentId: item.studentId || null,
          classId: item.classId || null,
          sectionId: item.sectionId || null,
          sessionId: item.sessionId || null,
          type: item.type || 'LIVE_CLASS',
          title: item.title,
          message: item.message,
          actionUrl: item.actionUrl || null,
          isRead: false,
          readAt: null,
          createdAt: item.createdAt || new Date(),
        };
        memoryNotifications.push(record);
        return record;
      });
      return created;
    }

    try {
      const createdRecords = [];
      for (const item of items) {
        const created = await prisma.notification.create({
          data: {
            tenantId: item.tenantId,
            userId: item.userId,
            studentId: item.studentId || null,
            classId: item.classId || null,
            sectionId: item.sectionId || null,
            sessionId: item.sessionId || null,
            type: item.type || 'LIVE_CLASS',
            title: item.title,
            message: item.message,
            actionUrl: item.actionUrl || null,
          },
        });
        createdRecords.push(created);
      }
      return createdRecords;
    } catch (err) {
      logger.warn(`[NotificationRepo] Falling back to memory createMany: ${err.message}`);
      return items.map((item) => {
        const record = {
          id: `ntf-${crypto.randomUUID()}`,
          tenantId: item.tenantId,
          userId: item.userId,
          studentId: item.studentId || null,
          classId: item.classId || null,
          sectionId: item.sectionId || null,
          sessionId: item.sessionId || null,
          type: item.type || 'LIVE_CLASS',
          title: item.title,
          message: item.message,
          actionUrl: item.actionUrl || null,
          isRead: false,
          readAt: null,
          createdAt: new Date(),
        };
        memoryNotifications.push(record);
        return record;
      });
    }
  }

  async listUnreadForUser(tenantId, userId, { limit = 25 } = {}) {
    if (!tenantId || !userId) return [];

    if (process.env.DB_DISABLED === 'true' || !prisma || !prisma.notification) {
      return memoryNotifications
        .filter((n) => n.tenantId === tenantId && n.userId === userId && !n.isRead)
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
        .slice(0, limit);
    }

    try {
      return await prisma.notification.findMany({
        where: { tenantId, userId, isRead: false },
        orderBy: { createdAt: 'desc' },
        take: limit,
      });
    } catch (err) {
      logger.warn(`[NotificationRepo] Memory fallback listUnreadForUser: ${err.message}`);
      return memoryNotifications
        .filter((n) => n.tenantId === tenantId && n.userId === userId && !n.isRead)
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
        .slice(0, limit);
    }
  }

  async markAsRead(tenantId, userId, notificationId) {
    if (!tenantId || !userId || !notificationId) return false;

    if (process.env.DB_DISABLED === 'true' || !prisma || !prisma.notification) {
      const target = memoryNotifications.find(
        (n) => n.id === notificationId && n.tenantId === tenantId && n.userId === userId
      );
      if (!target) return false;
      target.isRead = true;
      target.readAt = new Date();
      return true;
    }

    try {
      const result = await prisma.notification.updateMany({
        where: { id: notificationId, tenantId, userId },
        data: { isRead: true, readAt: new Date() },
      });
      return result.count > 0;
    } catch (err) {
      const target = memoryNotifications.find(
        (n) => n.id === notificationId && n.tenantId === tenantId && n.userId === userId
      );
      if (target) {
        target.isRead = true;
        target.readAt = new Date();
        return true;
      }
      return false;
    }
  }

  async markSessionReadForUser(tenantId, userId, sessionId) {
    if (!tenantId || !userId || !sessionId) return 0;

    if (process.env.DB_DISABLED === 'true' || !prisma || !prisma.notification) {
      let count = 0;
      memoryNotifications.forEach((n) => {
        if (n.tenantId === tenantId && n.userId === userId && n.sessionId === sessionId && !n.isRead) {
          n.isRead = true;
          n.readAt = new Date();
          count++;
        }
      });
      return count;
    }

    try {
      const res = await prisma.notification.updateMany({
        where: { tenantId, userId, sessionId, isRead: false },
        data: { isRead: true, readAt: new Date() },
      });
      return res.count;
    } catch (err) {
      return 0;
    }
  }

  async markAllAsRead(tenantId, userId) {
    if (!tenantId || !userId) return 0;

    if (process.env.DB_DISABLED === 'true' || !prisma || !prisma.notification) {
      let count = 0;
      memoryNotifications.forEach((n) => {
        if (n.tenantId === tenantId && n.userId === userId && !n.isRead) {
          n.isRead = true;
          n.readAt = new Date();
          count++;
        }
      });
      return count;
    }

    try {
      const res = await prisma.notification.updateMany({
        where: { tenantId, userId, isRead: false },
        data: { isRead: true, readAt: new Date() },
      });
      return res.count;
    } catch (err) {
      return 0;
    }
  }

  async clearForSession(tenantId, sessionId) {
    if (process.env.DB_DISABLED === 'true' || !prisma || !prisma.notification) {
      memoryNotifications.forEach((n) => {
        if (n.tenantId === tenantId && n.sessionId === sessionId && !n.isRead) {
          n.isRead = true;
          n.readAt = new Date();
        }
      });
      return;
    }

    try {
      await prisma.notification.updateMany({
        where: { tenantId, sessionId, isRead: false },
        data: { isRead: true, readAt: new Date() },
      });
    } catch (err) {
      // Ignore in fallback
    }
  }
}

export default new NotificationRepository();
