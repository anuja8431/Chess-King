import crypto from 'node:crypto';
import { Chess } from 'chess.js';
import type { WebSocket } from 'ws';
import { db, runInTransaction, type UserRow } from './db.ts';
import { ACHIEVEMENTS, calculateLevelFromXp } from '../src/shared/catalog.ts';

export interface RoomRow {
  code: string;
  host_user_id: string;
  guest_user_id: string | null;
  host_color: 'w' | 'b';
  time_minutes: number;
  increment_seconds: number;
  status: 'waiting' | 'ready' | 'playing' | 'finished';
  fen: string;
  pgn: string;
  turn: 'w' | 'b';
  white_time_ms: number;
  black_time_ms: number;
  last_move_at: number | null;
  draw_offer_by: string | null;
  winner: 'white' | 'black' | 'draw' | null;
  result_reason: string | null;
  tournament_match_id: string | null;
  created_at: number;
}

interface ConnectedSocket {
  ws: WebSocket;
  userId: string;
  roomCode: string | null;
}

const roomSockets = new Map<string, Set<ConnectedSocket>>();
const userSockets = new Map<string, Set<ConnectedSocket>>();
const socketMeta = new Map<WebSocket, ConnectedSocket>();

export function getUtcDateKey(ts = Date.now()): string {
  return new Date(ts).toISOString().slice(0, 10);
}

export function generateCode(prefix = '', length = 6): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = prefix;
  for (let i = 0; i < length; i++) {
    out += chars[crypto.randomInt(0, chars.length)];
  }
  return out;
}

export function createNotification(
  userId: string,
  type: string,
  title: string,
  body: string,
  linkRoute?: string
) {
  const id = crypto.randomUUID();
  const now = Date.now();
  db.prepare(
    `INSERT INTO notifications (id, user_id, type, title, body, link_route, read, created_at)
     VALUES (?, ?, ?, ?, ?, ?, 0, ?)`
  ).run(id, userId, type, title, body, linkRoute || null, now);

  sendToUser(userId, {
    type: 'notification:new',
    notification: { id, type, title, body, linkRoute: linkRoute || null, read: false, createdAt: now },
  });
}

export function sendToUser(userId: string, payload: unknown) {
  const set = userSockets.get(userId);
  if (!set) return;
  const raw = JSON.stringify(payload);
  for (const client of set) {
    if (client.ws.readyState === 1) {
      client.ws.send(raw);
    }
  }
}

export function broadcastToRoom(roomCode: string, payload: unknown) {
  const set = roomSockets.get(roomCode);
  if (!set) return;
  const raw = JSON.stringify(payload);
  for (const client of set) {
    if (client.ws.readyState === 1) {
      client.ws.send(raw);
    }
  }
}

export function registerSocket(ws: WebSocket, userId: string) {
  const info: ConnectedSocket = { ws, userId, roomCode: null };
  socketMeta.set(ws, info);
  let uSet = userSockets.get(userId);
  if (!uSet) {
    uSet = new Set();
    userSockets.set(userId, uSet);
  }
  uSet.add(info);
}

export function unregisterSocket(ws: WebSocket) {
  const info = socketMeta.get(ws);
  if (!info) return;
  if (info.roomCode) {
    const rSet = roomSockets.get(info.roomCode);
    if (rSet) {
      rSet.delete(info);
      if (rSet.size === 0) roomSockets.delete(info.roomCode);
    }
    broadcastPresence(info.roomCode);
  }
  const uSet = userSockets.get(info.userId);
  if (uSet) {
    uSet.delete(info);
    if (uSet.size === 0) userSockets.delete(info.userId);
  }
  socketMeta.delete(ws);
}

export function attachSocketToRoom(ws: WebSocket, roomCode: string) {
  const info = socketMeta.get(ws);
  if (!info) return;
  if (info.roomCode && info.roomCode !== roomCode) {
    const prevSet = roomSockets.get(info.roomCode);
    if (prevSet) {
      prevSet.delete(info);
      if (prevSet.size === 0) roomSockets.delete(info.roomCode);
    }
  }
  info.roomCode = roomCode;
  let rSet = roomSockets.get(roomCode);
  if (!rSet) {
    rSet = new Set();
    roomSockets.set(roomCode, rSet);
  }
  rSet.add(info);
  broadcastPresence(roomCode);
}

