/**
 * Tombala Game Translations
 * Created: 2025-12-31
 * Purpose: Turkish/English translations for Tombala game
 */

export type Language = 'en' | 'tr';

export const translations = {
  en: {
    // Game title and general
    gameTitle: 'Tombala',
    gameSubtitle: 'Turkish Bingo - Play with friends!',
    loading: 'Loading...',
    loadingGame: 'Loading game...',

    // Lobby
    createNewGame: 'Create New Game',
    joinGame: 'Join Game',
    maxPlayers: 'Max Players',
    cardsPerPlayer: 'Cards Per Player',
    card: 'Card',
    cards: 'Cards',
    players: 'Players',
    gameCode: 'Game Code',
    enterGameCode: 'Enter 6-letter code',
    createGame: 'Create Game',
    creating: 'Creating...',
    joining: 'Joining...',

    // Stats
    yourStats: 'Your Stats',
    rank: 'Rank',
    totalPoints: 'Total Points',
    gamesPlayed: 'Games Played',
    tombalaWins: 'Tombala Wins',
    winRate: 'Win Rate',
    noGamesYet: 'No games played yet. Start playing!',

    // Leaderboard
    topPlayers: 'Top Players',
    noPlayersYet: 'No players on leaderboard yet.',
    points: 'pts',

    // Game
    waiting: 'Waiting',
    inProgress: 'In Progress',
    completed: 'Completed',
    host: 'Host',
    leave: 'Leave',
    codeCopied: 'Game code copied!',

    // Waiting state
    waitingForPlayers: 'Waiting for Players',
    playersJoined: 'players joined',
    shareCode: 'Share this code with friends:',
    startGame: 'Start Game',
    needMorePlayers: 'Need at least 2 players to start',

    // Playing state
    currentNumber: 'Current Number',
    drawn: 'Drawn',
    drawNumber: 'Draw Number',
    drawing: 'Drawing...',
    yourCard: 'Your Card',
    yourCards: 'Your Cards',
    allNumbers: 'All Numbers',

    // Prizes
    prizes: 'Prizes',
    cinko: 'Çinko',
    ikiCinko: 'İki Çinko',
    tombala: 'Tombala',
    cinkoPoints: '25 pts',
    ikiCinkoPoints: '50 pts',
    tombalaPoints: '100 pts',

    // Game over
    gameOver: 'Game Over!',
    youWon: 'You won!',
    won: 'won!',
    backToLobby: 'Back to Lobby',
    continue: 'Continue',

    // Game results
    gameResults: 'Game Results',
    finalScores: 'Final Scores',
    prizeWinners: 'Prize Winners',
    noPrizesClaimed: 'No prizes claimed',
    totalDrawn: 'Numbers Drawn',
    viewLeaderboard: 'View Leaderboard',
    playAgain: 'Play Again',
    winner: 'Winner',
    noWinner: 'Not claimed',

    // Notifications
    numberDrawn: 'Number {0} drawn!',
    playerJoined: '{0} joined the game!',
    playerLeft: 'A player left the game',
    failedToDraw: 'Failed to draw',
    failedToClaim: 'Failed to claim',
    invalidClaim: 'Invalid claim',
    failedToStart: 'Failed to start game',
    leaveConfirm: 'Are you sure you want to leave the game?',

    // How to play
    howToPlay: 'How to Play',
    rule1: 'Create or Join - Start a new game or join with a code',
    rule2: 'Wait for Players - 2-6 players can join each game',
    rule3: 'Host Draws Numbers - The host clicks to draw numbers 1-90',
    rule4: 'Mark Your Card - Numbers on your card are auto-marked',
    rule5: 'Claim Prizes:',
    ruleCinko: 'Çinko (25 pts) - Complete 1 row',
    ruleIkiCinko: 'İki Çinko (50 pts) - Complete 2 rows',
    ruleTombala: 'Tombala (100 pts) - Complete all 3 rows!',
  },

  tr: {
    // Game title and general
    gameTitle: 'Tombala',
    gameSubtitle: 'Arkadaşlarınla oyna!',
    loading: 'Yükleniyor...',
    loadingGame: 'Oyun yükleniyor...',

    // Lobby
    createNewGame: 'Yeni Oyun Oluştur',
    joinGame: 'Oyuna Katıl',
    maxPlayers: 'Maksimum Oyuncu',
    cardsPerPlayer: 'Oyuncu Başına Kart',
    card: 'Kart',
    cards: 'Kart',
    players: 'Oyuncu',
    gameCode: 'Oyun Kodu',
    enterGameCode: '6 harfli kodu girin',
    createGame: 'Oyun Oluştur',
    creating: 'Oluşturuluyor...',
    joining: 'Katılınıyor...',

    // Stats
    yourStats: 'İstatistikleriniz',
    rank: 'Sıralama',
    totalPoints: 'Toplam Puan',
    gamesPlayed: 'Oynanan Oyunlar',
    tombalaWins: 'Tombala Galibiyetleri',
    winRate: 'Kazanma Oranı',
    noGamesYet: 'Henüz oyun oynanmadı. Hadi başlayalım!',

    // Leaderboard
    topPlayers: 'En İyi Oyuncular',
    noPlayersYet: 'Lider tablosunda henüz oyuncu yok.',
    points: 'puan',

    // Game
    waiting: 'Bekleniyor',
    inProgress: 'Devam Ediyor',
    completed: 'Tamamlandı',
    host: 'Ev Sahibi',
    leave: 'Ayrıl',
    codeCopied: 'Oyun kodu kopyalandı!',

    // Waiting state
    waitingForPlayers: 'Oyuncular Bekleniyor',
    playersJoined: 'oyuncu katıldı',
    shareCode: 'Bu kodu arkadaşlarınla paylaş:',
    startGame: 'Oyunu Başlat',
    needMorePlayers: 'Başlamak için en az 2 oyuncu gerekli',

    // Playing state
    currentNumber: 'Mevcut Numara',
    drawn: 'Çekilen',
    drawNumber: 'Numara Çek',
    drawing: 'Çekiliyor...',
    yourCard: 'Kartınız',
    yourCards: 'Kartlarınız',
    allNumbers: 'Tüm Numaralar',

    // Prizes
    prizes: 'Ödüller',
    cinko: 'Çinko',
    ikiCinko: 'İki Çinko',
    tombala: 'Tombala',
    cinkoPoints: '25 puan',
    ikiCinkoPoints: '50 puan',
    tombalaPoints: '100 puan',

    // Game over
    gameOver: 'Oyun Bitti!',
    youWon: 'Kazandınız!',
    won: 'kazandı!',
    backToLobby: 'Lobiye Dön',
    continue: 'Devam Et',

    // Game results
    gameResults: 'Oyun Sonuçları',
    finalScores: 'Final Skorları',
    prizeWinners: 'Ödül Kazananlar',
    noPrizesClaimed: 'Ödül talep edilmedi',
    totalDrawn: 'Çekilen Numaralar',
    viewLeaderboard: 'Sıralamayı Gör',
    playAgain: 'Tekrar Oyna',
    winner: 'Kazanan',
    noWinner: 'Talep edilmedi',

    // Notifications
    numberDrawn: '{0} numarası çekildi!',
    playerJoined: '{0} oyuna katıldı!',
    playerLeft: 'Bir oyuncu oyundan ayrıldı',
    failedToDraw: 'Numara çekilemedi',
    failedToClaim: 'Ödül talep edilemedi',
    invalidClaim: 'Geçersiz talep',
    failedToStart: 'Oyun başlatılamadı',
    leaveConfirm: 'Oyundan ayrılmak istediğinizden emin misiniz?',

    // How to play
    howToPlay: 'Nasıl Oynanır',
    rule1: 'Oluştur veya Katıl - Yeni oyun başlat veya kodla katıl',
    rule2: 'Oyuncuları Bekle - Her oyuna 2-6 oyuncu katılabilir',
    rule3: 'Ev Sahibi Numara Çeker - Ev sahibi 1-90 arası numara çeker',
    rule4: 'Kartını İşaretle - Kartındaki numaralar otomatik işaretlenir',
    rule5: 'Ödülleri Talep Et:',
    ruleCinko: 'Çinko (25 puan) - 1 satırı tamamla',
    ruleIkiCinko: 'İki Çinko (50 puan) - 2 satırı tamamla',
    ruleTombala: 'Tombala (100 puan) - 3 satırın hepsini tamamla!',
  }
};

export type TranslationKey = keyof typeof translations.en;

/**
 * Get translation for a key with optional parameter substitution
 * @param lang - Language code ('en' or 'tr')
 * @param key - Translation key
 * @param params - Optional parameters to substitute in the string
 */
export function t(lang: Language, key: TranslationKey, ...params: (string | number)[]): string {
  const text = translations[lang][key] || translations.en[key] || key;

  if (params.length === 0) return text;

  // Replace {0}, {1}, etc. with params
  return params.reduce<string>((result, param, index) => {
    return result.replace(`{${index}}`, String(param));
  }, text);
}
