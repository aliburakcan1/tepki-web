'use client';

import { createContext, useContext, useEffect, useSyncExternalStore, ReactNode } from 'react';
import { translations, Language } from '@/lib/translations';
import { track } from '@/lib/analytics';

type TranslationObject = typeof translations['tr'];

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: TranslationObject;
}

const LanguageContext = createContext<Pick<LanguageContextType, 'setLanguage'> | undefined>(undefined);

const STORAGE_KEY = 'language';
const CHANGE_EVENT = 'tepki-language-change';

function subscribe(onChange: () => void) {
  const handleStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY) onChange();
  };
  window.addEventListener('storage', handleStorage);
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener('storage', handleStorage);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}

function getSnapshot(): Language {
  return window.localStorage.getItem(STORAGE_KEY) === 'en' ? 'en' : 'tr';
}

// Server render and hydration always use Turkish (the default), avoiding hydration mismatches
function getServerSnapshot(): Language {
  return 'tr';
}

function setLanguage(lang: Language) {
  localStorage.setItem(STORAGE_KEY, lang);
  track('language_change', { props: { language: lang } });
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

const languageContext = { setLanguage };

export function LanguageProvider({ children }: { children: ReactNode }) {
  const language = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  return (
    <LanguageContext.Provider value={languageContext}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage(): LanguageContextType {
  const context = useContext(LanguageContext);
  // Each streamed boundary must hydrate with its own server snapshot.
  const language = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  if (context === undefined) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return { ...context, language, t: translations[language] };
}
