import './globals.css';
import type { Metadata } from 'next';
import { TombalaLanguageProvider } from '@/contexts/TombalaLanguageContext';

export const metadata: Metadata = {
  title: 'Tombala - Turkish Bingo',
  description: 'Play Tombala (Turkish Bingo) with friends!',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="bg-gray-100 min-h-screen">
        <TombalaLanguageProvider>
          <main className="container mx-auto px-4 py-8">
            {children}
          </main>
        </TombalaLanguageProvider>
      </body>
    </html>
  );
}
