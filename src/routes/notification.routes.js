const express = require('express');
const router = express.Router();
const notificationController = require('../controllers/notification.controller');

router.get('/unread', (req, res) => notificationController.getUnread(req, res));
router.post('/read-all', (req, res) => notificationController.markAllRead(req, res));
router.post('/:id/read', (req, res) => notificationController.markRead(req, res));

module.exports = router;
