const mongoose = require('mongoose');

const FOOD_CATEGORIES = [
  'Cooked Meal',
  'Fresh Produce',
  'Packaged Dry Food',
  'Baked Goods',
  'Dairy & Beverages',
];

const DIETARY_TYPES = ['Vegetarian', 'Non-Vegetarian', 'Vegan'];

const DONATION_STATUSES = [
  'Available',
  'Requested',
  'Accepted',
  'Collected',
  'Distributed',
  'Reviewed',
  'Completed',
  'Cancelled',
  'Expired',
];

const DELIVERY_STATUSES = [
  'Unassigned',
  'Assigned',
  'PickedUp',
  'Delivered',
  'Cancelled',
  'SelfDelivery',
];

const donationSchema = new mongoose.Schema(
  {
    foodName: {
      type: String,
      required: [true, 'Food name is required.'],
      trim: true,
      maxlength: 140,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 600,
      default: '',
    },
    category: {
      type: String,
      enum: FOOD_CATEGORIES,
      required: [true, 'Food category is required.'],
    },
    quantity: {
      type: String,
      required: [true, 'Quantity description is required.'],
      trim: true,
      maxlength: 80,
    },
    portions: {
      type: Number,
      required: [true, 'Estimated number of portions is required.'],
      min: [1, 'At least 1 portion is required.'],
    },
    dietaryType: {
      type: String,
      enum: DIETARY_TYPES,
      required: [true, 'Dietary classification is required.'],
    },
    preparedAt: {
      type: Date,
      required: [true, 'Preparation date and time are required.'],
    },
    storageNeeds: {
      type: String,
      required: [true, 'Storage and handling details are required.'],
      trim: true,
      maxlength: 120,
    },
    allergens: {
      type: [String],
      required: [true, 'Allergen information is required.'],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length > 0,
        message: 'Specify known allergens or "Not sure / May contain traces".',
      },
    },
    imageUrl: {
      type: String,
      trim: true,
      default: '',
    },
    imageUrls: {
      type: [String],
      default: [],
      validate: {
        validator: (arr) => !arr || arr.length <= 5,
        message: 'A donation can have at most 5 food photos.',
      },
    },
    areaName: {
      type: String,
      required: [true, 'Approximate pickup area is required.'],
      trim: true,
      maxlength: 120,
    },
    location: {
      lat: { type: Number, default: null },
      lng: { type: Number, default: null },
    },
    fullAddress: {
      type: String,
      required: [true, 'Exact pickup address is required.'],
      trim: true,
      maxlength: 300,
    },
    pickupStart: {
      type: Date,
      required: [true, 'Pickup start time is required.'],
    },
    pickupDeadline: {
      type: Date,
      required: [true, 'Safe collection deadline is required.'],
    },
    isUntouchedConfirmed: {
      type: Boolean,
      required: [true, 'You must confirm the food is untouched and unserved.'],
      validate: {
        validator: (val) => val === true,
        message: 'Only untouched, unserved surplus food can be donated on AHARA.',
      },
    },
    isFree: {
      type: Boolean,
      default: true,
      immutable: true,
    },
    donor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    claimedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    rejectedBy: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
    acceptedAt: {
      type: Date,
      default: null,
    },
    collectedAt: {
      type: Date,
      default: null,
    },
    distributedAt: {
      type: Date,
      default: null,
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
    review: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Review',
      default: null,
    },
    delivery: {
      volunteer: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        default: null,
      },
      status: {
        type: String,
        enum: DELIVERY_STATUSES,
        default: 'Unassigned',
      },
      assignedAt: { type: Date, default: null },
      pickedUpAt: { type: Date, default: null },
      deliveredAt: { type: Date, default: null },
      cancelledAt: { type: Date, default: null },
      cancellationNote: { type: String, trim: true, default: '' },
      reopenBlockedReason: { type: String, trim: true, default: '' },
      windowExpiresAt: { type: Date, default: null },
      selfDeliveryAt: { type: Date, default: null },
      proofImages: {
        type: [String],
        default: [],
        validate: {
          validator: (arr) => !arr || arr.length <= 5,
          message: 'A maximum of 5 delivery proof photos can be uploaded.',
        },
      },
      proofUploadedAt: { type: Date, default: null },
    },
    status: {
      type: String,
      enum: DONATION_STATUSES,
      default: 'Available',
    },
  },
  {
    timestamps: true,
  }
);

donationSchema.index({ status: 1, pickupDeadline: 1, createdAt: -1 });
donationSchema.index({ donor: 1, createdAt: -1 });

const Donation = mongoose.model('Donation', donationSchema);

module.exports = Donation;
module.exports.FOOD_CATEGORIES = FOOD_CATEGORIES;
module.exports.DIETARY_TYPES = DIETARY_TYPES;
module.exports.DONATION_STATUSES = DONATION_STATUSES;
module.exports.DELIVERY_STATUSES = DELIVERY_STATUSES;
module.exports.DONATION_STATUSES = DONATION_STATUSES;