function getRoomOnlineUserIds(roomCode: string): string[] {
  const rSet = roomSockets.get(roomCode);
  if (!rSet) return [];
  return Array.from(new Set(Array.from(rSet).map((c) => c.userId)));
}

function broadcastPresence(roomCode: string) {
  broadcastToRoom(roomCode, {
    type: 'room:presence',
    roomCode,
    onlineUserIds: getRoomOnlineUserIds(roomCode),
  });
}

export function checkAndUnlockAchievements(userId: string): string[] {
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as UserRow | undefined;
  if (!user) return [];

  const unlockedRows = db
    .prepare('SELECT achievement_id FROM achievements WHERE user_id = ?')
    .all(userId) as Array<{ achievement_id: string }>;
  const owned = new Set(unlockedRows.map((r) => r.achievement_id));
  const newlyUnlocked: string[] = [];

  for (const def of ACHIEVEMENTS) {
    if (owned.has(def.id)) continue;
    let value = 0;
    if (def.metric === 'wins') value = user.wins;
    else if (def.metric === 'games_played') value = user.games_played;
    else if (def.metric === 'checkmates') value = user.checkmates;
    else if (def.metric === 'tournament_wins') value = user.tournament_wins;
    else if (def.metric === 'streak_days') value = user.streak_days;

    if (value >= def.target) {
      db.prepare('INSERT INTO achievements (user_id, achievement_id, unlocked_at) VALUES (?, ?, ?)').run(
        userId,
        def.id,
        Date.now()
      );
      db.prepare('UPDATE users SET coins = coins + ? WHERE id = ?').run(def.rewardCoins, userId);
      newlyUnlocked.push(def.id);
      createNotification(
        userId,
        'achievement',
        `Achievement Unlocked: ${def.title}`,
        `${def.description} Earned +${def.rewardCoins} coins!`,
        '/profile'
      );
    }
  }
  return newlyUnlocked;
}

export function applyUserMatchStats(params: {
  userId: string;
  outcome: 'win' | 'loss' | 'draw';
  isCheckmateWin: boolean;
  coinsAwarded: number;
  xpAwarded: number;
  pointsDelta: number;
}) {
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(params.userId) as UserRow | undefined;
  if (!user) return;
  const newXp = user.xp + params.xpAwarded;
  const { level } = calculateLevelFromXp(newXp);
  const newPoints = Math.max(100, user.points + params.pointsDelta);

  db.prepare(
    `UPDATE users SET
      games_played = games_played + 1,
      wins = wins + ?,
      losses = losses + ?,
      draws = draws + ?,
      checkmates = checkmates + ?,
      coins = coins + ?,
      xp = ?,
      level = ?,
      points = ?
    WHERE id = ?`
  ).run(
    params.outcome === 'win' ? 1 : 0,
    params.outcome === 'loss' ? 1 : 0,
    params.outcome === 'draw' ? 1 : 0,
    params.isCheckmateWin ? 1 : 0,
    params.coinsAwarded,
    newXp,
    level,
    newPoints,
    params.userId
  );

  const dateKey = getUtcDateKey();
  db.prepare(
    `INSERT INTO daily_challenges (user_id, date_key, rewarded_matches, completed_matches, wins, claimed)
     VALUES (?, ?, 0, 1, ?, 0)
     ON CONFLICT(user_id, date_key) DO UPDATE SET
       completed_matches = completed_matches + 1,
       wins = wins + excluded.wins`
  ).run(params.userId, dateKey, params.outcome === 'win' ? 1 : 0);

  checkAndUnlockAchievements(params.userId);
}

