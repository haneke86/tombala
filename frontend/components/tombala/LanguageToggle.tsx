/**
 * Language Toggle Component for Tombala
 * Created: 2025-12-31
 * Purpose: Toggle between Turkish and English
 */

'use client';

import { useTombalaLanguage } from '@/contexts/TombalaLanguageContext';

export default function LanguageToggle() {
  const { language, setLanguage } = useTombalaLanguage();

  return (
    <div className="flex items-center gap-1 bg-gray-700 rounded-full p-1">
      <button
        onClick={() => setLanguage('en')}
        className={`px-3 py-1 rounded-full text-sm font-medium transition-colors ${
          language === 'en'
            ? 'bg-amber-600 text-white'
            : 'text-gray-400 hover:text-white'
        }`}
      >
        EN
      </button>
      <button
        onClick={() => setLanguage('tr')}
        className={`px-3 py-1 rounded-full text-sm font-medium transition-colors ${
          language === 'tr'
            ? 'bg-amber-600 text-white'
            : 'text-gray-400 hover:text-white'
        }`}
      >
        TR
      </button>
    </div>
  );
}
