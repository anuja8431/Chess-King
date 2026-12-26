import React, { useEffect, useMemo, useState } from 'react';
import { Chess } from 'chess.js';
import {
  Award,
  ChevronLeft,
  ChevronRight,
  Coins,
  Crown,
  Edit3,
  History,
  LogOut,
  Moon,
  Palette,
  Settings,
  Share2,
  Sun,
  UserPlus,
  Users,
  Volume2,
} from 'lucide-react';
import {
  ACHIEVEMENTS,
  AVATARS,
  calculateLevelFromXp,
} from '../shared/catalog';
import { apiRequest } from '../services/api';
import type {
  FriendItem,
  LeaderboardEntry,
  MatchRecord,
  UserProfile,
} from '../types/app';
import { ChessBoard } from './ChessBoard';
import { PlayerAvatar } from './PlayerAvatar';

export const ProfileScreen: React.FC<{
  user: UserProfile;
  onUserUpdated: (user: UserProfile) => void;
  onOpenShare: () => void;
  onCustomizeBoard: () => void;
  onOpenLeaderboard: () => void;
  onOpenSettings: () => void;
}> = ({
  user,
  onUserUpdated,
  onOpenShare,
  onCustomizeBoard,
  onOpenLeaderboard,
  onOpenSettings,
}) => {
  const [editing, setEditing] = useState(false);
  const [username, setUsername] = useState(user.username);
  const [bio, setBio] = useState(user.bio);
  const [avatarId, setAvatarId] = useState(user.avatarId);
  const [friends, setFriends] = useState<FriendItem[]>([]);
  const [friendName, setFriendName] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [error, setError] = useState('');

  const loadFriends = () => {
    apiRequest<{ friends: FriendItem[] }>('/api/friends')
      .then((d) => setFriends(d.friends))
      .catch(() => {});
  };

  useEffect(() => {
    loadFriends();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setStatusMsg('');
    try {
      const res = await apiRequest<{ user: UserProfile }>('/api/profile', {
        method: 'PATCH',
        body: JSON.stringify({ username, bio, avatarId }),
      });
      onUserUpdated(res.user);
      setEditing(false);
      setStatusMsg('Profile updated.');
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleAddFriend = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setStatusMsg('');
    try {
      await apiRequest('/api/friends', {
        method: 'POST',
        body: JSON.stringify({ username: friendName }),
      });
      setFriendName('');
      setStatusMsg('Friend added!');
      loadFriends();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const xpInfo = calculateLevelFromXp(user.xp);
  const winRate = user.gamesPlayed > 0 ? Math.round((user.wins / user.gamesPlayed) * 100) : 0;
  const unlockedSet = new Set(user.achievements.map((a) => a.id));

  return (
    <div className="space-y-6">
      <div className="p-6 rounded-3xl bg-white dark:bg-[#17191E] border border-black/10 dark:border-white/10 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-4">
            <PlayerAvatar avatarId={user.avatarId} size="lg" />
            <div>
              <h1 className="font-display text-2xl font-bold">{user.username}</h1>
              <p className="text-xs text-[#52555E] dark:text-[#A0A4B0] font-mono-num">
                Player ID: {user.id.slice(0, 8).toUpperCase()} · Rank #{user.rank} · Level {xpInfo.level}
              </p>
              <p className="text-sm text-[#52555E] dark:text-[#A0A4B0] mt-1">{user.bio}</p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onCustomizeBoard}
              className="min-h-[44px] px-4 rounded-xl bg-[#EFEFEA] dark:bg-[#23262F] hover:opacity-90 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
            >
              <Palette className="w-4 h-4 text-[#C89B3C]" />
              Customize Board
            </button>
            <button
              type="button"
              onClick={onOpenShare}
              className="min-h-[44px] px-4 rounded-xl bg-[#EFEFEA] dark:bg-[#23262F] hover:opacity-90 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
            >
              <Share2 className="w-4 h-4 text-[#C89B3C]" />
              Share App ({user.referralCode})
            </button>
            <button
              type="button"
              onClick={() => setEditing(!editing)}
              className="min-h-[44px] px-4 rounded-xl bg-[#C89B3C] text-[#111214] text-xs font-bold flex items-center gap-1.5 whitespace-nowrap"
            >
              <Edit3 className="w-4 h-4" />
              {editing ? 'Cancel' : 'Edit Profile'}
            </button>
          </div>
        </div>

        {/* XP Bar */}
        <div className="space-y-1">
          <div className="flex justify-between text-xs font-mono-num text-[#52555E] dark:text-[#A0A4B0]">
            <span>Level {xpInfo.level} Progress</span>
            <span>{xpInfo.currentXp} / {xpInfo.nextLevelXp} XP</span>
          </div>
          <div className="h-2 rounded-full bg-[#EFEFEA] dark:bg-[#0D0E11] overflow-hidden">
            <div
              className="h-full bg-[#C89B3C]"
              style={{ width: `${(xpInfo.currentXp / xpInfo.nextLevelXp) * 100}%` }}
            />
          </div>
        </div>

        {statusMsg && <p className="text-xs text-emerald-600 dark:text-emerald-400">{statusMsg}</p>}
        {error && <p className="text-xs text-red-500">{error}</p>}

        {editing && (
          <form onSubmit={handleSave} className="pt-4 border-t border-black/10 dark:border-white/10 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Username (max 12 characters)</label>
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={12}
                  value={username}
                  onChange={(e) => setUsername(e.target.value.slice(0, 12))}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[#F4F4F0] dark:bg-[#0D0E11] border border-black/10 dark:border-white/10 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Bio</label>
                <input
                  type="text"
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[#F4F4F0] dark:bg-[#0D0E11] border border-black/10 dark:border-white/10 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">Avatar Emblem</label>
              <div className="flex gap-2 flex-wrap">
                {AVATARS.map((av) => (
                  <button
                    key={av.id}
                    type="button"
                    onClick={() => setAvatarId(av.id)}
                    className={`p-1 rounded-full border-2 ${avatarId === av.id ? 'border-[#C89B3C]' : 'border-transparent opacity-70'}`}
                  >
                    <PlayerAvatar avatarId={av.id} size="sm" />
                  </button>
                ))}
              </div>
            </div>
            <button
              type="submit"
              className="min-h-[44px] px-6 rounded-xl bg-[#111215] dark:bg-[#C89B3C] text-white dark:text-[#111214] text-sm font-semibold"
            >
              Save Changes
            </button>
          </form>
        )}

        {/* Stats Row */}
        <div className="grid grid-cols-2 sm:grid-cols-6 gap-3 pt-2 tabular-nums">
          {[
            { label: 'Games', val: user.gamesPlayed },
            { label: 'Wins', val: user.wins },
            { label: 'Losses', val: user.losses },
            { label: 'Draws', val: user.draws },
            { label: 'Win %', val: `${winRate}%` },
            { label: 'Coins', val: user.coins },
          ].map((s) => (
            <div key={s.label} className="p-3 rounded-2xl bg-[#F4F4F0] dark:bg-[#0D0E11] text-center">
              <div className="font-mono-num text-lg font-bold">{s.val}</div>
              <div className="text-[11px] text-[#52555E] dark:text-[#A0A4B0]">{s.label}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Achievements & Friends */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="p-5 rounded-3xl bg-white dark:bg-[#17191E] border border-black/10 dark:border-white/10 space-y-3">
          <h2 className="font-display text-lg font-bold flex items-center gap-2">
            <Award className="w-5 h-5 text-[#C89B3C]" />
            Achievements ({unlockedSet.size}/{ACHIEVEMENTS.length})
          </h2>
          <div className="space-y-2.5">
            {ACHIEVEMENTS.map((a) => {
              const unlocked = unlockedSet.has(a.id);
              return (
                <div
                  key={a.id}
                  className={`p-3 rounded-2xl border flex items-center justify-between gap-3 ${
                    unlocked
                      ? 'bg-[#C89B3C]/12 border-[#C89B3C]/50'
                      : 'bg-[#F4F4F0] dark:bg-[#0D0E11] border-transparent opacity-70'
                  }`}
                >
                  <div>
                    <div className="text-sm font-semibold">{a.title}</div>
                    <div className="text-xs text-[#52555E] dark:text-[#A0A4B0]">{a.description}</div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-mono-num text-xs font-bold text-[#C89B3C]">+{a.rewardCoins}</div>
                    <div className="text-[10px]">{unlocked ? 'Unlocked' : 'Locked'}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="space-y-5">
          <div className="p-5 rounded-3xl bg-white dark:bg-[#17191E] border border-black/10 dark:border-white/10 space-y-3">
            <h2 className="font-display text-lg font-bold flex items-center gap-2">
              <Users className="w-5 h-5 text-[#C89B3C]" />
              Friends ({friends.length})
            </h2>
            <form onSubmit={handleAddFriend} className="flex gap-2">
              <input
                type="text"
                value={friendName}
                onChange={(e) => setFriendName(e.target.value)}
                placeholder="Add friend by username..."
                className="flex-1 min-h-[44px] px-3 rounded-xl bg-[#F4F4F0] dark:bg-[#0D0E11] border border-black/10 dark:border-white/10 text-sm"
              />
              <button
                type="submit"
                className="min-h-[44px] px-4 rounded-xl bg-[#111215] dark:bg-[#C89B3C] text-white dark:text-[#111214] text-xs font-semibold flex items-center gap-1"
              >
                <UserPlus className="w-4 h-4" />
                Add
              </button>
            </form>

            {friends.length === 0 ? (
              <p className="text-xs text-[#52555E] dark:text-[#A0A4B0]">
                No friends added yet. Invite friends to play or add their username above.
              </p>
            ) : (
              <div className="space-y-2">
                {friends.map((f) => (
                  <div
                    key={f.id}
                    className="flex items-center justify-between p-2.5 rounded-xl bg-[#F4F4F0] dark:bg-[#0D0E11]"
                  >
                    <div className="flex items-center gap-2.5">
                      <PlayerAvatar avatarId={f.avatarId} size="sm" />
                      <div>
                        <div className="text-sm font-semibold">{f.username}</div>
                        <div className="text-[11px] text-[#52555E] dark:text-[#A0A4B0] tabular-nums">
                          Level {f.level} · {f.points} pts · {f.wins} wins
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <button
              type="button"
              onClick={onOpenLeaderboard}
              className="group text-left p-5 rounded-3xl bg-white dark:bg-[#17191E] border border-black/10 dark:border-white/10 hover:border-[#C89B3C]/60 transition-all active:scale-[0.98] flex items-center gap-3.5 min-h-[84px]"
            >
              <div className="w-10 h-10 rounded-xl bg-[#F2F2EE] dark:bg-[#23262F] text-[#111214] dark:text-[#E5B84B] flex items-center justify-center group-hover:bg-[#C89B3C] group-hover:text-[#111214] transition-colors shrink-0">
                <Crown className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="font-display text-base font-bold">Leaderboard</div>
                <div className="text-xs text-[#52555E] dark:text-[#A0A4B0]">
                  Global, friends &amp; weekly
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={onOpenSettings}
              className="group text-left p-5 rounded-3xl bg-white dark:bg-[#17191E] border border-black/10 dark:border-white/10 hover:border-[#C89B3C]/60 transition-all active:scale-[0.98] flex items-center gap-3.5 min-h-[84px]"
            >
              <div className="w-10 h-10 rounded-xl bg-[#F2F2EE] dark:bg-[#23262F] text-[#111214] dark:text-[#E5B84B] flex items-center justify-center group-hover:bg-[#C89B3C] group-hover:text-[#111214] transition-colors shrink-0">
                <Settings className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="font-display text-base font-bold">Settings</div>
                <div className="text-xs text-[#52555E] dark:text-[#A0A4B0]">
                  Theme, audio &amp; sharing
                </div>
              </div>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export const LeaderboardScreen: React.FC<{ currentUserId: string }> = ({ currentUserId }) => {
  const [scope, setScope] = useState<'global' | 'friends' | 'weekly' | 'monthly'>('global');
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    apiRequest<{ entries: LeaderboardEntry[] }>(`/api/leaderboard?scope=${scope}`)
      .then((d) => setEntries(d.entries))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [scope]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold">Leaderboard</h1>
        <p className="text-sm text-[#52555E] dark:text-[#A0A4B0]">
          Rankings updated automatically from server-verified matches.
        </p>
      </div>

      <div className="grid grid-cols-4 gap-1 p-1 bg-[#EFEFEA] dark:bg-[#17191E] rounded-xl max-w-lg">
        {(['global', 'friends', 'weekly', 'monthly'] as const).map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setScope(s)}
            className={`min-h-[40px] rounded-lg text-xs font-semibold capitalize ${
              scope === s
                ? 'bg-white dark:bg-[#23262F] text-[#111214] dark:text-white shadow-xs'
                : 'text-[#52555E] dark:text-[#A0A4B0]'
            }`}
          >
            {s}
          </button>
        ))}
      </div>

      <div className="rounded-3xl bg-white dark:bg-[#17191E] border border-black/10 dark:border-white/10 overflow-hidden">
        {loading ? (
          <p className="p-6 text-sm text-[#52555E] dark:text-[#A0A4B0]">Loading rankings...</p>
        ) : entries.length === 0 ? (
          <p className="p-6 text-sm text-[#52555E] dark:text-[#A0A4B0]">No leaderboard entries yet.</p>
        ) : (
          <div className="divide-y divide-black/5 dark:divide-white/5">
            {entries.map((entry) => (
              <div
                key={entry.id}
                className={`px-5 py-3.5 flex items-center justify-between gap-3 ${
                  entry.id === currentUserId ? 'bg-[#C89B3C]/10' : ''
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-7 text-center font-mono-num font-bold text-sm text-[#C89B3C]">
                    #{entry.rank}
                  </span>
                  <PlayerAvatar avatarId={entry.avatarId} size="sm" />
                  <div className="min-w-0">
                    <div className="text-sm font-semibold truncate flex items-center gap-1.5">
                      {entry.username}
                      {entry.rank === 1 && <Crown className="w-3.5 h-3.5 text-[#C89B3C]" />}
                    </div>
                    <div className="text-xs text-[#52555E] dark:text-[#A0A4B0]">
                      Level {entry.level}
                    </div>
                  </div>
                </div>

                <div className="text-right tabular-nums shrink-0">
                  <div className="font-mono-num font-bold text-sm">{entry.points} pts</div>
                  <div className="text-xs text-[#52555E] dark:text-[#A0A4B0]">
                    {entry.wins} wins · {entry.gamesPlayed} games
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export const MatchHistoryScreen: React.FC<{ user: UserProfile }> = ({ user }) => {
  const [matches, setMatches] = useState<MatchRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedMatch, setSelectedMatch] = useState<MatchRecord | null>(null);
  const [stepIndex, setStepIndex] = useState(0);

  useEffect(() => {
    apiRequest<{ matches: MatchRecord[] }>('/api/matches/history')
      .then((d) => {
        setMatches(d.matches);
        if (d.matches.length > 0) {
          setSelectedMatch(d.matches[0]);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const replayFrames = useMemo(() => {
    if (!selectedMatch) return [];
    const c = new Chess();
    const frames = [c.fen()];
    if (selectedMatch.pgn) {
      const loader = new Chess();
      try {
        loader.loadPgn(selectedMatch.pgn);
        for (const mv of loader.history()) {
          c.move(mv);
          frames.push(c.fen());
        }
      } catch {
        frames.push(selectedMatch.finalFen);
      }
    }
    return frames;
  }, [selectedMatch]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold">Match History</h1>
        <p className="text-sm text-[#52555E] dark:text-[#A0A4B0]">
          Inspect your completed games and step through every move.
        </p>
      </div>

      {loading ? (
        <p className="text-sm text-[#52555E] dark:text-[#A0A4B0]">Loading match history...</p>
      ) : matches.length === 0 ? (
        <div className="p-8 rounded-3xl bg-white dark:bg-[#17191E] border border-black/10 dark:border-white/10 text-center space-y-2">
          <History className="w-8 h-8 mx-auto text-[#C89B3C]" />
          <p className="text-sm text-[#52555E] dark:text-[#A0A4B0]">
            No matches recorded yet. Play a game vs AI, locally, or online!
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-6 space-y-2.5">
            {matches.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setSelectedMatch(m);
                  setStepIndex(0);
                }}
                className={`w-full text-left p-4 rounded-2xl border transition-colors flex items-center justify-between gap-3 ${
                  selectedMatch?.id === m.id
                    ? 'bg-[#111215] text-white border-[#C89B3C]'
                    : 'bg-white dark:bg-[#17191E] border-black/10 dark:border-white/10'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-sm font-semibold truncate">
                    {m.whiteName} vs {m.blackName}
                  </div>
                  <div
                    className={`text-xs mt-0.5 tabular-nums ${
                      selectedMatch?.id === m.id ? 'text-[#A0A4B0]' : 'text-[#52555E] dark:text-[#A0A4B0]'
                    }`}
                  >
                    {m.mode.toUpperCase()} · {m.timeControlLabel} · {m.movesCount} moves · {m.resultReason}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-xs font-bold text-[#C89B3C] capitalize">
                    {m.winner === 'draw' ? 'Draw' : `${m.winner} won`}
                  </div>
                  {m.coinsAwarded > 0 && (
                    <div className="text-[11px] font-mono-num">+{m.coinsAwarded} coins</div>
                  )}
                </div>
              </button>
            ))}
          </div>

          {selectedMatch && (
            <div className="lg:col-span-6 p-5 rounded-3xl bg-white dark:bg-[#17191E] border border-black/10 dark:border-white/10 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-display text-base font-bold">Move Replay</h2>
                  <p className="text-xs text-[#52555E] dark:text-[#A0A4B0] font-mono-num">
                    Ply {stepIndex} / {Math.max(0, replayFrames.length - 1)}
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={stepIndex <= 0}
                    onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
                    className="min-h-[40px] min-w-[40px] rounded-xl bg-[#F4F4F0] dark:bg-[#0D0E11] flex items-center justify-center disabled:opacity-40"
                    aria-label="Previous move"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    disabled={stepIndex >= replayFrames.length - 1}
                    onClick={() => setStepIndex((i) => Math.min(replayFrames.length - 1, i + 1))}
                    className="min-h-[40px] min-w-[40px] rounded-xl bg-[#F4F4F0] dark:bg-[#0D0E11] flex items-center justify-center disabled:opacity-40"
                    aria-label="Next move"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <ChessBoard
                fen={replayFrames[stepIndex] || selectedMatch.finalFen}
                boardThemeId={user.activeBoardTheme}
                pieceStyleId={user.activePieceStyle}
                interactive={false}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export const SettingsScreen: React.FC<{
  darkMode: boolean;
  soundEnabled: boolean;
  showCoordinates: boolean;
  showLegalMoves: boolean;
  onToggleDark: () => void;
  onToggleSound: () => void;
  onToggleCoords: () => void;
  onToggleHints: () => void;
  onOpenShare: () => void;
  onLogout: () => void;
}> = ({
  darkMode,
  soundEnabled,
  showCoordinates,
  showLegalMoves,
  onToggleDark,
  onToggleSound,
  onToggleCoords,
  onToggleHints,
  onOpenShare,
  onLogout,
}) => {
  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold">Settings</h1>
        <p className="text-sm text-[#52555E] dark:text-[#A0A4B0]">
          Customize appearance, board aids, audio, and sharing.
        </p>
      </div>

      <div className="rounded-3xl bg-white dark:bg-[#17191E] border border-black/10 dark:border-white/10 divide-y divide-black/5 dark:divide-white/5">
        <button
          type="button"
          onClick={onToggleDark}
          className="w-full p-5 flex items-center justify-between text-left"
        >
          <div className="flex items-center gap-3">
            {darkMode ? <Moon className="w-5 h-5 text-[#C89B3C]" /> : <Sun className="w-5 h-5 text-[#C89B3C]" />}
            <div>
              <div className="text-sm font-semibold">Appearance Theme</div>
              <div className="text-xs text-[#52555E] dark:text-[#A0A4B0]">
                {darkMode ? 'Dark Obsidian Mode' : 'Light Alabaster Mode'}
              </div>
            </div>
          </div>
          <span className="text-xs font-semibold text-[#C89B3C]">Switch</span>
        </button>

        <button
          type="button"
          onClick={onToggleSound}
          className="w-full p-5 flex items-center justify-between text-left"
        >
          <div className="flex items-center gap-3">
            <Volume2 className="w-5 h-5 text-[#C89B3C]" />
            <div>
              <div className="text-sm font-semibold">Chess Audio Effects</div>
              <div className="text-xs text-[#52555E] dark:text-[#A0A4B0]">
                Move, capture, check, and victory chimes
              </div>
            </div>
          </div>
          <span className="text-xs font-semibold text-[#C89B3C]">{soundEnabled ? 'On' : 'Off'}</span>
        </button>

        <button
          type="button"
          onClick={onToggleCoords}
          className="w-full p-5 flex items-center justify-between text-left"
        >
          <div>
            <div className="text-sm font-semibold">Board Coordinates (A–H, 1–8)</div>
            <div className="text-xs text-[#52555E] dark:text-[#A0A4B0]">Display rank and file labels on squares</div>
          </div>
          <span className="text-xs font-semibold text-[#C89B3C]">{showCoordinates ? 'Shown' : 'Hidden'}</span>
        </button>

        <button
          type="button"
          onClick={onToggleHints}
          className="w-full p-5 flex items-center justify-between text-left"
        >
          <div>
            <div className="text-sm font-semibold">Legal Move Indicators</div>
            <div className="text-xs text-[#52555E] dark:text-[#A0A4B0]">Highlight valid destination squares</div>
          </div>
          <span className="text-xs font-semibold text-[#C89B3C]">{showLegalMoves ? 'Shown' : 'Hidden'}</span>
        </button>
      </div>

      <div className="p-5 rounded-3xl bg-white dark:bg-[#17191E] border border-black/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-sm font-semibold">Share Chess King with Friends</div>
          <div className="text-xs text-[#52555E] dark:text-[#A0A4B0]">
            Send an app invitation link via WhatsApp, Telegram, or SMS.
          </div>
        </div>
        <button
          type="button"
          onClick={onOpenShare}
          className="min-h-[44px] px-4 rounded-xl bg-[#C89B3C] text-[#111214] text-xs font-bold flex items-center gap-1.5"
        >
          <Share2 className="w-4 h-4" />
          Share App
        </button>
      </div>

      <button
        type="button"
        onClick={onLogout}
        className="w-full min-h-[48px] rounded-xl bg-red-500/10 hover:bg-red-500/15 text-red-600 dark:text-red-400 font-semibold text-sm flex items-center justify-center gap-2"
      >
        <LogOut className="w-4 h-4" />
        Sign Out
      </button>
    </div>
  );
};
