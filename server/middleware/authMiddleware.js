const jwt = require('jsonwebtoken');
const env = require('../config/env');
const User = require('../models/User');

/**
 * Verifies the Bearer JWT token from the Authorization header
 * and attaches the authenticated user document to req.user.
 */
async function authenticateToken(req, res, next) {
  try {
    if (!env.jwtSecret) {
      const error = new Error('JWT_SECRET is not configured on the server.');
      error.statusCode = 500;
      return next(error);
    }

    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        status: 'error',
        message: 'Authentication required. Please provide a valid Bearer token.',
      });
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      return res.status(401).json({
        status: 'error',
        message: 'Authentication token is missing.',
      });
    }

    let decoded;
    try {
      decoded = jwt.verify(token, env.jwtSecret);
    } catch {
      return res.status(401).json({
        status: 'error',
        message: 'Invalid or expired authentication token.',
      });
    }

    const user = await User.findById(decoded.id);
    if (!user) {
      return res.status(401).json({
        status: 'error',
        message: 'User account no longer exists.',
      });
    }

    if (user.status === 'suspended') {
      return res.status(403).json({
        status: 'error',
        message: 'This account has been suspended.',
      });
    }

    req.user = user;
    return next();
  } catch (error) {
    return next(error);
  }
}

/**
 * Restricts route access to users with one of the allowed roles.
 */
function authorizeRoles(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        status: 'error',
        message: 'You do not have permission to perform this action.',
      });
    }
    return next();
  };
}

module.exports = {
  authenticateToken,
  authorizeRoles,
};
