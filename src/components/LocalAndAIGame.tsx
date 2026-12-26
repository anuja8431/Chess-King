import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess, type PieceSymbol } from 'chess.js';
import {
  ArrowLeft,
  Flag,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Undo2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { selectAIMove, type AIDifficulty } from '../engine/chessAI';
import { TIMER_PRESETS } from '../shared/catalog';
import { apiRequest } from '../services/api';
import type { UserProfile } from '../types/app';
import { playChessSound } from '../utils/sound';
import { ChessBoard } from './ChessBoard';
import { CapturedPiecesRow, PlayerAvatar } from './PlayerAvatar';
import type { AISetupConfig } from './DashboardAndModes';

function formatClock(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

const PIECE_SCORE: Record<PieceSymbol, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 0,
};

function computeCaptured(chess: Chess) {
  const startCounts: Record<'w' | 'b', Record<'p' | 'n' | 'b' | 'r' | 'q', number>> = {
    w: { p: 8, n: 2, b: 2, r: 2, q: 1 },
    b: { p: 8, n: 2, b: 2, r: 2, q: 1 },
  };
  const board = chess.board();
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const sq = board[r][c];
      if (sq && sq.type !== 'k') {
        startCounts[sq.color][sq.type] = Math.max(0, startCounts[sq.color][sq.type] - 1);
      }
    }
  }

  const capturedWhite: Array<'p' | 'n' | 'b' | 'r' | 'q'> = [];
  const capturedBlack: Array<'p' | 'n' | 'b' | 'r' | 'q'> = [];
  let whiteLoss = 0;
  let blackLoss = 0;

  (['q', 'r', 'b', 'n', 'p'] as const).forEach((type) => {
    for (let i = 0; i < startCounts.w[type]; i++) {
      capturedWhite.push(type);
      whiteLoss += PIECE_SCORE[type];
    }
    for (let i = 0; i < startCounts.b[type]; i++) {
      capturedBlack.push(type);
      blackLoss += PIECE_SCORE[type];
    }
  });

  return {
    capturedWhite,
    capturedBlack,
    whiteAdvantage: Math.max(0, whiteLoss - blackLoss),
    blackAdvantage: Math.max(0, blackLoss - whiteLoss),
  };
}

