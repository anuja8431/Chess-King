import React, { useState } from 'react';
import { Check, Copy, MessageCircle, Send, Share2, Smartphone, X } from 'lucide-react';
import { getAvatarDef } from '../shared/catalog';
import { ChessPieceSvg } from './ChessPieceSvg';

export const PlayerAvatar: React.FC<{
  avatarId?: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}> = ({ avatarId = 'king_gold', size = 'md', className = '' }) => {
  const def = getAvatarDef(avatarId);
  const dim =
    size === 'sm' ? 'w-9 h-9' : size === 'lg' ? 'w-16 h-16' : 'w-11 h-11';
  const pad = size === 'sm' ? 'p-1.5' : size === 'lg' ? 'p-2.5' : 'p-2';

  return (
    <div
      className={`${dim} ${pad} rounded-full flex items-center justify-center shrink-0 border border-[#C89B3C]/40 shadow-xs ${className}`}
      style={{ backgroundColor: def.bg }}
      aria-label={def.label}
    >
      <svg viewBox="0 0 45 45" className="w-full h-full">
        <g fill={def.fg} stroke="#090A0C" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          {def.piece === 'k' && (
            <>
              <path d="M22.5 11.63V6M20 8h5" stroke={def.fg} />
              <path d="M22.5 25s4.5-7.5 3-10.5c0 0-1-2.5-3-2.5s-3 2.5-3 2.5c-1.5 3 3 10.5 3 10.5" />
              <path d="M11.5 37c5.5 3.5 15.5 3.5 21 0v-7s9-4.5 6-10.5c-4-6.5-13.5-3.5-16 4V27v-3.5c-3.5-7.5-13-10.5-16-4-3 6 5 10 5 10V37z" />
            </>
          )}
          {def.piece === 'q' && (
            <>
              <circle cx="8" cy="12" r="2.2" />
              <circle cx="15" cy="9" r="2.2" />
              <circle cx="22.5" cy="8" r="2.2" />
              <circle cx="30" cy="9" r="2.2" />
              <circle cx="37" cy="12" r="2.2" />
              <path d="M9 26c8.5-1.5 21-1.5 27 0l2-12-7 11V11l-5.5 13.5-3-15-3 15-5.5-13.5V25l-7-11 2 12z" />
              <path d="M9 26v9c6.5 2 20.5 2 27 0v-9z" />
            </>
          )}
          {def.piece === 'n' && (
            <path d="M22 10c10.5 1 16.5 8 16 29H15c0-9 10-6.5 8-21M24 18c.38 2.91-5.55 7.37-8 9-3 2-2.82 4.34-5 4-1.042-.94 1.41-3.04 0-3-1 0 .19 1.23-1 2-1 0-4.003 1-4-4 0-2 6-12 6-12s1.89-1.9 2-3.5c-.73-.994-.5-2-.5-3 1-1 3 2.5 3 2.5h2s.78-1.992 2.5-3c1 0 1 3 1 3" />
          )}
          {def.piece === 'r' && (
            <path d="M11 14V9h4v2h5V9h5v2h5V9h4v5l-3 3v12.5l1.5 2.5V36H12v-4l1.5-2.5V17l-2.5-3z" />
          )}
          {def.piece === 'b' && (
            <>
              <circle cx="22.5" cy="8" r="2.5" />
              <path d="M15 32c2.5 2.5 12.5 2.5 15 0l-2.5-6c5.5-1.5 6-11.5-5-15.5-11 4-10.5 14-5 15.5L15 32z" />
              <path d="M9 36h27v3H9z" />
            </>
          )}
          {def.piece === 'p' && (
            <>
              <circle cx="22.5" cy="14" r="5" />
              <path d="M16.5 22c0-2.5 2.7-4 6-4s6 1.5 6 4c0 1.4-.7 2.4-1.5 3.1 1.6 1.8 2.8 4.4 3 7.9H15c.2-3.5 1.4-6.1 3-7.9-.8-.7-1.5-1.7-1.5-3.1z" />
              <path d="M12 37h21v3H12z" />
            </>
          )}
        </g>
      </svg>
    </div>
  );
};

