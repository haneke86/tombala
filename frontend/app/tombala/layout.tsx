/**
 * Tombala Layout
 * Created: 2025-12-31
 * Purpose: Wrapper layout for Tombala pages with language provider
 */

'use client';

import { TombalaLanguageProvider } from '@/contexts/TombalaLanguageContext';
import { ReactNode } from 'react';

interface TombalaLayoutProps {
  children: ReactNode;
}

export default function TombalaLayout({ children }: TombalaLayoutProps) {
  return (
    <TombalaLanguageProvider>
      {children}
    </TombalaLanguageProvider>
  );
}
