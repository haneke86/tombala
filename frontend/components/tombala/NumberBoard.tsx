/**
 * NumberBoard Component
 * Created: 2025-12-31
 * Purpose: Display all 90 numbers with their status (drawn, on card, current)
 */

'use client';

import type { NumberBoardProps } from '@/types/tombala';

export default function NumberBoard({
  drawnNumbers,
  currentNumber,
  cardNumbers = [],
  onNumberClick
}: NumberBoardProps) {
  // Build 9 rows × 10 columns (1-10, 11-20, etc.)
  const rows: number[][] = [];
  for (let row = 0; row < 9; row++) {
    const rowNumbers: number[] = [];
    for (let col = 0; col < 10; col++) {
      const num = row * 10 + col + 1;
      if (num <= 90) {
        rowNumbers.push(num);
      }
    }
    rows.push(rowNumbers);
  }

  const getCellClass = (num: number): string => {
    const isDrawn = drawnNumbers.includes(num);
    const isCurrent = num === currentNumber;
    const isOnCard = cardNumbers.includes(num);

    const base = 'w-7 h-7 md:w-8 md:h-8 flex items-center justify-center rounded text-sm font-medium transition-all';

    if (isCurrent) {
      return `${base} bg-amber-500 text-white ring-2 ring-amber-300 animate-pulse scale-110`;
    }

    if (isDrawn && isOnCard) {
      return `${base} bg-green-600 text-white`;
    }

    if (isDrawn) {
      return `${base} bg-gray-600 text-gray-300`;
    }

    if (isOnCard) {
      return `${base} bg-blue-900/50 text-blue-300 border border-blue-600`;
    }

    return `${base} bg-gray-800 text-gray-500`;
  };

  return (
    <div className="overflow-x-auto">
      <div className="inline-block min-w-full">
        {/* Numbers grid */}
        <div className="space-y-1">
          {rows.map((row, rowIndex) => (
            <div key={rowIndex} className="flex gap-1">
              {row.map(num => (
                <div
                  key={num}
                  className={getCellClass(num)}
                  onClick={() => onNumberClick?.(num)}
                >
                  {num}
                </div>
              ))}
              {/* Pad last row */}
              {row.length < 10 && (
                <div className="flex-1"></div>
              )}
            </div>
          ))}
        </div>

        {/* Legend */}
        <div className="flex flex-wrap items-center gap-4 mt-3 text-xs text-gray-400">
          <div className="flex items-center gap-1">
            <div className="w-3 h-3 bg-amber-500 rounded"></div>
            <span>Current</span>
          </div>
          <div className="flex items-center gap-1">
            <div className="w-3 h-3 bg-green-600 rounded"></div>
            <span>Drawn + On Card</span>
          </div>
          <div className="flex items-center gap-1">
            <div className="w-3 h-3 bg-gray-600 rounded"></div>
            <span>Drawn</span>
          </div>
          <div className="flex items-center gap-1">
            <div className="w-3 h-3 bg-blue-900/50 border border-blue-600 rounded"></div>
            <span>On Your Card</span>
          </div>
        </div>

        {/* Stats */}
        <div className="flex gap-4 mt-2 text-sm text-gray-400">
          <span>Drawn: {drawnNumbers.length}/90</span>
          <span>Remaining: {90 - drawnNumbers.length}</span>
          {cardNumbers.length > 0 && (
            <span>
              Your matches: {cardNumbers.filter(n => drawnNumbers.includes(n)).length}/{cardNumbers.length}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
