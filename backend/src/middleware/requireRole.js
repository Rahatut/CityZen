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

// Allows the request only for a signed-in user whose database role is listed.
function requireRole(...roles) {
  return async (req, res, next) => {
    const [scheme, idToken] = (req.headers.authorization || '').split(' ');
    if (scheme !== 'Bearer' || !idToken) {
      return res.status(401).json({ message: 'Please log in again.' });
    }

    try {
      const auth = firebaseAuth();
      let uid;
      try {
        ({ uid } = await auth.verifyIdToken(idToken));
      } catch (error) {
        console.warn('Sign-in check failed:', error.code || error.message);
        return res.status(401).json({ message: 'Please log in again.' });
      }

      const user = await User.findOne({ where: { firebaseUid: uid } });
      if (!user || !roles.includes(user.role)) {
        return res.status(403).json({ message: 'You do not have permission to do this.' });
      }

      req.user = { uid, role: user.role };
      return next();
    } catch (error) {
      return next(error);
    }
  };
}

module.exports = requireRole;
