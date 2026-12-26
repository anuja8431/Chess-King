import React, { useMemo, useState } from 'react';
import { Chess, type Square } from 'chess.js';
import { getBoardTheme } from '../shared/catalog';
import { ChessPieceSvg } from './ChessPieceSvg';

interface ChessBoardProps {
  fen: string;
  boardThemeId?: string;
  pieceStyleId?: string;
  flipped?: boolean;
  rotatePieces?: boolean;
  interactive?: boolean;
  allowedColor?: 'w' | 'b' | 'both';
  showCoordinates?: boolean;
  showLegalMoves?: boolean;
  lastMove?: { from: string; to: string } | null;
  onMove?: (from: string, to: string, promotion?: 'q' | 'r' | 'b' | 'n') => void;
}

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'];

export const ChessBoard: React.FC<ChessBoardProps> = ({
  fen,
  boardThemeId = 'classic_bw',
  pieceStyleId = 'classic',
  flipped = false,
  rotatePieces = false,
  interactive = true,
  allowedColor = 'both',
  showCoordinates = true,
  showLegalMoves = true,
  lastMove = null,
  onMove,
}) => {
  const [selectedSquare, setSelectedSquare] = useState<Square | null>(null);
  const [pendingPromotion, setPendingPromotion] = useState<{
    from: Square;
    to: Square;
    color: 'w' | 'b';
  } | null>(null);

  const theme = getBoardTheme(boardThemeId);

  const chess = useMemo(() => {
    try {
      return new Chess(fen);
    } catch {
      return new Chess();
    }
  }, [fen]);

  const legalTargets = useMemo(() => {
    if (!selectedSquare || !interactive) return new Map<string, boolean>();
    const moves = chess.moves({ square: selectedSquare, verbose: true });
    const map = new Map<string, boolean>();
    for (const m of moves) {
      map.set(m.to, Boolean(m.captured || m.flags.includes('e')));
    }
    return map;
  }, [chess, selectedSquare, interactive]);

  const checkKingSquare = useMemo(() => {
    if (!chess.inCheck()) return null;
    const turn = chess.turn();
    const board = chess.board();
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const piece = board[r][c];
        if (piece && piece.type === 'k' && piece.color === turn) {
          return `${FILES[c]}${RANKS[r]}`;
        }
      }
    }
    return null;
  }, [chess]);

  const handleSquareClick = (sq: Square) => {
    if (!interactive || !onMove) return;

    const turn = chess.turn();
    if (allowedColor !== 'both' && allowedColor !== turn) return;

    const pieceOnSq = chess.get(sq);

    if (selectedSquare) {
      if (selectedSquare === sq) {
        setSelectedSquare(null);
        return;
      }

      if (legalTargets.has(sq)) {
        const movingPiece = chess.get(selectedSquare);
        const isPromotion =
          movingPiece?.type === 'p' &&
          ((movingPiece.color === 'w' && sq[1] === '8') ||
            (movingPiece.color === 'b' && sq[1] === '1'));

        if (isPromotion && movingPiece) {
          setPendingPromotion({ from: selectedSquare, to: sq, color: movingPiece.color });
          setSelectedSquare(null);
          return;
        }

        setSelectedSquare(null);
        onMove(selectedSquare, sq);
        return;
      }

      if (pieceOnSq && pieceOnSq.color === turn) {
        setSelectedSquare(sq);
        return;
      }

      setSelectedSquare(null);
      return;
    }

    if (pieceOnSq && pieceOnSq.color === turn) {
      setSelectedSquare(sq);
    }
  };

  React.useEffect(() => {
    setSelectedSquare(null);
  }, [fen]);

  const displayRanks = flipped ? [...RANKS].reverse() : RANKS;
  const displayFiles = flipped ? [...FILES].reverse() : FILES;

  return (
    <div
      className="relative w-full max-w-[520px] mx-auto rounded-2xl p-2 sm:p-3 shadow-xl select-none"
      style={{
        backgroundColor: theme.frameBg,
        border: `2px solid ${theme.frameBorder}`,
      }}
    >
      <div className="grid grid-cols-8 grid-rows-8 aspect-square w-full overflow-hidden rounded-lg border border-black/20">
        {displayRanks.map((rank, rIdx) =>
          displayFiles.map((file, cIdx) => {
            const sq = `${file}${rank}` as Square;
            const fileIdx = FILES.indexOf(file);
            const rankIdx = RANKS.indexOf(rank);
            const isLight = (fileIdx + rankIdx) % 2 === 0;
            const piece = chess.get(sq);
            const isSelected = selectedSquare === sq;
            const isLastFrom = lastMove?.from === sq;
            const isLastTo = lastMove?.to === sq;
            const isCheckKing = checkKingSquare === sq;
            const isLegal = showLegalMoves && legalTargets.has(sq);
            const isCaptureTarget = isLegal && legalTargets.get(sq);

            return (
              <button
                key={sq}
                type="button"
                onClick={() => handleSquareClick(sq)}
                aria-label={`Square ${sq}${piece ? ` ${piece.color === 'w' ? 'White' : 'Black'} ${piece.type}` : ''}`}
                className="relative aspect-square w-full h-full min-w-0 min-h-0 overflow-hidden flex items-center justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#C89B3C]"
                style={{
                  backgroundColor: isLight ? theme.lightSquare : theme.darkSquare,
                }}
              >
                {(isLastFrom || isLastTo) && (
                  <span
                    className="absolute inset-0 pointer-events-none"
                    style={{ backgroundColor: isLastTo ? theme.highlightTo : theme.highlightFrom }}
                  />
                )}

                {isSelected && (
                  <span
                    className="absolute inset-0 pointer-events-none"
                    style={{ backgroundColor: theme.selectedSquare }}
                  />
                )}

                {isCheckKing && (
                  <span
                    className="absolute inset-0 pointer-events-none"
                    style={{
                      background:
                        'radial-gradient(circle, rgba(220,38,38,0.85) 0%, rgba(220,38,38,0.35) 65%, transparent 100%)',
                    }}
                  />
                )}

                {showCoordinates && cIdx === 0 && (
                  <span
                    className="absolute top-0.5 left-1 text-[9px] sm:text-[10px] font-mono-num font-semibold leading-none pointer-events-none opacity-75"
                    style={{ color: isLight ? theme.darkSquare : theme.lightSquare }}
                  >
                    {rank}
                  </span>
                )}

                {showCoordinates && rIdx === 7 && (
                  <span
                    className="absolute bottom-0.5 right-1 text-[9px] sm:text-[10px] font-mono-num font-semibold leading-none pointer-events-none opacity-75"
                    style={{ color: isLight ? theme.darkSquare : theme.lightSquare }}
                  >
                    {file}
                  </span>
                )}

                {piece && (
                  <div
                    className={`absolute inset-[8%] z-10 flex items-center justify-center pointer-events-none transition-transform duration-300 ${
                      rotatePieces ? 'rotate-180' : 'rotate-0'
                    }`}
                  >
                    <ChessPieceSvg type={piece.type} color={piece.color} styleId={pieceStyleId} />
                  </div>
                )}

                {isLegal && !isCaptureTarget && (
                  <span className="absolute z-20 w-[26%] h-[26%] rounded-full bg-black/25 ring-1 ring-white/25 pointer-events-none" />
                )}

                {isCaptureTarget && (
                  <span className="absolute inset-[6%] z-20 rounded-full border-[3px] border-black/35 ring-1 ring-white/30 pointer-events-none" />
                )}
              </button>
            );
          })
        )}
      </div>

      {pendingPromotion && (
        <div className="absolute inset-0 z-30 bg-black/65 backdrop-blur-xs rounded-2xl flex items-center justify-center p-4">
          <div
            className={`bg-white dark:bg-[#17191E] border border-black/10 dark:border-white/10 rounded-2xl p-4 shadow-2xl w-full max-w-xs text-center ${
              rotatePieces ? 'rotate-180' : ''
            }`}
          >
            <p className="text-sm font-semibold mb-3 text-[#111214] dark:text-[#F5F5F2]">
              Promote Pawn
            </p>
            <div className="grid grid-cols-4 gap-2">
              {(['q', 'r', 'b', 'n'] as const).map((promo) => (
                <button
                  key={promo}
                  type="button"
                  onClick={() => {
                    const { from, to } = pendingPromotion;
                    setPendingPromotion(null);
                    onMove?.(from, to, promo);
                  }}
                  className="aspect-square min-h-[48px] rounded-xl bg-[#F2F2EE] dark:bg-[#23262F] hover:bg-[#C89B3C]/20 border border-black/10 dark:border-white/10 p-2 flex items-center justify-center transition-transform active:scale-95"
                  aria-label={`Promote to ${promo}`}
                >
                  <ChessPieceSvg type={promo} color={pendingPromotion.color} styleId={pieceStyleId} />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
