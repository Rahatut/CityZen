
const express = require('express');
const router = express.Router();
const complaintController = require('../controllers/complaintController');
const categoryController = require('../controllers/categoryController');
const departmentController = require('../controllers/departmentController');
const requireRole = require('../middleware/requireRole');
const adminOnly = requireRole('admin');
const requireAssignment = require('../middleware/requireAssignment');
const ownIdentity = require('../middleware/ownIdentity');
const citizenOnly = requireRole('citizen');
const signedIn = requireRole('citizen', 'authority', 'admin');
const asCitizen = ownIdentity('citizenUid');
const multer = require('multer'); // Import multer
const upload = multer({ storage: multer.memoryStorage() }); // Configure multer for memory storage

// Admin analytics: department and category stats
router.get('/departments/performance', adminOnly, departmentController.getDepartmentPerformanceStats);
router.get('/categories/stats', adminOnly, categoryController.getCategoryStats);

// Create complaint with images
router.post('/complaints', citizenOnly, upload.array('images'), asCitizen, complaintController.createComplaint);
router.post('/complaints/check-duplicate', complaintController.checkDuplicateComplaints);

// Get all categories
router.get('/complaints/categories', categoryController.getCategories);
router.post('/complaints/categories', adminOnly, categoryController.createCategory);
// Update departments for a category
router.put('/complaints/categories/:id/departments', adminOnly, categoryController.updateCategoryDepartments);
router.delete('/complaints/categories/:id', adminOnly, categoryController.deleteCategory);
router.get('/complaints/recommend-authorities', complaintController.getRecommendedAuthorities);

// Departments (Authority companies)
router.get('/departments', departmentController.getDepartments);
router.post('/departments', adminOnly, departmentController.createDepartment);
router.put('/departments/:id', adminOnly, departmentController.updateDepartment);
router.delete('/departments/:id', adminOnly, departmentController.deleteDepartment);

// Admin KPIs
router.get('/admin/kpis', adminOnly, complaintController.getAdminKpis);
router.get('/admin/kpis/details', adminOnly, complaintController.getAdminKpiDetails);
router.get('/admin/moderation', adminOnly, complaintController.getModerationOverview);

// Department performance stats (Admin)
router.get('/admin/departments/stats', adminOnly, departmentController.getDepartmentPerformanceStats);
router.get('/admin/analytics', adminOnly, complaintController.getAdminAnalytics);

// Get all complaints (with filtering and pagination)
router.get('/complaints', complaintController.getAllComplaints);

// Get complaints by citizen ID (placed before generic :id route to avoid conflicts)
router.get('/complaints/citizen/:citizenUid', complaintController.getComplaintsByCitizen);

// Get complaints assigned to authority company
router.get('/complaints/authority/:authorityCompanyId', complaintController.getComplaintsByAuthority);

// Get reported complaints (Admin) - must be before :id route
router.get('/complaints/reports', adminOnly, complaintController.getReportedComplaints);

// Update report status (Admin)
router.patch('/complaints/reports/:id', adminOnly, complaintController.updateReportStatus);

// Get appeals (Admin)
router.get('/complaints/appeals', adminOnly, complaintController.getAppeals);

// Update appeal status (Admin)
router.patch('/complaints/appeals/:id', adminOnly, complaintController.updateAppealStatus);

// Download generated misconduct report PDF
router.get('/complaints/:id/misconduct-report/download', complaintController.downloadMisconductReport);

// Get complaint by ID
router.get('/complaints/:id', complaintController.getComplaintById);

// Update complaint status (with optional proof images)
router.patch('/complaints/:id/status', requireRole('authority'), requireAssignment, upload.array('images'), complaintController.updateComplaintStatus);

// Rate complaint
router.post('/complaints/:id/rate', citizenOnly, asCitizen, complaintController.rateComplaint);

// Appeal complaint (with optional proof images)
router.post('/complaints/:id/appeal', citizenOnly, upload.array('images'), asCitizen, complaintController.appealComplaint);

// Upvote complaint
router.post('/complaints/:id/upvote', signedIn, asCitizen, complaintController.upvoteComplaint);

// Bump complaint
router.post('/complaints/:id/bump', citizenOnly, asCitizen, complaintController.bumpComplaint);

// Report complaint
router.post('/complaints/:id/report', signedIn, ownIdentity('reportedBy'), complaintController.reportComplaint);

// Delete complaint
router.delete('/complaints/:id', requireRole('citizen', 'admin'), complaintController.deleteComplaint);

// Add evidence to complaint (new route)
router.post('/complaints/:id/evidence', citizenOnly, upload.array('images'), complaintController.addEvidenceToComplaint);

module.exports = router;