import React, { useCallback, useEffect, useState } from 'react';
import {
  Bell,
  Coins,
  Crown,
  Gift,
  History,
  Home,
  Palette,
  Settings,
  ShoppingBag,
  Trophy,
  User,
} from 'lucide-react';
import { apiRequest, buildWsUrl, setAuthToken } from './services/api';
import type { NotificationItem, ScreenName, UserProfile } from './types/app';
import { AuthScreen, SplashScreen } from './components/AuthScreen';
import {
  AIDifficultyScreen,
  DashboardScreen,
  type AISetupConfig,
} from './components/DashboardAndModes';
import { OfflineChessGame } from './components/LocalAndAIGame';
import {
  CreateRoomScreen,
  JoinRoomScreen,
  OnlineChessRoomScreen,
  OnlineHubScreen,
} from './components/OnlineMultiplayer';
import {
  CreateTournamentScreen,
  TournamentBracketScreen,
  TournamentDashboardScreen,
} from './components/TournamentViews';
import {
  DailyRewardsScreen,
  StoreAndCustomizationScreen,
} from './components/StoreAndRewards';
import {
  LeaderboardScreen,
  MatchHistoryScreen,
  ProfileScreen,
  SettingsScreen,
} from './components/ProfileSocialAndHistory';
import { PlayerAvatar, ShareModal } from './components/PlayerAvatar';

