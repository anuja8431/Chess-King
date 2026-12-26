import React, { useState } from 'react';
import { Check, Coins, Eye, Flame, Gift, Lock, Palette, Share2, Sparkles } from 'lucide-react';
import {
  BOARD_THEMES,
  DAILY_REWARD_AMOUNTS,
  PIECE_STYLES,
} from '../shared/catalog';
import { apiRequest } from '../services/api';
import type { UserProfile } from '../types/app';
import { ChessBoard } from './ChessBoard';
import { ChessPieceSvg } from './ChessPieceSvg';

const PREVIEW_FEN = 'r1bqkb1r/pppp1ppp/2n2n2/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4';

export const DailyRewardsScreen: React.FC<{
  user: UserProfile;
  onUserUpdated: (user: UserProfile) => void;
  onOpenShare: () => void;
}> = ({ user, onUserUpdated, onOpenShare }) => {
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleClaimDaily = async () => {
    setMessage('');
    setError('');
    setLoading(true);
    try {
      const res = await apiRequest<{ rewardCoins: number; nextStreak: number; user: UserProfile }>(
        '/api/rewards/daily',
        { method: 'POST' }
      );
      onUserUpdated(res.user);
      setMessage(`Claimed +${res.rewardCoins} coins! Current streak: ${res.nextStreak} day(s).`);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const handleClaimChallenge = async () => {
    setMessage('');
    setError('');
    setLoading(true);
    try {
      const res = await apiRequest<{ bonus: number; user: UserProfile }>('/api/rewards/challenge', {
        method: 'POST',
      });
      onUserUpdated(res.user);
      setMessage(`Daily challenge complete! Earned +${res.bonus} bonus coins.`);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const activeDayIndex = user.dailyChallenge.canClaimDailyReward
    ? user.streakDays % 7
    : Math.max(0, (user.streakDays - 1) % 7);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold">Daily Rewards &amp; Challenges</h1>
          <p className="text-sm text-[#52555E] dark:text-[#A0A4B0]">
            Log in every day and complete matches to grow your coin treasury.
          </p>
        </div>
        <div className="flex items-center gap-2 font-mono-num text-base font-bold text-[#C89B3C]">
          <Coins className="w-5 h-5" />
          {user.coins} coins
        </div>
      </div>

      {message && (
        <div className="p-3.5 rounded-xl bg-emerald-500/12 border border-emerald-500/30 text-sm font-medium text-emerald-700 dark:text-emerald-300">
          {message}
        </div>
      )}
      {error && (
        <div className="p-3.5 rounded-xl bg-red-500/12 border border-red-500/30 text-sm font-medium text-red-600 dark:text-red-400">
          {error}
        </div>
      )}

      {/* 7-Day Streak Grid */}
      <div className="p-6 rounded-3xl bg-white dark:bg-[#17191E] border border-black/10 dark:border-white/10 space-y-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Flame className="w-5 h-5 text-[#C89B3C]" />
            <h2 className="font-display text-lg font-bold">
              Login Streak: {user.streakDays} Day{user.streakDays === 1 ? '' : 's'}
            </h2>
          </div>
          <span className="text-xs text-[#52555E] dark:text-[#A0A4B0]">7-Day Cycle</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-7 gap-2.5">
          {DAILY_REWARD_AMOUNTS.map((amt, idx) => {
            const claimedThisCycle = !user.dailyChallenge.canClaimDailyReward && idx <= activeDayIndex && user.streakDays > 0;
            const isNext = user.dailyChallenge.canClaimDailyReward && idx === activeDayIndex;
            return (
              <div
                key={idx}
                className={`p-3 rounded-2xl border text-center space-y-1 ${
                  isNext
                    ? 'bg-[#111215] text-white border-[#C89B3C]'
                    : claimedThisCycle
                      ? 'bg-[#C89B3C]/15 border-[#C89B3C]/40'
                      : 'bg-[#F4F4F0] dark:bg-[#0D0E11] border-black/5 dark:border-white/5'
                }`}
              >
                <div className="text-[11px] font-semibold opacity-75">Day {idx + 1}</div>
                <div className="font-mono-num font-bold text-base text-[#C89B3C]">+{amt}</div>
                <div className="text-[10px] opacity-75">
                  {claimedThisCycle ? 'Claimed' : isNext ? 'Ready' : 'Coins'}
                </div>
              </div>
            );
          })}
        </div>

        <button
          type="button"
          disabled={!user.dailyChallenge.canClaimDailyReward || loading}
          onClick={handleClaimDaily}
          className="w-full min-h-[48px] rounded-xl bg-[#C89B3C] hover:bg-[#D7AA47] text-[#111214] font-bold text-sm disabled:opacity-45 flex items-center justify-center gap-2"
        >
          <Gift className="w-4 h-4" />
          {user.dailyChallenge.canClaimDailyReward
            ? `Claim Day ${activeDayIndex + 1} Reward (+${DAILY_REWARD_AMOUNTS[activeDayIndex]} Coins)`
            : 'Daily Reward Claimed Today'}
        </button>
      </div>

      {/* Daily Challenge & Friend Referral */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="p-6 rounded-3xl bg-white dark:bg-[#17191E] border border-black/10 dark:border-white/10 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold">Daily Match Challenge</h2>
            <Sparkles className="w-5 h-5 text-[#C89B3C]" />
          </div>
          <p className="text-sm text-[#52555E] dark:text-[#A0A4B0]">
            Play 3 complete chess matches today (AI, Local, or Online) to earn a +100 coin bonus.
          </p>
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs font-mono-num">
              <span>Progress</span>
              <span>{Math.min(3, user.dailyChallenge.completedMatches)} / 3</span>
            </div>
            <div className="h-2.5 rounded-full bg-[#EFEFEA] dark:bg-[#0D0E11] overflow-hidden">
              <div
                className="h-full bg-[#C89B3C] transition-all"
                style={{ width: `${Math.min(100, (user.dailyChallenge.completedMatches / 3) * 100)}%` }}
              />
            </div>
          </div>
          <button
            type="button"
            disabled={user.dailyChallenge.completedMatches < 3 || user.dailyChallenge.claimed || loading}
            onClick={handleClaimChallenge}
            className="w-full min-h-[44px] rounded-xl bg-[#111215] dark:bg-[#C89B3C] text-white dark:text-[#111214] font-semibold text-sm disabled:opacity-40"
          >
            {user.dailyChallenge.claimed ? 'Bonus Claimed' : 'Claim +100 Bonus Coins'}
          </button>
        </div>

        <div className="p-6 rounded-3xl bg-white dark:bg-[#17191E] border border-black/10 dark:border-white/10 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold">Invite Friends Bonus</h2>
            <Share2 className="w-5 h-5 text-[#C89B3C]" />
          </div>
          <p className="text-sm text-[#52555E] dark:text-[#A0A4B0]">
            Share your invite code <strong className="font-mono-num text-[#111214] dark:text-white">{user.referralCode}</strong>. You earn +100 coins and your friend gets +50 bonus coins on registration.
          </p>
          <button
            type="button"
            onClick={onOpenShare}
            className="w-full min-h-[44px] rounded-xl bg-[#C89B3C]/15 hover:bg-[#C89B3C]/25 text-[#8A6316] dark:text-[#E5B84B] font-semibold text-sm flex items-center justify-center gap-2"
          >
            <Share2 className="w-4 h-4" />
            Share App Invite Link
          </button>
        </div>
      </div>
    </div>
  );
};

export const StoreAndCustomizationScreen: React.FC<{
  initialTab?: 'boards' | 'pieces';
  user: UserProfile;
  onUserUpdated: (user: UserProfile) => void;
}> = ({ initialTab = 'boards', user, onUserUpdated }) => {
  const [tab, setTab] = useState<'boards' | 'pieces'>(initialTab);
  const [previewBoardId, setPreviewBoardId] = useState(user.activeBoardTheme);
  const [previewPieceId, setPreviewPieceId] = useState(user.activePieceStyle);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const handlePurchase = async (itemType: 'board' | 'piece', itemId: string) => {
    setFeedback('');
    setError('');
    setBusyId(itemId);
    try {
      const res = await apiRequest<{ user: UserProfile }>('/api/store/purchase', {
        method: 'POST',
        body: JSON.stringify({ itemType, itemId }),
      });
      onUserUpdated(res.user);
      setFeedback('Unlocked and equipped!');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusyId(null);
    }
  };

  const handleEquip = async (itemType: 'board' | 'piece', itemId: string) => {
    setFeedback('');
    setError('');
    setBusyId(itemId);
    try {
      const res = await apiRequest<{ user: UserProfile }>('/api/store/equip', {
        method: 'POST',
        body: JSON.stringify({ itemType, itemId }),
      });
      onUserUpdated(res.user);
      if (itemType === 'board') setPreviewBoardId(itemId);
      else setPreviewPieceId(itemId);
      setFeedback('Board style updated.');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold">Chessboard Store &amp; Customization</h1>
          <p className="text-sm text-[#52555E] dark:text-[#A0A4B0]">
            Preview handcrafted boards and piece sets, unlock with coins, and equip anytime.
          </p>
        </div>
        <div className="flex items-center gap-2 font-mono-num text-base font-bold text-[#C89B3C]">
          <Coins className="w-5 h-5" />
          {user.coins} coins
        </div>
      </div>

      {feedback && (
        <div className="p-3 rounded-xl bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 text-xs font-medium">
          {feedback}
        </div>
      )}
      {error && (
        <div className="p-3 rounded-xl bg-red-500/12 text-red-600 dark:text-red-400 text-xs font-medium">
          {error}
        </div>
      )}

      {/* Live Preview Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 p-5 rounded-3xl bg-white dark:bg-[#17191E] border border-black/10 dark:border-white/10 space-y-3 lg:sticky lg:top-6">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#C89B3C] flex items-center gap-1.5">
              <Palette className="w-4 h-4" />
              Live Preview
            </span>
            <span className="text-xs text-[#52555E] dark:text-[#A0A4B0]">
              {BOARD_THEMES.find((b) => b.id === previewBoardId)?.name} ·{' '}
              {PIECE_STYLES.find((p) => p.id === previewPieceId)?.name}
            </span>
          </div>
          <ChessBoard
            fen={PREVIEW_FEN}
            boardThemeId={previewBoardId}
            pieceStyleId={previewPieceId}
            interactive={false}
          />
        </div>

        <div className="lg:col-span-7 space-y-4">
          <div className="grid grid-cols-2 gap-1 p-1 bg-[#EFEFEA] dark:bg-[#17191E] rounded-xl">
            <button
              type="button"
              onClick={() => setTab('boards')}
              className={`min-h-[44px] rounded-lg text-sm font-semibold ${
                tab === 'boards'
                  ? 'bg-white dark:bg-[#23262F] text-[#111214] dark:text-white shadow-xs'
                  : 'text-[#52555E] dark:text-[#A0A4B0]'
              }`}
            >
              Chessboard Themes ({BOARD_THEMES.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('pieces')}
              className={`min-h-[44px] rounded-lg text-sm font-semibold ${
                tab === 'pieces'
                  ? 'bg-white dark:bg-[#23262F] text-[#111214] dark:text-white shadow-xs'
                  : 'text-[#52555E] dark:text-[#A0A4B0]'
              }`}
            >
              Piece Styles ({PIECE_STYLES.length})
            </button>
          </div>

          {tab === 'boards' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {BOARD_THEMES.map((theme) => {
                const owned = user.ownedBoards.includes(theme.id);
                const equipped = user.activeBoardTheme === theme.id;
                const previewing = previewBoardId === theme.id;

                return (
                  <div
                    key={theme.id}
                    className={`p-4 rounded-2xl bg-white dark:bg-[#17191E] border transition-colors space-y-3 ${
                      previewing ? 'border-[#C89B3C]' : 'border-black/10 dark:border-white/10'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-xl overflow-hidden grid grid-cols-2 grid-rows-2 border border-black/15 shrink-0">
                        <div style={{ backgroundColor: theme.lightSquare }} />
                        <div style={{ backgroundColor: theme.darkSquare }} />
                        <div style={{ backgroundColor: theme.darkSquare }} />
                        <div style={{ backgroundColor: theme.lightSquare }} />
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-semibold text-sm truncate">{theme.name}</h3>
                        <p className="text-xs text-[#52555E] dark:text-[#A0A4B0]">
                          {owned ? (equipped ? 'Equipped' : 'Owned') : `${theme.price} coins`}
                        </p>
                      </div>
                    </div>

                    <p className="text-xs text-[#52555E] dark:text-[#A0A4B0] line-clamp-2">
                      {theme.description}
                    </p>

                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setPreviewBoardId(theme.id)}
                        className="min-h-[40px] px-3 rounded-xl bg-[#F4F4F0] dark:bg-[#0D0E11] text-xs font-semibold flex items-center gap-1"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        Preview
                      </button>

                      {owned ? (
                        <button
                          type="button"
                          disabled={equipped || busyId === theme.id}
                          onClick={() => handleEquip('board', theme.id)}
                          className="flex-1 min-h-[40px] rounded-xl bg-[#111215] dark:bg-white/10 text-white text-xs font-semibold disabled:opacity-45 flex items-center justify-center gap-1"
                        >
                          {equipped && <Check className="w-3.5 h-3.5 text-[#E5B84B]" />}
                          {equipped ? 'Active' : 'Equip'}
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={user.coins < theme.price || busyId === theme.id}
                          onClick={() => handlePurchase('board', theme.id)}
                          className="flex-1 min-h-[40px] rounded-xl bg-[#C89B3C] text-[#111214] text-xs font-bold disabled:opacity-40 flex items-center justify-center gap-1"
                        >
                          <Lock className="w-3.5 h-3.5" />
                          Unlock ({theme.price})
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {PIECE_STYLES.map((style) => {
                const owned = user.ownedPieces.includes(style.id);
                const equipped = user.activePieceStyle === style.id;
                const previewing = previewPieceId === style.id;

                return (
                  <div
                    key={style.id}
                    className={`p-4 rounded-2xl bg-white dark:bg-[#17191E] border transition-colors space-y-3 ${
                      previewing ? 'border-[#C89B3C]' : 'border-black/10 dark:border-white/10'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-xl bg-[#F4F4F0] dark:bg-[#0D0E11] p-1.5 flex items-center justify-center shrink-0">
                        <ChessPieceSvg type="n" color="w" styleId={style.id} />
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-semibold text-sm truncate">{style.name}</h3>
                        <p className="text-xs text-[#52555E] dark:text-[#A0A4B0]">
                          {owned ? (equipped ? 'Equipped' : 'Owned') : `${style.price} coins`}
                        </p>
                      </div>
                    </div>

                    <p className="text-xs text-[#52555E] dark:text-[#A0A4B0] line-clamp-2">
                      {style.description}
                    </p>

                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setPreviewPieceId(style.id)}
                        className="min-h-[40px] px-3 rounded-xl bg-[#F4F4F0] dark:bg-[#0D0E11] text-xs font-semibold flex items-center gap-1"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        Preview
                      </button>

                      {owned ? (
                        <button
                          type="button"
                          disabled={equipped || busyId === style.id}
                          onClick={() => handleEquip('piece', style.id)}
                          className="flex-1 min-h-[40px] rounded-xl bg-[#111215] dark:bg-white/10 text-white text-xs font-semibold disabled:opacity-45 flex items-center justify-center gap-1"
                        >
                          {equipped && <Check className="w-3.5 h-3.5 text-[#E5B84B]" />}
                          {equipped ? 'Active' : 'Equip'}
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={user.coins < style.price || busyId === style.id}
                          onClick={() => handlePurchase('piece', style.id)}
                          className="flex-1 min-h-[40px] rounded-xl bg-[#C89B3C] text-[#111214] text-xs font-bold disabled:opacity-40 flex items-center justify-center gap-1"
                        >
                          <Lock className="w-3.5 h-3.5" />
                          Unlock ({style.price})
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
