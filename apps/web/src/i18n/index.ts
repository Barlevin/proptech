import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { en } from './en';
import { he } from './he';

export type Locale = 'he' | 'en';
const STORAGE_KEY = 'hm_locale';

function initialLocale(): Locale {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (stored === 'he' || stored === 'en') return stored;
  return navigator.language.startsWith('en') ? 'en' : 'he';
}

export function applyDocumentLocale(locale: Locale) {
  document.documentElement.lang = locale;
  document.documentElement.dir = locale === 'he' ? 'rtl' : 'ltr';
}

void i18n.use(initReactI18next).init({
  resources: { he: { translation: he }, en: { translation: en } },
  lng: initialLocale(),
  fallbackLng: 'he',
  interpolation: { escapeValue: false },
  returnNull: false,
});

applyDocumentLocale(i18n.language as Locale);
i18n.on('languageChanged', (lng) => {
  localStorage.setItem(STORAGE_KEY, lng);
  applyDocumentLocale(lng as Locale);
});

export const currentLocale = () => (i18n.language === 'en' ? 'en' : 'he') as Locale;

export default i18n;
