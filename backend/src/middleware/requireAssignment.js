const { Authority, ComplaintAssignment } = require('../models');

// Use after requireRole('authority'): the complaint must belong to their department.
async function requireAssignment(req, res, next) {
  try {
    const authority = await Authority.findOne({ where: { UserFirebaseUid: req.user.uid } });
    const assignment = authority && await ComplaintAssignment.findOne({
      where: { complaintId: req.params.id, authorityCompanyId: authority.authorityCompanyId },
    });
    if (!assignment) {
      return res.status(403).json({ message: 'This complaint is not assigned to your department.' });
    }
    return next();
  } catch (error) {
    return next(error);
  }
}

module.exports = requireAssignment;
