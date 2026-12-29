// backend/src/routes/authRoutes.js
const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { requireSignIn } = require('../middleware/requireRole');

// Check if OTP is required for login (within 24 hours of last OTP verification)
router.post('/auth/otp/is-required', authController.isOtpRequired);

router.post('/auth/signup/request-otp', requireSignIn, authController.requestSignupOtp);
router.post('/auth/login/request-otp', authController.requestLoginOtp);
router.post('/auth/otp/verify', authController.verifyOtpChallenge);

// Backward-compatible OTP routes
router.post('/request-otp', authController.requestOtp);
router.post('/verify-otp', authController.verifyOtp);

// 2. LOGIN: GET /api/auth/users/:firebaseUid (NEW ROUTE)
// Fetches the user's profile and role using the UID from successful Firebase login.
router.get('/users/:firebaseUid', authController.getProfileByUid);

// 3. LOGOUT: POST /api/auth/logout
router.post('/auth/logout', authController.logout);

module.exports = router;