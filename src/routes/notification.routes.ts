const express = require('express');
const router = express.Router();
const _notificationController_mod = require('../controllers/notification.controller');

const notificationController = _notificationController_mod?.default || _notificationController_mod;

router.get('/unread', (req, res) => notificationController.getUnread(req, res));
router.post('/read-all', (req, res) => notificationController.markAllRead(req, res));
router.post('/:id/read', (req, res) => notificationController.markRead(req, res));

export default router;
