import React, { useState } from 'react';
import { ArrowRight, Crown, ShieldCheck, Sparkles } from 'lucide-react';
import { AVATARS } from '../shared/catalog';
import { apiRequest, setAuthToken } from '../services/api';
import type { UserProfile } from '../types/app';
import { PlayerAvatar } from './PlayerAvatar';

export const SplashScreen: React.FC<{ onEnter: () => void }> = ({ onEnter }) => {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-[#0D0E11] text-[#F5F5F2] px-6 py-12">
      <div className="max-w-md w-full text-center animate-splash">
        <div className="w-28 h-28 mx-auto rounded-3xl overflow-hidden border-2 border-[#C89B3C] shadow-2xl mb-6">
          <img
            src="/assets/aistudio/image_b62a9a7c.png"
            alt="Chess King emblem"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>
        <h1 className="font-display text-4xl font-bold tracking-tight text-white mb-2">
          Chess King
        </h1>
        <p className="text-sm text-[#A0A4B0] mb-8">
          Classic Strategy · Real-Time Multiplayer · Grand Tournaments
        </p>

        <div className="w-12 h-1 mx-auto rounded-full bg-gradient-to-r from-transparent via-[#C89B3C] to-transparent mb-8" />

        <button
          type="button"
          onClick={onEnter}
          className="w-full min-h-[48px] rounded-xl bg-[#C89B3C] hover:bg-[#D6A846] text-[#111214] font-semibold text-sm flex items-center justify-center gap-2 transition-transform active:scale-[0.98]"
        >
          Enter Chess Arena
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

export const AuthScreen: React.FC<{
  initialReferral?: string;
  onAuthenticated: (user: UserProfile) => void;
}> = ({ initialReferral = '', onAuthenticated }) => {
  const [tab, setTab] = useState<'login' | 'register'>('login');
  const [identifier, setIdentifier] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [avatarId, setAvatarId] = useState('king_gold');
  const [referralCode, setReferralCode] = useState(initialReferral);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await apiRequest<{ token: string; user: UserProfile }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ identifier, password }),
      });
      setAuthToken(data.token);
      onAuthenticated(data.user);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await apiRequest<{ token: string; user: UserProfile }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({ username, email, password, avatarId, referralCode }),
      });
      setAuthToken(data.token);
      onAuthenticated(data.user);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const handleGuest = async () => {
    setError('');
    setLoading(true);
    try {
      const data = await apiRequest<{ token: string; user: UserProfile }>('/api/auth/guest', {
        method: 'POST',
      });
      setAuthToken(data.token);
      onAuthenticated(data.user);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F7F5] dark:bg-[#0D0E11] flex items-center justify-center px-4 py-8">
      <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-2 bg-white dark:bg-[#17191E] border border-black/10 dark:border-white/10 rounded-3xl overflow-hidden shadow-xl">
        <div className="hidden lg:flex flex-col justify-between p-8 bg-[#111215] text-white relative">
          <div className="flex items-center gap-3">
            <img
              src="/assets/aistudio/image_b62a9a7c.png"
              alt="Chess King"
              referrerPolicy="no-referrer"
              className="w-11 h-11 rounded-xl border border-[#C89B3C]"
            />
            <span className="font-display text-xl font-bold">Chess King</span>
          </div>

          <div className="my-6 rounded-2xl overflow-hidden border border-white/10 bg-white">
            <img
              src="/assets/aistudio/image_3ca50fc2.png"
              alt="Classic black and white marble chessboard"
              referrerPolicy="no-referrer"
              className="w-full h-64 object-cover"
            />
          </div>

          <div className="space-y-3">
            <h2 className="font-display text-2xl font-bold text-balance">
              Master Every Move Across Every Mode
            </h2>
            <p className="text-sm text-[#A0A4B0]">
              Challenge adaptive AI opponents, host private rooms with friends, compete in Knockout and Round-Robin tournaments, and unlock handcrafted boards.
            </p>
            <div className="flex items-center gap-4 text-xs text-[#E5B84B] pt-1">
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4" />
                Server-Validated Games
              </span>
              <span className="flex items-center gap-1.5">
                <Crown className="w-4 h-4" />
                Live Tournaments
              </span>
            </div>
          </div>
        </div>

        <div className="p-6 sm:p-8 flex flex-col justify-center">
          <div className="flex items-center gap-3 mb-6 lg:hidden">
            <img
              src="/assets/aistudio/image_b62a9a7c.png"
              alt="Chess King"
              referrerPolicy="no-referrer"
              className="w-10 h-10 rounded-xl border border-[#C89B3C]"
            />
            <div>
              <h1 className="font-display text-xl font-bold">Chess King</h1>
              <p className="text-xs text-[#52555E] dark:text-[#A0A4B0]">Sign in to save progress &amp; play online</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1 p-1 bg-[#EFEFEA] dark:bg-[#0D0E11] rounded-xl mb-6">
            <button
              type="button"
              onClick={() => {
                setTab('login');
                setError('');
              }}
              className={`min-h-[44px] rounded-lg text-sm font-semibold transition-colors ${
                tab === 'login'
                  ? 'bg-white dark:bg-[#21242B] text-[#111214] dark:text-white shadow-xs'
                  : 'text-[#52555E] dark:text-[#A0A4B0]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('register');
                setError('');
              }}
              className={`min-h-[44px] rounded-lg text-sm font-semibold transition-colors ${
                tab === 'register'
                  ? 'bg-white dark:bg-[#21242B] text-[#111214] dark:text-white shadow-xs'
                  : 'text-[#52555E] dark:text-[#A0A4B0]'
              }`}
            >
              Create Account
            </button>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs font-medium text-red-600 dark:text-red-400">
              {error}
            </div>
          )}

          {tab === 'login' ? (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold mb-1.5">Username or Email</label>
                <input
                  type="text"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="Enter username or email"
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#F4F4F0] dark:bg-[#0D0E11] border border-black/10 dark:border-white/10 text-sm focus:outline-none focus:ring-2 focus:ring-[#C89B3C]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1.5">Password</label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#F4F4F0] dark:bg-[#0D0E11] border border-black/10 dark:border-white/10 text-sm focus:outline-none focus:ring-2 focus:ring-[#C89B3C]"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full min-h-[48px] rounded-xl bg-[#111214] dark:bg-[#C89B3C] text-white dark:text-[#111214] font-semibold text-sm hover:opacity-90 disabled:opacity-50 transition-opacity"
              >
                {loading ? 'Signing in...' : 'Sign In'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleRegister} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold mb-1">Username (max 12 characters)</label>
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={12}
                  value={username}
                  onChange={(e) => setUsername(e.target.value.slice(0, 12))}
                  placeholder="e.g. Magnus_K"
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#F4F4F0] dark:bg-[#0D0E11] border border-black/10 dark:border-white/10 text-sm focus:outline-none focus:ring-2 focus:ring-[#C89B3C]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="player@example.com"
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#F4F4F0] dark:bg-[#0D0E11] border border-black/10 dark:border-white/10 text-sm focus:outline-none focus:ring-2 focus:ring-[#C89B3C]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Password</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#F4F4F0] dark:bg-[#0D0E11] border border-black/10 dark:border-white/10 text-sm focus:outline-none focus:ring-2 focus:ring-[#C89B3C]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1.5">Choose Emblem</label>
                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                  {AVATARS.map((av) => (
                    <button
                      key={av.id}
                      type="button"
                      onClick={() => setAvatarId(av.id)}
                      className={`p-1 rounded-full border-2 transition-transform ${
                        avatarId === av.id ? 'border-[#C89B3C] scale-105' : 'border-transparent opacity-70'
                      }`}
                    >
                      <PlayerAvatar avatarId={av.id} size="sm" />
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Invite Code (Optional, +50 coins)</label>
                <input
                  type="text"
                  value={referralCode}
                  onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
                  placeholder="e.g. CM7K29P"
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#F4F4F0] dark:bg-[#0D0E11] border border-black/10 dark:border-white/10 text-sm font-mono-num focus:outline-none focus:ring-2 focus:ring-[#C89B3C]"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full min-h-[48px] rounded-xl bg-[#111214] dark:bg-[#C89B3C] text-white dark:text-[#111214] font-semibold text-sm hover:opacity-90 disabled:opacity-50"
              >
                {loading ? 'Creating Account...' : 'Create Account & Claim 250 Coins'}
              </button>
            </form>
          )}

          <div className="mt-5 pt-5 border-t border-black/10 dark:border-white/10">
            <button
              type="button"
              disabled={loading}
              onClick={handleGuest}
              className="w-full min-h-[44px] rounded-xl bg-[#C89B3C]/15 hover:bg-[#C89B3C]/25 text-[#8A6316] dark:text-[#E5B84B] text-sm font-semibold flex items-center justify-center gap-2"
            >
              <Sparkles className="w-4 h-4" />
              Instant Guest Play (300 Coins)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
