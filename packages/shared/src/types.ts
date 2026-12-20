import type {
  BusinessModel,
  DealType,
  PaymentStatus,
  PropertyStatus,
  PropertyTag,
  Role,
} from './constants';

export interface UserDto {
  id: string;
  role: Role | null;
  fullName: string | null;
  phone: string | null;
  email: string | null;
  locale: 'he' | 'en';
  hasPreferences: boolean;
  propertyCount: number;
}

export interface AuthResponse {
  accessToken: string;
  user: UserDto;
  isNewUser: boolean;
}

export interface CityDto {
  id: number;
  slug: string;
  nameHe: string;
  nameEn: string;
  lat: number;
  lng: number;
}

export interface StreetDto {
  id: number;
  cityId: number;
  nameHe: string;
  nameEn: string;
}

export interface PropertyImageDto {
  id: string;
  url: string;
  order: number;
}

export interface PropertyDto {
  id: string;
  status: PropertyStatus;
  dealType: DealType;
  cityId: number;
  city: CityDto;
  streetId: number | null;
  streetName: string;
  houseNumber: string;
  floor: number | null;
  totalFloors: number | null;
  rooms: number;
  sqftBuilt: number;
  sqftLot: number | null;
  basementSqft: number | null;
  buildYear: number | null;
  renovationYear: number | null;
  kitchenBrand: string | null;
  brands: string[];
  tags: PropertyTag[];
  description: string | null;
  askingPrice: number | null;
  systemValPrice: number | null;
  valuation: ValuationResult | null;
  businessModel: BusinessModel;
  images: PropertyImageDto[];
  publishedAt: string | null;
  createdAt: string;
}

export interface ValuationAdjustment {
  key: 'renovation' | 'newBuild' | 'oldBuild' | 'brands' | 'tags' | 'floor';
  pct: number;
}

export interface ComparableDeal {
  street: string;
  rooms: number;
  sqft: number;
  dealPrice: number;
  dealDate: string;
  /** Metres from the property, when the deal has coordinates. */
  distanceM?: number;
}

/** How local the comparable deals behind an estimate are. */
export type ValuationScope = 'street' | 'radius' | 'city';

export interface NearbyDealsDto {
  /** Null when there are too few deals to show. */
  scope: ValuationScope | null;
  deals: ComparableDeal[];
}

export type PriceAdviceAction = 'hold' | 'reduce' | 'raise';

export interface PriceAdviceDto {
  action: PriceAdviceAction;
  /** Price to apply for "reduce" / "raise"; the current asking price for "hold". */
  suggestedPrice: number;
  /** Suggested change vs. the current asking price, in percent. */
  deltaPct: number;
  reason: 'aboveRange' | 'aboveMarketSlowInterest' | 'belowMarketStrongInterest' | 'onTrack';
}

export interface ValuationResult {
  dealType: DealType;
  estimate: number;
  low: number;
  high: number;
  pricePerSqm: number;
  comparablesCount: number;
  confidence: 'high' | 'medium' | 'low';
  /** Absent on valuations stored before comparable tiers existed. */
  scope?: ValuationScope;
  adjustments: ValuationAdjustment[];
  comparables: ComparableDeal[];
  computedAt: string;
}

/** A card in the buyer's swipe feed. Never contains seller identity or house number. */
export interface FeedCard {
  id: string;
  dealType: DealType;
  city: Pick<CityDto, 'id' | 'nameHe' | 'nameEn'>;
  streetName: string;
  floor: number | null;
  totalFloors: number | null;
  rooms: number;
  sqftBuilt: number;
  buildYear: number | null;
  renovationYear: number | null;
  kitchenBrand: string | null;
  brands: string[];
  tags: PropertyTag[];
  description: string | null;
  askingPrice: number;
  marketEstimate: number | null;
  images: string[];
  matchScore: number;
  goodDeal: boolean;
}

export interface SwipeResponse {
  action: 'like' | 'pass';
  matchId: string | null;
}

export interface SellerContact {
  fullName: string | null;
  phone: string | null;
  email: string | null;
}

export interface MatchDto {
  id: string;
  createdAt: string;
  paidAccess: boolean;
  paidAt: string | null;
  property: FeedCard;
  /** Present only after payment. */
  fullAddress: string | null;
  geo: { lat: number; lng: number } | null;
  seller: SellerContact | null;
}

export interface CheckoutResponse {
  paymentId: string;
  checkoutUrl: string;
  amount: number;
  currency: string;
}

export interface PaymentDto {
  id: string;
  matchId: string;
  amount: number;
  currency: string;
  provider: string;
  status: PaymentStatus;
  createdAt: string;
  completedAt: string | null;
}

export interface PropertyStatsDto {
  views: number;
  likes: number;
  passes: number;
  paidLeads: number;
  matchingBuyers: number;
  askingVsMarketPct: number | null;
  /** Null when the listing has no valuation or no asking price. */
  priceAdvice: PriceAdviceDto | null;
  dailyViews: { date: string; views: number; likes: number }[];
}

export interface InterestedBuyerDto {
  matchId: string;
  createdAt: string;
  paidAccess: boolean;
  /** First name only until the buyer pays; full details after. */
  displayName: string;
  phone: string | null;
  email: string | null;
  budget: { min: number | null; max: number | null } | null;
}

export interface AdminKpisDto {
  users: { total: number; sellers: number; buyers: number; newLast7d: number };
  properties: Record<PropertyStatus, number>;
  likes: number;
  passes: number;
  paidLeads: number;
  revenue: number;
  likeToPaidPct: number;
  revenueSeries: { date: string; revenue: number; leads: number }[];
}

export interface Paginated<T> {
  items: T[];
  total: number;
}
