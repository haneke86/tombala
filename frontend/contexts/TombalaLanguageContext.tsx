/**
 * Tombala Language Context
 * Created: 2025-12-31
 * Purpose: Language state management for Tombala game (Turkish/English)
 */

'use client';

import { createContext, useContext, useState, useEffect, ReactNode, useCallback } from 'react';
import { Language, TranslationKey, t as translate } from '@/lib/i18n/tombala';

interface TombalaLanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (key: TranslationKey, ...params: (string | number)[]) => string;
}

const TombalaLanguageContext = createContext<TombalaLanguageContextType | undefined>(undefined);

const STORAGE_KEY = 'tombala-language';

interface TombalaLanguageProviderProps {
  children: ReactNode;
}

export function TombalaLanguageProvider({ children }: TombalaLanguageProviderProps) {
  const [language, setLanguageState] = useState<Language>('en');

  // Load saved language preference on mount
  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'en' || saved === 'tr') {
      setLanguageState(saved);
    }
  }, []);

  // Save language preference when changed
  const setLanguage = useCallback((lang: Language) => {
    setLanguageState(lang);
    localStorage.setItem(STORAGE_KEY, lang);
  }, []);

  // Translation function bound to current language
  const t = useCallback((key: TranslationKey, ...params: (string | number)[]) => {
    return translate(language, key, ...params);
  }, [language]);

  return (
    <TombalaLanguageContext.Provider value={{ language, setLanguage, t }}>
      {children}
    </TombalaLanguageContext.Provider>
  );
}

export function useTombalaLanguage() {
  const context = useContext(TombalaLanguageContext);
  if (context === undefined) {
    throw new Error('useTombalaLanguage must be used within a TombalaLanguageProvider');
  }
  return context;
}
