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

/**
 * Restricts route access to verified, active organisations.
 * Blocks pending_verification and suspended organisation accounts.
 */
function requireVerifiedOrganisation(req, res, next) {
  if (!req.user || req.user.role !== 'organisation') {
    return res.status(403).json({
      status: 'error',
      message: 'Only verified recipient organisations can perform this action.',
    });
  }
  if (req.user.status === 'pending_verification') {
    return res.status(403).json({
      status: 'error',
      message:
        'Your organisation account is pending admin verification and cannot claim donations yet.',
    });
  }
  if (req.user.status !== 'active') {
    return res.status(403).json({
      status: 'error',
      message: 'Your organisation account is not active.',
    });
  }
  return next();
}

/**
 * Restricts route access to active volunteers.
 */
function requireActiveVolunteer(req, res, next) {
  if (!req.user || req.user.role !== 'volunteer') {
    return res.status(403).json({
      status: 'error',
      message: 'Only volunteers can perform this action.',
    });
  }
  if (req.user.status !== 'active') {
    return res.status(403).json({
      status: 'error',
      message: 'Your volunteer account is not active.',
    });
  }
  return next();
}

module.exports = {
  authenticateToken,
  authorizeRoles,
  requireVerifiedOrganisation,
  requireActiveVolunteer,
};
