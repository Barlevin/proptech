import type { ReactNode } from 'react';
import type { FieldError } from 'react-hook-form';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import type { PropertyDraft, PropertyDto } from '@proptech/shared';
import { ActionBar, Button } from '../../design';
import type { usePropertyMutations } from './api';

export const STEPS = ['location', 'details', 'features', 'photos', 'price', 'review'] as const;
export type StepKey = (typeof STEPS)[number];

export type LocationDraft = Pick<
  PropertyDraft,
  'dealType' | 'cityId' | 'streetId' | 'streetName' | 'houseNumber' | 'floor' | 'totalFloors'
>;

export interface StepProps {
  property: PropertyDto | undefined;
  mutations: ReturnType<typeof usePropertyMutations>;
  next: () => void;
  goTo: (step: StepKey) => void;
  locationDraft: LocationDraft | null;
  setLocationDraft: (draft: LocationDraft) => void;
  onCreated: (property: PropertyDto) => void;
}

export function fieldError(t: TFunction, error: FieldError | undefined): string | undefined {
  if (!error) return undefined;
  return error.type === 'invalid_type' || error.message === 'Required' ? t('errors.required') : t('errors.validation_error');
}

export function StepFooter({ loading, disabled, label }: { loading?: boolean; disabled?: boolean; label?: ReactNode }) {
  const { t } = useTranslation();
  return (
    <ActionBar>
      <Button type="submit" size="lg" block loading={loading} disabled={disabled}>
        {label ?? t('common.next')}
      </Button>
    </ActionBar>
  );
}
