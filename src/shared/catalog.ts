export interface BoardTheme {
  id: string;
  name: string;
  description: string;
  price: number;
  lightSquare: string;
  darkSquare: string;
  frameBg: string;
  frameBorder: string;
  coordColor: string;
  highlightFrom: string;
  highlightTo: string;
  selectedSquare: string;
  previewImage?: string;
}

export interface PieceStyle {
  id: string;
  name: string;
  description: string;
  price: number;
  whiteFill: string;
  whiteStroke: string;
  whiteAccent: string;
  blackFill: string;
  blackStroke: string;
  blackAccent: string;
  variant: 'classic' | 'modern' | 'wooden' | 'golden' | 'minimalist' | '3d';
}

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  rewardCoins: number;
  target: number;
  metric: 'wins' | 'games_played' | 'checkmates' | 'tournament_wins' | 'streak_days';
}

export interface TimerPreset {
  id: string;
  label: string;
  category: 'Bullet' | 'Blitz' | 'Rapid' | 'Classical';
  minutes: number;
  increment: number;
}

export interface AvatarDef {
  id: string;
  label: string;
  piece: 'k' | 'q' | 'r' | 'b' | 'n' | 'p';
  bg: string;
  fg: string;
}

export const BOARD_THEMES: BoardTheme[] = [
  {
    id: 'classic_bw',
    name: 'Classic Black & White',
    description: 'Crisp high-contrast monochrome tournament board inspired by marble stone.',
    price: 0,
    lightSquare: '#F4F4F0',
    darkSquare: '#1C1E22',
    frameBg: '#111215',
    frameBorder: '#2D3036',
    coordColor: '#9CA3AF',
    highlightFrom: 'rgba(200, 155, 60, 0.34)',
    highlightTo: 'rgba(200, 155, 60, 0.52)',
    selectedSquare: 'rgba(200, 155, 60, 0.65)',
    previewImage: '/assets/aistudio/image_3ca50fc2.png',
  },
  {
    id: 'wooden',
    name: 'Wooden Chessboard',
    description: 'Warm walnut and satin maple grain crafted for classic club play.',
    price: 800,
    lightSquare: '#E8CFA8',
    darkSquare: '#7C4D2B',
    frameBg: '#4A2B16',
    frameBorder: '#693E21',
    coordColor: '#E8CFA8',
    highlightFrom: 'rgba(234, 179, 8, 0.35)',
    highlightTo: 'rgba(234, 179, 8, 0.52)',
    selectedSquare: 'rgba(217, 119, 6, 0.62)',
    previewImage: '/assets/aistudio/image_20ed9701.png',
  },
  {
    id: 'marble',
    name: 'Marble Chessboard',
    description: 'Carrara alabaster and Nero Marquina veined stone aesthetic.',
    price: 1500,
    lightSquare: '#F2F0EB',
    darkSquare: '#343942',
    frameBg: '#1E2127',
    frameBorder: '#434954',
    coordColor: '#CBD5E1',
    highlightFrom: 'rgba(200, 155, 60, 0.36)',
    highlightTo: 'rgba(200, 155, 60, 0.54)',
    selectedSquare: 'rgba(200, 155, 60, 0.66)',
    previewImage: '/assets/aistudio/image_3ca50fc2.png',
  },
  {
    id: 'royal_gold',
    name: 'Royal Gold Chessboard',
    description: 'Obsidian squares inlaid with brushed champagne gold.',
    price: 2500,
    lightSquare: '#EBD399',
    darkSquare: '#1B1916',
    frameBg: '#12100D',
    frameBorder: '#C89B3C',
    coordColor: '#E5B84B',
    highlightFrom: 'rgba(245, 158, 11, 0.38)',
    highlightTo: 'rgba(245, 158, 11, 0.56)',
    selectedSquare: 'rgba(251, 191, 36, 0.68)',
    previewImage: '/assets/aistudio/image_a1ccd2a5.png',
  },
  {
    id: 'blue_white',
    name: 'Blue and White',
    description: 'Cool slate cobalt and ice white for focused tactical calculation.',
    price: 1000,
    lightSquare: '#EFF4FA',
    darkSquare: '#3B648F',
    frameBg: '#1E354E',
    frameBorder: '#4B78A8',
    coordColor: '#BFDBFE',
    highlightFrom: 'rgba(56, 189, 248, 0.35)',
    highlightTo: 'rgba(56, 189, 248, 0.52)',
    selectedSquare: 'rgba(14, 165, 233, 0.6)',
  },
  {
    id: 'dark_mode',
    name: 'Dark Mode',
    description: 'Low-glare charcoal and graphite squares built for night sessions.',
    price: 1200,
    lightSquare: '#4B505B',
    darkSquare: '#1F2228',
    frameBg: '#121418',
    frameBorder: '#2D313A',
    coordColor: '#9CA3AF',
    highlightFrom: 'rgba(229, 184, 75, 0.30)',
    highlightTo: 'rgba(229, 184, 75, 0.48)',
    selectedSquare: 'rgba(229, 184, 75, 0.62)',
  },
  {
    id: 'green',
    name: 'Tournament Green',
    description: 'Traditional international championship green and ivory.',
    price: 600,
    lightSquare: '#EEEED2',
    darkSquare: '#5E8547',
    frameBg: '#2F4622',
    frameBorder: '#4A6B36',
    coordColor: '#DCE8C8',
    highlightFrom: 'rgba(250, 204, 21, 0.40)',
    highlightTo: 'rgba(250, 204, 21, 0.58)',
    selectedSquare: 'rgba(234, 179, 8, 0.66)',
  },
  {
    id: 'premium_luxury',
    name: 'Premium Luxury',
    description: 'Grandmaster onyx, ivory, and gilded filigree frame.',
    price: 4000,
    lightSquare: '#EAE4D7',
    darkSquare: '#23201E',
    frameBg: '#0E0C0B',
    frameBorder: '#D4AF37',
    coordColor: '#D4AF37',
    highlightFrom: 'rgba(212, 175, 55, 0.38)',
    highlightTo: 'rgba(212, 175, 55, 0.56)',
    selectedSquare: 'rgba(212, 175, 55, 0.70)',
    previewImage: '/assets/aistudio/image_d9662894.png',
  },
];

