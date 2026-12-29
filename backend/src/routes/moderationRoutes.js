const express = require('express');
const router = express.Router();
const moderationController = require('../controllers/moderationController');
const requireRole = require('../middleware/requireRole');
const adminOnly = requireRole('admin');
// Get all users with strikes > 0 (offenders)
router.get('/offenders', adminOnly, moderationController.getOffenders);

// Admin routes for user moderation
// Add strike to a user (admin only)
router.post('/strike', adminOnly, moderationController.addStrike);

// Ban a user permanently (admin only)
router.post('/ban', adminOnly, moderationController.banUser);

// Unban a user (admin only)
router.post('/unban', adminOnly, moderationController.unbanUser);

// Get user moderation info (strikes, ban status)
router.get('/user/:citizenUid', adminOnly, moderationController.getUserModerationInfo);

// Get all banned users
router.get('/banned-users', adminOnly, moderationController.getBannedUsers);

// Get current user's own moderation info (citizen accessible)
router.get('/my-strikes/:citizenUid', moderationController.getMyModerationInfo);

module.exports = router;
