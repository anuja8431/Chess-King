import React, { useState } from 'react';
import {
  Bot,
  Cpu,
  Globe,
  History,
  Play,
  Shield,
  ShoppingBag,
  Trophy,
  Users,
} from 'lucide-react';
import { TIMER_PRESETS } from '../shared/catalog';
import type { AIDifficulty } from '../engine/chessAI';
import type { ScreenName } from '../types/app';

export const DashboardScreen: React.FC<{
  onNavigate: (screen: ScreenName) => void;
}> = ({ onNavigate }) => {
  const cards: Array<{
    title: string;
    subtitle: string;
    icon: React.ReactNode;
    screen: ScreenName;
  }> = [
    {
      title: 'Player vs AI',
      subtitle: 'Easy, Medium & Hard bots',
      icon: <Bot className="w-5 h-5" />,
      screen: 'ai_setup',
    },
    {
      title: 'Play with Friends',
      subtitle: 'Pass & play or private room',
      icon: <Users className="w-5 h-5" />,
      screen: 'game_local',
    },
    {
      title: 'Online Multiplayer',
      subtitle: 'Real-time rooms & chat',
      icon: <Globe className="w-5 h-5" />,
      screen: 'online_hub',
    },
    {
      title: 'Tournaments',
      subtitle: 'Knockout & Round-Robin',
      icon: <Trophy className="w-5 h-5" />,
      screen: 'tournaments',
    },
    {
      title: 'Chessboard Store',
      subtitle: 'Unlock themes & 3D pieces',
      icon: <ShoppingBag className="w-5 h-5" />,
      screen: 'store',
    },
    {
      title: 'Game History',
      subtitle: 'Replay & inspect PGN moves',
      icon: <History className="w-5 h-5" />,
      screen: 'history',
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold mb-4">Arena &amp; Club</h1>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3.5">
          {cards.map((card) => (
            <button
              key={card.title}
              type="button"
              onClick={() => onNavigate(card.screen)}
              className="group text-left p-4 sm:p-5 rounded-2xl bg-white dark:bg-[#17191E] border border-black/10 dark:border-white/10 hover:border-[#C89B3C]/60 transition-all active:scale-[0.98] flex flex-col justify-between min-h-[120px]"
            >
              <div className="w-10 h-10 rounded-xl bg-[#F2F2EE] dark:bg-[#23262F] text-[#111214] dark:text-[#E5B84B] flex items-center justify-center group-hover:bg-[#C89B3C] group-hover:text-[#111214] transition-colors mb-3">
                {card.icon}
              </div>
              <div>
                <h2 className="font-semibold text-sm sm:text-base text-[#111214] dark:text-[#F5F5F2]">
                  {card.title}
                </h2>
                <p className="text-xs text-[#52555E] dark:text-[#A0A4B0] mt-0.5 line-clamp-2">
                  {card.subtitle}
                </p>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

export interface AISetupConfig {
  difficulty: AIDifficulty;
  color: 'w' | 'b' | 'random';
  minutes: number;
  increment: number;
  allowUndo: boolean;
}

export const AIDifficultyScreen: React.FC<{
  onStart: (config: AISetupConfig) => void;
}> = ({ onStart }) => {
  const [difficulty, setDifficulty] = useState<AIDifficulty>('medium');
  const [color, setColor] = useState<'w' | 'b' | 'random'>('w');
  const [minutes, setMinutes] = useState(10);
  const [increment, setIncrement] = useState(0);
  const [customMode, setCustomMode] = useState(false);
  const [allowUndo, setAllowUndo] = useState(true);

  const difficulties: Array<{
    id: AIDifficulty;
    title: string;
    desc: string;
    reward: string;
  }> = [
    {
      id: 'easy',
      title: 'Easy',
      desc: 'Beginner-friendly opponent making simple, forgiving moves.',
      reward: '+18 coins on win',
    },
    {
      id: 'medium',
      title: 'Medium',
      desc: 'Balanced tactical engine with piece-square awareness.',
      reward: '+28 coins on win',
    },
    {
      id: 'hard',
      title: 'Hard',
      desc: 'Deep lookahead alpha-beta search punishing tactical blunders.',
      reward: '+40 coins on win',
    },
  ];

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold">Player vs AI Setup</h1>
        <p className="text-sm text-[#52555E] dark:text-[#A0A4B0]">
          Configure difficulty, piece color, and match clock.
        </p>
      </div>

      <div className="space-y-3">
        <label className="block text-sm font-semibold">AI Difficulty</label>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {difficulties.map((d) => (
            <button
              key={d.id}
              type="button"
              onClick={() => setDifficulty(d.id)}
              className={`text-left p-4 rounded-2xl border transition-all ${
                difficulty === d.id
                  ? 'bg-[#111215] text-white border-[#C89B3C]'
                  : 'bg-white dark:bg-[#17191E] border-black/10 dark:border-white/10'
              }`}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="font-semibold">{d.title}</span>
                <Cpu className={`w-4 h-4 ${difficulty === d.id ? 'text-[#E5B84B]' : 'opacity-50'}`} />
              </div>
              <p className={`text-xs mb-2 ${difficulty === d.id ? 'text-[#A0A4B0]' : 'text-[#52555E] dark:text-[#A0A4B0]'}`}>
                {d.desc}
              </p>
              <span className="text-[11px] font-medium text-[#C89B3C]">{d.reward}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2">
        <label className="block text-sm font-semibold">Play As</label>
        <div className="grid grid-cols-3 gap-2">
          {[
            { id: 'w' as const, label: 'White Pieces' },
            { id: 'random' as const, label: 'Random' },
            { id: 'b' as const, label: 'Black Pieces' },
          ].map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setColor(c.id)}
              className={`min-h-[44px] rounded-xl text-sm font-semibold border transition-colors ${
                color === c.id
                  ? 'bg-[#C89B3C] text-[#111214] border-[#C89B3C]'
                  : 'bg-white dark:bg-[#17191E] border-black/10 dark:border-white/10'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <label className="text-sm font-semibold">Game Timer</label>
          <button
            type="button"
            onClick={() => setCustomMode(!customMode)}
            className="text-xs font-semibold text-[#C89B3C] hover:underline"
          >
            {customMode ? 'Use Presets' : 'Custom Timer'}
          </button>
        </div>

        {!customMode ? (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {TIMER_PRESETS.map((t) => {
              const selected = minutes === t.minutes && increment === t.increment;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setMinutes(t.minutes);
                    setIncrement(t.increment);
                  }}
                  className={`min-h-[48px] px-3 py-2 rounded-xl border text-left transition-colors ${
                    selected
                      ? 'bg-[#111215] text-white border-[#C89B3C]'
                      : 'bg-white dark:bg-[#17191E] border-black/10 dark:border-white/10'
                  }`}
                >
                  <div className="text-sm font-mono-num font-bold">{t.label}</div>
                  <div className={`text-[11px] ${selected ? 'text-[#E5B84B]' : 'text-[#52555E] dark:text-[#A0A4B0]'}`}>
                    {t.category}
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 p-4 rounded-2xl bg-white dark:bg-[#17191E] border border-black/10 dark:border-white/10">
            <div>
              <label className="block text-xs font-semibold mb-1">Minutes per side</label>
              <input
                type="number"
                min={1}
                max={90}
                value={minutes}
                onChange={(e) => setMinutes(Math.max(1, Math.min(90, Number(e.target.value) || 1)))}
                className="w-full min-h-[44px] px-3 rounded-xl bg-[#F4F4F0] dark:bg-[#0D0E11] border border-black/10 dark:border-white/10 text-sm font-mono-num"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Increment (seconds)</label>
              <input
                type="number"
                min={0}
                max={60}
                value={increment}
                onChange={(e) => setIncrement(Math.max(0, Math.min(60, Number(e.target.value) || 0)))}
                className="w-full min-h-[44px] px-3 rounded-xl bg-[#F4F4F0] dark:bg-[#0D0E11] border border-black/10 dark:border-white/10 text-sm font-mono-num"
              />
            </div>
          </div>
        )}
      </div>

      <label className="flex items-center justify-between p-4 rounded-2xl bg-white dark:bg-[#17191E] border border-black/10 dark:border-white/10 cursor-pointer">
        <div className="flex items-center gap-3">
          <Shield className="w-5 h-5 text-[#C89B3C]" />
          <div>
            <div className="text-sm font-semibold">Allow Move Undo</div>
            <div className="text-xs text-[#52555E] dark:text-[#A0A4B0]">Take back your last move during practice</div>
          </div>
        </div>
        <input
          type="checkbox"
          checked={allowUndo}
          onChange={(e) => setAllowUndo(e.target.checked)}
          className="w-5 h-5 accent-[#C89B3C]"
        />
      </label>

      <button
        type="button"
        onClick={() => onStart({ difficulty, color, minutes, increment, allowUndo })}
        className="w-full min-h-[50px] rounded-xl bg-[#C89B3C] hover:bg-[#D7AA47] text-[#111214] font-bold text-sm flex items-center justify-center gap-2"
      >
        <Play className="w-4 h-4 fill-current" />
        Start AI Match
      </button>
    </div>
  );
};
