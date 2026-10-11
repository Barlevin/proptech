import { z } from 'zod';
import {
  BUSINESS_MODELS,
  DEAL_TYPES,
  PROPERTY_STATUSES,
  PROPERTY_TAGS,
  SWIPE_ACTIONS,
} from './constants';

const currentYear = new Date().getFullYear();

/** Normalizes Israeli mobile numbers (050-1234567, 0501234567, +972501234567) to E.164. */
export function normalizeIsraeliPhone(input: string): string | null {
  const digits = input.replace(/[^\d+]/g, '');
  let local: string;
  if (digits.startsWith('+972')) local = digits.slice(4);
  else if (digits.startsWith('972')) local = digits.slice(3);
  else if (digits.startsWith('0')) local = digits.slice(1);
  else return null;
  if (!/^5\d{8}$/.test(local)) return null;
  return `+972${local}`;
}

export const phoneSchema = z
  .string()
  .trim()
  .transform((value, ctx) => {
    const normalized = normalizeIsraeliPhone(value);
    if (!normalized) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'invalid_phone' });
      return z.NEVER;
    }
    return normalized;
  });

export const otpRequestSchema = z.object({ phone: phoneSchema });

export const otpVerifySchema = z.object({
  phone: phoneSchema,
  code: z.string().regex(/^\d{6}$/, 'invalid_code'),
});

export const googleAuthSchema = z.object({ credential: z.string().min(10) });

export const profileUpdateSchema = z.object({
  fullName: z.string().trim().min(2).max(80).optional(),
  email: z.string().trim().email().optional().or(z.literal('')),
  role: z.enum(['seller', 'buyer']).optional(),
  locale: z.enum(['he', 'en']).optional(),
});

const tagsSchema = z.array(z.enum(PROPERTY_TAGS)).max(PROPERTY_TAGS.length);

export const propertyInputSchema = z.object({
  dealType: z.enum(DEAL_TYPES),
  cityId: z.number().int().positive(),
  streetId: z.number().int().positive().nullable().optional(),
  streetName: z.string().trim().min(2).max(80),
  houseNumber: z.string().trim().min(1).max(10),
  floor: z.number().int().min(-2).max(80).nullable().optional(),
  totalFloors: z.number().int().min(0).max(80).nullable().optional(),
  rooms: z.number().min(1).max(15),
  sqftBuilt: z.number().int().min(10).max(2000),
  sqftLot: z.number().int().min(0).max(20000).nullable().optional(),
  basementSqft: z.number().int().min(0).max(1000).nullable().optional(),
  buildYear: z.number().int().min(1900).max(currentYear + 5).nullable().optional(),
  renovationYear: z.number().int().min(1950).max(currentYear).nullable().optional(),
  kitchenBrand: z.string().max(40).nullable().optional(),
  brands: z.array(z.string().max(40)).max(20).default([]),
  tags: tagsSchema.default([]),
  description: z.string().max(2000).nullable().optional(),
  askingPrice: z.number().int().min(1000).max(200_000_000).nullable().optional(),
  businessModel: z.enum(BUSINESS_MODELS).default('diy'),
});
export type PropertyInput = z.infer<typeof propertyInputSchema>;

export const propertyDraftSchema = propertyInputSchema.partial();
export type PropertyDraft = z.infer<typeof propertyDraftSchema>;

/** Minimum needed to create a draft (address + core details); the rest is filled in later wizard steps. */
export const propertyCreateSchema = propertyInputSchema.partial().required({
  dealType: true,
  cityId: true,
  streetName: true,
  houseNumber: true,
  rooms: true,
  sqftBuilt: true,
});
export type PropertyCreate = z.infer<typeof propertyCreateSchema>;

export const buyerPreferencesSchema = z
  .object({
    dealType: z.enum(DEAL_TYPES),
    cityId: z.number().int().positive(),
    minPrice: z.number().int().min(0).nullable().optional(),
    maxPrice: z.number().int().min(0).nullable().optional(),
    minRooms: z.number().min(0).max(15).nullable().optional(),
    minSqft: z.number().int().min(0).max(2000).nullable().optional(),
    radiusKm: z.number().int().min(1).max(50).nullable().optional(),
    requiredTags: tagsSchema.default([]),
  })
  .refine((v) => v.minPrice == null || v.maxPrice == null || v.minPrice <= v.maxPrice, {
    message: 'price_range',
    path: ['maxPrice'],
  });
export type BuyerPreferencesInput = z.infer<typeof buyerPreferencesSchema>;

export const swipeSchema = z.object({
  propertyId: z.string().uuid(),
  action: z.enum(SWIPE_ACTIONS),
});

export const propertyStatusUpdateSchema = z.object({
  status: z.enum(PROPERTY_STATUSES),
});

export const adminUserUpdateSchema = z.object({
  role: z.enum(['seller', 'buyer', 'admin']).optional(),
  isBlocked: z.boolean().optional(),
});