export function getRoomView(code: string) {
  const room = db.prepare('SELECT * FROM online_rooms WHERE code = ?').get(code) as RoomRow | undefined;
  if (!room) return null;

  const host = db
    .prepare('SELECT id, username, avatar_id, level, points FROM users WHERE id = ?')
    .get(room.host_user_id) as
    | { id: string; username: string; avatar_id: string; level: number; points: number }
    | undefined;
  const guest = room.guest_user_id
    ? (db
        .prepare('SELECT id, username, avatar_id, level, points FROM users WHERE id = ?')
        .get(room.guest_user_id) as
        | { id: string; username: string; avatar_id: string; level: number; points: number }
        | undefined)
    : undefined;

  const messages = db
    .prepare('SELECT id, user_id, username, message, created_at FROM room_messages WHERE room_code = ? ORDER BY created_at ASC LIMIT 50')
    .all(code) as Array<{ id: string; user_id: string; username: string; message: string; created_at: number }>;

  let whiteTimeMs = room.white_time_ms;
  let blackTimeMs = room.black_time_ms;
  if (room.status === 'playing' && room.last_move_at) {
    const elapsed = Math.max(0, Date.now() - room.last_move_at);
    if (room.turn === 'w') whiteTimeMs = Math.max(0, whiteTimeMs - elapsed);
    else blackTimeMs = Math.max(0, blackTimeMs - elapsed);
  }

  return {
    code: room.code,
    status: room.status,
    hostColor: room.host_color,
    timeMinutes: room.time_minutes,
    incrementSeconds: room.increment_seconds,
    fen: room.fen,
    pgn: room.pgn,
    turn: room.turn,
    whiteTimeMs,
    blackTimeMs,
    drawOfferBy: room.draw_offer_by,
    winner: room.winner,
    resultReason: room.result_reason,
    tournamentMatchId: room.tournament_match_id,
    onlineUserIds: getRoomOnlineUserIds(code),
    host: host
      ? { id: host.id, username: host.username, avatarId: host.avatar_id, level: host.level, points: host.points }
      : null,
    guest: guest
      ? { id: guest.id, username: guest.username, avatarId: guest.avatar_id, level: guest.level, points: guest.points }
      : null,
    messages: messages.map((m) => ({
      id: m.id,
      userId: m.user_id,
      username: m.username,
      message: m.message,
      createdAt: m.created_at,
    })),
  };
}