export default function App() {
  const [screen, setScreen] = useState<ScreenName>('splash');
  const [user, setUser] = useState<UserProfile | null>(null);
  const [checkingSession, setCheckingSession] = useState(true);

  const [darkMode, setDarkMode] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [showCoordinates, setShowCoordinates] = useState(true);
  const [showLegalMoves, setShowLegalMoves] = useState(true);

  const [aiConfig, setAiConfig] = useState<AISetupConfig>({
    difficulty: 'medium',
    color: 'w',
    minutes: 10,
    increment: 0,
    allowUndo: true,
  });

  const [activeRoomCode, setActiveRoomCode] = useState('');
  const [pendingJoinRoomCode, setPendingJoinRoomCode] = useState('');
  const [activeTournamentCode, setActiveTournamentCode] = useState('');
  const [pendingReferral, setPendingReferral] = useState('');

  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [notifOpen, setNotifOpen] = useState(false);
  const [shareAppOpen, setShareAppOpen] = useState(false);

  // Sync dark mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) root.classList.add('dark');
    else root.classList.remove('dark');
  }, [darkMode]);

  // Parse invite deep links (?room=, ?tournament=, ?ref=)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const roomParam = params.get('room');
    const tournParam = params.get('tournament');
    const refParam = params.get('ref');
    if (roomParam) setPendingJoinRoomCode(roomParam.toUpperCase());
    if (tournParam) setActiveTournamentCode(tournParam.toUpperCase());
    if (refParam) setPendingReferral(refParam.toUpperCase());
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const res = await apiRequest<{ token: string | null; user: UserProfile }>('/api/auth/me');
      if (res.token) setAuthToken(res.token);
      setUser(res.user);
      return res.user;
    } catch {
      return null;
    }
  }, []);

  const loadNotifications = useCallback(async () => {
    try {
      const res = await apiRequest<{ notifications: NotificationItem[] }>('/api/notifications');
      setNotifications(res.notifications);
    } catch {
      // Ignore
    }
  }, []);

  // Check existing cookie session on boot
  useEffect(() => {
    refreshUser()
      .then((u) => {
        if (u) {
          if (pendingJoinRoomCode) setScreen('join_room');
          else if (activeTournamentCode) setScreen('tournament_detail');
          else setScreen('dashboard');
          loadNotifications();
        }
      })
      .finally(() => setCheckingSession(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Background WebSocket listener for live notifications
  useEffect(() => {
    if (!user) return;
    const ws = new WebSocket(buildWsUrl());
    ws.onmessage = (evt) => {
      try {
        const data = JSON.parse(evt.data);
        if (data.type === 'notification:new' && data.notification) {
          setNotifications((prev) => [data.notification, ...prev]);
        }
      } catch {
        // Ignore
      }
    };
    return () => ws.close();
  }, [user]);

  const handleAuthenticated = (authedUser: UserProfile) => {
    setUser(authedUser);
    loadNotifications();
    if (pendingJoinRoomCode) {
      setScreen('join_room');
    } else if (activeTournamentCode) {
      setScreen('tournament_detail');
    } else {
      setScreen('dashboard');
    }
  };

  const handleLogout = async () => {
    await apiRequest('/api/auth/logout', { method: 'POST' }).catch(() => {});
    setAuthToken(null);
    setUser(null);
    setNotifications([]);
    setScreen('auth');
  };

  const handleOpenNotification = async (n: NotificationItem) => {
    setNotifOpen(false);
    await apiRequest('/api/notifications/read', { method: 'POST' }).catch(() => {});
    setNotifications((prev) => prev.map((x) => ({ ...x, read: true })));
    if (n.linkRoute) {
      if (n.linkRoute.startsWith('/room/')) {
        const code = n.linkRoute.replace('/room/', '');
        setPendingJoinRoomCode(code);
        setScreen('join_room');
      } else if (n.linkRoute.startsWith('/tournament/')) {
        const code = n.linkRoute.replace('/tournament/', '');
        setActiveTournamentCode(code);
        setScreen('tournament_detail');
      } else if (n.linkRoute === '/profile') {
        setScreen('profile');
      }
    }
  };

  if (screen === 'splash') {
    return (
      <SplashScreen
        onEnter={() => {
          if (checkingSession) return;
          if (user) setScreen('dashboard');
          else setScreen('auth');
        }}
      />
    );
  }

  if (!user || screen === 'auth') {
    return (
      <AuthScreen
        initialReferral={pendingReferral}
        onAuthenticated={handleAuthenticated}
      />
    );
  }

  const unreadCount = notifications.filter((n) => !n.read).length;

  const navItems: Array<{ id: ScreenName; label: string; icon: React.ReactNode }> = [
    { id: 'dashboard', label: 'Home', icon: <Home className="w-5 h-5" /> },
    { id: 'tournaments', label: 'Tournaments', icon: <Trophy className="w-5 h-5" /> },
    { id: 'store', label: 'Store', icon: <ShoppingBag className="w-5 h-5" /> },
    { id: 'profile', label: 'Profile', icon: <User className="w-5 h-5" /> },
  ];

  const desktopExtras: Array<{ id: ScreenName; label: string; icon: React.ReactNode }> = [
    { id: 'daily_rewards', label: 'Daily Rewards', icon: <Gift className="w-5 h-5" /> },
    { id: 'customization', label: 'Customize Board', icon: <Palette className="w-5 h-5" /> },
    { id: 'leaderboard', label: 'Leaderboard', icon: <Crown className="w-5 h-5" /> },
    { id: 'history', label: 'Match History', icon: <History className="w-5 h-5" /> },
    { id: 'settings', label: 'Settings', icon: <Settings className="w-5 h-5" /> },
  ];

  const appShareUrl = `${window.location.origin}/?ref=${user.referralCode}`;

  return (
    <div className="min-h-screen bg-[#F7F7F5] dark:bg-[#0D0E11] text-[#111214] dark:text-[#F5F5F2] flex flex-col lg:flex-row">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-white dark:bg-[#14161B] border-r border-black/10 dark:border-white/10 p-5 justify-between z-30">
        <div className="space-y-6">
          <button
            type="button"
            onClick={() => setScreen('dashboard')}
            className="flex items-center gap-3 text-left"
          >
            <img
              src="/assets/aistudio/image_b62a9a7c.png"
              alt="Chess King"
              referrerPolicy="no-referrer"
              className="w-10 h-10 rounded-xl border border-[#C89B3C]"
            />
            <span className="font-display text-lg font-bold whitespace-nowrap">Chess King</span>
          </button>

          <nav className="space-y-1">
            {[...navItems, ...desktopExtras].map((item) => {
              const active = screen === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setScreen(item.id)}
                  className={`w-full min-h-[44px] px-3.5 rounded-xl flex items-center gap-3 text-sm font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#111215] dark:bg-[#C89B3C] text-white dark:text-[#111214] font-semibold'
                      : 'text-[#52555E] dark:text-[#A0A4B0] hover:bg-black/5 dark:hover:bg-white/5'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <button
          type="button"
          onClick={() => setScreen('profile')}
          className="flex items-center gap-3 p-2.5 rounded-2xl bg-[#F4F4F0] dark:bg-[#0D0E11] hover:opacity-90 text-left"
        >
          <PlayerAvatar avatarId={user.avatarId} size="sm" />
          <div className="min-w-0 flex-1">
            <div className="text-xs font-semibold truncate">{user.username}</div>
            <div className="text-[11px] font-mono-num text-[#C89B3C]">{user.coins} coins</div>
          </div>
        </button>
      </aside>

      {/* Main Content Wrapper */}
      <div className="flex-1 lg:pl-64 flex flex-col min-h-screen">
        {/* Compact Top Bar (<= 56px) */}
        <header className="sticky top-0 z-30 h-14 px-4 sm:px-6 bg-white/90 dark:bg-[#14161B]/90 backdrop-blur-md border-b border-black/10 dark:border-white/10 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => setScreen('dashboard')}
            className="flex items-center gap-2.5 lg:hidden whitespace-nowrap shrink-0"
          >
            <img
              src="/assets/aistudio/image_b62a9a7c.png"
              alt="Chess King"
              referrerPolicy="no-referrer"
              className="w-8 h-8 rounded-lg border border-[#C89B3C]"
            />
            <span className="font-display text-base font-bold">Chess King</span>
          </button>

          <div className="hidden lg:block text-xs font-medium text-[#52555E] dark:text-[#A0A4B0]">
            Level {user.level} · {user.points} pts
          </div>

          <div className="flex items-center gap-2 shrink-0 relative">
            <button
              type="button"
              onClick={() => setScreen('daily_rewards')}
              className="relative min-h-[40px] px-3 rounded-xl bg-[#EFEFEA] dark:bg-[#21242B] text-[#111214] dark:text-[#F5F5F2] hover:opacity-90 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors"
              aria-label={user.dailyChallenge.canClaimDailyReward ? 'Daily Reward ready to claim' : 'Daily Rewards'}
            >
              <Gift className="w-4 h-4 text-[#C89B3C]" />
              <span className="hidden sm:inline">Daily Reward</span>
              {user.dailyChallenge.canClaimDailyReward && (
                <span className="relative flex h-2.5 w-2.5 ml-0.5" aria-hidden="true">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-85" />
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.95)]" />
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setScreen('store')}
              className="min-h-[40px] px-3 rounded-xl bg-[#EFEFEA] dark:bg-[#21242B] text-xs font-mono-num font-bold text-[#C89B3C] flex items-center gap-1.5 whitespace-nowrap"
              aria-label="Coin balance and store"
            >
              <Coins className="w-4 h-4" />
              {user.coins}
            </button>

            <button
              type="button"
              onClick={() => {
                setNotifOpen(!notifOpen);
                if (!notifOpen && unreadCount > 0) {
                  apiRequest('/api/notifications/read', { method: 'POST' }).catch(() => {});
                  setNotifications((prev) => prev.map((x) => ({ ...x, read: true })));
                }
              }}
              className="min-h-[44px] min-w-[44px] rounded-xl hover:bg-black/5 dark:hover:bg-white/5 flex items-center justify-center relative"
              aria-label="Notifications"
            >
              <Bell className="w-5 h-5" />
              {unreadCount > 0 && (
                <span className="absolute top-1.5 right-1.5 min-w-[16px] h-4 px-1 rounded-full bg-[#C89B3C] text-[#111214] text-[10px] font-mono-num font-bold flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </button>

            {notifOpen && (
              <div className="absolute right-0 top-12 w-80 max-w-[90vw] bg-white dark:bg-[#17191E] border border-black/10 dark:border-white/10 rounded-2xl shadow-2xl p-4 z-50 space-y-2">
                <div className="flex items-center justify-between pb-2 border-b border-black/5 dark:border-white/5">
                  <span className="text-xs font-bold">Notifications</span>
                  <button
                    type="button"
                    onClick={() => setNotifOpen(false)}
                    className="text-xs text-[#52555E] dark:text-[#A0A4B0]"
                  >
                    Close
                  </button>
                </div>
                {notifications.length === 0 ? (
                  <p className="text-xs text-[#52555E] dark:text-[#A0A4B0] py-3">
                    No notifications yet.
                  </p>
                ) : (
                  <div className="max-h-72 overflow-y-auto divide-y divide-black/5 dark:divide-white/5">
                    {notifications.slice(0, 12).map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => handleOpenNotification(n)}
                        className="w-full text-left py-2.5 hover:opacity-80"
                      >
                        <div className="text-xs font-semibold">{n.title}</div>
                        <div className="text-[11px] text-[#52555E] dark:text-[#A0A4B0]">{n.body}</div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-6 pb-24 lg:pb-10">
          {screen === 'dashboard' && <DashboardScreen onNavigate={setScreen} />}

          {screen === 'ai_setup' && (
            <AIDifficultyScreen
              onStart={(cfg) => {
                setAiConfig(cfg);
                setScreen('game_ai');
              }}
            />
          )}

          {screen === 'game_ai' && (
            <OfflineChessGame
              mode="ai"
              aiConfig={aiConfig}
              user={user}
              soundEnabled={soundEnabled}
              showCoordinates={showCoordinates}
              showLegalMoves={showLegalMoves}
              onToggleSound={() => setSoundEnabled(!soundEnabled)}
              onUserUpdated={setUser}
              onExit={() => setScreen('dashboard')}
            />
          )}

          {screen === 'game_local' && (
            <OfflineChessGame
              mode="local"
              user={user}
              soundEnabled={soundEnabled}
              showCoordinates={showCoordinates}
              showLegalMoves={showLegalMoves}
              onToggleSound={() => setSoundEnabled(!soundEnabled)}
              onUserUpdated={setUser}
              onExit={() => setScreen('dashboard')}
            />
          )}

          {screen === 'online_hub' && (
            <OnlineHubScreen
              onCreateRoom={() => setScreen('create_room')}
              onJoinRoom={(code) => {
                setPendingJoinRoomCode(code || '');
                setScreen('join_room');
              }}
            />
          )}

          {screen === 'create_room' && (
            <CreateRoomScreen
              onBack={() => setScreen('online_hub')}
              onCreated={(code) => {
                setActiveRoomCode(code);
                setScreen('game_online');
              }}
            />
          )}

          {screen === 'join_room' && (
            <JoinRoomScreen
              initialCode={pendingJoinRoomCode}
              onBack={() => setScreen('online_hub')}
              onJoined={(code) => {
                setPendingJoinRoomCode('');
                setActiveRoomCode(code);
                setScreen('game_online');
              }}
            />
          )}

          {screen === 'game_online' && activeRoomCode && (
            <OnlineChessRoomScreen
              roomCode={activeRoomCode}
              user={user}
              soundEnabled={soundEnabled}
              showCoordinates={showCoordinates}
              showLegalMoves={showLegalMoves}
              onRefreshUser={refreshUser}
              onExit={() => setScreen('online_hub')}
            />
          )}

          {screen === 'tournaments' && (
            <TournamentDashboardScreen
              onCreateTournament={() => setScreen('create_tournament')}
              onOpenTournament={(code) => {
                setActiveTournamentCode(code);
                setScreen('tournament_detail');
              }}
            />
          )}

          {screen === 'create_tournament' && (
            <CreateTournamentScreen
              onBack={() => setScreen('tournaments')}
              onCreated={(code) => {
                setActiveTournamentCode(code);
                setScreen('tournament_detail');
              }}
            />
          )}

          {screen === 'tournament_detail' && activeTournamentCode && (
            <TournamentBracketScreen
              code={activeTournamentCode}
              user={user}
              onRefreshUser={refreshUser}
              onEnterRoom={(roomCode) => {
                setActiveRoomCode(roomCode);
                setScreen('game_online');
              }}
              onBack={() => setScreen('tournaments')}
            />
          )}

          {screen === 'daily_rewards' && (
            <DailyRewardsScreen
              user={user}
              onUserUpdated={setUser}
              onOpenShare={() => setShareAppOpen(true)}
            />
          )}

          {(screen === 'store' || screen === 'customization') && (
            <StoreAndCustomizationScreen
              initialTab={screen === 'customization' ? 'pieces' : 'boards'}
              user={user}
              onUserUpdated={setUser}
            />
          )}

          {screen === 'profile' && (
            <ProfileScreen
              user={user}
              onUserUpdated={setUser}
              onOpenShare={() => setShareAppOpen(true)}
              onCustomizeBoard={() => setScreen('customization')}
              onOpenLeaderboard={() => setScreen('leaderboard')}
              onOpenSettings={() => setScreen('settings')}
            />
          )}

          {screen === 'leaderboard' && <LeaderboardScreen currentUserId={user.id} />}

          {screen === 'history' && <MatchHistoryScreen user={user} />}

          {screen === 'settings' && (
            <SettingsScreen
              darkMode={darkMode}
              soundEnabled={soundEnabled}
              showCoordinates={showCoordinates}
              showLegalMoves={showLegalMoves}
              onToggleDark={() => setDarkMode(!darkMode)}
              onToggleSound={() => setSoundEnabled(!soundEnabled)}
              onToggleCoords={() => setShowCoordinates(!showCoordinates)}
              onToggleHints={() => setShowLegalMoves(!showLegalMoves)}
              onOpenShare={() => setShareAppOpen(true)}
              onLogout={handleLogout}
            />
          )}
        </main>
      </div>

      {/* Mobile Fixed Bottom Tab Bar (56px height + top bar 56px = 112px, keeping sticky cap compact) */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-14 bg-white/95 dark:bg-[#14161B]/95 backdrop-blur-md border-t border-black/10 dark:border-white/10 grid grid-cols-4 items-center">
        {navItems.map((item) => {
          const active = screen === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setScreen(item.id)}
              className={`h-full flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
                active ? 'text-[#C89B3C] font-semibold' : 'text-[#52555E] dark:text-[#A0A4B0]'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      <ShareModal
        open={shareAppOpen}
        onClose={() => setShareAppOpen(false)}
        title="Share Chess King"
        shareText={`Play Chess King with me! Use my invite code ${user.referralCode} for +50 bonus coins:`}
        shareUrl={appShareUrl}
      />
    </div>
  );
}
