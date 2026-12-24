import i18n from 'i18next';
import { initReactI18next, useTranslation } from 'react-i18next';
import hi from './locales/hi.json';

function getSavedLanguage() {
  try {
    const saved = localStorage.getItem('Tanu-Rugs-language') || localStorage.getItem('Rugs-language');
    return saved || 'en';
  } catch {
    return 'en';
  }
}

if (!i18n.isInitialized) {
  i18n.use(initReactI18next).init({
    resources: { en: { translation: {} }, hi: { translation: hi } },
    lng: getSavedLanguage(),
    fallbackLng: 'en',
    supportedLngs: ['en', 'hi', 'ja', 'zh-CN', 'zh-TW', 'fr', 'de', 'es', 'it', 'pt', 'ar', 'ko', 'ru', 'bn', 'gu', 'mr', 'ta', 'te', 'pa', 'kn', 'ml', 'ur', 'nl', 'tr', 'vi', 'th', 'id', 'pl', 'uk', 'sv', 'el', 'he'],
    interpolation: { escapeValue: false },
    returnNull: false,
    initImmediate: false
  });
}

function updateDocumentLanguage(language) {
  if (typeof document === 'undefined') return;
  document.documentElement.lang = language;
  document.documentElement.dir = ['ar', 'he', 'ur'].includes(language) ? 'rtl' : 'ltr';
}

updateDocumentLanguage(i18n.resolvedLanguage || i18n.language || 'en');
i18n.on('languageChanged', updateDocumentLanguage);

export function useLocale() {
  const { i18n: activeI18n } = useTranslation();
  return activeI18n.resolvedLanguage || activeI18n.language || 'en';
}

export async function setLocale(language) {
  // Hindi is bundled with the app and must never depend on the translation API.
  if (language === 'hi' && !i18n.hasResourceBundle('hi', 'translation')) {
    i18n.addResourceBundle('hi', 'translation', hi, true, true);
  }

  if (!i18n.hasResourceBundle(language, 'translation') && language !== 'en' && language !== 'hi') {
    const response = await fetch('/api/translate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ target: language })
    });
    let data;
    try {
      data = await response.json();
    } catch {
      throw new Error('Translation server is unavailable. Run npm run dev or npm run preview with the server API key configured.');
    }
    if (!response.ok || !data.dictionary) throw new Error(data.error || 'Translation failed. Please try again.');
    i18n.addResourceBundle(language, 'translation', data.dictionary, true, true);
  }

  await i18n.changeLanguage(language);
  try {
    localStorage.setItem('Tanu-Rugs-language', language);
    localStorage.setItem('Rugs-language', language);
  } catch { /* Storage can be unavailable in private browsing. */ }
}

// Keep the existing translation call sites small while using i18next as the
// single source of truth for resources, language changes, and fallbacks.
export function t(value) {
  if (typeof value !== 'string') return value;
  const key = value.trim();
  if (!key) return value;
  const translated = i18n.t(key, { defaultValue: key });
  return value.replace(key, translated);
}

export default i18n;
