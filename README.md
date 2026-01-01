# Tombala - Turkish Bingo Multiplayer Game

A real-time multiplayer Tombala (Turkish Bingo) game with React/Next.js frontend and Express backend.

## Features

- Create/join games with 2-6 players
- 1-4 cards per player
- Auto-generated valid Tombala cards (3x9 grid, 15 numbers)
- Host draws numbers, auto-marks on all player cards
- Prize claiming: Cinko (1 row), Iki Cinko (2 rows), Tombala (3 rows)
- Global leaderboard with rankings and stats
- Turkish/English language support

## Quick Start with Docker

```bash
# Start all services
docker-compose up -d

# View logs
docker-compose logs -f

# Stop services
docker-compose down
```

**Services:**
- Frontend: http://localhost:3000
- Backend API: http://localhost:4000
- PostgreSQL: localhost:5432
- Redis: localhost:6379

## Development Setup

### Backend

```bash
cd backend
npm install
npm run dev
```

Environment variables (create `.env`):
```
PORT=4000
DATABASE_URL=postgresql://tombala:tombala123@localhost:5432/tombala
REDIS_URL=redis://localhost:6379
FRONTEND_URL=http://localhost:3000
```

### Frontend

```bash
cd frontend
npm install
npm run dev
```

Environment variables (create `.env.local`):
```
NEXT_PUBLIC_API_URL=http://localhost:4000
```

## API Endpoints

### Game Management
- `POST /api/tombala/games` - Create new game
- `GET /api/tombala/games/:gameCode` - Get game state
- `POST /api/tombala/games/:gameCode/join` - Join game
- `POST /api/tombala/games/:gameCode/leave` - Leave game
- `DELETE /api/tombala/games/:gameCode` - Cancel game

### Game Flow
- `POST /api/tombala/games/:gameCode/start` - Start game
- `POST /api/tombala/games/:gameCode/draw` - Draw number
- `POST /api/tombala/games/:gameCode/mark` - Mark number
- `POST /api/tombala/games/:gameCode/claim` - Claim prize
- `POST /api/tombala/games/:gameCode/heartbeat` - Player presence

### Leaderboard
- `GET /api/tombala/leaderboard` - Top players
- `GET /api/tombala/me/stats` - Player stats
- `GET /api/tombala/me/games` - Recent games

## Authentication

This standalone version uses simple header-based auth:
- `x-user-id`: Unique user identifier
- `x-user-name`: Display name

For production, integrate with your preferred auth provider (OAuth, JWT, etc.)

## Database Schema

Run the migration in `backend/migrations/2025-12-31_create_tombala_tables.sql`:

```bash
psql $DATABASE_URL < backend/migrations/2025-12-31_create_tombala_tables.sql
```

Tables:
- `tombala_games` - Game records
- `tombala_players` - Players per game
- `tombala_leaderboard` - Player rankings

## Tech Stack

- **Frontend**: Next.js 15, React 19, TypeScript, Tailwind CSS
- **Backend**: Node.js, Express, PostgreSQL, Redis
- **Containerization**: Docker, Docker Compose

## License

MIT
