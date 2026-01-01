/**
 * Tombala Game Lobby Page
 * Created: 2025-12-31
 * Updated: 2025-12-31 - Added Turkish language support
 * Purpose: Main entry point for Tombala game - create or join games
 */

'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useCognitoAuth } from '@/contexts/CognitoAuthContext';
import { useTombalaLanguage } from '@/contexts/TombalaLanguageContext';
import * as tombalaApi from '@/lib/api/tombala';
import LanguageToggle from '@/components/tombala/LanguageToggle';
import type { PlayerStats, LeaderboardEntry } from '@/types/tombala';

export default function TombalaLobbyPage() {
  const params = useParams();
  const router = useRouter();
  const { isAuthenticated, isLoading: authLoading } = useCognitoAuth();
  const { t } = useTombalaLanguage();
  const profileId = params.profileId as string;

  // State
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [joinCode, setJoinCode] = useState('');
  const [maxPlayers, setMaxPlayers] = useState(6);
  const [cardsPerPlayer, setCardsPerPlayer] = useState(1);
  const [myStats, setMyStats] = useState<PlayerStats | null>(null);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [isCreating, setIsCreating] = useState(false);
  const [isJoining, setIsJoining] = useState(false);

  // Check for active game and load data
  useEffect(() => {
    if (!isAuthenticated || authLoading) return;

    const loadData = async () => {
      try {
        // Check for active game
        const activeGame = await tombalaApi.checkActiveGame();
        if (activeGame.hasActiveGame && activeGame.gameCode) {
          router.push(`/profiles/${profileId}/tombala/game/${activeGame.gameCode}`);
          return;
        }

        // Load stats and leaderboard
        const [statsRes, leaderboardRes] = await Promise.all([
          tombalaApi.getMyStats(),
          tombalaApi.getLeaderboard(10)
        ]);

        if (statsRes.success) setMyStats(statsRes.stats);
        if (leaderboardRes.success) setLeaderboard(leaderboardRes.leaderboard);
      } catch (err) {
        console.error('Error loading tombala data:', err);
      } finally {
        setIsLoading(false);
      }
    };

    loadData();
  }, [isAuthenticated, authLoading, profileId, router]);

  // Create new game
  const handleCreateGame = async () => {
    setIsCreating(true);
    setError(null);

    try {
      const response = await tombalaApi.createGame(maxPlayers, cardsPerPlayer);
      if (response.success) {
        router.push(`/profiles/${profileId}/tombala/game/${response.gameCode}`);
      } else {
        setError(response.error || 'Failed to create game');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create game');
    } finally {
      setIsCreating(false);
    }
  };

  // Join existing game
  const handleJoinGame = async () => {
    if (!joinCode.trim()) {
      setError('Please enter a game code');
      return;
    }

    setIsJoining(true);
    setError(null);

    try {
      const response = await tombalaApi.joinGame(joinCode.toUpperCase());
      if (response.success) {
        router.push(`/profiles/${profileId}/tombala/game/${joinCode.toUpperCase()}`);
      } else {
        setError(response.error || 'Failed to join game');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to join game');
    } finally {
      setIsJoining(false);
    }
  };

  if (authLoading || isLoading) {
    return (
      <div className="min-h-screen bg-gray-900 flex items-center justify-center">
        <div className="text-white text-lg">{t('loading')}</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-900 text-white p-4 md:p-8">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="flex justify-end mb-4">
            <LanguageToggle />
          </div>
          <h1 className="text-4xl font-bold text-amber-400 mb-2">🎱 {t('gameTitle')}</h1>
          <p className="text-gray-400">{t('gameSubtitle')}</p>
        </div>

        {/* Error display */}
        {error && (
          <div className="bg-red-900/50 border border-red-500 text-red-200 px-4 py-3 rounded-lg mb-6">
            {error}
          </div>
        )}

        {/* Main content grid */}
        <div className="grid md:grid-cols-2 gap-6">
          {/* Create Game Card */}
          <div className="bg-gray-800 rounded-xl p-6 border border-gray-700">
            <h2 className="text-xl font-semibold text-amber-300 mb-4">{t('createNewGame')}</h2>

            <div className="mb-4">
              <label className="block text-sm text-gray-400 mb-2">{t('maxPlayers')}</label>
              <select
                value={maxPlayers}
                onChange={(e) => setMaxPlayers(parseInt(e.target.value))}
                className="w-full bg-gray-700 border border-gray-600 rounded-lg px-4 py-2 text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
              >
                {[2, 3, 4, 5, 6].map(n => (
                  <option key={n} value={n}>{n} {t('players')}</option>
                ))}
              </select>
            </div>

            <div className="mb-4">
              <label className="block text-sm text-gray-400 mb-2">{t('cardsPerPlayer')}</label>
              <select
                value={cardsPerPlayer}
                onChange={(e) => setCardsPerPlayer(parseInt(e.target.value))}
                className="w-full bg-gray-700 border border-gray-600 rounded-lg px-4 py-2 text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
              >
                {[1, 2, 3, 4].map(n => (
                  <option key={n} value={n}>{n} {n === 1 ? t('card') : t('cards')}</option>
                ))}
              </select>
            </div>

            <button
              onClick={handleCreateGame}
              disabled={isCreating}
              className="w-full bg-amber-600 hover:bg-amber-500 disabled:bg-gray-600 text-white font-semibold py-3 px-6 rounded-lg transition-colors"
            >
              {isCreating ? t('creating') : t('createGame')}
            </button>
          </div>

          {/* Join Game Card */}
          <div className="bg-gray-800 rounded-xl p-6 border border-gray-700">
            <h2 className="text-xl font-semibold text-amber-300 mb-4">{t('joinGame')}</h2>

            <div className="mb-4">
              <label className="block text-sm text-gray-400 mb-2">{t('gameCode')}</label>
              <input
                type="text"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder={t('enterGameCode')}
                maxLength={6}
                className="w-full bg-gray-700 border border-gray-600 rounded-lg px-4 py-2 text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-amber-500 uppercase tracking-widest text-center text-xl"
              />
            </div>

            <button
              onClick={handleJoinGame}
              disabled={isJoining || !joinCode.trim()}
              className="w-full bg-green-600 hover:bg-green-500 disabled:bg-gray-600 text-white font-semibold py-3 px-6 rounded-lg transition-colors"
            >
              {isJoining ? t('joining') : t('joinGame')}
            </button>
          </div>
        </div>

        {/* Stats and Leaderboard */}
        <div className="grid md:grid-cols-2 gap-6 mt-8">
          {/* My Stats */}
          <div className="bg-gray-800 rounded-xl p-6 border border-gray-700">
            <h2 className="text-xl font-semibold text-amber-300 mb-4">{t('yourStats')}</h2>

            {myStats ? (
              <div className="space-y-3">
                <div className="flex justify-between">
                  <span className="text-gray-400">{t('rank')}</span>
                  <span className="text-white font-bold">#{myStats.rank || '-'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-400">{t('totalPoints')}</span>
                  <span className="text-amber-400 font-bold">{myStats.totalPoints}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-400">{t('gamesPlayed')}</span>
                  <span className="text-white">{myStats.gamesPlayed}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-400">{t('tombalaWins')}</span>
                  <span className="text-green-400">{myStats.wins.tombala}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-400">{t('winRate')}</span>
                  <span className="text-white">{myStats.winRate}%</span>
                </div>
              </div>
            ) : (
              <p className="text-gray-500">{t('noGamesYet')}</p>
            )}
          </div>

          {/* Leaderboard */}
          <div className="bg-gray-800 rounded-xl p-6 border border-gray-700">
            <h2 className="text-xl font-semibold text-amber-300 mb-4">{t('topPlayers')}</h2>

            {leaderboard.length > 0 ? (
              <div className="space-y-2">
                {leaderboard.map((player, idx) => (
                  <div key={player.cognitoId} className="flex items-center justify-between py-2 border-b border-gray-700 last:border-0">
                    <div className="flex items-center gap-3">
                      <span className={`font-bold ${idx === 0 ? 'text-yellow-400' : idx === 1 ? 'text-gray-300' : idx === 2 ? 'text-amber-600' : 'text-gray-500'}`}>
                        #{player.rank}
                      </span>
                      <span className="text-white">{player.displayName}</span>
                    </div>
                    <span className="text-amber-400 font-semibold">{player.totalPoints} {t('points')}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-gray-500">{t('noPlayersYet')}</p>
            )}
          </div>
        </div>

        {/* Game Rules */}
        <div className="mt-8 bg-gray-800 rounded-xl p-6 border border-gray-700">
          <h2 className="text-xl font-semibold text-amber-300 mb-4">{t('howToPlay')}</h2>
          <div className="text-gray-300 space-y-2">
            <p>1. {t('rule1')}</p>
            <p>2. {t('rule2')}</p>
            <p>3. {t('rule3')}</p>
            <p>4. {t('rule4')}</p>
            <p>5. {t('rule5')}</p>
            <ul className="ml-6 space-y-1">
              <li>• <span className="text-amber-400">{t('ruleCinko')}</span></li>
              <li>• <span className="text-amber-400">{t('ruleIkiCinko')}</span></li>
              <li>• <span className="text-amber-400">{t('ruleTombala')}</span></li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