export function finalizeOnlineRoom(
  room: RoomRow,
  winner: 'white' | 'black' | 'draw',
  reason: string,
  finalFen: string,
  finalPgn: string,
  movesCount: number,
  whiteTimeMs: number,
  blackTimeMs: number
) {
  if (room.status === 'finished') return;

  const whiteUserId = room.host_color === 'w' ? room.host_user_id : room.guest_user_id;
  const blackUserId = room.host_color === 'b' ? room.host_user_id : room.guest_user_id;

  const whiteUser = whiteUserId
    ? (db.prepare('SELECT id, username FROM users WHERE id = ?').get(whiteUserId) as { id: string; username: string } | undefined)
    : undefined;
  const blackUser = blackUserId
    ? (db.prepare('SELECT id, username FROM users WHERE id = ?').get(blackUserId) as { id: string; username: string } | undefined)
    : undefined;

  const whiteName = whiteUser?.username || 'White';
  const blackName = blackUser?.username || 'Black';

  let tournamentId: string | null = null;
  if (room.tournament_match_id) {
    const tm = db
      .prepare('SELECT tournament_id FROM tournament_matches WHERE id = ?')
      .get(room.tournament_match_id) as { tournament_id: string } | undefined;
    tournamentId = tm?.tournament_id || null;
  }

  runInTransaction(() => {
    db.prepare(
      `UPDATE online_rooms SET
        status = 'finished',
        fen = ?,
        pgn = ?,
        white_time_ms = ?,
        black_time_ms = ?,
        winner = ?,
        result_reason = ?,
        draw_offer_by = NULL
       WHERE code = ?`
    ).run(finalFen, finalPgn, whiteTimeMs, blackTimeMs, winner, reason, room.code);

    const dateKey = getUtcDateKey();
    const rewardEligible = (uid: string) => {
      const row = db
        .prepare('SELECT rewarded_matches FROM daily_challenges WHERE user_id = ? AND date_key = ?')
        .get(uid, dateKey) as { rewarded_matches: number } | undefined;
      return (row?.rewarded_matches ?? 0) < 10;
    };

    const whiteCoins = whiteUserId && rewardEligible(whiteUserId)
      ? winner === 'white'
        ? 45
        : winner === 'draw'
          ? 20
          : 10
      : 0;
    const blackCoins = blackUserId && rewardEligible(blackUserId)
      ? winner === 'black'
        ? 45
        : winner === 'draw'
          ? 20
          : 10
      : 0;

    if (whiteUserId) {
      if (whiteCoins > 0) {
        db.prepare(
          `INSERT INTO daily_challenges (user_id, date_key, rewarded_matches, completed_matches, wins, claimed)
           VALUES (?, ?, 1, 0, 0, 0)
           ON CONFLICT(user_id, date_key) DO UPDATE SET rewarded_matches = rewarded_matches + 1`
        ).run(whiteUserId, dateKey);
      }
      applyUserMatchStats({
        userId: whiteUserId,
        outcome: winner === 'white' ? 'win' : winner === 'draw' ? 'draw' : 'loss',
        isCheckmateWin: winner === 'white' && reason === 'checkmate',
        coinsAwarded: whiteCoins,
        xpAwarded: winner === 'white' ? 45 : winner === 'draw' ? 25 : 15,
        pointsDelta: winner === 'white' ? 18 : winner === 'draw' ? 2 : -14,
      });
    }

    if (blackUserId) {
      if (blackCoins > 0) {
        db.prepare(
          `INSERT INTO daily_challenges (user_id, date_key, rewarded_matches, completed_matches, wins, claimed)
           VALUES (?, ?, 1, 0, 0, 0)
           ON CONFLICT(user_id, date_key) DO UPDATE SET rewarded_matches = rewarded_matches + 1`
        ).run(blackUserId, dateKey);
      }
      applyUserMatchStats({
        userId: blackUserId,
        outcome: winner === 'black' ? 'win' : winner === 'draw' ? 'draw' : 'loss',
        isCheckmateWin: winner === 'black' && reason === 'checkmate',
        coinsAwarded: blackCoins,
        xpAwarded: winner === 'black' ? 45 : winner === 'draw' ? 25 : 15,
        pointsDelta: winner === 'black' ? 18 : winner === 'draw' ? 2 : -14,
      });
    }

    db.prepare(
      `INSERT INTO matches (id, mode, white_user_id, black_user_id, white_name, black_name, winner, result_reason, pgn, final_fen, moves_count, time_control_label, coins_awarded, room_code, tournament_id, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      crypto.randomUUID(),
      tournamentId ? 'tournament' : 'online',
      whiteUserId,
      blackUserId,
      whiteName,
      blackName,
      winner,
      reason,
      finalPgn,
      finalFen,
      movesCount,
      `${room.time_minutes}+${room.increment_seconds}`,
      Math.max(whiteCoins, blackCoins),
      room.code,
      tournamentId,
      Date.now()
    );

    if (room.tournament_match_id) {
      onTournamentMatchFinished(
        room.tournament_match_id,
        winner === 'white' ? whiteUserId : winner === 'black' ? blackUserId : null,
        winner === 'draw'
      );
    }
  });

  const view = getRoomView(room.code);
  if (view) {
    broadcastToRoom(room.code, { type: 'room:state', room: view });
  }
}

export function createTournamentMatchRoom(
  whiteUserId: string,
  blackUserId: string,
  timeMinutes: number,
  incrementSeconds: number,
  tournamentMatchId: string
): string {
  const code = generateCode('', 6);
  const initialMs = timeMinutes * 60 * 1000;
  const chess = new Chess();
  db.prepare(
    `INSERT INTO online_rooms (code, host_user_id, guest_user_id, host_color, time_minutes, increment_seconds, status, fen, pgn, turn, white_time_ms, black_time_ms, last_move_at, tournament_match_id, created_at)
     VALUES (?, ?, ?, 'w', ?, ?, 'playing', ?, '', 'w', ?, ?, ?, ?, ?)`
  ).run(
    code,
    whiteUserId,
    blackUserId,
    timeMinutes,
    incrementSeconds,
    chess.fen(),
    initialMs,
    initialMs,
    Date.now(),
    tournamentMatchId,
    Date.now()
  );
  return code;
}

function onTournamentMatchFinished(matchId: string, winnerId: string | null, isDraw: boolean) {
  const match = db.prepare('SELECT * FROM tournament_matches WHERE id = ?').get(matchId) as
    | {
        id: string;
        tournament_id: string;
        round: number;
        match_index: number;
        white_user_id: string;
        black_user_id: string;
        white_name: string;
        black_name: string;
      }
    | undefined;
  if (!match) return;

  const tournament = db.prepare('SELECT * FROM tournaments WHERE id = ?').get(match.tournament_id) as
    | {
        id: string;
        code: string;
        name: string;
        format: 'knockout' | 'round_robin';
        time_minutes: number;
        increment_seconds: number;
        prize_pool: number;
      }
    | undefined;
  if (!tournament) return;

  // In knockout, if a game draws, white (higher seed) advances so bracket never deadlocks
  const resolvedWinnerId =
    tournament.format === 'knockout' && isDraw ? match.white_user_id : winnerId;

  db.prepare('UPDATE tournament_matches SET winner_id = ?, is_draw = ?, status = ? WHERE id = ?').run(
    resolvedWinnerId,
    isDraw ? 1 : 0,
    'finished',
    matchId
  );

  if (tournament.format === 'round_robin') {
    if (isDraw) {
      db.prepare(
        'UPDATE tournament_participants SET points = points + 1, draws = draws + 1 WHERE tournament_id = ? AND user_id IN (?, ?)'
      ).run(tournament.id, match.white_user_id, match.black_user_id);
    } else if (resolvedWinnerId) {
      const loserId =
        resolvedWinnerId === match.white_user_id ? match.black_user_id : match.white_user_id;
      db.prepare(
        'UPDATE tournament_participants SET points = points + 3, wins = wins + 1 WHERE tournament_id = ? AND user_id = ?'
      ).run(tournament.id, resolvedWinnerId);
      db.prepare(
        'UPDATE tournament_participants SET losses = losses + 1 WHERE tournament_id = ? AND user_id = ?'
      ).run(tournament.id, loserId);
    }

    const remaining = db
      .prepare("SELECT COUNT(*) as cnt FROM tournament_matches WHERE tournament_id = ? AND status != 'finished'")
      .get(tournament.id) as { cnt: number };

    if (remaining.cnt === 0) {
      const top = db
        .prepare(
          'SELECT user_id, username FROM tournament_participants WHERE tournament_id = ? ORDER BY points DESC, wins DESC, joined_at ASC LIMIT 1'
        )
        .get(tournament.id) as { user_id: string; username: string } | undefined;
      if (top) {
        completeTournament(tournament.id, tournament.code, tournament.name, top.user_id, top.username, tournament.prize_pool);
      }
    }
    return;
  }

  // Knockout advancement
  if (resolvedWinnerId) {
    const loserId =
      resolvedWinnerId === match.white_user_id ? match.black_user_id : match.white_user_id;
    db.prepare(
      'UPDATE tournament_participants SET wins = wins + 1 WHERE tournament_id = ? AND user_id = ?'
    ).run(tournament.id, resolvedWinnerId);
    db.prepare(
      'UPDATE tournament_participants SET losses = losses + 1, eliminated = 1 WHERE tournament_id = ? AND user_id = ?'
    ).run(tournament.id, loserId);
  }

  const roundMatches = db
    .prepare('SELECT * FROM tournament_matches WHERE tournament_id = ? AND round = ? ORDER BY match_index ASC')
    .all(tournament.id, match.round) as Array<{
    id: string;
    winner_id: string | null;
    status: string;
  }>;

  const allDone = roundMatches.every((m) => m.status === 'finished');
  if (!allDone) return;

  if (roundMatches.length === 1) {
    const champId = roundMatches[0].winner_id;
    if (champId) {
      const champ = db.prepare('SELECT username FROM users WHERE id = ?').get(champId) as
        | { username: string }
        | undefined;
      completeTournament(
        tournament.id,
        tournament.code,
        tournament.name,
        champId,
        champ?.username || 'Champion',
        tournament.prize_pool
      );
    }
    return;
  }

  // Create next round matches
  const nextRound = match.round + 1;
  const winners = roundMatches.map((m) => m.winner_id).filter(Boolean) as string[];
  for (let i = 0; i < winners.length; i += 2) {
    const wId = winners[i];
    const bId = winners[i + 1];
    const mId = crypto.randomUUID();
    if (!bId) {
      // Bye
      const wUser = db.prepare('SELECT username FROM users WHERE id = ?').get(wId) as { username: string };
      db.prepare(
        `INSERT INTO tournament_matches (id, tournament_id, round, match_index, white_user_id, black_user_id, white_name, black_name, winner_id, status)
         VALUES (?, ?, ?, ?, ?, NULL, ?, 'BYE', ?, 'finished')`
      ).run(mId, tournament.id, nextRound, Math.floor(i / 2), wId, wUser.username, wId);
    } else {
      const wUser = db.prepare('SELECT username FROM users WHERE id = ?').get(wId) as { username: string };
      const bUser = db.prepare('SELECT username FROM users WHERE id = ?').get(bId) as { username: string };
      const roomCode = createTournamentMatchRoom(
        wId,
        bId,
        tournament.time_minutes,
        tournament.increment_seconds,
        mId
      );
      db.prepare(
        `INSERT INTO tournament_matches (id, tournament_id, round, match_index, white_user_id, black_user_id, white_name, black_name, room_code, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'playing')`
      ).run(mId, tournament.id, nextRound, Math.floor(i / 2), wId, bId, wUser.username, bUser.username, roomCode);

      createNotification(
        wId,
        'tournament',
        `${tournament.name}: Round ${nextRound} Ready`,
        `Your match against ${bUser.username} is ready!`,
        `/room/${roomCode}`
      );
      createNotification(
        bId,
        'tournament',
        `${tournament.name}: Round ${nextRound} Ready`,
        `Your match against ${wUser.username} is ready!`,
        `/room/${roomCode}`
      );
    }
  }
}

function completeTournament(
  tournamentId: string,
  tournamentCode: string,
  tournamentName: string,
  winnerId: string,
  winnerName: string,
  prizePool: number
) {
  const bonus = Math.max(200, prizePool + 150);
  db.prepare('UPDATE tournaments SET status = ?, winner_id = ?, winner_name = ? WHERE id = ?').run(
    'completed',
    winnerId,
    winnerName,
    tournamentId
  );
  db.prepare('UPDATE users SET coins = coins + ?, tournament_wins = tournament_wins + 1, xp = xp + 120 WHERE id = ?').run(
    bonus,
    winnerId
  );
  checkAndUnlockAchievements(winnerId);

  const participants = db
    .prepare('SELECT user_id FROM tournament_participants WHERE tournament_id = ?')
    .all(tournamentId) as Array<{ user_id: string }>;

  for (const p of participants) {
    createNotification(
      p.user_id,
      'tournament',
      `${tournamentName} Completed`,
      p.user_id === winnerId
        ? `Congratulations! You won ${tournamentName} and earned +${bonus} coins!`
        : `${winnerName} won ${tournamentName}.`,
      `/tournament/${tournamentCode}`
    );
  }
}

export function handleRoomSocketMessage(ws: WebSocket, rawData: string) {
  const meta = socketMeta.get(ws);
  if (!meta) return;

  let msg: Record<string, unknown>;
  try {
    msg = JSON.parse(rawData);
  } catch {
    return;
  }

  const type = String(msg.type || '');
  const code = String(msg.code || '').toUpperCase().trim();
  if (!code) return;

  const room = db.prepare('SELECT * FROM online_rooms WHERE code = ?').get(code) as RoomRow | undefined;
  if (!room) {
    ws.send(JSON.stringify({ type: 'room:error', message: 'Room not found.' }));
    return;
  }

  if (type === 'room:join' || type === 'room:sync') {
    if (room.host_user_id !== meta.userId && room.guest_user_id !== meta.userId) {
      ws.send(JSON.stringify({ type: 'room:error', message: 'You are not a participant in this room.' }));
      return;
    }
    attachSocketToRoom(ws, code);
    const view = getRoomView(code);
    ws.send(JSON.stringify({ type: 'room:state', room: view }));
    return;
  }

  if (type === 'room:start') {
    if (room.host_user_id !== meta.userId) {
      ws.send(JSON.stringify({ type: 'room:error', message: 'Only the host can start the match.' }));
      return;
    }
    if (!room.guest_user_id || room.status !== 'ready') {
      ws.send(JSON.stringify({ type: 'room:error', message: 'Waiting for opponent to join.' }));
      return;
    }
    const now = Date.now();
    db.prepare('UPDATE online_rooms SET status = ?, last_move_at = ? WHERE code = ?').run('playing', now, code);
    const view = getRoomView(code);
    broadcastToRoom(code, { type: 'room:state', room: view });
    return;
  }

  if (type === 'room:move') {
    if (room.status !== 'playing') {
      ws.send(JSON.stringify({ type: 'room:error', message: 'Match is not active.' }));
      return;
    }
    const playerColor =
      meta.userId === room.host_user_id
        ? room.host_color
        : meta.userId === room.guest_user_id
          ? room.host_color === 'w'
            ? 'b'
            : 'w'
          : null;

    if (!playerColor || playerColor !== room.turn) {
      ws.send(JSON.stringify({ type: 'room:error', message: 'Not your turn.' }));
      return;
    }

    const now = Date.now();
    const elapsed = room.last_move_at ? Math.max(0, now - room.last_move_at) : 0;
    let whiteMs = room.white_time_ms;
    let blackMs = room.black_time_ms;

    if (room.turn === 'w') {
      whiteMs = Math.max(0, whiteMs - elapsed);
      if (whiteMs <= 0) {
        const chess = new Chess(room.fen);
        finalizeOnlineRoom(room, 'black', 'timeout', room.fen, room.pgn, chess.history().length, 0, blackMs);
        return;
      }
      whiteMs += room.increment_seconds * 1000;
    } else {
      blackMs = Math.max(0, blackMs - elapsed);
      if (blackMs <= 0) {
        const chess = new Chess(room.fen);
        finalizeOnlineRoom(room, 'white', 'timeout', room.fen, room.pgn, chess.history().length, whiteMs, 0);
        return;
      }
      blackMs += room.increment_seconds * 1000;
    }

    const from = String(msg.from || '');
    const to = String(msg.to || '');
    const promotion = msg.promotion ? String(msg.promotion) : undefined;

    const chess = new Chess();
    if (room.pgn) {
      try {
        chess.loadPgn(room.pgn);
      } catch {
        chess.load(room.fen);
      }
    } else {
      chess.load(room.fen);
    }

    let moveResult;
    try {
      moveResult = chess.move({ from, to, promotion: promotion as 'q' | 'r' | 'b' | 'n' | undefined });
    } catch {
      moveResult = null;
    }

    if (!moveResult) {
      ws.send(JSON.stringify({ type: 'room:error', message: 'Illegal move.' }));
      return;
    }

    const nextFen = chess.fen();
    const nextPgn = chess.pgn();
    const nextTurn = chess.turn();
    const movesCount = chess.history().length;

    if (chess.isGameOver()) {
      let winner: 'white' | 'black' | 'draw' = 'draw';
      let reason = 'draw';
      if (chess.isCheckmate()) {
        winner = chess.turn() === 'w' ? 'black' : 'white';
        reason = 'checkmate';
      } else if (chess.isStalemate()) {
        reason = 'stalemate';
      } else if (chess.isThreefoldRepetition()) {
        reason = 'threefold';
      } else if (chess.isInsufficientMaterial()) {
        reason = 'insufficient';
      } else if (chess.isDraw()) {
        reason = 'fifty_move';
      }
      finalizeOnlineRoom(room, winner, reason, nextFen, nextPgn, movesCount, whiteMs, blackMs);
      return;
    }

    db.prepare(
      `UPDATE online_rooms SET
        fen = ?, pgn = ?, turn = ?, white_time_ms = ?, black_time_ms = ?, last_move_at = ?, draw_offer_by = NULL
       WHERE code = ?`
    ).run(nextFen, nextPgn, nextTurn, whiteMs, blackMs, now, code);

    const opponentId = meta.userId === room.host_user_id ? room.guest_user_id : room.host_user_id;
    if (opponentId && !getRoomOnlineUserIds(code).includes(opponentId)) {
      const sender = db.prepare('SELECT username FROM users WHERE id = ?').get(meta.userId) as
        | { username: string }
        | undefined;
      createNotification(
        opponentId,
        'move',
        `Your turn in Room ${code}`,
        `${sender?.username || 'Opponent'} played ${moveResult.san}.`,
        `/room/${code}`
      );
    }

    const view = getRoomView(code);
    broadcastToRoom(code, { type: 'room:state', room: view, lastMove: { from, to, san: moveResult.san } });
    return;
  }

  if (type === 'room:resign') {
    if (room.status !== 'playing') return;
    const playerColor =
      meta.userId === room.host_user_id
        ? room.host_color
        : meta.userId === room.guest_user_id
          ? room.host_color === 'w'
            ? 'b'
            : 'w'
          : null;
    if (!playerColor) return;
    const chess = new Chess(room.fen);
    const winner = playerColor === 'w' ? 'black' : 'white';
    finalizeOnlineRoom(
      room,
      winner,
      'resign',
      room.fen,
      room.pgn,
      chess.history().length,
      room.white_time_ms,
      room.black_time_ms
    );
    return;
  }

  if (type === 'room:timeout_check') {
    if (room.status !== 'playing' || !room.last_move_at) return;
    const elapsed = Math.max(0, Date.now() - room.last_move_at);
    const whiteMs = room.turn === 'w' ? Math.max(0, room.white_time_ms - elapsed) : room.white_time_ms;
    const blackMs = room.turn === 'b' ? Math.max(0, room.black_time_ms - elapsed) : room.black_time_ms;
    if (whiteMs <= 0 || blackMs <= 0) {
      const chess = new Chess(room.fen);
      const winner = whiteMs <= 0 ? 'black' : 'white';
      finalizeOnlineRoom(room, winner, 'timeout', room.fen, room.pgn, chess.history().length, whiteMs, blackMs);
    }
    return;
  }

  if (type === 'room:draw_offer') {
    if (room.status !== 'playing') return;
    if (room.host_user_id !== meta.userId && room.guest_user_id !== meta.userId) return;
    db.prepare('UPDATE online_rooms SET draw_offer_by = ? WHERE code = ?').run(meta.userId, code);
    const view = getRoomView(code);
    broadcastToRoom(code, { type: 'room:state', room: view });
    return;
  }

  if (type === 'room:draw_accept') {
    if (room.status !== 'playing' || !room.draw_offer_by || room.draw_offer_by === meta.userId) return;
    const chess = new Chess(room.fen);
    finalizeOnlineRoom(
      room,
      'draw',
      'agreement',
      room.fen,
      room.pgn,
      chess.history().length,
      room.white_time_ms,
      room.black_time_ms
    );
    return;
  }

  if (type === 'room:draw_decline') {
    if (room.status !== 'playing') return;
    db.prepare('UPDATE online_rooms SET draw_offer_by = NULL WHERE code = ?').run(code);
    const view = getRoomView(code);
    broadcastToRoom(code, { type: 'room:state', room: view });
    return;
  }

  if (type === 'room:chat') {
    const text = String(msg.message || '').trim().slice(0, 240);
    if (!text) return;
    if (room.host_user_id !== meta.userId && room.guest_user_id !== meta.userId) return;
    const user = db.prepare('SELECT username FROM users WHERE id = ?').get(meta.userId) as
      | { username: string }
      | undefined;
    const chatMsg = {
      id: crypto.randomUUID(),
      userId: meta.userId,
      username: user?.username || 'Player',
      message: text,
      createdAt: Date.now(),
    };
    db.prepare(
      'INSERT INTO room_messages (id, room_code, user_id, username, message, created_at) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(chatMsg.id, code, chatMsg.userId, chatMsg.username, chatMsg.message, chatMsg.createdAt);
    broadcastToRoom(code, { type: 'room:chat', roomCode: code, chatMessage: chatMsg });
  }
}
