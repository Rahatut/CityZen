const express = require('express');
const router = express.Router();
const multer = require('multer');
const upload = multer({ storage: multer.memoryStorage() });
const categoryRequestController = require('../controllers/categoryRequestController');
const requireRole = require('../middleware/requireRole');
const adminOnly = requireRole('admin');
const ownIdentity = require('../middleware/ownIdentity');

// Citizen: save a complaint as a draft when AI detects an unknown category
router.post('/category-requests/draft', requireRole('citizen'), upload.array('images'), ownIdentity('citizenUid'), categoryRequestController.saveDraftComplaint);

// Admin: list category requests (filter by ?status=pending|approved|rejected)
router.get('/category-requests', adminOnly, categoryRequestController.getPendingRequests);

// Admin: approve a pending category request
router.patch('/category-requests/:id/approve', adminOnly, categoryRequestController.approveRequest);

// Admin: reject a pending category request
router.patch('/category-requests/:id/reject', adminOnly, categoryRequestController.rejectRequest);

module.exports = router;
