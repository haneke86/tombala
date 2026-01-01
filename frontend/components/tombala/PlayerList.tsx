/**
 * PlayerList Component
 * Created: 2025-12-31
 * Purpose: Display list of players in a game with their status
 */

'use client';

import type { PlayerListProps, ActivePlayer } from '@/types/tombala';

export default function PlayerList({
  players,
  currentUserId,
  activePlayers = []
}: PlayerListProps) {
  // Sort players by join order
  const sortedPlayers = Object.entries(players).sort((a, b) => {
    return (a[1].joinOrder || 0) - (b[1].joinOrder || 0);
  });

  const isPlayerActive = (playerId: string): boolean => {
    return activePlayers.some(p => p.id === playerId);
  };

  return (
    <div className="space-y-2">
      {sortedPlayers.map(([playerId, player]) => {
        const isMe = playerId === currentUserId;
        const isActive = activePlayers.length === 0 || isPlayerActive(playerId);

        return (
          <div
            key={playerId}
            className={`flex items-center justify-between p-3 rounded-lg ${
              isMe ? 'bg-amber-900/30 border border-amber-600' : 'bg-gray-700/50'
            } ${!isActive ? 'opacity-50' : ''}`}
          >
            <div className="flex items-center gap-3">
              {/* Status indicator */}
              <div className={`w-2 h-2 rounded-full ${isActive ? 'bg-green-500' : 'bg-gray-500'}`}></div>

              {/* Player name */}
              <div>
                <span className="text-white font-medium">
                  {player.name}
                  {isMe && <span className="text-amber-400 ml-1">(You)</span>}
                </span>
                {player.isHost && (
                  <span className="ml-2 text-xs bg-amber-600 text-white px-2 py-0.5 rounded">
                    Host
                  </span>
                )}
              </div>
            </div>

            {/* Player stats */}
            <div className="flex items-center gap-4 text-sm">
              {'markedCount' in player ? (
                // Other player - show limited info
                <span className="text-gray-400">
                  {player.markedCount} marked
                </span>
              ) : (
                // Self - show marked count
                <span className="text-gray-400">
                  {player.marked?.length || 0} marked
                </span>
              )}

              {/* Completed rows indicator */}
              {player.completedRows > 0 && (
                <div className="flex gap-0.5">
                  {[...Array(player.completedRows)].map((_, i) => (
                    <span key={i} className="text-green-400">★</span>
                  ))}
                </div>
              )}
            </div>
          </div>
        );
      })}

      {sortedPlayers.length === 0 && (
        <p className="text-gray-500 text-center py-4">No players yet</p>
      )}
    </div>
  );
}
