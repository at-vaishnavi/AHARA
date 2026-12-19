// Application-wide constants for AHARA

export const USER_ROLES = {
  DONOR: 'donor',
  RECIPIENT: 'recipient',
  VOLUNTEER: 'volunteer',
  ADMIN: 'admin',
};

export const ROLE_OPTIONS = [
  {
    value: USER_ROLES.DONOR,
    label: 'Food Donor',
    description: 'Households, restaurants, caterers, and event organisers sharing surplus food.',
  },
  {
    value: USER_ROLES.RECIPIENT,
    label: 'Recipient Organisation',
    description: 'NGOs, orphanages, old-age homes, and shelters receiving food for people in need.',
  },
  {
    value: USER_ROLES.VOLUNTEER,
    label: 'Volunteer',
    description: 'Community helpers transporting accepted donations from donors to organisations.',
  },
];

export const DONOR_TYPES = [
  'Individual Household',
  'Restaurant / Hotel',
  'Catering Service',
  'Wedding / Event Organiser',
  'Other Food Establishment',
];

export const ORGANISATION_TYPES = [
  'NGO',
  'Orphanage',
  'Old-Age Home',
  'Homeless Shelter',
  'Community Welfare Organisation',
  'Charitable Institution',
];

export const DIETARY_PREFERENCES = [
  'Vegetarian Only',
  'Both Vegetarian & Non-Vegetarian',
  'Non-Vegetarian Preferred',
];

export const DONATION_STATUSES = [
  'Available',
  'Requested',
  'Accepted',
  'Volunteer Assigned',
  'Ready for Pickup',
  'Picked Up',
  'Delivered',
  'Completed',
  'Cancelled',
  'Expired',
];
