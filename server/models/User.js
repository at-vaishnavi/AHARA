const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const USER_ROLES = ['donor', 'organisation', 'volunteer', 'admin'];
const ACCOUNT_STATUSES = ['active', 'pending_verification', 'suspended'];

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required.'],
      trim: true,
      maxlength: 120,
    },
    email: {
      type: String,
      required: [true, 'Email address is required.'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Please provide a valid email address.'],
    },
    password: {
      type: String,
      required: [true, 'Password is required.'],
      minlength: [6, 'Password must be at least 6 characters.'],
      select: false,
    },
    phone: {
      type: String,
      trim: true,
      default: '',
    },
    address: {
      type: String,
      trim: true,
      default: '',
    },
    role: {
      type: String,
      enum: USER_ROLES,
      default: 'donor',
    },
    status: {
      type: String,
      enum: ACCOUNT_STATUSES,
      default: 'active',
    },
    donorDetails: {
      donorType: { type: String, trim: true },
      businessName: { type: String, trim: true },
    },
    organisationDetails: {
      organisationName: { type: String, trim: true, default: '' },
      organisationType: { type: String, trim: true, default: '' },
      description: { type: String, trim: true, maxlength: 500, default: '' },
      registrationNumber: { type: String, trim: true, default: '' },
      capacityPortions: { type: Number },
      dietaryPreference: { type: String, trim: true, default: '' },
      foodRequirements: { type: String, trim: true, maxlength: 300, default: '' },
      location: {
        lat: { type: Number, default: null },
        lng: { type: Number, default: null },
      },
    },
    volunteerDetails: {
      serviceArea: { type: String, trim: true },
      transportMode: { type: String, trim: true },
      location: {
        lat: { type: Number, default: null },
        lng: { type: Number, default: null },
      },
    },
  },
  {
    timestamps: true,
  }
);

// Hash password before saving if it was created or modified
userSchema.pre('save', async function hashPassword(next) {
  if (!this.isModified('password')) {
    return next();
  }
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
  return next();
});

// Compare candidate plain-text password against stored bcrypt hash
userSchema.methods.comparePassword = async function comparePassword(candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

// Never expose password hash or internal version field in JSON responses
userSchema.set('toJSON', {
  transform: (doc, ret) => {
    delete ret.password;
    delete ret.__v;
    return ret;
  },
});

const User = mongoose.model('User', userSchema);

module.exports = User;
module.exports.USER_ROLES = USER_ROLES;
module.exports.ACCOUNT_STATUSES = ACCOUNT_STATUSES;
