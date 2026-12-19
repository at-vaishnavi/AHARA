const jwt = require('jsonwebtoken');
const env = require('../config/env');
const User = require('../models/User');

const PUBLIC_ROLES = ['donor', 'organisation', 'volunteer'];
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^[0-9+\-\s()]{7,15}$/;

function signAuthToken(user) {
  if (!env.jwtSecret) {
    const error = new Error('JWT_SECRET is not configured on the server.');
    error.statusCode = 500;
    throw error;
  }

  return jwt.sign(
    { id: user._id.toString(), role: user.role },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
}

/**
 * POST /api/auth/register
 * Registers a donor, organisation (pending verification), or volunteer.
 * Public registration as 'admin' is strictly rejected.
 */
async function register(req, res, next) {
  try {
    const rawName = req.body.name || req.body.fullName || '';
    const name = String(rawName).trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    const phone = String(req.body.phone || '').trim();
    const address = String(req.body.address || '').trim();

    // Normalize frontend 'recipient' alias to backend 'organisation' role
    const requestedRole = String(req.body.role || 'donor').trim().toLowerCase();
    const normalizedRole = requestedRole === 'recipient' ? 'organisation' : requestedRole;

    if (normalizedRole === 'admin') {
      return res.status(403).json({
        status: 'error',
        message: 'Admin accounts cannot be created through public registration.',
      });
    }

    if (!PUBLIC_ROLES.includes(normalizedRole)) {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid role. Allowed roles are donor, organisation, and volunteer.',
      });
    }

    if (!name) {
      return res.status(400).json({
        status: 'error',
        message: 'Name is required.',
      });
    }

    if (!email || !EMAIL_REGEX.test(email)) {
      return res.status(400).json({
        status: 'error',
        message: 'A valid email address is required.',
      });
    }

    if (!password || password.length < 6) {
      return res.status(400).json({
        status: 'error',
        message: 'Password must be at least 6 characters long.',
      });
    }

    if (phone && !PHONE_REGEX.test(phone)) {
      return res.status(400).json({
        status: 'error',
        message: 'Please provide a valid phone number.',
      });
    }

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(409).json({
        status: 'error',
        message: 'An account with this email address already exists.',
      });
    }

    const status =
      normalizedRole === 'organisation' ? 'pending_verification' : 'active';

    const userPayload = {
      name,
      email,
      password,
      phone,
      address,
      role: normalizedRole,
      status,
    };

    if (normalizedRole === 'donor' && (req.body.donorType || req.body.businessName)) {
      userPayload.donorDetails = {
        donorType: req.body.donorType,
        businessName: req.body.businessName,
      };
    }

    if (
      normalizedRole === 'organisation' &&
      (req.body.organisationName ||
        req.body.organisationType ||
        req.body.registrationNumber ||
        req.body.capacityPortions ||
        req.body.dietaryPreference)
    ) {
      userPayload.organisationDetails = {
        organisationName: req.body.organisationName,
        organisationType: req.body.organisationType,
        registrationNumber: req.body.registrationNumber,
        capacityPortions: req.body.capacityPortions
          ? Number(req.body.capacityPortions)
          : undefined,
        dietaryPreference: req.body.dietaryPreference,
      };
    }

    if (
      normalizedRole === 'volunteer' &&
      (req.body.serviceArea || req.body.transportMode)
    ) {
      userPayload.volunteerDetails = {
        serviceArea: req.body.serviceArea,
        transportMode: req.body.transportMode,
      };
    }

    const user = await User.create(userPayload);
    const token = signAuthToken(user);

    return res.status(201).json({
      status: 'success',
      message:
        normalizedRole === 'organisation'
          ? 'Organisation registered. Account is pending admin verification.'
          : 'Registration successful.',
      token,
      user: user.toJSON(),
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        status: 'error',
        message: 'An account with this email address already exists.',
      });
    }
    return next(error);
  }
}

/**
 * POST /api/auth/login
 * Authenticates an existing user and returns a signed JWT token.
 */
async function login(req, res, next) {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    if (!email || !password) {
      return res.status(400).json({
        status: 'error',
        message: 'Email and password are required.',
      });
    }

    const user = await User.findOne({ email }).select('+password');
    if (!user) {
      return res.status(401).json({
        status: 'error',
        message: 'Invalid email or password.',
      });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({
        status: 'error',
        message: 'Invalid email or password.',
      });
    }

    if (user.status === 'suspended') {
      return res.status(403).json({
        status: 'error',
        message: 'This account has been suspended.',
      });
    }

    const token = signAuthToken(user);

    return res.status(200).json({
      status: 'success',
      message: 'Login successful.',
      token,
      user: user.toJSON(),
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * GET /api/auth/me
 * Returns the currently authenticated user's profile (requires authenticateToken).
 */
function getMe(req, res) {
  return res.status(200).json({
    status: 'success',
    user: req.user.toJSON(),
  });
}

module.exports = {
  register,
  login,
  getMe,
};
