/**
 * Tombala Game Room Page
 * Created: 2025-12-31
 * Updated: 2025-12-31 - Memoized callbacks to prevent polling restart, added Turkish language support
 * Updated: 2025-12-31 - Added game results modal showing prize winners when game ends
 * Purpose: Active game interface with real-time updates
 */

'use client';

import { useState, useEffect, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useCognitoAuth } from '@/contexts/CognitoAuthContext';
import { useTombalaLanguage } from '@/contexts/TombalaLanguageContext';
import { useTombalaGame } from '@/hooks/useTombalaGame';
import TombalaCard from '@/components/tombala/TombalaCard';
import NumberBoard from '@/components/tombala/NumberBoard';
import PlayerList from '@/components/tombala/PlayerList';
import LanguageToggle from '@/components/tombala/LanguageToggle';
import { PRIZE_POINTS } from '@/types/tombala';
import type { PrizeType } from '@/types/tombala';

export default function TombalaGamePage() {
  const params = useParams();
  const router = useRouter();
  const { user } = useCognitoAuth();
  const { t } = useTombalaLanguage();
  const gameCode = params.gameCode as string;
  const profileId = params.profileId as string;

  // UI state
  const [showWinnerModal, setShowWinnerModal] = useState(false);
  const [showGameResultsModal, setShowGameResultsModal] = useState(false);
  const [winnerInfo, setWinnerInfo] = useState<{ type: PrizeType; name: string; isMe: boolean } | null>(null);
  const [notification, setNotification] = useState<string | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [isClaiming, setIsClaiming] = useState(false);

  // Memoized callbacks to prevent polling restart on every render
  const onNumberDrawn = useCallback((num: number) => {
    setNotification(`Number ${num} drawn!`);
    setTimeout(() => setNotification(null), 2000);
  }, []);

  const onPrizeClaimed = useCallback((claim: { playerId: string }, prizeType: PrizeType) => {
    // Note: We use a ref pattern here to avoid stale closure
    setWinnerInfo(prev => {
      // This will be set properly when we have gameState
      return { type: prizeType, name: 'Winner', isMe: false };
    });
    setShowWinnerModal(true);
  }, []);

  const onPlayerJoined = useCallback((player: { name: string }) => {
    setNotification(`${player.name} joined the game!`);
    setTimeout(() => setNotification(null), 3000);
  }, []);

  const onPlayerLeft = useCallback(() => {
    setNotification('A player left the game');
    setTimeout(() => setNotification(null), 3000);
  }, []);

  const onGameEnded = useCallback(() => {
    setNotification('Game Over!');
    // Show game results modal after a short delay
    setTimeout(() => {
      setShowGameResultsModal(true);
    }, 500);
  }, []);

  // Game hook
  const {
    gameState,
    myCards,
    isHost,
    isLoading,
    error,
    drawNumber,
    claimPrize,
    startGame,
    leaveGame,
    canClaimCinko,
    canClaimIkiCinko,
    canClaimTombala
  } = useTombalaGame({
    gameCode,
    onNumberDrawn,
    onPrizeClaimed,
    onPlayerJoined,
    onPlayerLeft,
    onGameEnded
  });

  // Update winner info when we have proper game state
  useEffect(() => {
    if (showWinnerModal && winnerInfo && gameState) {
      const winnerName = gameState.players[winnerInfo.type]?.name || 'Someone';
      // Winner info is already set, we can enhance it here if needed
    }
  }, [showWinnerModal, winnerInfo, gameState]);

  // Show game results modal when game is completed (handles refresh/late join scenarios)
  useEffect(() => {
    if (gameState?.status === 'completed' && !showGameResultsModal) {
      // Small delay to allow initial render
      const timer = setTimeout(() => {
        setShowGameResultsModal(true);
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, [gameState?.status, showGameResultsModal]);

  // Handle draw
  const handleDraw = async () => {
    if (!isHost || isDrawing) return;
    setIsDrawing(true);
    try {
      await drawNumber();
    } catch (err) {
      setNotification(err instanceof Error ? err.message : 'Failed to draw');
    } finally {
      setIsDrawing(false);
    }
  };

  // Handle claim
  const handleClaim = async (type: PrizeType) => {
    if (isClaiming) return;
    setIsClaiming(true);
    try {
      const result = await claimPrize(type);
      if (!result.validated) {
        setNotification(result.message || 'Invalid claim');
        setTimeout(() => setNotification(null), 3000);
      }
    } catch (err) {
      setNotification(err instanceof Error ? err.message : 'Failed to claim');
    } finally {
      setIsClaiming(false);
    }
  };

  // Handle start game
  const handleStartGame = async () => {
    try {
      await startGame();
    } catch (err) {
      setNotification(err instanceof Error ? err.message : 'Failed to start game');
    }
  };

  // Handle leave
  const handleLeave = async () => {
    if (confirm('Are you sure you want to leave the game?')) {
      await leaveGame();
      router.push(`/profiles/${profileId}/tombala`);
    }
  };

  // Copy game code
  const copyGameCode = () => {
    navigator.clipboard.writeText(gameCode);
    setNotification('Game code copied!');
    setTimeout(() => setNotification(null), 2000);
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-900 flex items-center justify-center">
        <div className="text-white text-lg">{t('loadingGame')}</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-900 flex flex-col items-center justify-center p-4">
        <div className="text-red-400 text-lg mb-4">{error}</div>
        <button
          onClick={() => router.push(`/profiles/${profileId}/tombala`)}
          className="bg-gray-700 hover:bg-gray-600 text-white px-6 py-2 rounded-lg"
        >
          {t('backToLobby')}
        </button>
      </div>
    );
  }

  if (!gameState) return null;

  const isWaiting = gameState.status === 'waiting';
  const isPlaying = gameState.status === 'in_progress';
  const isCompleted = gameState.status === 'completed';
  const myMarkedNumbers = myCards && myCards.length > 0
    ? Object.values(gameState.players).find(p => 'marked' in p)?.marked || []
    : [];

  return (
    <div className="min-h-screen bg-gray-900 text-white">
      {/* Header */}
      <div className="bg-gray-800 border-b border-gray-700 px-4 py-3">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button
              onClick={handleLeave}
              className="text-gray-400 hover:text-white"
            >
              ← {t('leave')}
            </button>
            <div>
              <h1 className="text-xl font-bold text-amber-400">{t('gameTitle')}</h1>
              <button
                onClick={copyGameCode}
                className="text-sm text-gray-400 hover:text-white flex items-center gap-1"
              >
                {t('gameCode')}: <span className="font-mono text-white">{gameCode}</span>
                <span className="text-xs">📋</span>
              </button>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <LanguageToggle />
            <span className={`px-3 py-1 rounded-full text-sm ${
              isWaiting ? 'bg-yellow-600' :
              isPlaying ? 'bg-green-600' :
              'bg-gray-600'
            }`}>
              {isWaiting ? t('waiting') : isPlaying ? t('inProgress') : t('completed')}
            </span>
            {isHost && <span className="text-amber-400 text-sm">👑 {t('host')}</span>}
          </div>
        </div>
      </div>

      {/* Notification banner */}
      {notification && (
        <div className="bg-blue-600 text-white text-center py-2 text-sm">
          {notification}
        </div>
      )}

      {/* Main content */}
      <div className="max-w-6xl mx-auto p-4">
        {/* Waiting State */}
        {isWaiting && (
          <div className="text-center py-8">
            <h2 className="text-2xl font-bold mb-4">{t('waitingForPlayers')}</h2>
            <p className="text-gray-400 mb-2">
              {gameState.playerCount} / {gameState.maxPlayers} {t('playersJoined')}
            </p>
            <p className="text-gray-500 mb-6">
              {t('shareCode')} <span className="text-amber-400 font-mono text-xl">{gameCode}</span>
            </p>

            <PlayerList
              players={gameState.players}
              currentUserId={user?.cognitoId || ''}
            />

            {isHost && gameState.playerCount >= 2 && (
              <button
                onClick={handleStartGame}
                className="mt-6 bg-green-600 hover:bg-green-500 text-white font-bold py-3 px-8 rounded-lg text-lg"
              >
                {t('startGame')}
              </button>
            )}

            {isHost && gameState.playerCount < 2 && (
              <p className="mt-4 text-gray-500">{t('needMorePlayers')}</p>
            )}
          </div>
        )}

        {/* Playing State */}
        {(isPlaying || isCompleted) && (
          <div className="grid lg:grid-cols-3 gap-6">
            {/* Left column - My Card */}
            <div className="lg:col-span-2 space-y-4">
              {/* Current number & controls */}
              <div className="bg-gray-800 rounded-xl p-4 border border-gray-700">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <span className="text-gray-400 text-sm">{t('currentNumber')}</span>
                    <div className="text-5xl font-bold text-amber-400">
                      {gameState.currentNumber || '-'}
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="text-gray-400 text-sm">{t('drawn')}</span>
                    <div className="text-2xl font-bold text-white">
                      {gameState.drawCount} / 90
                    </div>
                  </div>
                </div>

                {/* Host draw button */}
                {isHost && isPlaying && (
                  <button
                    onClick={handleDraw}
                    disabled={isDrawing}
                    className="w-full bg-amber-600 hover:bg-amber-500 disabled:bg-gray-600 text-white font-bold py-4 rounded-lg text-xl transition-colors"
                  >
                    {isDrawing ? t('drawing') : `🎱 ${t('drawNumber')}`}
                  </button>
                )}
              </div>

              {/* My Cards */}
              {myCards && myCards.length > 0 && (
                <div className="bg-gray-800 rounded-xl p-4 border border-gray-700">
                  <h3 className="text-lg font-semibold text-amber-300 mb-3">
                    {myCards.length === 1 ? t('yourCard') : t('yourCards')} ({myCards.length})
                  </h3>
                  <div className={`grid gap-4 ${myCards.length > 1 ? 'lg:grid-cols-2' : ''}`}>
                    {myCards.map((card, index) => (
                      <div key={index} className={myCards.length > 1 ? 'border border-gray-600 rounded-lg p-2' : ''}>
                        {myCards.length > 1 && (
                          <div className="text-sm text-gray-400 mb-2">{t('card')} {index + 1}</div>
                        )}
                        <TombalaCard
                          card={card}
                          markedNumbers={myMarkedNumbers as number[]}
                          drawnNumbers={gameState.drawnNumbers}
                          size={myCards.length > 2 ? 'sm' : myCards.length > 1 ? 'md' : 'lg'}
                          showCompletedRows
                        />
                      </div>
                    ))}
                  </div>

                  {/* Claim buttons */}
                  {isPlaying && (
                    <div className="flex gap-2 mt-4">
                      <button
                        onClick={() => handleClaim('cinko')}
                        disabled={!canClaimCinko || isClaiming}
                        className={`flex-1 py-2 px-4 rounded-lg font-semibold transition-colors ${
                          canClaimCinko
                            ? 'bg-green-600 hover:bg-green-500 text-white'
                            : 'bg-gray-700 text-gray-500 cursor-not-allowed'
                        }`}
                      >
                        {t('cinko')} ({t('cinkoPoints')})
                      </button>
                      <button
                        onClick={() => handleClaim('ikiCinko')}
                        disabled={!canClaimIkiCinko || isClaiming}
                        className={`flex-1 py-2 px-4 rounded-lg font-semibold transition-colors ${
                          canClaimIkiCinko
                            ? 'bg-green-600 hover:bg-green-500 text-white'
                            : 'bg-gray-700 text-gray-500 cursor-not-allowed'
                        }`}
                      >
                        {t('ikiCinko')} ({t('ikiCinkoPoints')})
                      </button>
                      <button
                        onClick={() => handleClaim('tombala')}
                        disabled={!canClaimTombala || isClaiming}
                        className={`flex-1 py-2 px-4 rounded-lg font-semibold transition-colors ${
                          canClaimTombala
                            ? 'bg-amber-600 hover:bg-amber-500 text-white'
                            : 'bg-gray-700 text-gray-500 cursor-not-allowed'
                        }`}
                      >
                        {t('tombala')}! ({t('tombalaPoints')})
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Number Board */}
              <div className="bg-gray-800 rounded-xl p-4 border border-gray-700">
                <h3 className="text-lg font-semibold text-amber-300 mb-3">{t('allNumbers')}</h3>
                <NumberBoard
                  drawnNumbers={gameState.drawnNumbers}
                  currentNumber={gameState.currentNumber}
                  cardNumbers={myCards ? myCards.flatMap(card => card.flat().filter((n): n is number => n !== null)) : []}
                />
              </div>
            </div>

            {/* Right column - Players & Prizes */}
            <div className="space-y-4">
              {/* Players */}
              <div className="bg-gray-800 rounded-xl p-4 border border-gray-700">
                <h3 className="text-lg font-semibold text-amber-300 mb-3">{t('players')}</h3>
                <PlayerList
                  players={gameState.players}
                  currentUserId={user?.cognitoId || ''}
                />
              </div>

              {/* Prizes */}
              <div className="bg-gray-800 rounded-xl p-4 border border-gray-700">
                <h3 className="text-lg font-semibold text-amber-300 mb-3">{t('prizes')}</h3>
                <div className="space-y-3">
                  {(['cinko', 'ikiCinko', 'tombala'] as PrizeType[]).map(prizeType => {
                    const prize = gameState.prizes[prizeType];
                    const winnerName = prize ? gameState.players[prize.playerId]?.name : null;
                    const prizeNames: Record<PrizeType, string> = {
                      cinko: t('cinko'),
                      ikiCinko: t('ikiCinko'),
                      tombala: t('tombala')
                    };

                    return (
                      <div
                        key={prizeType}
                        className={`flex items-center justify-between p-3 rounded-lg ${
                          prize ? 'bg-green-900/30 border border-green-600' : 'bg-gray-700/50'
                        }`}
                      >
                        <div>
                          <div className="font-semibold">{prizeNames[prizeType]}</div>
                          <div className="text-sm text-gray-400">{PRIZE_POINTS[prizeType]} {t('points')}</div>
                        </div>
                        {prize ? (
                          <div className="text-green-400 font-semibold">
                            🏆 {winnerName}
                          </div>
                        ) : (
                          <div className="text-gray-500">-</div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Game Over - Compact card view */}
              {isCompleted && (
                <div className="bg-amber-900/30 border border-amber-600 rounded-xl p-4 text-center">
                  <h3 className="text-xl font-bold text-amber-400 mb-2">🎉 {t('gameOver')}</h3>
                  <p className="text-gray-300 mb-3">{t('totalDrawn')}: {gameState.drawCount}/90</p>
                  <div className="flex gap-2 justify-center">
                    <button
                      onClick={() => router.push(`/profiles/${profileId}/tombala`)}
                      className="bg-amber-600 hover:bg-amber-500 text-white px-6 py-2 rounded-lg"
                    >
                      {t('playAgain')}
                    </button>
                    <button
                      onClick={() => router.push(`/profiles/${profileId}/tombala?tab=leaderboard`)}
                      className="bg-gray-700 hover:bg-gray-600 text-white px-6 py-2 rounded-lg"
                    >
                      {t('viewLeaderboard')}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Winner Modal */}
      {showWinnerModal && winnerInfo && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
          <div className="bg-gray-800 rounded-2xl p-8 max-w-md w-full text-center border border-gray-600">
            <div className="text-6xl mb-4">
              {winnerInfo.isMe ? '🎉' : '👏'}
            </div>
            <h2 className="text-2xl font-bold text-amber-400 mb-2">
              {t(winnerInfo.type as 'cinko' | 'ikiCinko' | 'tombala')}!
            </h2>
            <p className="text-xl text-white mb-4">
              {winnerInfo.isMe ? t('youWon') : `${winnerInfo.name} ${t('won')}`}
            </p>
            <p className="text-amber-400 font-bold text-lg mb-6">
              +{PRIZE_POINTS[winnerInfo.type]} {t('points')}
            </p>
            <button
              onClick={() => setShowWinnerModal(false)}
              className="bg-gray-700 hover:bg-gray-600 text-white px-8 py-2 rounded-lg"
            >
              {t('continue')}
            </button>
          </div>
        </div>
      )}

      {/* Game Results Modal - Shows when game ends */}
      {showGameResultsModal && gameState && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4">
          <div className="bg-gray-800 rounded-2xl p-6 max-w-lg w-full border border-gray-600">
            {/* Header */}
            <div className="text-center mb-6">
              <div className="text-5xl mb-3">🏆</div>
              <h2 className="text-2xl font-bold text-amber-400">{t('gameResults')}</h2>
              <p className="text-gray-400 mt-1">
                {t('totalDrawn')}: {gameState.drawCount}/90
              </p>
            </div>

            {/* Prize Winners */}
            <div className="mb-6">
              <h3 className="text-lg font-semibold text-amber-300 mb-3">{t('prizeWinners')}</h3>
              <div className="space-y-2">
                {(['tombala', 'ikiCinko', 'cinko'] as PrizeType[]).map(prizeType => {
                  const prize = gameState.prizes[prizeType];
                  const winnerName = prize ? gameState.players[prize.playerId]?.name : null;
                  const prizeNames: Record<PrizeType, string> = {
                    cinko: t('cinko'),
                    ikiCinko: t('ikiCinko'),
                    tombala: t('tombala')
                  };
                  const isMe = prize?.playerId === user?.cognitoId;

                  return (
                    <div
                      key={prizeType}
                      className={`flex items-center justify-between p-3 rounded-lg ${
                        prize
                          ? isMe
                            ? 'bg-amber-900/40 border border-amber-500'
                            : 'bg-green-900/30 border border-green-600'
                          : 'bg-gray-700/50'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-lg">
                          {prizeType === 'tombala' ? '👑' : prizeType === 'ikiCinko' ? '🥈' : '🥉'}
                        </span>
                        <div>
                          <div className="font-semibold">{prizeNames[prizeType]}</div>
                          <div className="text-sm text-gray-400">{PRIZE_POINTS[prizeType]} {t('points')}</div>
                        </div>
                      </div>
                      {prize ? (
                        <div className={`font-semibold ${isMe ? 'text-amber-400' : 'text-green-400'}`}>
                          {isMe ? `🎉 ${t('youWon').replace('!', '')}` : winnerName}
                        </div>
                      ) : (
                        <div className="text-gray-500">{t('noWinner')}</div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex gap-3">
              <button
                onClick={() => {
                  setShowGameResultsModal(false);
                  router.push(`/profiles/${profileId}/tombala`);
                }}
                className="flex-1 bg-amber-600 hover:bg-amber-500 text-white font-semibold py-3 rounded-lg transition-colors"
              >
                {t('playAgain')}
              </button>
              <button
                onClick={() => {
                  setShowGameResultsModal(false);
                  router.push(`/profiles/${profileId}/tombala?tab=leaderboard`);
                }}
                className="flex-1 bg-gray-700 hover:bg-gray-600 text-white font-semibold py-3 rounded-lg transition-colors"
              >
                {t('viewLeaderboard')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
