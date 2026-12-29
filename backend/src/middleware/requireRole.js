const { getApps, initializeApp } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');
const env = require('../config/env');
const { User } = require('../models');

// Verifying ID tokens needs only the project ID, not a service account.
function firebaseAuth() {
  if (!env.firebase.projectId) throw new Error('FIREBASE_PROJECT_ID is not set');
  if (!getApps().length) initializeApp({ projectId: env.firebase.projectId });
  return getAuth();
}

// Returns the verified token, or null after replying 401.
async function verifyIdToken(req, res) {
  const [scheme, idToken] = (req.headers.authorization || '').split(' ');
  if (scheme === 'Bearer' && idToken) {
    const auth = firebaseAuth();
    try {
      return await auth.verifyIdToken(idToken);
    } catch (error) {
      console.warn('Sign-in check failed:', error.code || error.message);
    }
  }
  res.status(401).json({ message: 'Please log in again.' });
  return null;
}

// For signup: a Firebase sign-in is enough, no database profile yet.
async function requireSignIn(req, res, next) {
  try {
    const token = await verifyIdToken(req, res);
    if (!token) return;
    req.user = { uid: token.uid, email: token.email };
    return next();
  } catch (error) {
    return next(error);
  }
}

// Allows the request only for a signed-in user whose database role is listed.
function requireRole(...roles) {
  return async (req, res, next) => {
    try {
      const token = await verifyIdToken(req, res);
      if (!token) return;

      const user = await User.findOne({ where: { firebaseUid: token.uid } });
      if (!user || !roles.includes(user.role)) {
        return res.status(403).json({ message: 'You do not have permission to do this.' });
      }

      req.user = { uid: token.uid, role: user.role };
      return next();
    } catch (error) {
      return next(error);
    }
  };
}

module.exports = requireRole;
module.exports.requireSignIn = requireSignIn;
