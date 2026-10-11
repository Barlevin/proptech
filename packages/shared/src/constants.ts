export const LEAD_PRICE_ILS = 400;
export const CURRENCY = 'ILS';

export const ROLES = ['seller', 'buyer', 'admin'] as const;
export type Role = (typeof ROLES)[number];

export const DEAL_TYPES = ['sale', 'rent'] as const;
export type DealType = (typeof DEAL_TYPES)[number];

export const BUSINESS_MODELS = ['diy', 'brokerage'] as const;
export type BusinessModel = (typeof BUSINESS_MODELS)[number];

export const PROPERTY_STATUSES = ['draft', 'pending', 'active', 'sold', 'rejected'] as const;
export type PropertyStatus = (typeof PROPERTY_STATUSES)[number];

export const SWIPE_ACTIONS = ['like', 'pass'] as const;
export type SwipeAction = (typeof SWIPE_ACTIONS)[number];

export const PAYMENT_STATUSES = ['pending', 'succeeded', 'failed'] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const PROPERTY_TAGS = [
  'parking',
  'elevator',
  'balcony',
  'safeRoom',
  'storage',
  'airConditioning',
  'accessible',
  'garden',
  'furnished',
  'petsAllowed',
] as const;
export type PropertyTag = (typeof PROPERTY_TAGS)[number];

export const KITCHEN_BRANDS = [
  'Regba',
  'Ikea',
  'Scavolini',
  'Snaidero',
  'Poggenpohl',
  'Custom',
  'Other',
] as const;

export const FINISH_BRANDS = [
  'Caesarstone',
  'Grohe',
  'Hansgrohe',
  'Bosch',
  'Miele',
  'Siemens',
  'Electra',
  'Tadiran',
  'Villeroy & Boch',
  'Duravit',
] as const;

export const ROOM_OPTIONS = [1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, 5.5, 6, 7] as const;