export const PIECE_STYLES: PieceStyle[] = [
  {
    id: 'classic',
    name: 'Classic Staunton',
    description: 'Timeless black and white tournament silhouettes.',
    price: 0,
    whiteFill: '#FFFFFF',
    whiteStroke: '#1A1C20',
    whiteAccent: '#D1D5DB',
    blackFill: '#1A1C20',
    blackStroke: '#090A0C',
    blackAccent: '#6B7280',
    variant: 'classic',
  },
  {
    id: 'modern',
    name: 'Modern Geometric',
    description: 'Sleek architectural contours with crisp bevel highlights.',
    price: 1000,
    whiteFill: '#F8FAFC',
    whiteStroke: '#1E293B',
    whiteAccent: '#94A3B8',
    blackFill: '#0F172A',
    blackStroke: '#020617',
    blackAccent: '#475569',
    variant: 'modern',
  },
  {
    id: 'wooden',
    name: 'Carved Rosewood',
    description: 'Warm boxwood cream and deep stained rosewood pieces.',
    price: 1400,
    whiteFill: '#F5DFB8',
    whiteStroke: '#6B4223',
    whiteAccent: '#D4AF7A',
    blackFill: '#5C3118',
    blackStroke: '#2B1408',
    blackAccent: '#9C5C36',
    variant: 'wooden',
  },
  {
    id: 'golden',
    name: 'Golden & Silver',
    description: 'Polished silver and burnished gold championship metals.',
    price: 2600,
    whiteFill: '#F3F4F6',
    whiteStroke: '#4B5563',
    whiteAccent: '#9CA3AF',
    blackFill: '#C89B3C',
    blackStroke: '#59400F',
    blackAccent: '#FDE68A',
    variant: 'golden',
  },
  {
    id: 'minimalist',
    name: 'Minimalist Flat',
    description: 'Pure high-legibility geometric glyphs for bullet speed.',
    price: 750,
    whiteFill: '#FFFFFF',
    whiteStroke: '#111827',
    whiteAccent: '#E5E7EB',
    blackFill: '#111827',
    blackStroke: '#000000',
    blackAccent: '#4B5563',
    variant: 'minimalist',
  },
  {
    id: '3d',
    name: 'Sculpted 3D Relief',
    description: 'Layered depth shading and dimensional pedestal bases.',
    price: 3200,
    whiteFill: '#FAF8F5',
    whiteStroke: '#27272A',
    whiteAccent: '#D6D3CD',
    blackFill: '#27272A',
    blackStroke: '#09090B',
    blackAccent: '#71717A',
    variant: '3d',
  },
];

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'first_victory',
    title: 'First Victory',
    description: 'Win your very first chess match in any mode.',
    rewardCoins: 100,
    target: 1,
    metric: 'wins',
  },
  {
    id: 'ten_matches',
    title: '10 Matches Played',
    description: 'Complete 10 full chess matches.',
    rewardCoins: 150,
    target: 10,
    metric: 'games_played',
  },
  {
    id: 'fifty_wins',
    title: '50 Matches Won',
    description: 'Claim victory across 50 chess matches.',
    rewardCoins: 500,
    target: 50,
    metric: 'wins',
  },
  {
    id: 'checkmate_master',
    title: 'Checkmate Master',
    description: 'Deliver 15 checkmates across your games.',
    rewardCoins: 250,
    target: 15,
    metric: 'checkmates',
  },
  {
    id: 'tournament_champion',
    title: 'Tournament Champion',
    description: 'Win a Chess King tournament.',
    rewardCoins: 600,
    target: 1,
    metric: 'tournament_wins',
  },
  {
    id: 'daily_streak_master',
    title: 'Daily Streak Master',
    description: 'Maintain a 7-day consecutive login reward streak.',
    rewardCoins: 350,
    target: 7,
    metric: 'streak_days',
  },
];

