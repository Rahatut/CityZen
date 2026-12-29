// Replace the user ID sent by the client with the signed-in user's ID.
// On multipart routes, place it after multer so that req.body is already parsed.
const ownIdentity = (field) => (req, res, next) => {
  req.body = { ...req.body, [field]: req.user.uid };
  next();
};

module.exports = ownIdentity;
