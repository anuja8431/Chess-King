import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';

const dbPath = path.resolve(process.cwd(), 'chess_master.db');
export const db = new DatabaseSync(dbPath);

db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    username TEXT NOT NULL UNIQUE COLLATE NOCASE,
    email TEXT NOT NULL UNIQUE COLLATE NOCASE,
    password_hash TEXT NOT NULL,
    avatar_id TEXT NOT NULL DEFAULT 'king_gold',
    bio TEXT NOT NULL DEFAULT 'Chess enthusiast',
    level INTEGER NOT NULL DEFAULT 1,
    xp INTEGER NOT NULL DEFAULT 0,
    points INTEGER NOT NULL DEFAULT 1000,
    coins INTEGER NOT NULL DEFAULT 250,
    streak_days INTEGER NOT NULL DEFAULT 0,
    last_daily_claim TEXT,
    games_played INTEGER NOT NULL DEFAULT 0,
    wins INTEGER NOT NULL DEFAULT 0,
    losses INTEGER NOT NULL DEFAULT 0,
    draws INTEGER NOT NULL DEFAULT 0,
    checkmates INTEGER NOT NULL DEFAULT 0,
    tournament_wins INTEGER NOT NULL DEFAULT 0,
    active_board_theme TEXT NOT NULL DEFAULT 'classic_bw',
    active_piece_style TEXT NOT NULL DEFAULT 'classic',
    referral_code TEXT NOT NULL UNIQUE,
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    expires_at INTEGER NOT NULL,
    created_at INTEGER NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS owned_items (
    user_id TEXT NOT NULL,
    item_type TEXT NOT NULL,
    item_id TEXT NOT NULL,
    purchased_at INTEGER NOT NULL,
    PRIMARY KEY (user_id, item_type, item_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS matches (
    id TEXT PRIMARY KEY,
    mode TEXT NOT NULL,
    white_user_id TEXT,
    black_user_id TEXT,
    white_name TEXT NOT NULL,
    black_name TEXT NOT NULL,
    winner TEXT NOT NULL,
    result_reason TEXT NOT NULL,
    pgn TEXT NOT NULL,
    final_fen TEXT NOT NULL,
    moves_count INTEGER NOT NULL DEFAULT 0,
    time_control_label TEXT NOT NULL,
    coins_awarded INTEGER NOT NULL DEFAULT 0,
    room_code TEXT,
    tournament_id TEXT,
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS online_rooms (
    code TEXT PRIMARY KEY,
    host_user_id TEXT NOT NULL,
    guest_user_id TEXT,
    host_color TEXT NOT NULL DEFAULT 'w',
    time_minutes INTEGER NOT NULL DEFAULT 10,
    increment_seconds INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'waiting',
    fen TEXT NOT NULL,
    pgn TEXT NOT NULL DEFAULT '',
    turn TEXT NOT NULL DEFAULT 'w',
    white_time_ms INTEGER NOT NULL,
    black_time_ms INTEGER NOT NULL,
    last_move_at INTEGER,
    draw_offer_by TEXT,
    winner TEXT,
    result_reason TEXT,
    tournament_match_id TEXT,
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS room_messages (
    id TEXT PRIMARY KEY,
    room_code TEXT NOT NULL,
    user_id TEXT NOT NULL,
    username TEXT NOT NULL,
    message TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    FOREIGN KEY (room_code) REFERENCES online_rooms(code) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS tournaments (
    id TEXT PRIMARY KEY,
    code TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    creator_id TEXT NOT NULL,
    format TEXT NOT NULL,
    max_players INTEGER NOT NULL,
    entry_fee INTEGER NOT NULL DEFAULT 0,
    start_time TEXT NOT NULL,
    time_minutes INTEGER NOT NULL DEFAULT 5,
    increment_seconds INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'open',
    winner_id TEXT,
    winner_name TEXT,
    prize_pool INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS tournament_participants (
    tournament_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    username TEXT NOT NULL,
    avatar_id TEXT NOT NULL,
    seed INTEGER NOT NULL DEFAULT 0,
    points INTEGER NOT NULL DEFAULT 0,
    wins INTEGER NOT NULL DEFAULT 0,
    draws INTEGER NOT NULL DEFAULT 0,
    losses INTEGER NOT NULL DEFAULT 0,
    eliminated INTEGER NOT NULL DEFAULT 0,
    joined_at INTEGER NOT NULL,
    PRIMARY KEY (tournament_id, user_id),
    FOREIGN KEY (tournament_id) REFERENCES tournaments(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS tournament_matches (
    id TEXT PRIMARY KEY,
    tournament_id TEXT NOT NULL,
    round INTEGER NOT NULL,
    match_index INTEGER NOT NULL,
    white_user_id TEXT,
    black_user_id TEXT,
    white_name TEXT,
    black_name TEXT,
    room_code TEXT,
    winner_id TEXT,
    is_draw INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'pending',
    FOREIGN KEY (tournament_id) REFERENCES tournaments(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS achievements (
    user_id TEXT NOT NULL,
    achievement_id TEXT NOT NULL,
    unlocked_at INTEGER NOT NULL,
    PRIMARY KEY (user_id, achievement_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS friends (
    user_id TEXT NOT NULL,
    friend_id TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'accepted',
    created_at INTEGER NOT NULL,
    PRIMARY KEY (user_id, friend_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (friend_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS notifications (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    type TEXT NOT NULL,
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    link_route TEXT,
    read INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS daily_challenges (
    user_id TEXT NOT NULL,
    date_key TEXT NOT NULL,
    rewarded_matches INTEGER NOT NULL DEFAULT 0,
    completed_matches INTEGER NOT NULL DEFAULT 0,
    wins INTEGER NOT NULL DEFAULT 0,
    claimed INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (user_id, date_key),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );
`);

export interface UserRow {
  id: string;
  username: string;
  email: string;
  password_hash: string;
  avatar_id: string;
  bio: string;
  level: number;
  xp: number;
  points: number;
  coins: number;
  streak_days: number;
  last_daily_claim: string | null;
  games_played: number;
  wins: number;
  losses: number;
  draws: number;
  checkmates: number;
  tournament_wins: number;
  active_board_theme: string;
  active_piece_style: string;
  referral_code: string;
  created_at: number;
}

export function runInTransaction<T>(fn: () => T): T {
  db.exec('BEGIN IMMEDIATE;');
  try {
    const result = fn();
    db.exec('COMMIT;');
    return result;
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }
}

export function sanitizeUser(row: UserRow) {
  return {
    id: row.id,
    username: row.username,
    email: row.email,
    avatarId: row.avatar_id,
    bio: row.bio,
    level: row.level,
    xp: row.xp,
    points: row.points,
    coins: row.coins,
    streakDays: row.streak_days,
    lastDailyClaim: row.last_daily_claim,
    gamesPlayed: row.games_played,
    wins: row.wins,
    losses: row.losses,
    draws: row.draws,
    checkmates: row.checkmates,
    tournamentWins: row.tournament_wins,
    activeBoardTheme: row.active_board_theme,
    activePieceStyle: row.active_piece_style,
    referralCode: row.referral_code,
    createdAt: row.created_at,
  };
}
