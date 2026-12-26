import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Coins,
  Crown,
  Play,
  Plus,
  Share2,
  Trophy,
  UserPlus,
  Users,
} from 'lucide-react';
import { TIMER_PRESETS } from '../shared/catalog';
import { apiRequest } from '../services/api';
import type { TournamentDetail, TournamentSummary, UserProfile } from '../types/app';
import { PlayerAvatar, ShareModal } from './PlayerAvatar';

export const TournamentDashboardScreen: React.FC<{
  onCreateTournament: () => void;
  onOpenTournament: (code: string) => void;
}> = ({ onCreateTournament, onOpenTournament }) => {
  const [tournaments, setTournaments] = useState<TournamentSummary[]>([]);
  const [joinCode, setJoinCode] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest<{ tournaments: TournamentSummary[] }>('/api/tournaments')
      .then((d) => setTournaments(d.tournaments))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold">Tournaments</h1>
          <p className="text-sm text-[#52555E] dark:text-[#A0A4B0]">
            Compete in Knockout brackets or Round-Robin leagues for coin prize pools.
          </p>
        </div>
        <button
          type="button"
          onClick={onCreateTournament}
          className="min-h-[44px] px-4 rounded-xl bg-[#C89B3C] text-[#111214] font-semibold text-sm flex items-center gap-1.5"
        >
          <Plus className="w-4 h-4" />
          Create Tournament
        </button>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (joinCode.trim()) onOpenTournament(joinCode.trim().toUpperCase());
        }}
        className="flex gap-2"
      >
        <input
          type="text"
          value={joinCode}
          onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
          placeholder="Enter tournament code (e.g. T48K2P)..."
          className="flex-1 min-h-[44px] px-4 rounded-xl bg-white dark:bg-[#17191E] border border-black/10 dark:border-white/10 font-mono-num text-sm uppercase"
        />
        <button
          type="submit"
          className="min-h-[44px] px-5 rounded-xl bg-[#111215] dark:bg-white/10 text-white text-sm font-semibold"
        >
          Find
        </button>
      </form>

      {loading ? (
        <p className="text-sm text-[#52555E] dark:text-[#A0A4B0]">Loading tournaments...</p>
      ) : tournaments.length === 0 ? (
        <div className="p-8 rounded-3xl bg-white dark:bg-[#17191E] border border-black/10 dark:border-white/10 text-center space-y-3">
          <Trophy className="w-9 h-9 mx-auto text-[#C89B3C]" />
          <p className="text-sm text-[#52555E] dark:text-[#A0A4B0]">
            No tournaments created yet. Host the first championship and invite friends!
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {tournaments.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => onOpenTournament(t.code)}
              className="text-left p-5 rounded-3xl bg-white dark:bg-[#17191E] border border-black/10 dark:border-white/10 hover:border-[#C89B3C] transition-all space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="font-display text-lg font-bold">{t.name}</h2>
                  <p className="text-xs text-[#52555E] dark:text-[#A0A4B0]">
                    {t.format === 'knockout' ? 'Knockout' : 'Round-Robin'} · {t.timeMinutes}+{t.incrementSeconds} · Code {t.code}
                  </p>
                </div>
                <span className="text-xs font-semibold uppercase text-[#C89B3C]">{t.status}</span>
              </div>

              <div className="flex items-center justify-between text-xs pt-2 border-t border-black/5 dark:border-white/5 tabular-nums">
                <span>
                  Players: <strong className="font-mono-num">{t.participantCount}/{t.maxPlayers}</strong>
                </span>
                <span>
                  Entry: <strong className="font-mono-num">{t.entryFee} coins</strong>
                </span>
                <span>
                  Prize: <strong className="font-mono-num text-[#C89B3C]">{Math.max(200, t.prizePool + 150)} coins</strong>
                </span>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export const CreateTournamentScreen: React.FC<{
  onBack: () => void;
  onCreated: (code: string) => void;
}> = ({ onBack, onCreated }) => {
  const [name, setName] = useState('');
  const [format, setFormat] = useState<'knockout' | 'round_robin'>('knockout');
  const [maxPlayers, setMaxPlayers] = useState<4 | 8>(4);
  const [entryFee, setEntryFee] = useState(50);
  const [startTime, setStartTime] = useState(() => new Date(Date.now() + 1800000).toISOString().slice(0, 16));
  const [timeMinutes, setTimeMinutes] = useState(5);
  const [incrementSeconds, setIncrementSeconds] = useState(0);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiRequest<{ code: string }>('/api/tournaments', {
        method: 'POST',
        body: JSON.stringify({
          name,
          format,
          maxPlayers,
          entryFee,
          startTime,
          timeMinutes,
          incrementSeconds,
        }),
      });
      onCreated(res.code);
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
        <h1 className="font-display text-2xl font-bold">Create Tournament</h1>
        <p className="text-sm text-[#52555E] dark:text-[#A0A4B0]">
          Configure tournament rules, entry pool, and schedule.
        </p>
      </div>

      {error && <div className="p-3 rounded-xl bg-red-500/10 text-red-500 text-xs">{error}</div>}

      <form
        onSubmit={handleSubmit}
        className="p-6 rounded-3xl bg-white dark:bg-[#17191E] border border-black/10 dark:border-white/10 space-y-4"
      >
        <div>
          <label className="block text-xs font-semibold mb-1.5">Tournament Name</label>
          <input
            type="text"
            required
            minLength={3}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Weekend Blitz Championship"
            className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#F4F4F0] dark:bg-[#0D0E11] border border-black/10 dark:border-white/10 text-sm"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold mb-1.5">Format</label>
            <div className="grid grid-cols-2 gap-1.5">
              {[
                { id: 'knockout' as const, label: 'Knockout' },
                { id: 'round_robin' as const, label: 'Round-Robin' },
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFormat(f.id)}
                  className={`min-h-[44px] rounded-xl text-xs font-semibold border ${
                    format === f.id
                      ? 'bg-[#C89B3C] text-[#111214] border-[#C89B3C]'
                      : 'bg-[#F4F4F0] dark:bg-[#0D0E11] border-black/10 dark:border-white/10'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1.5">Max Players</label>
            <div className="grid grid-cols-2 gap-1.5">
              {([4, 8] as const).map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setMaxPlayers(n)}
                  className={`min-h-[44px] rounded-xl text-xs font-mono-num font-bold border ${
                    maxPlayers === n
                      ? 'bg-[#111215] text-white border-[#C89B3C]'
                      : 'bg-[#F4F4F0] dark:bg-[#0D0E11] border-black/10 dark:border-white/10'
                  }`}
                >
                  {n} Players
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold mb-1.5">Entry Fee (Coins)</label>
            <input
              type="number"
              min={0}
              max={1000}
              step={25}
              value={entryFee}
              onChange={(e) => setEntryFee(Math.max(0, Number(e.target.value) || 0))}
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#F4F4F0] dark:bg-[#0D0E11] border border-black/10 dark:border-white/10 text-sm font-mono-num"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1.5">Date &amp; Time</label>
            <input
              type="datetime-local"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl bg-[#F4F4F0] dark:bg-[#0D0E11] border border-black/10 dark:border-white/10 text-xs"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold mb-1.5">Match Timer</label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {TIMER_PRESETS.slice(0, 4).map((t) => {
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
          type="submit"
          disabled={loading}
          className="w-full min-h-[48px] rounded-xl bg-[#C89B3C] text-[#111214] font-bold text-sm"
        >
          {loading ? 'Creating...' : 'Launch Tournament'}
        </button>
      </form>
    </div>
  );
};

export const TournamentBracketScreen: React.FC<{
  code: string;
  user: UserProfile;
  onRefreshUser: () => void;
  onEnterRoom: (roomCode: string) => void;
  onBack: () => void;
}> = ({ code, user, onRefreshUser, onEnterRoom, onBack }) => {
  const [tournament, setTournament] = useState<TournamentDetail | null>(null);
  const [inviteUsername, setInviteUsername] = useState('');
  const [feedback, setFeedback] = useState('');
  const [shareOpen, setShareOpen] = useState(false);

  const loadTournament = useCallback(async () => {
    try {
      const res = await apiRequest<{ tournament: TournamentDetail }>(
        `/api/tournaments/${encodeURIComponent(code)}`
      );
      setTournament(res.tournament);
    } catch (err) {
      setFeedback((err as Error).message);
    }
  }, [code]);

  useEffect(() => {
    loadTournament();
  }, [loadTournament]);

  const handleJoin = async () => {
    setFeedback('');
    try {
      await apiRequest(`/api/tournaments/${encodeURIComponent(code)}/join`, { method: 'POST' });
      onRefreshUser();
      await loadTournament();
    } catch (err) {
      setFeedback((err as Error).message);
    }
  };

  const handleStart = async () => {
    setFeedback('');
    try {
      await apiRequest(`/api/tournaments/${encodeURIComponent(code)}/start`, { method: 'POST' });
      await loadTournament();
    } catch (err) {
      setFeedback((err as Error).message);
    }
  };

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback('');
    try {
      await apiRequest(`/api/tournaments/${encodeURIComponent(code)}/invite`, {
        method: 'POST',
        body: JSON.stringify({ username: inviteUsername }),
      });
      setFeedback(`Invited ${inviteUsername} to tournament.`);
      setInviteUsername('');
    } catch (err) {
      setFeedback((err as Error).message);
    }
  };

  if (!tournament) {
    return <p className="text-sm text-[#52555E] dark:text-[#A0A4B0]">Loading tournament {code}...</p>;
  }

  const isRegistered = tournament.participants.some((p) => p.userId === user.id);
  const isCreator = tournament.creatorId === user.id;
  const slotsRemaining = Math.max(0, tournament.maxPlayers - tournament.participants.length);
  const rounds = Array.from(new Set(tournament.matches.map((m) => m.round))).sort((a, b) => a - b);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#52555E] dark:text-[#A0A4B0]"
        >
          <ArrowLeft className="w-4 h-4" />
          All Tournaments
        </button>
        <button
          type="button"
          onClick={() => setShareOpen(true)}
          className="min-h-[44px] px-4 rounded-xl bg-[#C89B3C] text-[#111214] text-xs font-semibold flex items-center gap-1.5"
        >
          <Share2 className="w-4 h-4" />
          Share Invite
        </button>
      </div>

      {/* Header */}
      <div className="p-6 rounded-3xl bg-[#111215] text-white border border-white/10 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs text-[#E5B84B] font-mono-num">
              Code {tournament.code} · {tournament.format === 'knockout' ? 'Knockout Bracket' : 'Round-Robin'}
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold mt-1">{tournament.name}</h1>
            <p className="text-xs text-[#A0A4B0] mt-1 flex items-center gap-3">
              <span className="inline-flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5" />
                {tournament.startTime.replace('T', ' ')}
              </span>
              <span>Timer: {tournament.timeMinutes}+{tournament.incrementSeconds}</span>
            </p>
          </div>
          <div className="text-right">
            <div className="text-xl font-mono-num font-bold text-[#E5B84B] flex items-center gap-1.5 justify-end">
              <Coins className="w-5 h-5" />
              {Math.max(200, tournament.prizePool + 150)}
            </div>
            <p className="text-xs text-[#A0A4B0]">Champion Prize Pool</p>
          </div>
        </div>

        {tournament.status === 'completed' && tournament.winnerName && (
          <div className="p-4 rounded-2xl bg-[#C89B3C]/20 border border-[#C89B3C] flex items-center gap-3">
            <Crown className="w-6 h-6 text-[#E5B84B] shrink-0" />
            <div>
              <div className="text-sm font-bold text-white">
                Tournament Champion: {tournament.winnerName}
              </div>
              <div className="text-xs text-[#E5B84B]">
                Final prize awarded automatically by server.
              </div>
            </div>
          </div>
        )}

        {feedback && <p className="text-xs text-[#E5B84B]">{feedback}</p>}

        {tournament.status === 'open' && (
          <div className="flex flex-wrap gap-2.5 pt-2">
            {!isRegistered && slotsRemaining > 0 && (
              <button
                type="button"
                onClick={handleJoin}
                className="min-h-[44px] px-5 rounded-xl bg-[#C89B3C] text-[#111214] font-bold text-sm"
              >
                Join Tournament ({tournament.entryFee} coins)
              </button>
            )}
            {isCreator && tournament.participants.length >= 2 && (
              <button
                type="button"
                onClick={handleStart}
                className="min-h-[44px] px-5 rounded-xl bg-emerald-500 text-[#111214] font-bold text-sm flex items-center gap-1.5"
              >
                <Play className="w-4 h-4 fill-current" />
                Start &amp; Generate Pairings
              </button>
            )}
          </div>
        )}
      </div>

      {/* Players & Invite */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="p-5 rounded-3xl bg-white dark:bg-[#17191E] border border-black/10 dark:border-white/10 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold flex items-center gap-2">
              <Users className="w-4 h-4 text-[#C89B3C]" />
              Registered Players
            </h2>
            <span className="text-xs font-mono-num text-[#52555E] dark:text-[#A0A4B0]">
              {tournament.participants.length}/{tournament.maxPlayers} · {slotsRemaining} open
            </span>
          </div>

          <div className="space-y-2">
            {tournament.participants.map((p) => (
              <div
                key={p.userId}
                className="flex items-center justify-between p-2.5 rounded-xl bg-[#F4F4F0] dark:bg-[#0D0E11]"
              >
                <div className="flex items-center gap-2.5">
                  <PlayerAvatar avatarId={p.avatarId} size="sm" />
                  <div>
                    <div className="text-sm font-semibold">{p.username}</div>
                    <div className="text-[11px] text-[#52555E] dark:text-[#A0A4B0] tabular-nums">
                      {p.wins}W · {p.draws}D · {p.losses}L
                      {tournament.format === 'round_robin' ? ` · ${p.points} pts` : ''}
                    </div>
                  </div>
                </div>
                {p.eliminated && (
                  <span className="text-[11px] text-red-500 font-medium">Eliminated</span>
                )}
              </div>
            ))}
          </div>

          {tournament.status === 'open' && (
            <form onSubmit={handleInvite} className="flex gap-2 pt-2">
              <input
                type="text"
                value={inviteUsername}
                onChange={(e) => setInviteUsername(e.target.value)}
                placeholder="Invite username..."
                className="flex-1 min-h-[44px] px-3 rounded-xl bg-[#F4F4F0] dark:bg-[#0D0E11] border border-black/10 dark:border-white/10 text-xs"
              />
              <button
                type="submit"
                className="min-h-[44px] px-3 rounded-xl bg-[#111215] dark:bg-[#C89B3C] text-white dark:text-[#111214] text-xs font-semibold flex items-center gap-1"
              >
                <UserPlus className="w-4 h-4" />
                Add
              </button>
            </form>
          )}
        </div>

        {/* Bracket / Schedule */}
        <div className="lg:col-span-2 p-5 rounded-3xl bg-white dark:bg-[#17191E] border border-black/10 dark:border-white/10 space-y-4">
          <h2 className="font-display text-base font-bold">
            {tournament.format === 'knockout' ? 'Tournament Bracket' : 'Match Schedule & Standings'}
          </h2>

          {tournament.matches.length === 0 ? (
            <p className="text-sm text-[#52555E] dark:text-[#A0A4B0]">
              Brackets and match rooms will appear once the organizer starts the tournament.
            </p>
          ) : (
            <div className="space-y-5">
              {rounds.map((r) => (
                <div key={r} className="space-y-2.5">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[#C89B3C]">
                    Round {r}
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {tournament.matches
                      .filter((m) => m.round === r)
                      .map((m) => {
                        const isMyMatch =
                          (m.whiteUserId === user.id || m.blackUserId === user.id) &&
                          m.status === 'playing' &&
                          m.roomCode;
                        return (
                          <div
                            key={m.id}
                            className="p-3.5 rounded-2xl bg-[#F4F4F0] dark:bg-[#0D0E11] border border-black/5 dark:border-white/5 space-y-2"
                          >
                            <div className="flex items-center justify-between text-xs">
                              <span className={m.winnerId === m.whiteUserId ? 'font-bold text-[#C89B3C]' : 'font-medium'}>
                                White: {m.whiteName || 'TBD'}
                              </span>
                              {m.winnerId === m.whiteUserId && <Crown className="w-3.5 h-3.5 text-[#C89B3C]" />}
                            </div>
                            <div className="flex items-center justify-between text-xs">
                              <span className={m.winnerId === m.blackUserId ? 'font-bold text-[#C89B3C]' : 'font-medium'}>
                                Black: {m.blackName || 'BYE'}
                              </span>
                              {m.winnerId === m.blackUserId && <Crown className="w-3.5 h-3.5 text-[#C89B3C]" />}
                            </div>
                            <div className="pt-1 flex items-center justify-between">
                              <span className="text-[11px] text-[#52555E] dark:text-[#A0A4B0]">
                                {m.isDraw ? 'Draw' : m.status}
                              </span>
                              {isMyMatch && (
                                <button
                                  type="button"
                                  onClick={() => onEnterRoom(m.roomCode!)}
                                  className="min-h-[36px] px-3 rounded-lg bg-[#C89B3C] text-[#111214] text-xs font-bold"
                                >
                                  Play Match
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <ShareModal
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        title="Share Tournament Invitation"
        shareText={`Compete in "${tournament.name}" on Chess King! Tournament Code: ${tournament.code}`}
        shareUrl={`${window.location.origin}/?tournament=${tournament.code}`}
      />
    </div>
  );
};
