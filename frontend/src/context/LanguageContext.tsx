import React, { createContext, useContext, useState } from 'react';
import type { Language } from '../types';
import { getTranslator, translations } from '../i18n/translations';

interface LanguageContextValue {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (typeof translations)[Language];
}

const LanguageContext = createContext<LanguageContextValue>({
  language: 'en',
  setLanguage: () => {},
  t: translations.en,
});

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [language, setLangState] = useState<Language>(() => {
    const saved = localStorage.getItem('safeher_lang');
    return saved === 'te' || saved === 'hi' ? saved : 'en';
  });

  const setLanguage = (lang: Language) => {
    setLangState(lang);
    localStorage.setItem('safeher_lang', lang);
  };

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t: getTranslator(language) }}>
      {children}
    </LanguageContext.Provider>
  );
}

export const useLanguage = () => useContext(LanguageContext);