export const CapturedPiecesRow: React.FC<{
  pieces: Array<'p' | 'n' | 'b' | 'r' | 'q'>;
  color: 'w' | 'b';
  advantage?: number;
  pieceStyleId?: string;
}> = ({ pieces, color, advantage = 0, pieceStyleId = 'classic' }) => {
  return (
    <div className="flex items-center gap-0.5 h-5 overflow-hidden">
      {pieces.map((p, i) => (
        <div key={`${p}-${i}`} className="w-4 h-4 -ml-0.5 first:ml-0 shrink-0">
          <ChessPieceSvg type={p} color={color} styleId={pieceStyleId} />
        </div>
      ))}
      {advantage > 0 && (
        <span className="ml-1.5 text-xs font-mono-num font-semibold text-[#C89B3C]">
          +{advantage}
        </span>
      )}
    </div>
  );
};

export const ShareModal: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  shareText: string;
  shareUrl: string;
}> = ({ open, onClose, title, shareText, shareUrl }) => {
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const fullMessage = `${shareText} ${shareUrl}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title, text: shareText, url: shareUrl });
      } catch {
        // User cancelled share
      }
    } else {
      handleCopy();
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-4">
      <div className="w-full max-w-md bg-white dark:bg-[#17191E] border border-black/10 dark:border-white/10 rounded-3xl p-6 shadow-2xl">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-display text-lg font-bold text-[#111214] dark:text-[#F5F5F2]">
            {title}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/5"
            aria-label="Close share dialog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-sm text-[#52555E] dark:text-[#A0A4B0] mb-4">
          {shareText}
        </p>

        <div className="flex items-center gap-2 p-2.5 rounded-xl bg-[#F4F4F0] dark:bg-[#0D0E11] border border-black/10 dark:border-white/10 mb-5">
          <input
            type="text"
            readOnly
            value={shareUrl}
            className="flex-1 bg-transparent text-xs font-mono-num text-[#111214] dark:text-[#F5F5F2] focus:outline-none truncate"
          />
          <button
            type="button"
            onClick={handleCopy}
            className="min-h-[40px] px-3 py-1.5 rounded-lg bg-[#111214] dark:bg-[#C89B3C] text-white dark:text-[#111214] text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            {copied ? 'Copied' : 'Copy Link'}
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <a
            href={`https://wa.me/?text=${encodeURIComponent(fullMessage)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[44px] rounded-xl bg-[#25D366]/12 hover:bg-[#25D366]/20 text-[#128C7E] dark:text-[#4ADE80] text-xs font-semibold flex items-center justify-center gap-1.5 px-3 py-2.5"
          >
            <MessageCircle className="w-4 h-4" />
            WhatsApp
          </a>
          <a
            href={`https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(shareText)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[44px] rounded-xl bg-[#0088CC]/12 hover:bg-[#0088CC]/20 text-[#0077B5] dark:text-[#38BDF8] text-xs font-semibold flex items-center justify-center gap-1.5 px-3 py-2.5"
          >
            <Send className="w-4 h-4" />
            Telegram
          </a>
          <a
            href={`sms:?&body=${encodeURIComponent(fullMessage)}`}
            className="min-h-[44px] rounded-xl bg-black/5 dark:bg-white/5 hover:bg-black/10 dark:hover:bg-white/10 text-xs font-semibold flex items-center justify-center gap-1.5 px-3 py-2.5"
          >
            <Smartphone className="w-4 h-4" />
            SMS
          </a>
          <button
            type="button"
            onClick={handleNativeShare}
            className="min-h-[44px] rounded-xl bg-[#C89B3C]/15 hover:bg-[#C89B3C]/25 text-[#9A721E] dark:text-[#E5B84B] text-xs font-semibold flex items-center justify-center gap-1.5 px-3 py-2.5"
          >
            <Share2 className="w-4 h-4" />
            More
          </button>
        </div>
      </div>
    </div>
  );
};