export const TIMER_PRESETS: TimerPreset[] = [
  { id: 'bullet_1', label: '1 min', category: 'Bullet', minutes: 1, increment: 0 },
  { id: 'blitz_3', label: '3 min', category: 'Blitz', minutes: 3, increment: 0 },
  { id: 'blitz_3_2', label: '3 | 2', category: 'Blitz', minutes: 3, increment: 2 },
  { id: 'blitz_5', label: '5 min', category: 'Blitz', minutes: 5, increment: 0 },
  { id: 'rapid_10', label: '10 min', category: 'Rapid', minutes: 10, increment: 0 },
  { id: 'rapid_15_10', label: '15 | 10', category: 'Rapid', minutes: 15, increment: 10 },
  { id: 'classical_30', label: '30 min', category: 'Classical', minutes: 30, increment: 0 },
];

export const DAILY_REWARD_AMOUNTS = [50, 75, 100, 150, 200, 250, 500];

export const AVATARS: AvatarDef[] = [
  { id: 'king_gold', label: 'Golden King', piece: 'k', bg: '#18181B', fg: '#E5B84B' },
  { id: 'queen_ivory', label: 'Ivory Queen', piece: 'q', bg: '#27272A', fg: '#F5F5F2' },
  { id: 'knight_obsidian', label: 'Obsidian Knight', piece: 'n', bg: '#C89B3C', fg: '#111214' },
  { id: 'rook_slate', label: 'Iron Rook', piece: 'r', bg: '#1E293B', fg: '#F8FAFC' },
  { id: 'bishop_emerald', label: 'Royal Bishop', piece: 'b', bg: '#14532D', fg: '#FEF3C7' },
  { id: 'pawn_crimson', label: 'Vanguard Pawn', piece: 'p', bg: '#450A0A', fg: '#FDE68A' },
];

export const QUICK_CHAT_MESSAGES = [
  'Good luck!',
  'Nice move!',
  'Well played',
  'Thanks for the game!',
  'Rematch?',
  'Check!',
];

export function getBoardTheme(id?: string): BoardTheme {
  return BOARD_THEMES.find((t) => t.id === id) || BOARD_THEMES[0];
}

export function getPieceStyle(id?: string): PieceStyle {
  return PIECE_STYLES.find((s) => s.id === id) || PIECE_STYLES[0];
}

export function getAvatarDef(id?: string): AvatarDef {
  return AVATARS.find((a) => a.id === id) || AVATARS[0];
}

export function calculateLevelFromXp(xp: number): { level: number; currentXp: number; nextLevelXp: number } {
  const safeXp = Math.max(0, xp);
  const level = Math.floor(safeXp / 200) + 1;
  const currentXp = safeXp % 200;
  return { level, currentXp, nextLevelXp: 200 };
}