export const OfflineChessGame: React.FC<{
  mode: 'ai' | 'local';
  aiConfig?: AISetupConfig;
  user: UserProfile;
  soundEnabled: boolean;
  showCoordinates: boolean;
  showLegalMoves: boolean;
  onToggleSound: () => void;
  onUserUpdated: (user: UserProfile) => void;
  onExit: () => void;
}> = ({
  mode,
  aiConfig,
  user,
  soundEnabled,
  showCoordinates,
  showLegalMoves,
  onToggleSound,
  onUserUpdated,
  onExit,
}) => {
  // Local mode setup gate
  const [localSetupDone, setLocalSetupDone] = useState(mode === 'ai');
  const [player2Name, setPlayer2Name] = useState('Player 2');
  const [localMinutes, setLocalMinutes] = useState(10);
  const [localIncrement, setLocalIncrement] = useState(0);
  const [autoRotatePieces, setAutoRotatePieces] = useState(true);

  const resolvedPlayerColor = useMemo<'w' | 'b'>(() => {
    if (mode === 'local') return 'w';
    if (aiConfig?.color === 'random') return Math.random() < 0.5 ? 'w' : 'b';
    return aiConfig?.color || 'w';
  }, [mode, aiConfig]);

  const initialMinutes = mode === 'ai' ? aiConfig?.minutes || 10 : localMinutes;
  const incrementSec = mode === 'ai' ? aiConfig?.increment || 0 : localIncrement;
  const difficulty: AIDifficulty = aiConfig?.difficulty || 'medium';

  const chessRef = useRef(new Chess());
  const [fen, setFen] = useState(chessRef.current.fen());
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);
  const [flipped, setFlipped] = useState(mode === 'ai' && resolvedPlayerColor === 'b');
  const [paused, setPaused] = useState(false);
  const [aiThinking, setAiThinking] = useState(false);

  const [whiteTimeMs, setWhiteTimeMs] = useState(initialMinutes * 60 * 1000);
  const [blackTimeMs, setBlackTimeMs] = useState(initialMinutes * 60 * 1000);

  const [gameOverState, setGameOverState] = useState<{
    winner: 'white' | 'black' | 'draw';
    reason: string;
    coinsAwarded?: number;
  } | null>(null);

  const submittedRef = useRef(false);

  const submitMatchToServer = useCallback(
    async (
      winner: 'white' | 'black' | 'draw',
      reason: string,
      declaredOutcome?: 'resign' | 'timeout',
      timeoutWinner?: 'white' | 'black'
    ) => {
      if (submittedRef.current) return;
      submittedRef.current = true;
      try {
        const res = await apiRequest<{ coinsAwarded: number; user: UserProfile }>('/api/matches/complete', {
          method: 'POST',
          body: JSON.stringify({
            mode,
            pgn: chessRef.current.pgn(),
            playerColor: resolvedPlayerColor,
            difficulty,
            declaredOutcome,
            timeoutWinner,
            timeControlLabel: `${initialMinutes}+${incrementSec}`,
            opponentName: mode === 'ai' ? `AI (${difficulty})` : player2Name,
          }),
        });
        onUserUpdated(res.user);
        setGameOverState({ winner, reason, coinsAwarded: res.coinsAwarded });
      } catch {
        setGameOverState({ winner, reason, coinsAwarded: 0 });
      }
    },
    [mode, resolvedPlayerColor, difficulty, initialMinutes, incrementSec, player2Name, onUserUpdated]
  );

  const resetMatch = useCallback(
    (mins = initialMinutes) => {
      chessRef.current = new Chess();
      setFen(chessRef.current.fen());
      setLastMove(null);
      setPaused(false);
      setAiThinking(false);
      setGameOverState(null);
      submittedRef.current = false;
      setWhiteTimeMs(mins * 60 * 1000);
      setBlackTimeMs(mins * 60 * 1000);
      if (mode === 'ai') setFlipped(resolvedPlayerColor === 'b');
      else setFlipped(false);
    },
    [initialMinutes, mode, resolvedPlayerColor]
  );

  const checkBoardCompletion = useCallback(() => {
    const c = chessRef.current;
    if (!c.isGameOver()) return false;

    let winner: 'white' | 'black' | 'draw' = 'draw';
    let reason = 'Draw';
    if (c.isCheckmate()) {
      winner = c.turn() === 'w' ? 'black' : 'white';
      reason = 'Checkmate';
    } else if (c.isStalemate()) {
      reason = 'Stalemate';
    } else if (c.isThreefoldRepetition()) {
      reason = 'Threefold Repetition';
    } else if (c.isInsufficientMaterial()) {
      reason = 'Insufficient Material';
    } else {
      reason = 'Fifty-Move Rule';
    }
    playChessSound('win', soundEnabled);
    submitMatchToServer(winner, reason);
    return true;
  }, [soundEnabled, submitMatchToServer]);

  // Countdown clock
  useEffect(() => {
    if (!localSetupDone || paused || gameOverState) return;
    const interval = setInterval(() => {
      const turn = chessRef.current.turn();
      if (turn === 'w') {
        setWhiteTimeMs((prev) => {
          if (prev <= 200) {
            clearInterval(interval);
            submitMatchToServer('black', 'Time Out', 'timeout', 'black');
            return 0;
          }
          return prev - 200;
        });
      } else {
        setBlackTimeMs((prev) => {
          if (prev <= 200) {
            clearInterval(interval);
            submitMatchToServer('white', 'Time Out', 'timeout', 'white');
            return 0;
          }
          return prev - 200;
        });
      }
    }, 200);
    return () => clearInterval(interval);
  }, [localSetupDone, paused, gameOverState, submitMatchToServer]);

  // Trigger AI turn
  useEffect(() => {
    if (mode !== 'ai' || paused || gameOverState) return;
    const c = chessRef.current;
    if (c.isGameOver() || c.turn() === resolvedPlayerColor) return;

    setAiThinking(true);
    const timer = setTimeout(() => {
      const move = selectAIMove(c.fen(), difficulty);
      if (move) {
        const applied = c.move(move);
        if (applied) {
          if (applied.color === 'w') setWhiteTimeMs((t) => t + incrementSec * 1000);
          else setBlackTimeMs((t) => t + incrementSec * 1000);

          setFen(c.fen());
          setLastMove({ from: applied.from, to: applied.to });

          if (c.inCheck()) playChessSound('check', soundEnabled);
          else if (applied.flags.includes('k') || applied.flags.includes('q')) playChessSound('castle', soundEnabled);
          else if (applied.captured) playChessSound('capture', soundEnabled);
          else playChessSound('move', soundEnabled);

          checkBoardCompletion();
        }
      }
      setAiThinking(false);
    }, 450);

    return () => clearTimeout(timer);
  }, [fen, mode, paused, gameOverState, resolvedPlayerColor, difficulty, incrementSec, soundEnabled, checkBoardCompletion]);

  const handleMove = (from: string, to: string, promotion?: 'q' | 'r' | 'b' | 'n') => {
    if (paused || gameOverState || aiThinking) return;
    const c = chessRef.current;
    if (mode === 'ai' && c.turn() !== resolvedPlayerColor) return;

    try {
      const applied = c.move({ from, to, promotion });
      if (!applied) return;

      if (applied.color === 'w') setWhiteTimeMs((t) => t + incrementSec * 1000);
      else setBlackTimeMs((t) => t + incrementSec * 1000);

      setFen(c.fen());
      setLastMove({ from: applied.from, to: applied.to });

      if (c.inCheck()) playChessSound('check', soundEnabled);
      else if (applied.flags.includes('k') || applied.flags.includes('q')) playChessSound('castle', soundEnabled);
      else if (applied.captured) playChessSound('capture', soundEnabled);
      else playChessSound('move', soundEnabled);

      checkBoardCompletion();
    } catch {
      // Ignore invalid moves
    }
  };

  const handleUndo = () => {
    if (gameOverState || aiThinking) return;
    const c = chessRef.current;
    if (mode === 'ai') {
      if (!aiConfig?.allowUndo || c.history().length < 2) return;
      c.undo();
      c.undo();
    } else {
      if (c.history().length < 1) return;
      c.undo();
    }
    setFen(c.fen());
    setLastMove(null);
  };

  const handleResign = () => {
    if (gameOverState) return;
    const turn = chessRef.current.turn();
    const loserColor = mode === 'ai' ? resolvedPlayerColor : turn;
    const winner = loserColor === 'w' ? 'black' : 'white';
    submitMatchToServer(winner, 'Resignation', 'resign');
  };

  if (!localSetupDone) {
    return (
      <div className="max-w-xl mx-auto space-y-6">
        <button
          type="button"
          onClick={onExit}
          className="inline-flex items-center gap-2 text-sm font-medium text-[#52555E] dark:text-[#A0A4B0] hover:text-[#111214] dark:hover:text-white"
        >
          <ArrowLeft className="w-4 h-4" />
          Back
        </button>
        <div>
          <h1 className="font-display text-2xl font-bold">Pass &amp; Play (Same Mobile)</h1>
          <p className="text-sm text-[#52555E] dark:text-[#A0A4B0]">
            Play local two-player chess on one device.
          </p>
        </div>

        <div className="p-6 rounded-3xl bg-white dark:bg-[#17191E] border border-black/10 dark:border-white/10 space-y-4">
          <div>
            <label className="block text-xs font-semibold mb-1.5">Player 1 (White)</label>
            <input
              type="text"
              readOnly
              value={user.username}
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#F4F4F0] dark:bg-[#0D0E11] border border-black/10 dark:border-white/10 text-sm opacity-80"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1.5">Player 2 (Black)</label>
            <input
              type="text"
              maxLength={12}
              value={player2Name}
              onChange={(e) => setPlayer2Name(e.target.value.slice(0, 12))}
              placeholder="Player 2"
              className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#F4F4F0] dark:bg-[#0D0E11] border border-black/10 dark:border-white/10 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1.5">Match Timer</label>
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
              {TIMER_PRESETS.slice(0, 4).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setLocalMinutes(t.minutes);
                    setLocalIncrement(t.increment);
                  }}
                  className={`min-h-[44px] rounded-xl text-xs font-mono-num font-bold border ${
                    localMinutes === t.minutes && localIncrement === t.increment
                      ? 'bg-[#111215] text-white border-[#C89B3C]'
                      : 'bg-[#F4F4F0] dark:bg-[#0D0E11] border-black/10 dark:border-white/10'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>
          <label className="flex items-center justify-between pt-2 cursor-pointer">
            <span className="text-sm font-medium">Rotate pieces on opponent&apos;s turn</span>
            <input
              type="checkbox"
              checked={autoRotatePieces}
              onChange={(e) => setAutoRotatePieces(e.target.checked)}
              className="w-5 h-5 accent-[#C89B3C]"
            />
          </label>
          <button
            type="button"
            onClick={() => {
              resetMatch(localMinutes);
              setLocalSetupDone(true);
            }}
            className="w-full min-h-[48px] rounded-xl bg-[#C89B3C] text-[#111214] font-bold text-sm"
          >
            Start Local Match
          </button>
        </div>
      </div>
    );
  }

  const captured = computeCaptured(chessRef.current);
  const currentTurn = chessRef.current.turn();
  const inCheck = chessRef.current.inCheck();

  const whiteName = mode === 'ai' ? (resolvedPlayerColor === 'w' ? user.username : `AI (${difficulty})`) : user.username;
  const blackName = mode === 'ai' ? (resolvedPlayerColor === 'b' ? user.username : `AI (${difficulty})`) : player2Name;

  const topIsWhite = flipped;
  const topPlayer = {
    name: topIsWhite ? whiteName : blackName,
    color: (topIsWhite ? 'w' : 'b') as 'w' | 'b',
    timeMs: topIsWhite ? whiteTimeMs : blackTimeMs,
    captured: topIsWhite ? captured.capturedBlack : captured.capturedWhite,
    adv: topIsWhite ? captured.whiteAdvantage : captured.blackAdvantage,
    active: !gameOverState && currentTurn === (topIsWhite ? 'w' : 'b'),
  };
  const bottomPlayer = {
    name: topIsWhite ? blackName : whiteName,
    color: (topIsWhite ? 'b' : 'w') as 'w' | 'b',
    timeMs: topIsWhite ? blackTimeMs : whiteTimeMs,
    captured: topIsWhite ? captured.capturedWhite : captured.capturedBlack,
    adv: topIsWhite ? captured.blackAdvantage : captured.whiteAdvantage,
    active: !gameOverState && currentTurn === (topIsWhite ? 'b' : 'w'),
  };

  const rotatePieces =
    mode === 'local' &&
    autoRotatePieces &&
    !gameOverState &&
    (flipped ? currentTurn === 'w' : currentTurn === 'b');

  return (
    <div className="max-w-xl mx-auto space-y-3">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={onExit}
            className="min-h-[44px] px-3 rounded-xl hover:bg-black/5 dark:hover:bg-white/5 inline-flex items-center gap-1.5 text-sm font-medium"
          >
            <ArrowLeft className="w-4 h-4" />
            Exit
          </button>
          <div className="text-xs font-medium text-[#52555E] dark:text-[#A0A4B0] truncate max-w-[60%] text-center">
            {mode === 'ai' ? `vs AI (${difficulty})` : 'Pass & Play'} · {initialMinutes}+{incrementSec}
            {inCheck && !gameOverState ? ' · CHECK!' : ''}
            {aiThinking ? ' · AI thinking...' : ''}
          </div>
          <button
            type="button"
            onClick={onToggleSound}
            className="min-h-[44px] min-w-[44px] rounded-xl hover:bg-black/5 dark:hover:bg-white/5 flex items-center justify-center shrink-0"
            aria-label="Toggle sound"
          >
            {soundEnabled ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
          </button>
        </div>

        {/* Top Player Bar */}
        <div
          className={`h-[64px] flex items-center justify-between px-3 rounded-2xl border transition-colors ${
            topPlayer.active
              ? 'bg-white dark:bg-[#1B1E25] border-[#C89B3C]'
              : 'bg-white/70 dark:bg-[#17191E]/70 border-black/10 dark:border-white/10'
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <PlayerAvatar
              avatarId={
                (mode === 'ai' && topPlayer.name === user.username) || (mode === 'local' && topPlayer.color === 'w')
                  ? user.avatarId
                  : 'rook_slate'
              }
              size="sm"
            />
            <div className="min-w-0">
              <div className="text-sm font-semibold truncate">
                {topPlayer.name} {topPlayer.active ? '· Turn' : ''}
              </div>
              <CapturedPiecesRow
                pieces={topPlayer.captured}
                color={topPlayer.color === 'w' ? 'b' : 'w'}
                advantage={topPlayer.adv}
                pieceStyleId={user.activePieceStyle}
              />
            </div>
          </div>
          <div
            className={`px-3 py-1.5 rounded-xl font-mono-num text-base font-bold ${
              topPlayer.active
                ? 'bg-[#111215] text-[#E5B84B]'
                : 'bg-[#EFEFEA] dark:bg-[#0D0E11] text-[#52555E] dark:text-[#A0A4B0]'
            }`}
          >
            {formatClock(topPlayer.timeMs)}
          </div>
        </div>

        {/* Board */}
        <div className="relative">
          <ChessBoard
            fen={fen}
            boardThemeId={user.activeBoardTheme}
            pieceStyleId={user.activePieceStyle}
            flipped={flipped}
            rotatePieces={rotatePieces}
            interactive={!paused && !gameOverState && !aiThinking}
            allowedColor={mode === 'ai' ? resolvedPlayerColor : 'both'}
            showCoordinates={showCoordinates}
            showLegalMoves={showLegalMoves}
            lastMove={lastMove}
            onMove={handleMove}
          />

          {paused && !gameOverState && (
            <div className="absolute inset-0 z-20 bg-black/70 backdrop-blur-xs rounded-2xl flex flex-col items-center justify-center text-white p-6">
              <p className="font-display text-2xl font-bold mb-3">Match Paused</p>
              <button
                type="button"
                onClick={() => setPaused(false)}
                className="min-h-[48px] px-6 rounded-xl bg-[#C89B3C] text-[#111214] font-bold text-sm flex items-center gap-2"
              >
                <Play className="w-4 h-4 fill-current" />
                Resume Match
              </button>
            </div>
          )}
        </div>

        {/* Bottom Player Bar */}
        <div
          className={`h-[64px] flex items-center justify-between px-3 rounded-2xl border transition-colors ${
            bottomPlayer.active
              ? 'bg-white dark:bg-[#1B1E25] border-[#C89B3C]'
              : 'bg-white/70 dark:bg-[#17191E]/70 border-black/10 dark:border-white/10'
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <PlayerAvatar
              avatarId={
                (mode === 'ai' && bottomPlayer.name === user.username) || (mode === 'local' && bottomPlayer.color === 'w')
                  ? user.avatarId
                  : 'rook_slate'
              }
              size="sm"
            />
            <div className="min-w-0">
              <div className="text-sm font-semibold truncate">
                {bottomPlayer.name} {bottomPlayer.active ? '· Turn' : ''}
              </div>
              <CapturedPiecesRow
                pieces={bottomPlayer.captured}
                color={bottomPlayer.color === 'w' ? 'b' : 'w'}
                advantage={bottomPlayer.adv}
                pieceStyleId={user.activePieceStyle}
              />
            </div>
          </div>
          <div
            className={`px-3 py-1.5 rounded-xl font-mono-num text-base font-bold ${
              bottomPlayer.active
                ? 'bg-[#111215] text-[#E5B84B]'
                : 'bg-[#EFEFEA] dark:bg-[#0D0E11] text-[#52555E] dark:text-[#A0A4B0]'
            }`}
          >
            {formatClock(bottomPlayer.timeMs)}
          </div>
        </div>

        {/* Action Toolbar */}
        <div className="grid grid-cols-5 gap-2">
          <button
            type="button"
            onClick={() => setFlipped(!flipped)}
            className="min-h-[44px] rounded-xl bg-white dark:bg-[#17191E] border border-black/10 dark:border-white/10 text-xs font-medium flex flex-col items-center justify-center gap-0.5 py-1.5"
          >
            <RotateCw className="w-4 h-4" />
            <span>Flip</span>
          </button>
          <button
            type="button"
            onClick={() => setPaused(!paused)}
            disabled={Boolean(gameOverState)}
            className="min-h-[44px] rounded-xl bg-white dark:bg-[#17191E] border border-black/10 dark:border-white/10 text-xs font-medium flex flex-col items-center justify-center gap-0.5 py-1.5 disabled:opacity-40"
          >
            {paused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
            <span>{paused ? 'Resume' : 'Pause'}</span>
          </button>
          <button
            type="button"
            onClick={handleUndo}
            disabled={Boolean(gameOverState) || (mode === 'ai' && !aiConfig?.allowUndo)}
            className="min-h-[44px] rounded-xl bg-white dark:bg-[#17191E] border border-black/10 dark:border-white/10 text-xs font-medium flex flex-col items-center justify-center gap-0.5 py-1.5 disabled:opacity-40"
          >
            <Undo2 className="w-4 h-4" />
            <span>Undo</span>
          </button>
          <button
            type="button"
            onClick={() => resetMatch()}
            className="min-h-[44px] rounded-xl bg-white dark:bg-[#17191E] border border-black/10 dark:border-white/10 text-xs font-medium flex flex-col items-center justify-center gap-0.5 py-1.5"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Restart</span>
          </button>
          <button
            type="button"
            onClick={handleResign}
            disabled={Boolean(gameOverState)}
            className="min-h-[44px] rounded-xl bg-white dark:bg-[#17191E] border border-black/10 dark:border-white/10 text-xs font-medium text-red-600 dark:text-red-400 flex flex-col items-center justify-center gap-0.5 py-1.5 disabled:opacity-40"
          >
            <Flag className="w-4 h-4" />
            <span>Resign</span>
          </button>
        </div>
        {gameOverState && (
          <div className="p-6 rounded-3xl bg-[#111215] text-white border-2 border-[#C89B3C] space-y-3">
            <h2 className="font-display text-2xl font-bold text-[#E5B84B]">
              {gameOverState.winner === 'draw'
                ? 'Match Drawn'
                : `${gameOverState.winner === 'white' ? 'White' : 'Black'} Wins!`}
            </h2>
            <p className="text-sm text-[#A0A4B0]">
              Result: {gameOverState.reason}
              {gameOverState.coinsAwarded ? ` · Earned +${gameOverState.coinsAwarded} coins` : ''}
            </p>
            <div className="flex gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => resetMatch()}
                className="flex-1 min-h-[44px] rounded-xl bg-[#C89B3C] text-[#111214] font-semibold text-sm"
              >
                Play Again
              </button>
              <button
                type="button"
                onClick={onExit}
                className="flex-1 min-h-[44px] rounded-xl bg-white/10 hover:bg-white/15 text-white font-semibold text-sm"
              >
                Back to Menu
              </button>
            </div>
          </div>
        )}
      </div>
  );
};
