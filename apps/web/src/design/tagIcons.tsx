import {
  Accessibility,
  ArrowUpDown,
  Car,
  Package,
  PawPrint,
  ShieldCheck,
  Snowflake,
  Sofa,
  Sun,
  Trees,
  type LucideIcon,
} from 'lucide-react';
import type { PropertyTag } from '@proptech/shared';

export const TAG_ICONS: Record<PropertyTag, LucideIcon> = {
  parking: Car,
  elevator: ArrowUpDown,
  balcony: Sun,
  safeRoom: ShieldCheck,
  storage: Package,
  airConditioning: Snowflake,
  accessible: Accessibility,
  garden: Trees,
  furnished: Sofa,
  petsAllowed: PawPrint,
};
