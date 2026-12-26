import http from 'node:http';
import crypto from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs';
import express from 'express';
import { WebSocketServer } from 'ws';
import { Chess } from 'chess.js';
import { db, runInTransaction, sanitizeUser, type UserRow } from './server/db.ts';
import {
  clearSessionCookie,
  createSession,
  deleteSession,
  extractTokenFromRequest,
  getUserByToken,
  hashPassword,
  requireAuth,
  setSessionCookie,
  verifyPassword,
  type AuthedRequest,
} from './server/auth.ts';
import {
  applyUserMatchStats,
  checkAndUnlockAchievements,
  createNotification,
  createTournamentMatchRoom,
  generateCode,
  getRoomView,
  getUtcDateKey,
  handleRoomSocketMessage,
  registerSocket,
  unregisterSocket,
  type RoomRow,
} from './server/gameEngine.ts';
import {
  AVATARS,
  BOARD_THEMES,
  DAILY_REWARD_AMOUNTS,
  PIECE_STYLES,
} from './src/shared/catalog.ts';

const PORT = Number(process.env.PORT) || 3000;

function getFullUserProfile(user: UserRow) {
  const ownedRows = db
    .prepare('SELECT item_type, item_id FROM owned_items WHERE user_id = ?')
    .all(user.id) as Array<{ item_type: string; item_id: string }>;
  const achievementRows = db
    .prepare('SELECT achievement_id, unlocked_at FROM achievements WHERE user_id = ?')
    .all(user.id) as Array<{ achievement_id: string; unlocked_at: number }>;

  const rankRow = db
    .prepare('SELECT COUNT(*) + 1 as rank FROM users WHERE points > ?')
    .get(user.points) as { rank: number };

  const dateKey = getUtcDateKey();
  const daily = db
    .prepare('SELECT * FROM daily_challenges WHERE user_id = ? AND date_key = ?')
    .get(user.id, dateKey) as
    | { rewarded_matches: number; completed_matches: number; wins: number; claimed: number }
    | undefined;

  return {
    ...sanitizeUser(user),
    rank: rankRow.rank,
    ownedBoards: ownedRows.filter((r) => r.item_type === 'board').map((r) => r.item_id),
    ownedPieces: ownedRows.filter((r) => r.item_type === 'piece').map((r) => r.item_id),
    achievements: achievementRows.map((a) => ({ id: a.achievement_id, unlockedAt: a.unlocked_at })),
    dailyChallenge: {
      dateKey,
      completedMatches: daily?.completed_matches ?? 0,
      wins: daily?.wins ?? 0,
      rewardedMatches: daily?.rewarded_matches ?? 0,
      claimed: Boolean(daily?.claimed),
      canClaimDailyReward: user.last_daily_claim !== dateKey,
    },
  };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  // Auth routes
  app.post('/api/auth/register', (req, res) => {
    const username = String(req.body?.username || '').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    const avatarId = String(req.body?.avatarId || 'king_gold');
    const referralCodeInput = String(req.body?.referralCode || '').trim().toUpperCase();

    if (username.length < 3 || username.length > 12 || !/^[a-zA-Z0-9_ ]+$/.test(username)) {
      res.status(400).json({ error: 'Username must be 3–12 characters.' });
      return;
    }
    if (!email.includes('@') || email.length < 5 || email.length > 100) {
      res.status(400).json({ error: 'Please provide a valid email address.' });
      return;
    }
    if (password.length < 6 || password.length > 128) {
      res.status(400).json({ error: 'Password must be at least 6 characters.' });
      return;
    }

    const existing = db
      .prepare('SELECT id FROM users WHERE username = ? OR email = ?')
      .get(username, email);
    if (existing) {
      res.status(409).json({ error: 'Username or email is already registered.' });
      return;
    }

    const validAvatar = AVATARS.some((a) => a.id === avatarId) ? avatarId : 'king_gold';
    const userId = crypto.randomUUID();
    const passwordHash = hashPassword(password);
    const referralCode = generateCode('CM', 5);
    const now = Date.now();

    runInTransaction(() => {
      db.prepare(
        `INSERT INTO users (id, username, email, password_hash, avatar_id, coins, referral_code, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(userId, username, email, passwordHash, validAvatar, 250, referralCode, now);

      db.prepare('INSERT INTO owned_items (user_id, item_type, item_id, purchased_at) VALUES (?, ?, ?, ?)').run(
        userId,
        'board',
        'classic_bw',
        now
      );
      db.prepare('INSERT INTO owned_items (user_id, item_type, item_id, purchased_at) VALUES (?, ?, ?, ?)').run(
        userId,
        'piece',
        'classic',
        now
      );

      if (referralCodeInput) {
        const referrer = db
          .prepare('SELECT id, username FROM users WHERE referral_code = ?')
          .get(referralCodeInput) as { id: string; username: string } | undefined;
        if (referrer) {
          db.prepare('UPDATE users SET coins = coins + 100 WHERE id = ?').run(referrer.id);
          db.prepare('UPDATE users SET coins = coins + 50 WHERE id = ?').run(userId);
          createNotification(
            referrer.id,
            'reward',
            'Friend Invite Bonus!',
            `${username} joined with your invite code. You earned +100 coins!`,
            '/profile'
          );
        }
      }
    });

    const token = createSession(userId);
    setSessionCookie(req, res, token);
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as unknown as UserRow;
    res.json({ token, user: getFullUserProfile(user) });
  });

  app.post('/api/auth/login', (req, res) => {
    const identifier = String(req.body?.identifier || '').trim();
    const password = String(req.body?.password || '');

    if (!identifier || !password) {
      res.status(400).json({ error: 'Username/email and password are required.' });
      return;
    }

    const user = db
      .prepare('SELECT * FROM users WHERE username = ? OR email = ?')
      .get(identifier, identifier.toLowerCase()) as UserRow | undefined;

    if (!user || !verifyPassword(password, user.password_hash)) {
      res.status(401).json({ error: 'Invalid credentials.' });
      return;
    }

    const token = createSession(user.id);
    setSessionCookie(req, res, token);
    res.json({ token, user: getFullUserProfile(user) });
  });

  app.post('/api/auth/guest', (req, res) => {
    const suffix = generateCode('', 4);
    const username = `King_${suffix}`;
    const email = `guest_${suffix.toLowerCase()}_${Date.now()}@chessmaster.local`;
    const userId = crypto.randomUUID();
    const passwordHash = hashPassword(crypto.randomBytes(16).toString('hex'));
    const referralCode = generateCode('CM', 5);
    const now = Date.now();

    runInTransaction(() => {
      db.prepare(
        `INSERT INTO users (id, username, email, password_hash, avatar_id, coins, referral_code, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(userId, username, email, passwordHash, 'king_gold', 300, referralCode, now);
      db.prepare('INSERT INTO owned_items (user_id, item_type, item_id, purchased_at) VALUES (?, ?, ?, ?)').run(
        userId,
        'board',
        'classic_bw',
        now
      );
      db.prepare('INSERT INTO owned_items (user_id, item_type, item_id, purchased_at) VALUES (?, ?, ?, ?)').run(
        userId,
        'piece',
        'classic',
        now
      );
    });

    const token = createSession(userId);
    setSessionCookie(req, res, token);
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as unknown as UserRow;
    res.json({ token, user: getFullUserProfile(user) });
  });

  app.post('/api/auth/logout', (req, res) => {
    const { token } = extractTokenFromRequest(req);
    if (token) deleteSession(token);
    clearSessionCookie(req, res);
    res.json({ ok: true });
  });

  app.get('/api/auth/me', (req, res) => {
    const { token } = extractTokenFromRequest(req);
    const user = getUserByToken(token);
    if (!user) {
      res.status(401).json({ error: 'Not authenticated.' });
      return;
    }
    res.json({ token, user: getFullUserProfile(user) });
  });

  // Profile & Settings
  app.patch('/api/profile', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const username = req.body?.username !== undefined ? String(req.body.username).trim() : user.username;
    const bio = req.body?.bio !== undefined ? String(req.body.bio).trim().slice(0, 160) : user.bio;
    const avatarId = req.body?.avatarId !== undefined ? String(req.body.avatarId) : user.avatar_id;

    if (username.length < 3 || username.length > 12 || !/^[a-zA-Z0-9_ ]+$/.test(username)) {
      res.status(400).json({ error: 'Username must be 3–12 characters.' });
      return;
    }
    if (username.toLowerCase() !== user.username.toLowerCase()) {
      const taken = db.prepare('SELECT id FROM users WHERE username = ? AND id != ?').get(username, user.id);
      if (taken) {
        res.status(409).json({ error: 'Username is already taken.' });
        return;
      }
    }
    const validAvatar = AVATARS.some((a) => a.id === avatarId) ? avatarId : user.avatar_id;

    db.prepare('UPDATE users SET username = ?, bio = ?, avatar_id = ? WHERE id = ?').run(
      username,
      bio,
      validAvatar,
      user.id
    );
    const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id) as unknown as UserRow;
    res.json({ user: getFullUserProfile(updated) });
  });

  // Daily rewards & Daily challenge
  app.post('/api/rewards/daily', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const today = getUtcDateKey();
    const yesterday = getUtcDateKey(Date.now() - 86400000);

    try {
      const result = runInTransaction(() => {
        const fresh = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id) as unknown as UserRow;
        if (fresh.last_daily_claim === today) {
          throw new Error('ALREADY_CLAIMED');
        }
        const nextStreak = fresh.last_daily_claim === yesterday ? fresh.streak_days + 1 : 1;
        const dayIndex = (nextStreak - 1) % DAILY_REWARD_AMOUNTS.length;
        const rewardCoins = DAILY_REWARD_AMOUNTS[dayIndex];

        db.prepare('UPDATE users SET coins = coins + ?, streak_days = ?, last_daily_claim = ? WHERE id = ?').run(
          rewardCoins,
          nextStreak,
          today,
          user.id
        );
        checkAndUnlockAchievements(user.id);
        const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id) as unknown as UserRow;
        return { rewardCoins, nextStreak, user: getFullUserProfile(updated) };
      });
      res.json(result);
    } catch (err) {
      if ((err as Error).message === 'ALREADY_CLAIMED') {
        res.status(409).json({ error: 'Daily reward already claimed today.' });
        return;
      }
      res.status(500).json({ error: 'Failed to claim daily reward.' });
    }
  });

  app.post('/api/rewards/challenge', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const today = getUtcDateKey();
    try {
      const result = runInTransaction(() => {
        const dc = db
          .prepare('SELECT * FROM daily_challenges WHERE user_id = ? AND date_key = ?')
          .get(user.id, today) as { completed_matches: number; claimed: number } | undefined;
        if (!dc || dc.completed_matches < 3) {
          throw new Error('NOT_READY');
        }
        if (dc.claimed) {
          throw new Error('ALREADY_CLAIMED');
        }
        const bonus = 100;
        db.prepare('UPDATE daily_challenges SET claimed = 1 WHERE user_id = ? AND date_key = ?').run(user.id, today);
        db.prepare('UPDATE users SET coins = coins + ?, xp = xp + 40 WHERE id = ?').run(bonus, user.id);
        const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id) as unknown as UserRow;
        return { bonus, user: getFullUserProfile(updated) };
      });
      res.json(result);
    } catch (err) {
      const msg = (err as Error).message;
      if (msg === 'NOT_READY') res.status(400).json({ error: 'Complete 3 matches today to unlock this challenge.' });
      else if (msg === 'ALREADY_CLAIMED') res.status(409).json({ error: 'Challenge bonus already claimed today.' });
      else res.status(500).json({ error: 'Failed to claim challenge.' });
    }
  });

  // Store & Customization (Server-authoritative pricing)
  app.post('/api/store/purchase', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const itemType = String(req.body?.itemType || '');
    const itemId = String(req.body?.itemId || '');

    const catalogItem =
      itemType === 'board'
        ? BOARD_THEMES.find((b) => b.id === itemId)
        : itemType === 'piece'
          ? PIECE_STYLES.find((p) => p.id === itemId)
          : undefined;

    if (!catalogItem) {
      res.status(400).json({ error: 'Invalid store item.' });
      return;
    }

    try {
      const result = runInTransaction(() => {
        const existing = db
          .prepare('SELECT 1 FROM owned_items WHERE user_id = ? AND item_type = ? AND item_id = ?')
          .get(user.id, itemType, itemId);
        if (existing) throw new Error('ALREADY_OWNED');

        const fresh = db.prepare('SELECT coins FROM users WHERE id = ?').get(user.id) as { coins: number };
        if (fresh.coins < catalogItem.price) throw new Error('INSUFFICIENT_COINS');

        db.prepare('UPDATE users SET coins = coins - ? WHERE id = ?').run(catalogItem.price, user.id);
        db.prepare('INSERT INTO owned_items (user_id, item_type, item_id, purchased_at) VALUES (?, ?, ?, ?)').run(
          user.id,
          itemType,
          itemId,
          Date.now()
        );
        if (itemType === 'board') {
          db.prepare('UPDATE users SET active_board_theme = ? WHERE id = ?').run(itemId, user.id);
        } else {
          db.prepare('UPDATE users SET active_piece_style = ? WHERE id = ?').run(itemId, user.id);
        }
        const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id) as unknown as UserRow;
        return { user: getFullUserProfile(updated) };
      });
      res.json(result);
    } catch (err) {
      const msg = (err as Error).message;
      if (msg === 'ALREADY_OWNED') res.status(409).json({ error: 'Item already owned.' });
      else if (msg === 'INSUFFICIENT_COINS') res.status(400).json({ error: 'Not enough coins.' });
      else res.status(500).json({ error: 'Purchase failed.' });
    }
  });

  app.post('/api/store/equip', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const itemType = String(req.body?.itemType || '');
    const itemId = String(req.body?.itemId || '');

    if (itemType !== 'board' && itemType !== 'piece') {
      res.status(400).json({ error: 'Invalid item type.' });
      return;
    }

    const owned = db
      .prepare('SELECT 1 FROM owned_items WHERE user_id = ? AND item_type = ? AND item_id = ?')
      .get(user.id, itemType, itemId);
    if (!owned) {
      res.status(403).json({ error: 'You do not own this item yet.' });
      return;
    }

    if (itemType === 'board') {
      db.prepare('UPDATE users SET active_board_theme = ? WHERE id = ?').run(itemId, user.id);
    } else {
      db.prepare('UPDATE users SET active_piece_style = ? WHERE id = ?').run(itemId, user.id);
    }

    const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id) as unknown as UserRow;
    res.json({ user: getFullUserProfile(updated) });
  });

  // AI & Local Match Completion (Server-validated via chess.js PGN replay)
  app.post('/api/matches/complete', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const mode = req.body?.mode === 'local' ? 'local' : 'ai';
    const pgn = String(req.body?.pgn || '');
    const playerColor = req.body?.playerColor === 'b' ? 'b' : 'w';
    const difficulty = ['easy', 'medium', 'hard'].includes(String(req.body?.difficulty))
      ? String(req.body?.difficulty)
      : 'medium';
    const declaredOutcome = String(req.body?.declaredOutcome || ''); // 'resign' | 'timeout' | ''
    const timeoutWinner = req.body?.timeoutWinner === 'white' ? 'white' : req.body?.timeoutWinner === 'black' ? 'black' : null;
    const timeControlLabel = String(req.body?.timeControlLabel || '10+0').slice(0, 24);
    const opponentName = String(req.body?.opponentName || (mode === 'ai' ? `AI (${difficulty})` : 'Player 2')).slice(0, 32);

    const chess = new Chess();
    if (pgn.trim()) {
      try {
        chess.loadPgn(pgn);
      } catch {
        res.status(400).json({ error: 'Invalid chess game notation.' });
        return;
      }
    }

    const movesCount = chess.history().length;
    let winner: 'white' | 'black' | 'draw' = 'draw';
    let reason = 'draw';

    if (chess.isGameOver()) {
      if (chess.isCheckmate()) {
        winner = chess.turn() === 'w' ? 'black' : 'white';
        reason = 'checkmate';
      } else if (chess.isStalemate()) {
        reason = 'stalemate';
      } else if (chess.isThreefoldRepetition()) {
        reason = 'threefold';
      } else if (chess.isInsufficientMaterial()) {
        reason = 'insufficient';
      } else {
        reason = 'fifty_move';
      }
    } else if (declaredOutcome === 'resign') {
      winner = playerColor === 'w' ? 'black' : 'white';
      reason = 'resign';
    } else if (declaredOutcome === 'timeout' && timeoutWinner) {
      winner = timeoutWinner;
      reason = 'timeout';
    } else {
      res.status(400).json({ error: 'Game has not reached a valid end state.' });
      return;
    }

    const outcomeForUser: 'win' | 'loss' | 'draw' =
      winner === 'draw'
        ? 'draw'
        : (winner === 'white' && playerColor === 'w') || (winner === 'black' && playerColor === 'b')
          ? 'win'
          : 'loss';

    const dateKey = getUtcDateKey();
    const result = runInTransaction(() => {
      const dc = db
        .prepare('SELECT rewarded_matches FROM daily_challenges WHERE user_id = ? AND date_key = ?')
        .get(user.id, dateKey) as { rewarded_matches: number } | undefined;
      const canReward = (dc?.rewarded_matches ?? 0) < 10 && movesCount >= 4;

      let coinsAwarded = 0;
      if (canReward) {
        if (mode === 'ai') {
          const diffMult = difficulty === 'hard' ? 40 : difficulty === 'medium' ? 28 : 18;
          coinsAwarded = outcomeForUser === 'win' ? diffMult : outcomeForUser === 'draw' ? 12 : 5;
        } else {
          coinsAwarded = outcomeForUser === 'win' ? 20 : 10;
        }
        db.prepare(
          `INSERT INTO daily_challenges (user_id, date_key, rewarded_matches, completed_matches, wins, claimed)
           VALUES (?, ?, 1, 0, 0, 0)
           ON CONFLICT(user_id, date_key) DO UPDATE SET rewarded_matches = rewarded_matches + 1`
        ).run(user.id, dateKey);
      }

      const xpAwarded = outcomeForUser === 'win' ? 35 : outcomeForUser === 'draw' ? 20 : 10;
      const pointsDelta = mode === 'ai' ? (outcomeForUser === 'win' ? 10 : outcomeForUser === 'loss' ? -6 : 1) : 0;

      applyUserMatchStats({
        userId: user.id,
        outcome: outcomeForUser,
        isCheckmateWin: outcomeForUser === 'win' && reason === 'checkmate',
        coinsAwarded,
        xpAwarded,
        pointsDelta,
      });

      const whiteName = mode === 'ai' ? (playerColor === 'w' ? user.username : opponentName) : `${user.username} (P1)`;
      const blackName = mode === 'ai' ? (playerColor === 'b' ? user.username : opponentName) : opponentName;

      db.prepare(
        `INSERT INTO matches (id, mode, white_user_id, black_user_id, white_name, black_name, winner, result_reason, pgn, final_fen, moves_count, time_control_label, coins_awarded, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        crypto.randomUUID(),
        mode,
        playerColor === 'w' || mode === 'local' ? user.id : null,
        playerColor === 'b' ? user.id : null,
        whiteName,
        blackName,
        winner,
        reason,
        chess.pgn(),
        chess.fen(),
        movesCount,
        timeControlLabel,
        coinsAwarded,
        Date.now()
      );

      const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id) as unknown as UserRow;
      return { coinsAwarded, xpAwarded, user: getFullUserProfile(updated) };
    });

    res.json(result);
  });

  // Match History
  app.get('/api/matches/history', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const rows = db
      .prepare(
        `SELECT * FROM matches
         WHERE white_user_id = ? OR black_user_id = ?
         ORDER BY created_at DESC LIMIT 50`
      )
      .all(user.id, user.id) as Array<Record<string, unknown>>;

    res.json({
      matches: rows.map((m) => ({
        id: m.id,
        mode: m.mode,
        whiteUserId: m.white_user_id,
        blackUserId: m.black_user_id,
        whiteName: m.white_name,
        blackName: m.black_name,
        winner: m.winner,
        resultReason: m.result_reason,
        pgn: m.pgn,
        finalFen: m.final_fen,
        movesCount: m.moves_count,
        timeControlLabel: m.time_control_label,
        coinsAwarded: m.coins_awarded,
        roomCode: m.room_code,
        tournamentId: m.tournament_id,
        createdAt: m.created_at,
      })),
    });
  });

  // Online Multiplayer Rooms
  app.post('/api/rooms', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const colorPref = req.body?.color === 'b' ? 'b' : req.body?.color === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : 'w';
    const timeMinutes = Math.min(60, Math.max(1, Number(req.body?.timeMinutes || 10)));
    const incrementSeconds = Math.min(60, Math.max(0, Number(req.body?.incrementSeconds || 0)));

    let code = generateCode('', 6);
    while (db.prepare('SELECT 1 FROM online_rooms WHERE code = ?').get(code)) {
      code = generateCode('', 6);
    }

    const chess = new Chess();
    const initialMs = timeMinutes * 60 * 1000;
    db.prepare(
      `INSERT INTO online_rooms (code, host_user_id, host_color, time_minutes, increment_seconds, status, fen, pgn, turn, white_time_ms, black_time_ms, created_at)
       VALUES (?, ?, ?, ?, ?, 'waiting', ?, '', 'w', ?, ?, ?)`
    ).run(code, user.id, colorPref, timeMinutes, incrementSeconds, chess.fen(), initialMs, initialMs, Date.now());

    res.json({ room: getRoomView(code) });
  });

  app.get('/api/rooms', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const rows = db
      .prepare(
        `SELECT code FROM online_rooms
         WHERE (host_user_id = ? OR guest_user_id = ? OR status = 'waiting') AND status != 'finished'
         ORDER BY created_at DESC LIMIT 20`
      )
      .all(user.id, user.id) as Array<{ code: string }>;
    res.json({ rooms: rows.map((r) => getRoomView(r.code)).filter(Boolean) });
  });

  app.get('/api/rooms/:code', requireAuth, (req, res) => {
    const code = String(req.params.code || '').toUpperCase().trim();
    const view = getRoomView(code);
    if (!view) {
      res.status(404).json({ error: 'Room code not found.' });
      return;
    }
    res.json({ room: view });
  });

  app.post('/api/rooms/:code/join', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const code = String(req.params.code || '').toUpperCase().trim();
    const room = db.prepare('SELECT * FROM online_rooms WHERE code = ?').get(code) as RoomRow | undefined;
    if (!room) {
      res.status(404).json({ error: 'Room does not exist.' });
      return;
    }

    if (room.host_user_id === user.id || room.guest_user_id === user.id) {
      res.json({ room: getRoomView(code) });
      return;
    }

    if (room.guest_user_id || room.status !== 'waiting') {
      res.status(409).json({ error: 'Room is already full.' });
      return;
    }

    db.prepare("UPDATE online_rooms SET guest_user_id = ?, status = 'ready' WHERE code = ?").run(user.id, code);
    createNotification(
      room.host_user_id,
      'room',
      `Opponent Joined Room ${code}`,
      `${user.username} joined your room. Ready to start!`,
      `/room/${code}`
    );

    const view = getRoomView(code);
    res.json({ room: view });
  });

  app.post('/api/rooms/:code/invite', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const code = String(req.params.code || '').toUpperCase().trim();
    const targetUsername = String(req.body?.username || '').trim();
    const target = db.prepare('SELECT id, username FROM users WHERE username = ?').get(targetUsername) as
      | { id: string; username: string }
      | undefined;
    if (!target) {
      res.status(404).json({ error: 'Player username not found.' });
      return;
    }
    createNotification(
      target.id,
      'invite',
      `Room Invitation from ${user.username}`,
      `${user.username} invited you to play in Room ${code}.`,
      `/room/${code}`
    );
    res.json({ ok: true });
  });

  // Tournaments
  app.get('/api/tournaments', requireAuth, (_req, res) => {
    const rows = db.prepare('SELECT * FROM tournaments ORDER BY created_at DESC LIMIT 30').all() as Array<
      Record<string, unknown>
    >;
    const tournaments = rows.map((t) => {
      const countRow = db
        .prepare('SELECT COUNT(*) as cnt FROM tournament_participants WHERE tournament_id = ?')
        .get(String(t.id)) as { cnt: number };
      return {
        id: t.id,
        code: t.code,
        name: t.name,
        creatorId: t.creator_id,
        format: t.format,
        maxPlayers: t.max_players,
        participantCount: countRow.cnt,
        entryFee: t.entry_fee,
        startTime: t.start_time,
        timeMinutes: t.time_minutes,
        incrementSeconds: t.increment_seconds,
        status: t.status,
        winnerId: t.winner_id,
        winnerName: t.winner_name,
        prizePool: t.prize_pool,
        createdAt: t.created_at,
      };
    });
    res.json({ tournaments });
  });

  app.post('/api/tournaments', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const name = String(req.body?.name || '').trim().slice(0, 60);
    const format = req.body?.format === 'round_robin' ? 'round_robin' : 'knockout';
    const maxPlayers = Number(req.body?.maxPlayers) === 8 ? 8 : 4;
    const entryFee = Math.min(1000, Math.max(0, Math.floor(Number(req.body?.entryFee || 0))));
    const startTime = String(req.body?.startTime || new Date(Date.now() + 3600000).toISOString().slice(0, 16));
    const timeMinutes = Math.min(60, Math.max(1, Number(req.body?.timeMinutes || 5)));
    const incrementSeconds = Math.min(30, Math.max(0, Number(req.body?.incrementSeconds || 0)));

    if (name.length < 3) {
      res.status(400).json({ error: 'Tournament name must be at least 3 characters.' });
      return;
    }

    try {
      const created = runInTransaction(() => {
        const fresh = db.prepare('SELECT coins FROM users WHERE id = ?').get(user.id) as { coins: number };
        if (fresh.coins < entryFee) throw new Error('INSUFFICIENT_COINS');

        if (entryFee > 0) {
          db.prepare('UPDATE users SET coins = coins - ? WHERE id = ?').run(entryFee, user.id);
        }

        const id = crypto.randomUUID();
        let code = generateCode('T', 5);
        while (db.prepare('SELECT 1 FROM tournaments WHERE code = ?').get(code)) {
          code = generateCode('T', 5);
        }

        db.prepare(
          `INSERT INTO tournaments (id, code, name, creator_id, format, max_players, entry_fee, start_time, time_minutes, increment_seconds, status, prize_pool, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'open', ?, ?)`
        ).run(id, code, name, user.id, format, maxPlayers, entryFee, startTime, timeMinutes, incrementSeconds, entryFee, Date.now());

        db.prepare(
          `INSERT INTO tournament_participants (tournament_id, user_id, username, avatar_id, seed, joined_at)
           VALUES (?, ?, ?, ?, 1, ?)`
        ).run(id, user.id, user.username, user.avatar_id, Date.now());

        return { id, code };
      });
      res.json(created);
    } catch (err) {
      if ((err as Error).message === 'INSUFFICIENT_COINS') {
        res.status(400).json({ error: 'Not enough coins for the entry fee.' });
        return;
      }
      res.status(500).json({ error: 'Failed to create tournament.' });
    }
  });

  app.get('/api/tournaments/:code', requireAuth, (req, res) => {
    const code = String(req.params.code || '').toUpperCase().trim();
    const t = db.prepare('SELECT * FROM tournaments WHERE code = ?').get(code) as Record<string, unknown> | undefined;
    if (!t) {
      res.status(404).json({ error: 'Tournament not found.' });
      return;
    }

    const participants = db
      .prepare('SELECT * FROM tournament_participants WHERE tournament_id = ? ORDER BY points DESC, seed ASC')
      .all(String(t.id)) as Array<Record<string, unknown>>;

    const matches = db
      .prepare('SELECT * FROM tournament_matches WHERE tournament_id = ? ORDER BY round ASC, match_index ASC')
      .all(String(t.id)) as Array<Record<string, unknown>>;

    res.json({
      tournament: {
        id: t.id,
        code: t.code,
        name: t.name,
        creatorId: t.creator_id,
        format: t.format,
        maxPlayers: t.max_players,
        entryFee: t.entry_fee,
        startTime: t.start_time,
        timeMinutes: t.time_minutes,
        incrementSeconds: t.increment_seconds,
        status: t.status,
        winnerId: t.winner_id,
        winnerName: t.winner_name,
        prizePool: t.prize_pool,
        createdAt: t.created_at,
        participants: participants.map((p) => ({
          userId: p.user_id,
          username: p.username,
          avatarId: p.avatar_id,
          seed: p.seed,
          points: p.points,
          wins: p.wins,
          draws: p.draws,
          losses: p.losses,
          eliminated: Boolean(p.eliminated),
        })),
        matches: matches.map((m) => ({
          id: m.id,
          round: m.round,
          matchIndex: m.match_index,
          whiteUserId: m.white_user_id,
          blackUserId: m.black_user_id,
          whiteName: m.white_name,
          blackName: m.black_name,
          roomCode: m.room_code,
          winnerId: m.winner_id,
          isDraw: Boolean(m.is_draw),
          status: m.status,
        })),
      },
    });
  });

  app.post('/api/tournaments/:code/join', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const code = String(req.params.code || '').toUpperCase().trim();

    try {
      runInTransaction(() => {
        const t = db.prepare('SELECT * FROM tournaments WHERE code = ?').get(code) as
          | { id: string; status: string; max_players: number; entry_fee: number; creator_id: string; name: string }
          | undefined;
        if (!t) throw new Error('NOT_FOUND');
        if (t.status !== 'open') throw new Error('NOT_OPEN');

        const existing = db
          .prepare('SELECT 1 FROM tournament_participants WHERE tournament_id = ? AND user_id = ?')
          .get(t.id, user.id);
        if (existing) throw new Error('ALREADY_JOINED');

        const cnt = db
          .prepare('SELECT COUNT(*) as cnt FROM tournament_participants WHERE tournament_id = ?')
          .get(t.id) as { cnt: number };
        if (cnt.cnt >= t.max_players) throw new Error('FULL');

        const fresh = db.prepare('SELECT coins FROM users WHERE id = ?').get(user.id) as { coins: number };
        if (fresh.coins < t.entry_fee) throw new Error('INSUFFICIENT_COINS');

        if (t.entry_fee > 0) {
          db.prepare('UPDATE users SET coins = coins - ? WHERE id = ?').run(t.entry_fee, user.id);
          db.prepare('UPDATE tournaments SET prize_pool = prize_pool + ? WHERE id = ?').run(t.entry_fee, t.id);
        }

        db.prepare(
          `INSERT INTO tournament_participants (tournament_id, user_id, username, avatar_id, seed, joined_at)
           VALUES (?, ?, ?, ?, ?, ?)`
        ).run(t.id, user.id, user.username, user.avatar_id, cnt.cnt + 1, Date.now());

        createNotification(
          t.creator_id,
          'tournament',
          `Player Joined ${t.name}`,
          `${user.username} registered for your tournament.`,
          `/tournament/${code}`
        );
      });
      res.json({ ok: true });
    } catch (err) {
      const msg = (err as Error).message;
      if (msg === 'NOT_FOUND') res.status(404).json({ error: 'Tournament not found.' });
      else if (msg === 'NOT_OPEN') res.status(400).json({ error: 'Tournament registration is closed.' });
      else if (msg === 'ALREADY_JOINED') res.status(409).json({ error: 'You are already registered.' });
      else if (msg === 'FULL') res.status(400).json({ error: 'Tournament is full.' });
      else if (msg === 'INSUFFICIENT_COINS') res.status(400).json({ error: 'Insufficient coins for entry fee.' });
      else res.status(500).json({ error: 'Failed to join tournament.' });
    }
  });

  app.post('/api/tournaments/:code/invite', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const code = String(req.params.code || '').toUpperCase().trim();
    const targetUsername = String(req.body?.username || '').trim();
    const target = db.prepare('SELECT id, username FROM users WHERE username = ?').get(targetUsername) as
      | { id: string; username: string }
      | undefined;
    if (!target) {
      res.status(404).json({ error: 'Username not found.' });
      return;
    }
    const t = db.prepare('SELECT name FROM tournaments WHERE code = ?').get(code) as { name: string } | undefined;
    if (!t) {
      res.status(404).json({ error: 'Tournament not found.' });
      return;
    }
    createNotification(
      target.id,
      'tournament',
      `Tournament Invite: ${t.name}`,
      `${user.username} invited you to join ${t.name} (${code}).`,
      `/tournament/${code}`
    );
    res.json({ ok: true });
  });

  app.post('/api/tournaments/:code/start', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const code = String(req.params.code || '').toUpperCase().trim();

    try {
      runInTransaction(() => {
        const t = db.prepare('SELECT * FROM tournaments WHERE code = ?').get(code) as
          | {
              id: string;
              name: string;
              creator_id: string;
              format: 'knockout' | 'round_robin';
              time_minutes: number;
              increment_seconds: number;
              status: string;
            }
          | undefined;
        if (!t) throw new Error('NOT_FOUND');
        if (t.creator_id !== user.id) throw new Error('FORBIDDEN');
        if (t.status !== 'open') throw new Error('ALREADY_STARTED');

        const participants = db
          .prepare('SELECT user_id, username FROM tournament_participants WHERE tournament_id = ? ORDER BY seed ASC')
          .all(t.id) as Array<{ user_id: string; username: string }>;
        if (participants.length < 2) throw new Error('NEED_PLAYERS');

        db.prepare("UPDATE tournaments SET status = 'active' WHERE id = ?").run(t.id);

        if (t.format === 'knockout') {
          for (let i = 0; i < participants.length; i += 2) {
            const p1 = participants[i];
            const p2 = participants[i + 1];
            const mId = crypto.randomUUID();
            if (!p2) {
              db.prepare(
                `INSERT INTO tournament_matches (id, tournament_id, round, match_index, white_user_id, black_user_id, white_name, black_name, winner_id, status)
                 VALUES (?, ?, 1, ?, ?, NULL, ?, 'BYE', ?, 'finished')`
              ).run(mId, t.id, Math.floor(i / 2), p1.user_id, p1.username, p1.user_id);
            } else {
              const roomCode = createTournamentMatchRoom(
                p1.user_id,
                p2.user_id,
                t.time_minutes,
                t.increment_seconds,
                mId
              );
              db.prepare(
                `INSERT INTO tournament_matches (id, tournament_id, round, match_index, white_user_id, black_user_id, white_name, black_name, room_code, status)
                 VALUES (?, ?, 1, ?, ?, ?, ?, ?, ?, 'playing')`
              ).run(mId, t.id, Math.floor(i / 2), p1.user_id, p2.user_id, p1.username, p2.username, roomCode);

              createNotification(
                p1.user_id,
                'tournament',
                `${t.name} Started`,
                `Round 1 vs ${p2.username} is live!`,
                `/room/${roomCode}`
              );
              createNotification(
                p2.user_id,
                'tournament',
                `${t.name} Started`,
                `Round 1 vs ${p1.username} is live!`,
                `/room/${roomCode}`
              );
            }
          }
        } else {
          // Round-Robin schedule (Berger / Circle method)
          const list: Array<{ user_id: string; username: string } | null> = [...participants];
          if (list.length % 2 === 1) list.push(null);
          const n = list.length;
          const totalRounds = n - 1;
          for (let r = 0; r < totalRounds; r++) {
            let mIdx = 0;
            for (let i = 0; i < n / 2; i++) {
              const p1 = list[i];
              const p2 = list[n - 1 - i];
              if (p1 && p2) {
                const mId = crypto.randomUUID();
                const white = r % 2 === 0 ? p1 : p2;
                const black = r % 2 === 0 ? p2 : p1;
                const roomCode = createTournamentMatchRoom(
                  white.user_id,
                  black.user_id,
                  t.time_minutes,
                  t.increment_seconds,
                  mId
                );
                db.prepare(
                  `INSERT INTO tournament_matches (id, tournament_id, round, match_index, white_user_id, black_user_id, white_name, black_name, room_code, status)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'playing')`
                ).run(mId, t.id, r + 1, mIdx++, white.user_id, black.user_id, white.username, black.username, roomCode);
              }
            }
            const last = list.pop()!;
            list.splice(1, 0, last);
          }
          for (const p of participants) {
            createNotification(
              p.user_id,
              'tournament',
              `${t.name} Schedule Live`,
              `Round-robin pairings are generated. Open the tournament to play!`,
              `/tournament/${code}`
            );
          }
        }
      });
      res.json({ ok: true });
    } catch (err) {
      const msg = (err as Error).message;
      if (msg === 'NOT_FOUND') res.status(404).json({ error: 'Tournament not found.' });
      else if (msg === 'FORBIDDEN') res.status(403).json({ error: 'Only the tournament creator can start it.' });
      else if (msg === 'NEED_PLAYERS') res.status(400).json({ error: 'At least 2 players must register before starting.' });
      else res.status(400).json({ error: 'Tournament already started.' });
    }
  });

  // Leaderboard
  app.get('/api/leaderboard', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const scope = String(req.query.scope || 'global');

    let rows: Array<Record<string, unknown>> = [];
    if (scope === 'friends') {
      rows = db
        .prepare(
          `SELECT id, username, avatar_id, level, points, wins, games_played
           FROM users
           WHERE id = ? OR id IN (SELECT friend_id FROM friends WHERE user_id = ?)
           ORDER BY points DESC, wins DESC LIMIT 50`
        )
        .all(user.id, user.id) as Array<Record<string, unknown>>;
    } else if (scope === 'weekly' || scope === 'monthly') {
      const cutoff = Date.now() - (scope === 'weekly' ? 7 : 30) * 86400000;
      rows = db
        .prepare(
          `SELECT u.id, u.username, u.avatar_id, u.level, u.points,
                  COUNT(CASE WHEN (m.white_user_id = u.id AND m.winner = 'white') OR (m.black_user_id = u.id AND m.winner = 'black') THEN 1 END) as period_wins,
                  COUNT(m.id) as period_games
           FROM users u
           LEFT JOIN matches m ON (m.white_user_id = u.id OR m.black_user_id = u.id) AND m.created_at >= ?
           GROUP BY u.id
           ORDER BY period_wins DESC, u.points DESC LIMIT 50`
        )
        .all(cutoff) as Array<Record<string, unknown>>;
    } else {
      rows = db
        .prepare('SELECT id, username, avatar_id, level, points, wins, games_played FROM users ORDER BY points DESC, wins DESC LIMIT 50')
        .all() as Array<Record<string, unknown>>;
    }

    res.json({
      entries: rows.map((r, idx) => ({
        rank: idx + 1,
        id: r.id,
        username: r.username,
        avatarId: r.avatar_id,
        level: r.level,
        points: r.points,
        wins: scope === 'weekly' || scope === 'monthly' ? r.period_wins : r.wins,
        gamesPlayed: scope === 'weekly' || scope === 'monthly' ? r.period_games : r.games_played,
      })),
    });
  });

  // Friends
  app.get('/api/friends', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const rows = db
      .prepare(
        `SELECT u.id, u.username, u.avatar_id, u.level, u.points, u.wins
         FROM friends f
         JOIN users u ON u.id = f.friend_id
         WHERE f.user_id = ?
         ORDER BY u.points DESC`
      )
      .all(user.id) as Array<Record<string, unknown>>;
    res.json({
      friends: rows.map((r) => ({
        id: r.id,
        username: r.username,
        avatarId: r.avatar_id,
        level: r.level,
        points: r.points,
        wins: r.wins,
      })),
    });
  });

  app.post('/api/friends', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const username = String(req.body?.username || '').trim();
    const target = db.prepare('SELECT id, username FROM users WHERE username = ?').get(username) as
      | { id: string; username: string }
      | undefined;
    if (!target) {
      res.status(404).json({ error: 'Player username not found.' });
      return;
    }
    if (target.id === user.id) {
      res.status(400).json({ error: 'You cannot add yourself as a friend.' });
      return;
    }
    const now = Date.now();
    db.prepare('INSERT OR IGNORE INTO friends (user_id, friend_id, status, created_at) VALUES (?, ?, ?, ?)').run(
      user.id,
      target.id,
      'accepted',
      now
    );
    db.prepare('INSERT OR IGNORE INTO friends (user_id, friend_id, status, created_at) VALUES (?, ?, ?, ?)').run(
      target.id,
      user.id,
      'accepted',
      now
    );
    createNotification(
      target.id,
      'friend',
      'New Chess Friend',
      `${user.username} added you to their friends list.`,
      '/profile'
    );
    res.json({ ok: true });
  });

  // Notifications
  app.get('/api/notifications', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    const rows = db
      .prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 30')
      .all(user.id) as Array<Record<string, unknown>>;
    res.json({
      notifications: rows.map((n) => ({
        id: n.id,
        type: n.type,
        title: n.title,
        body: n.body,
        linkRoute: n.link_route,
        read: Boolean(n.read),
        createdAt: n.created_at,
      })),
    });
  });

  app.post('/api/notifications/read', requireAuth, (req: AuthedRequest, res) => {
    const user = req.authUser!;
    db.prepare('UPDATE notifications SET read = 1 WHERE user_id = ?').run(user.id);
    res.json({ ok: true });
  });

  // Mount Vite middleware in dev or static dist in production
  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws, req) => {
    const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    const queryToken = url.searchParams.get('token');
    let cookieToken: string | null = null;
    const cookieHeader = req.headers.cookie;
    if (cookieHeader) {
      for (const part of cookieHeader.split(';')) {
        const idx = part.indexOf('=');
        if (idx !== -1 && part.slice(0, idx).trim() === 'cm_session') {
          cookieToken = decodeURIComponent(part.slice(idx + 1).trim());
        }
      }
    }

    const user = getUserByToken(queryToken || cookieToken);
    if (!user) {
      ws.close(4001, 'Authentication required');
      return;
    }

    registerSocket(ws, user.id);

    ws.on('message', (data) => {
      handleRoomSocketMessage(ws, data.toString());
    });

    ws.on('close', () => {
      unregisterSocket(ws);
    });
  });

  const distDir = path.resolve(process.cwd(), 'dist');
  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(distDir);

  if (isProd) {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Chess King server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
