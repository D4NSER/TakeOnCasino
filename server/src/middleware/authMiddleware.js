const jwt = require('jsonwebtoken');
const config = require('../config');
const { unauthorized } = require('../helpers/errors');

const authMiddleware = (req, res, next) => {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return next(unauthorized('UNAUTHORIZED', 'Missing token'));

  try {
    const decoded = jwt.verify(token, config.JWT_SECRET);
    req.userId = decoded.userId;
    req.userRole = decoded.role || 'user';
    next();
  } catch (error) {
    next(unauthorized('INVALID_TOKEN', 'Invalid or expired token'));
  }
};

module.exports = authMiddleware;
