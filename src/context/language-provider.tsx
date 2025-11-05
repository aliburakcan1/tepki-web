'use client';

import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { translations, Language } from '@/lib/translations';

type TranslationObject = typeof translations['tr'];

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: TranslationObject;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const resolveInitialLanguage = () => {
    if (typeof window === 'undefined') {
      return 'tr';
    }
    const stored = window.localStorage.getItem('language') as Language | null;
    return stored === 'tr' || stored === 'en' ? stored : 'tr';
  };

  const [language, setLanguageState] = useState<Language>(resolveInitialLanguage); // Turkish as default

  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.key === 'language') {
        const newLanguage = event.newValue as Language | null;
        if (newLanguage === 'tr' || newLanguage === 'en') {
          setLanguageState(newLanguage);
        }
      }
    };

    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  const setLanguage = (lang: Language) => {
    setLanguageState(lang);
    localStorage.setItem('language', lang);
  };

  const t = translations[language];

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (context === undefined) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
}
