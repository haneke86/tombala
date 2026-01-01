/**
 * TombalaCard Component
 * Created: 2025-12-31
 * Purpose: Display a Tombala card (3 rows × 9 columns)
 */

'use client';

import type { TombalaCardProps } from '@/types/tombala';

const SIZE_CLASSES = {
  sm: 'w-6 h-6 text-xs',
  md: 'w-8 h-8 text-sm',
  lg: 'w-10 h-10 text-base md:w-12 md:h-12'
};

export default function TombalaCard({
  card,
  markedNumbers,
  drawnNumbers,
  onMarkNumber,
  isInteractive = false,
  showCompletedRows = false,
  size = 'md'
}: TombalaCardProps) {
  // Check if a row is complete
  const isRowComplete = (rowIndex: number): boolean => {
    const row = card[rowIndex];
    const rowNumbers = row.filter((n): n is number => n !== null);
    return rowNumbers.every(n => markedNumbers.includes(n));
  };

  // Get cell styling based on state
  const getCellClass = (num: number | null, rowIndex: number): string => {
    const base = `${SIZE_CLASSES[size]} flex items-center justify-center rounded font-bold transition-all`;

    if (num === null) {
      return `${base} bg-gray-800/50`;
    }

    const isMarked = markedNumbers.includes(num);
    const isDrawn = drawnNumbers.includes(num);
    const isLatestDraw = drawnNumbers[drawnNumbers.length - 1] === num;
    const rowComplete = showCompletedRows && isRowComplete(rowIndex);

    if (isMarked) {
      if (rowComplete) {
        return `${base} bg-green-600 text-white ring-2 ring-green-400`;
      }
      return `${base} bg-amber-500 text-white`;
    }

    if (isDrawn && !isMarked) {
      // Number was drawn but not on our card - shouldn't happen but handle it
      return `${base} bg-gray-600 text-gray-400`;
    }

    if (isLatestDraw) {
      return `${base} bg-blue-600 text-white animate-pulse ring-2 ring-blue-400`;
    }

    // Number on card but not yet drawn/marked
    return `${base} bg-gray-700 text-white hover:bg-gray-600 ${
      isInteractive ? 'cursor-pointer' : ''
    }`;
  };

  const handleCellClick = (num: number | null) => {
    if (!isInteractive || !onMarkNumber || num === null) return;
    if (!drawnNumbers.includes(num)) return; // Can only mark drawn numbers
    if (markedNumbers.includes(num)) return; // Already marked
    onMarkNumber(num);
  };

  return (
    <div className="inline-block">
      {/* Column headers */}
      <div className="flex gap-1 mb-1">
        {[1, 10, 20, 30, 40, 50, 60, 70, 80].map((start, idx) => (
          <div
            key={idx}
            className={`${SIZE_CLASSES[size]} flex items-center justify-center text-gray-500 text-xs`}
          >
            {start === 1 ? '1-9' : start === 80 ? '80+' : `${start}s`}
          </div>
        ))}
      </div>

      {/* Card rows */}
      <div className="space-y-1">
        {card.map((row, rowIndex) => {
          const rowComplete = showCompletedRows && isRowComplete(rowIndex);

          return (
            <div
              key={rowIndex}
              className={`flex gap-1 ${rowComplete ? 'ring-2 ring-green-400 rounded' : ''}`}
            >
              {row.map((cell, colIndex) => (
                <div
                  key={colIndex}
                  className={getCellClass(cell, rowIndex)}
                  onClick={() => handleCellClick(cell)}
                >
                  {cell !== null ? cell : ''}
                </div>
              ))}
              {/* Row status indicator */}
              {showCompletedRows && (
                <div className={`${SIZE_CLASSES[size]} flex items-center justify-center ml-2`}>
                  {rowComplete ? (
                    <span className="text-green-400">✓</span>
                  ) : (
                    <span className="text-gray-600">
                      {row.filter((n): n is number => n !== null && markedNumbers.includes(n)).length}/5
                    </span>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Legend */}
      <div className="flex items-center gap-4 mt-3 text-xs text-gray-400">
        <div className="flex items-center gap-1">
          <div className="w-3 h-3 bg-amber-500 rounded"></div>
          <span>Marked</span>
        </div>
        {showCompletedRows && (
          <div className="flex items-center gap-1">
            <div className="w-3 h-3 bg-green-600 rounded"></div>
            <span>Row Complete</span>
          </div>
        )}
      </div>
    </div>
  );
}
