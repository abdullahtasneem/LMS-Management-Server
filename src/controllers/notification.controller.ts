/**
 * Targeted Notifications API Controller
 * Supports topbar notification bell polling (/api/notifications/unread) and read acknowledgement.
 */

const _notificationRepository_mod = require('../repositories/notification.repository');


const notificationRepository = _notificationRepository_mod?.default || _notificationRepository_mod;
const _logger_mod = require('../utils/logger');

const logger = _logger_mod?.default || _logger_mod;

class NotificationController {
  /**
   * GET /api/notifications/unread
   */
  async getUnread(req, res) {
    try {
      if (!req.user || !req.tenant) {
        return res.json({ success: true, unreadCount: 0, notifications: [] });
      }

      const notifications = await notificationRepository.listUnreadForUser(req.tenant.id, req.user.id, { limit: 25 });
      return res.json({
        success: true,
        unreadCount: notifications.length,
        notifications,
      });
    } catch (err) {
      logger.error('Error fetching unread notifications:', err);
      return res.status(500).json({ success: false, unreadCount: 0, notifications: [] });
    }
  }

  /**
   * POST /api/notifications/:id/read
   */
  async markRead(req, res) {
    try {
      if (!req.user || !req.tenant) {
        return res.status(401).json({ success: false, message: 'Authentication required' });
      }
      const updated = await notificationRepository.markAsRead(req.tenant.id, req.user.id, req.params.id);
      return res.json({ success: true, updated });
    } catch (err) {
      return res.status(500).json({ success: false, message: err.message });
    }
  }

  /**
   * POST /api/notifications/read-all
   */
  async markAllRead(req, res) {
    try {
      if (!req.user || !req.tenant) {
        return res.status(401).json({ success: false, message: 'Authentication required' });
      }
      const count = await notificationRepository.markAllAsRead(req.tenant.id, req.user.id);
      return res.json({ success: true, markedCount: count });
    } catch (err) {
      return res.status(500).json({ success: false, message: err.message });
    }
  }
}

export default new NotificationController();
