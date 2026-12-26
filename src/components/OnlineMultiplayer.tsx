import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Chess, type PieceSymbol } from 'chess.js';
import {
  ArrowLeft,
  Check,
  Copy,
  Flag,
  Handshake,
  MessageSquare,
  Plus,
  RotateCw,
  Send,
  Share2,
  UserPlus,
  Users,
} from 'lucide-react';
import { QUICK_CHAT_MESSAGES, TIMER_PRESETS } from '../shared/catalog';
import { apiRequest, buildWsUrl } from '../services/api';
import type { OnlineRoom, UserProfile } from '../types/app';
import { playChessSound } from '../utils/sound';
import { ChessBoard } from './ChessBoard';
import { CapturedPiecesRow, PlayerAvatar, ShareModal } from './PlayerAvatar';

function formatClock(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export const OnlineHubScreen: React.FC<{
  onCreateRoom: () => void;
  onJoinRoom: (code?: string) => void;
}> = ({ onCreateRoom, onJoinRoom }) => {
  const [rooms, setRooms] = useState<OnlineRoom[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest<{ rooms: OnlineRoom[] }>('/api/rooms')
      .then((d) => setRooms(d.rooms))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold">Online Multiplayer</h1>
          <p className="text-sm text-[#52555E] dark:text-[#A0A4B0]">
            Play live chess with friends via room code or open tables.
          </p>
        </div>
        <div className="flex gap-2.5">
          <button
            type="button"
            onClick={() => onJoinRoom()}
            className="min-h-[44px] px-4 rounded-xl bg-white dark:bg-[#17191E] border border-black/10 dark:border-white/10 text-sm font-semibold"
          >
            Join by Code
          </button>
          <button
            type="button"
            onClick={onCreateRoom}
            className="min-h-[44px] px-4 rounded-xl bg-[#C89B3C] text-[#111214] text-sm font-semibold flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            Create Room
          </button>
        </div>
      </div>

      <div className="rounded-3xl bg-white dark:bg-[#17191E] border border-black/10 dark:border-white/10 p-5">
        <h2 className="font-display text-base font-bold mb-3">Active &amp; Waiting Rooms</h2>
        {loading ? (
          <p className="text-sm text-[#52555E] dark:text-[#A0A4B0]">Loading rooms...</p>
        ) : rooms.length === 0 ? (
          <div className="text-center py-8 space-y-3">
            <Users className="w-8 h-8 mx-auto text-[#C89B3C]" />
            <p className="text-sm text-[#52555E] dark:text-[#A0A4B0]">
              No open rooms right now. Create a private room and invite a friend!
            </p>
          </div>
        ) : (
          <div className="divide-y divide-black/5 dark:divide-white/5">
            {rooms.map((room) => (
              <div key={room.code} className="py-3 flex items-center justify-between gap-3">
                <div>
                  <div className="font-mono-num font-bold text-sm">
                    Room {room.code} · {room.timeMinutes}+{room.incrementSeconds}
                  </div>
                  <div className="text-xs text-[#52555E] dark:text-[#A0A4B0]">
                    Host: {room.host?.username || 'Player'} · Status: {room.status}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onJoinRoom(room.code)}
                  className="min-h-[40px] px-4 rounded-xl bg-[#111215] dark:bg-[#C89B3C] text-white dark:text-[#111214] text-xs font-semibold"
                >
                  {room.guest ? 'Open' : 'Join'}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export const CreateRoomScreen: React.FC<{
  onBack: () => void;
  onCreated: (code: string) => void;
}> = ({ onBack, onCreated }) => {
  const [color, setColor] = useState<'w' | 'b' | 'random'>('w');
  const [timeMinutes, setTimeMinutes] = useState(10);
  const [incrementSeconds, setIncrementSeconds] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleCreate = async () => {
    setError('');
    setLoading(true);
    try {
      const res = await apiRequest<{ room: OnlineRoom }>('/api/rooms', {
        method: 'POST',
        body: JSON.stringify({ color, timeMinutes, incrementSeconds }),
      });
      onCreated(res.room.code);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-xl mx-auto space-y-6">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[#52555E] dark:text-[#A0A4B0]"
      >
        <ArrowLeft className="w-4 h-4" />
        Back
      </button>
      <div>
        <h1 className="font-display text-2xl font-bold">Create Private Chess Room</h1>
        <p className="text-sm text-[#52555E] dark:text-[#A0A4B0]">
          Generate a unique room code and share the invitation link with a friend.
        </p>
      </div>

      {error && <div className="p-3 rounded-xl bg-red-500/10 text-red-500 text-xs">{error}</div>}

      <div className="p-6 rounded-3xl bg-white dark:bg-[#17191E] border border-black/10 dark:border-white/10 space-y-5">
        <div>
          <label className="block text-xs font-semibold mb-2">Your Piece Color</label>
          <div className="grid grid-cols-3 gap-2">
            {[
              { id: 'w' as const, label: 'White' },
              { id: 'random' as const, label: 'Random' },
              { id: 'b' as const, label: 'Black' },
            ].map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setColor(c.id)}
                className={`min-h-[44px] rounded-xl text-sm font-semibold border ${
                  color === c.id
                    ? 'bg-[#C89B3C] text-[#111214] border-[#C89B3C]'
                    : 'bg-[#F4F4F0] dark:bg-[#0D0E11] border-black/10 dark:border-white/10'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold mb-2">Time Control</label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {TIMER_PRESETS.map((t) => {
              const sel = timeMinutes === t.minutes && incrementSeconds === t.increment;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setTimeMinutes(t.minutes);
                    setIncrementSeconds(t.increment);
                  }}
                  className={`min-h-[44px] rounded-xl text-xs font-mono-num font-bold border ${
                    sel
                      ? 'bg-[#111215] text-white border-[#C89B3C]'
                      : 'bg-[#F4F4F0] dark:bg-[#0D0E11] border-black/10 dark:border-white/10'
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={handleCreate}
          className="w-full min-h-[48px] rounded-xl bg-[#C89B3C] text-[#111214] font-bold text-sm"
        >
          {loading ? 'Creating Room...' : 'Generate Room Code'}
        </button>
      </div>
    </div>
  );
};

export const JoinRoomScreen: React.FC<{
  initialCode?: string;
  onBack: () => void;
  onJoined: (code: string) => void;
}> = ({ initialCode = '', onBack, onJoined }) => {
  const [code, setCode] = useState(initialCode.toUpperCase());
  const [previewRoom, setPreviewRoom] = useState<OnlineRoom | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLookup = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const cleaned = code.trim().toUpperCase();
    if (!cleaned) return;
    setError('');
    setLoading(true);
    try {
      const res = await apiRequest<{ room: OnlineRoom }>(`/api/rooms/${encodeURIComponent(cleaned)}`);
      setPreviewRoom(res.room);
    } catch (err) {
      setPreviewRoom(null);
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialCode) {
      handleLookup();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialCode]);

  const handleJoin = async () => {
    const cleaned = code.trim().toUpperCase();
    setError('');
    setLoading(true);
    try {
      await apiRequest<{ room: OnlineRoom }>(`/api/rooms/${encodeURIComponent(cleaned)}/join`, {
        method: 'POST',
      });
      onJoined(cleaned);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-xl mx-auto space-y-6">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[#52555E] dark:text-[#A0A4B0]"
      >
        <ArrowLeft className="w-4 h-4" />
        Back
      </button>
      <div>
        <h1 className="font-display text-2xl font-bold">Join Chess Room</h1>
        <p className="text-sm text-[#52555E] dark:text-[#A0A4B0]">
          Enter the 6-character room code shared by your friend.
        </p>
      </div>

      <form onSubmit={handleLookup} className="flex gap-2">
        <input
          type="text"
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          placeholder="e.g. A7K9P2"
          maxLength={8}
          className="flex-1 min-h-[48px] px-4 rounded-xl bg-white dark:bg-[#17191E] border border-black/10 dark:border-white/10 font-mono-num text-base font-bold uppercase tracking-wider"
        />
        <button
          type="submit"
          disabled={loading}
          className="min-h-[48px] px-5 rounded-xl bg-[#111215] dark:bg-[#C89B3C] text-white dark:text-[#111214] font-semibold text-sm"
        >
          Find Room
        </button>
      </form>

      {error && <div className="p-3 rounded-xl bg-red-500/10 text-red-500 text-xs">{error}</div>}

      {previewRoom && (
        <div className="p-6 rounded-3xl bg-white dark:bg-[#17191E] border border-black/10 dark:border-white/10 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="font-mono-num font-bold text-lg">Room {previewRoom.code}</div>
              <div className="text-xs text-[#52555E] dark:text-[#A0A4B0]">
                Timer: {previewRoom.timeMinutes}+{previewRoom.incrementSeconds} · Host plays{' '}
                {previewRoom.hostColor === 'w' ? 'White' : 'Black'}
              </div>
            </div>
            <span className="text-xs font-semibold text-[#C89B3C] uppercase">{previewRoom.status}</span>
          </div>

          {previewRoom.host && (
            <div className="flex items-center gap-3 p-3 rounded-2xl bg-[#F4F4F0] dark:bg-[#0D0E11]">
              <PlayerAvatar avatarId={previewRoom.host.avatarId} size="sm" />
              <div>
                <div className="text-sm font-semibold">{previewRoom.host.username}</div>
                <div className="text-xs text-[#52555E] dark:text-[#A0A4B0]">
                  Level {previewRoom.host.level} · {previewRoom.host.points} pts
                </div>
              </div>
            </div>
          )}

          <button
            type="button"
            disabled={loading}
            onClick={handleJoin}
            className="w-full min-h-[48px] rounded-xl bg-[#C89B3C] text-[#111214] font-bold text-sm"
          >
            Join Room &amp; Enter Lobby
          </button>
        </div>
      )}
    </div>
  );
};

export const OnlineChessRoomScreen: React.FC<{
  roomCode: string;
  user: UserProfile;
  soundEnabled: boolean;
  showCoordinates: boolean;
  showLegalMoves: boolean;
  onRefreshUser: () => void;
  onExit: () => void;
}> = ({
  roomCode,
  user,
  soundEnabled,
  showCoordinates,
  showLegalMoves,
  onRefreshUser,
  onExit,
}) => {
  const [room, setRoom] = useState<OnlineRoom | null>(null);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [inviteUsername, setInviteUsername] = useState('');
  const [inviteStatus, setInviteStatus] = useState('');
  const [chatInput, setChatInput] = useState('');
  const [flipped, setFlipped] = useState(false);
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);
  const [displayWhiteMs, setDisplayWhiteMs] = useState(600000);
  const [displayBlackMs, setDisplayBlackMs] = useState(600000);

  const wsRef = useRef<WebSocket | null>(null);
  const soundEnabledRef = useRef(soundEnabled);
  const onRefreshUserRef = useRef(onRefreshUser);
  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);
  useEffect(() => {
    onRefreshUserRef.current = onRefreshUser;
  }, [onRefreshUser]);

  const myColor = useMemo<'w' | 'b'>(() => {
    if (!room) return 'w';
    if (room.host?.id === user.id) return room.hostColor;
    return room.hostColor === 'w' ? 'b' : 'w';
  }, [room, user.id]);

  // Connect WebSocket with auto-reconnect (depends only on roomCode & user.id)
  useEffect(() => {
    let active = true;
    let reconnectTimer: ReturnType<typeof setTimeout>;

    const connect = () => {
      const ws = new WebSocket(buildWsUrl());
      wsRef.current = ws;

      ws.onopen = () => {
        ws.send(JSON.stringify({ type: 'room:join', code: roomCode }));
      };

      ws.onmessage = (evt) => {
        if (!active) return;
        try {
          const data = JSON.parse(evt.data);
          if (data.type === 'room:state' && data.room) {
            const incoming = data.room as OnlineRoom;
            setRoom(incoming);
            setDisplayWhiteMs(incoming.whiteTimeMs);
            setDisplayBlackMs(incoming.blackTimeMs);
            if (data.lastMove) {
              setLastMove({ from: data.lastMove.from, to: data.lastMove.to });
              playChessSound('move', soundEnabledRef.current);
            }
            if (incoming.status === 'finished') {
              playChessSound('win', soundEnabledRef.current);
              onRefreshUserRef.current();
            }
          } else if (data.type === 'room:presence' && data.onlineUserIds) {
            setRoom((prev) => (prev ? { ...prev, onlineUserIds: data.onlineUserIds } : prev));
          } else if (data.type === 'room:chat' && data.chatMessage) {
            setRoom((prev) =>
              prev ? { ...prev, messages: [...prev.messages, data.chatMessage] } : prev
            );
          } else if (data.type === 'room:error') {
            setError(data.message || 'Room error');
          }
        } catch {
          // Ignore malformed WS payloads
        }
      };

      ws.onclose = () => {
        if (active) {
          reconnectTimer = setTimeout(connect, 1800);
        }
      };
    };

    // Ensure user is fetched into room first via REST if needed
    apiRequest<{ room: OnlineRoom }>(`/api/rooms/${encodeURIComponent(roomCode)}`)
      .then((res) => {
        if (!active) return;
        setRoom(res.room);
        setDisplayWhiteMs(res.room.whiteTimeMs);
        setDisplayBlackMs(res.room.blackTimeMs);
        const isBlack =
          (res.room.host?.id === user.id && res.room.hostColor === 'b') ||
          (res.room.guest?.id === user.id && res.room.hostColor === 'w');
        setFlipped(isBlack);
        connect();
      })
      .catch((err) => setError((err as Error).message));

    return () => {
      active = false;
      clearTimeout(reconnectTimer);
      wsRef.current?.close();
    };
  }, [roomCode, user.id]);

  // Smooth client-side countdown synced to server clocks
  useEffect(() => {
    if (!room || room.status !== 'playing') return;
    const interval = setInterval(() => {
      if (room.turn === 'w') {
        setDisplayWhiteMs((ms) => {
          const next = Math.max(0, ms - 250);
          if (next === 0) wsRef.current?.send(JSON.stringify({ type: 'room:timeout_check', code: room.code }));
          return next;
        });
      } else {
        setDisplayBlackMs((ms) => {
          const next = Math.max(0, ms - 250);
          if (next === 0) wsRef.current?.send(JSON.stringify({ type: 'room:timeout_check', code: room.code }));
          return next;
        });
      }
    }, 250);
    return () => clearInterval(interval);
  }, [room]);

  const sendWs = (payload: Record<string, unknown>) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ ...payload, code: roomCode }));
    }
  };

  const handleCopyCode = async () => {
    await navigator.clipboard.writeText(roomCode).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleInviteFriend = async (e: React.FormEvent) => {
    e.preventDefault();
    setInviteStatus('');
    try {
      await apiRequest(`/api/rooms/${encodeURIComponent(roomCode)}/invite`, {
        method: 'POST',
        body: JSON.stringify({ username: inviteUsername }),
      });
      setInviteStatus(`Invitation sent to ${inviteUsername}!`);
      setInviteUsername('');
    } catch (err) {
      setInviteStatus((err as Error).message);
    }
  };

  const handleSendChat = (text: string) => {
    if (!text.trim()) return;
    sendWs({ type: 'room:chat', message: text.trim() });
    setChatInput('');
  };

  if (error && !room) {
    return (
      <div className="max-w-md mx-auto p-6 rounded-3xl bg-white dark:bg-[#17191E] border border-black/10 dark:border-white/10 text-center space-y-4">
        <p className="text-sm text-red-500 font-medium">{error}</p>
        <button
          type="button"
          onClick={onExit}
          className="min-h-[44px] px-5 rounded-xl bg-[#111215] text-white text-sm font-semibold"
        >
          Back to Multiplayer
        </button>
      </div>
    );
  }

  if (!room) {
    return <p className="text-sm text-[#52555E] dark:text-[#A0A4B0]">Connecting to room {roomCode}...</p>;
  }

  const inviteUrl = `${window.location.origin}/?room=${room.code}`;
  const isHost = room.host?.id === user.id;
  const whitePlayer = room.hostColor === 'w' ? room.host : room.guest;
  const blackPlayer = room.hostColor === 'b' ? room.host : room.guest;

  const chess = new Chess(room.fen);
  const topIsWhite = flipped;
  const topPlayer = topIsWhite ? whitePlayer : blackPlayer;
  const bottomPlayer = topIsWhite ? blackPlayer : whitePlayer;
  const topTime = topIsWhite ? displayWhiteMs : displayBlackMs;
  const bottomTime = topIsWhite ? displayBlackMs : displayWhiteMs;
  const topOnline = topPlayer ? room.onlineUserIds.includes(topPlayer.id) : false;
  const bottomOnline = bottomPlayer ? room.onlineUserIds.includes(bottomPlayer.id) : false;

  // Compute captured pieces
  const counts: Record<'w' | 'b', Record<'p' | 'n' | 'b' | 'r' | 'q', number>> = {
    w: { p: 8, n: 2, b: 2, r: 2, q: 1 },
    b: { p: 8, n: 2, b: 2, r: 2, q: 1 },
  };
  for (const row of chess.board()) {
    for (const sq of row) {
      if (sq && sq.type !== 'k') counts[sq.color][sq.type] = Math.max(0, counts[sq.color][sq.type] - 1);
    }
  }
  const capturedFromWhite: Array<Exclude<PieceSymbol, 'k'>> = [];
  const capturedFromBlack: Array<Exclude<PieceSymbol, 'k'>> = [];
  (['q', 'r', 'b', 'n', 'p'] as const).forEach((t) => {
    for (let i = 0; i < counts.w[t]; i++) capturedFromWhite.push(t);
    for (let i = 0; i < counts.b[t]; i++) capturedFromBlack.push(t);
  });

  if (room.status === 'waiting' || room.status === 'ready') {
    return (
      <div className="max-w-2xl mx-auto space-y-6">
        <button
          type="button"
          onClick={onExit}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#52555E] dark:text-[#A0A4B0]"
        >
          <ArrowLeft className="w-4 h-4" />
          Leave Lobby
        </button>

        <div className="p-6 rounded-3xl bg-white dark:bg-[#17191E] border border-black/10 dark:border-white/10 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs text-[#52555E] dark:text-[#A0A4B0]">Private Match Room</p>
              <h1 className="font-display text-3xl font-bold font-mono-num tracking-wider">
                {room.code}
              </h1>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleCopyCode}
                className="min-h-[44px] px-4 rounded-xl bg-[#EFEFEA] dark:bg-[#23262F] text-xs font-semibold flex items-center gap-1.5"
              >
                {copied ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
                {copied ? 'Copied' : 'Copy Code'}
              </button>
              <button
                type="button"
                onClick={() => setShareOpen(true)}
                className="min-h-[44px] px-4 rounded-xl bg-[#C89B3C] text-[#111214] text-xs font-semibold flex items-center gap-1.5"
              >
                <Share2 className="w-4 h-4" />
                Share Invite Link
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-4 rounded-2xl bg-[#F4F4F0] dark:bg-[#0D0E11] flex items-center gap-3">
              <PlayerAvatar avatarId={room.host?.avatarId} size="md" />
              <div>
                <div className="text-sm font-semibold">{room.host?.username}</div>
                <div className="text-xs text-[#52555E] dark:text-[#A0A4B0]">
                  Host ({room.hostColor === 'w' ? 'White' : 'Black'}) ·{' '}
                  {room.host && room.onlineUserIds.includes(room.host.id) ? 'Online' : 'Connecting'}
                </div>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-[#F4F4F0] dark:bg-[#0D0E11] flex items-center gap-3">
              {room.guest ? (
                <>
                  <PlayerAvatar avatarId={room.guest.avatarId} size="md" />
                  <div>
                    <div className="text-sm font-semibold">{room.guest.username}</div>
                    <div className="text-xs text-[#52555E] dark:text-[#A0A4B0]">
                      Challenger ({room.hostColor === 'w' ? 'Black' : 'White'}) ·{' '}
                      {room.onlineUserIds.includes(room.guest.id) ? 'Online' : 'Offline'}
                    </div>
                  </div>
                </>
              ) : (
                <div className="text-sm text-[#52555E] dark:text-[#A0A4B0]">
                  Waiting for opponent to join...
                </div>
              )}
            </div>
          </div>

          <form onSubmit={handleInviteFriend} className="flex gap-2">
            <input
              type="text"
              value={inviteUsername}
              onChange={(e) => setInviteUsername(e.target.value)}
              placeholder="Invite player by username..."
              className="flex-1 min-h-[44px] px-3.5 rounded-xl bg-[#F4F4F0] dark:bg-[#0D0E11] border border-black/10 dark:border-white/10 text-sm"
            />
            <button
              type="submit"
              className="min-h-[44px] px-4 rounded-xl bg-[#111215] dark:bg-white/10 text-white text-xs font-semibold flex items-center gap-1.5"
            >
              <UserPlus className="w-4 h-4" />
              Invite
            </button>
          </form>
          {inviteStatus && <p className="text-xs text-[#C89B3C] font-medium">{inviteStatus}</p>}

          {isHost ? (
            <button
              type="button"
              disabled={!room.guest}
              onClick={() => sendWs({ type: 'room:start' })}
              className="w-full min-h-[48px] rounded-xl bg-[#C89B3C] text-[#111214] font-bold text-sm disabled:opacity-40"
            >
              {room.guest ? 'Start Online Match' : 'Waiting for Opponent...'}
            </button>
          ) : (
            <p className="text-center text-sm font-medium text-[#C89B3C]">
              Joined! Waiting for host to start the match...
            </p>
          )}
        </div>

        <ShareModal
          open={shareOpen}
          onClose={() => setShareOpen(false)}
          title="Share Chess Room Invitation"
          shareText={`Join my live Chess King match! Room Code: ${room.code}`}
          shareUrl={inviteUrl}
        />
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-7 space-y-3">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={onExit}
            className="min-h-[44px] px-3 rounded-xl hover:bg-black/5 dark:hover:bg-white/5 inline-flex items-center gap-1.5 text-sm font-medium shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            Leave
          </button>
          <span className="text-xs font-mono-num text-[#52555E] dark:text-[#A0A4B0] truncate max-w-[60%] text-center">
            Room {room.code} · {room.timeMinutes}+{room.incrementSeconds} ·{' '}
            {chess.inCheck() && room.status === 'playing' ? 'CHECK!' : room.turn === myColor ? 'Your Turn' : 'Opponent Turn'}
          </span>
          <button
            type="button"
            onClick={() => setFlipped(!flipped)}
            className="min-h-[44px] min-w-[44px] rounded-xl hover:bg-black/5 dark:hover:bg-white/5 flex items-center justify-center shrink-0"
            aria-label="Flip board"
          >
            <RotateCw className="w-4 h-4" />
          </button>
        </div>

        {/* Top Player */}
        <div className="h-[64px] flex items-center justify-between px-3 rounded-2xl bg-white dark:bg-[#17191E] border border-black/10 dark:border-white/10">
          <div className="flex items-center gap-3 min-w-0">
            <PlayerAvatar avatarId={topPlayer?.avatarId} size="sm" />
            <div className="min-w-0">
              <div className="text-sm font-semibold truncate">
                {topPlayer?.username || 'Opponent'} · {topOnline ? 'Online' : 'Reconnecting...'}
              </div>
              <CapturedPiecesRow
                pieces={topIsWhite ? capturedFromBlack : capturedFromWhite}
                color={topIsWhite ? 'b' : 'w'}
                pieceStyleId={user.activePieceStyle}
              />
            </div>
          </div>
          <div className="px-3 py-1.5 rounded-xl bg-[#111215] text-[#E5B84B] font-mono-num font-bold text-base shrink-0">
            {formatClock(topTime)}
          </div>
        </div>

        <ChessBoard
          fen={room.fen}
          boardThemeId={user.activeBoardTheme}
          pieceStyleId={user.activePieceStyle}
          flipped={flipped}
          interactive={room.status === 'playing' && room.turn === myColor}
          allowedColor={myColor}
          showCoordinates={showCoordinates}
          showLegalMoves={showLegalMoves}
          lastMove={lastMove}
          onMove={(from, to, promotion) => sendWs({ type: 'room:move', from, to, promotion })}
        />

        {/* Bottom Player */}
        <div className="h-[64px] flex items-center justify-between px-3 rounded-2xl bg-white dark:bg-[#17191E] border border-black/10 dark:border-white/10">
          <div className="flex items-center gap-3 min-w-0">
            <PlayerAvatar avatarId={bottomPlayer?.avatarId} size="sm" />
            <div className="min-w-0">
              <div className="text-sm font-semibold truncate">
                {bottomPlayer?.username || 'You'} · {bottomOnline ? 'Online' : 'Offline'}
              </div>
              <CapturedPiecesRow
                pieces={topIsWhite ? capturedFromWhite : capturedFromBlack}
                color={topIsWhite ? 'w' : 'b'}
                pieceStyleId={user.activePieceStyle}
              />
            </div>
          </div>
          <div className="px-3 py-1.5 rounded-xl bg-[#111215] text-[#E5B84B] font-mono-num font-bold text-base">
            {formatClock(bottomTime)}
          </div>
        </div>

        {room.drawOfferBy && room.drawOfferBy !== user.id && room.status === 'playing' && (
          <div className="p-4 rounded-2xl bg-[#C89B3C]/15 border border-[#C89B3C] flex items-center justify-between gap-3">
            <span className="text-sm font-semibold">Opponent offered a draw.</span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => sendWs({ type: 'room:draw_accept' })}
                className="min-h-[40px] px-3 rounded-lg bg-[#C89B3C] text-[#111214] text-xs font-bold"
              >
                Accept
              </button>
              <button
                type="button"
                onClick={() => sendWs({ type: 'room:draw_decline' })}
                className="min-h-[40px] px-3 rounded-lg bg-black/10 dark:bg-white/10 text-xs font-semibold"
              >
                Decline
              </button>
            </div>
          </div>
        )}

        {room.status === 'playing' && (
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => sendWs({ type: 'room:draw_offer' })}
              className="min-h-[44px] rounded-xl bg-white dark:bg-[#17191E] border border-black/10 dark:border-white/10 text-xs font-semibold flex items-center justify-center gap-1.5"
            >
              <Handshake className="w-4 h-4" />
              Offer Draw
            </button>
            <button
              type="button"
              onClick={() => sendWs({ type: 'room:resign' })}
              className="min-h-[44px] rounded-xl bg-white dark:bg-[#17191E] border border-black/10 dark:border-white/10 text-xs font-semibold text-red-600 dark:text-red-400 flex items-center justify-center gap-1.5"
            >
              <Flag className="w-4 h-4" />
              Resign Match
            </button>
          </div>
        )}
      </div>

      {/* Right Column: Result + Live Chat */}
      <div className="lg:col-span-5 space-y-4">
        {room.status === 'finished' && (
          <div className="p-6 rounded-3xl bg-[#111215] text-white border-2 border-[#C89B3C] space-y-3">
            <h2 className="font-display text-2xl font-bold text-[#E5B84B]">
              {room.winner === 'draw'
                ? 'Match Drawn'
                : `${room.winner === 'white' ? whitePlayer?.username : blackPlayer?.username} Wins!`}
            </h2>
            <p className="text-sm text-[#A0A4B0]">
              Reason: {room.resultReason} · Match saved to history
            </p>
            <button
              type="button"
              onClick={onExit}
              className="w-full min-h-[44px] rounded-xl bg-[#C89B3C] text-[#111214] font-semibold text-sm"
            >
              Return to Lobby
            </button>
          </div>
        )}

        <div className="p-5 rounded-3xl bg-white dark:bg-[#17191E] border border-black/10 dark:border-white/10 space-y-3">
          <div className="flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-[#C89B3C]" />
            <h3 className="font-display text-base font-bold">Match Chat</h3>
          </div>

          <div className="h-52 overflow-y-auto space-y-2 pr-1">
            {room.messages.length === 0 ? (
              <p className="text-xs text-[#52555E] dark:text-[#A0A4B0]">
                Send a message or tap a quick phrase below.
              </p>
            ) : (
              room.messages.map((m) => (
                <div
                  key={m.id}
                  className={`p-2.5 rounded-xl text-xs ${
                    m.userId === user.id
                      ? 'bg-[#C89B3C]/15 ml-6'
                      : 'bg-[#F4F4F0] dark:bg-[#0D0E11] mr-6'
                  }`}
                >
                  <span className="font-semibold mr-1.5">{m.username}:</span>
                  <span>{m.message}</span>
                </div>
              ))
            )}
          </div>

          <div className="flex flex-wrap gap-1.5">
            {QUICK_CHAT_MESSAGES.map((qm) => (
              <button
                key={qm}
                type="button"
                onClick={() => handleSendChat(qm)}
                className="px-2.5 py-1.5 rounded-lg bg-[#F4F4F0] dark:bg-[#0D0E11] hover:bg-[#C89B3C]/20 text-[11px] font-medium"
              >
                {qm}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSendChat(chatInput);
            }}
            className="flex gap-2 pt-1"
          >
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Type a message..."
              className="flex-1 min-h-[44px] px-3 rounded-xl bg-[#F4F4F0] dark:bg-[#0D0E11] border border-black/10 dark:border-white/10 text-sm"
            />
            <button
              type="submit"
              className="min-h-[44px] min-w-[44px] rounded-xl bg-[#111215] dark:bg-[#C89B3C] text-white dark:text-[#111214] flex items-center justify-center"
              aria-label="Send message"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
