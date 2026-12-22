export type Color = 'w' | 'b';
export type PieceType = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';

export type BoardSquare = `${'a' | 'b' | 'c' | 'd' | 'e' | 'f' | 'g' | 'h'}${1 | 2 | 3 | 4 | 5 | 6 | 7 | 8}`;

export interface Arrow {
  from: string;
  to: string;
  color?: string;
}

export interface Puzzle {
  id: string;
  fen: string;
  moves: string[];
  rating: number;
  themes: string[];
  popularity?: number;
  plays?: number;
}

export type PuzzleLevel = 'easy' | 'medium' | 'hard' | 'expert' | 'mix';
export type PuzzleMode = 'train' | 'rush' | 'daily';

export interface PuzzleThemeGroup {
  id: string;
  label: string;
  icon: string;
  themes: string[];
  description: string;
}

export interface LeaderboardEntry {
  id: string;
  name: string;
  score: number;
  solved: number;
  mode: 'rush' | 'rating';
  createdAt: string;
}

export interface OpeningStep {
  san: string;
  comment: string;
}

export type OpeningCategory = 'open' | 'semi' | 'closed' | 'flank';

export interface Opening {
  id: string;
  name: string;
  eco: string;
  category: OpeningCategory;
  color: Color;
  subtitle: string;
  description: string;
  steps: OpeningStep[];
  ideas: string[];
  difficulty: 1 | 2 | 3;
  accent: string;
  icon: string;
}

export interface TacticQuiz {
  fen: string;
  moves: string[];
  hint: string;
  explanation: string;
}

export interface TacticLesson {
  id: string;
  title: string;
  subtitle: string;
  icon: string;
  group: string;
  theory: string[];
  checklist: string[];
  example: {
    fen: string;
    arrows: Arrow[];
    caption: string;
  };
  quiz: TacticQuiz;
  difficulty: 1 | 2 | 3;
  accent: string;
}

export type GameResult = 'win' | 'draw' | 'loss';
export type GameMode = 'bot' | 'local';

export interface BotProfile {
  id: string;
  name: string;
  title: string;
  avatar: string;
  color: string;
  description: string;
  /** Extra material greed, 0..1. */
  aggression: number;
  /** Randomness injected into move choice, 0..1. */
  noise: number;
}

export type BotLevel = 'novice' | 'amateur' | 'club' | 'master';

/** Runtime parameters that drive the chess engine for one game. */
export interface BotTuning {
  /** Maximum search depth (1..5). */
  depth: number;
  /** Time budget per move in milliseconds. */
  timeMs: number;
  /** Randomness injected into move choice, 0..1. */
  randomness: number;
  /** Probability of a deliberate blunder, 0..0.5. */
  blunderChance: number;
  /** Extra material greed, 0..1. */
  aggression: number;
}

export interface BotLevelConfig {
  id: BotLevel;
  name: string;
  elo: string;
  description: string;
  depth: number;
  randomness: number;
  blunderChance: number;
  timeMs: number;
}

export type TimeControlId = 'unlimited' | '3+2' | '5+0' | '10+0' | '15+10';

export interface TimeControl {
  id: TimeControlId;
  label: string;
  description: string;
  initialMs: number | null;
  incrementMs: number;
}

export type PageId = 'home' | 'play' | 'puzzles' | 'learn' | 'customize';

declare global {
  interface Window {
    __CHESSYFY_CONFIG__?: {
      apiUrl?: string;
    };
  }
}

export interface RatingPoint {
  date: string;
  puzzle?: number;
  online?: number;
}

export interface UserStats {
  gamesPlayed: number;
  wins: number;
  draws: number;
  losses: number;
  onlineGames: number;
  onlineWins: number;
  onlineRating: number;
  puzzlesSolved: number;
  puzzlesFailed: number;
  puzzleRating: number;
  currentStreak: number;
  bestStreak: number;
  rushBest: number;
  rushGames: number;
  openingsDone: number;
  tacticsDone: number;
  brilliantMoves: number;
  analysesCount: number;
  activity: Record<string, number>;
  ratingHistory: RatingPoint[];
}

export interface GameMove {
  san: string;
  from: string;
  to: string;
  promotion?: string;
  color: Color;
}

export type MoveQuality =
  | 'brilliant'
  | 'great'
  | 'best'
  | 'excellent'
  | 'good'
  | 'inaccuracy'
  | 'mistake'
  | 'blunder';

export interface AnalyzedMove {
  ply: number;
  moveNumber: number;
  color: Color;
  san: string;
  from: string;
  to: string;
  promotion?: string;
  fenBefore: string;
  fenAfter: string;
  /** Centipawns from White's point of view (mate scores are clamped to ±MATE_SCORE). */
  evalBefore: number;
  evalAfter: number;
  /** Centipawns lost by the player who made the move. */
  lossCp: number;
  quality: MoveQuality;
  bestSan?: string;
  bestFrom?: string;
  bestTo?: string;
  bestPromotion?: string;
  isBest: boolean;
  isSacrifice: boolean;
  /** Material balance change for the mover in pawns (positive = won material). */
  materialDelta: number;
}

export interface PlayerAnalysis {
  accuracy: number;
  acpl: number;
  counts: Record<MoveQuality, number>;
  brilliant: number;
  blunders: number;
  mistakes: number;
  inaccuracies: number;
}

export interface GameAnalysis {
  moves: AnalyzedMove[];
  evalGraph: number[];
  summary: {
    white: PlayerAnalysis;
    black: PlayerAnalysis;
  };
  depth: number;
  createdAt: string;
}

export interface UserGame {
  id: string;
  mode: 'bot' | 'local' | 'online';
  opponent: string;
  playerColor: Color;
  result: GameResult;
  reason: string;
  pgn: string;
  initialFen?: string;
  finalFen: string;
  moves: GameMove[];
  createdAt: string;
  hasAnalysis?: boolean;
  analysis?: GameAnalysis;
}

export interface ProfileLook {
  avatarGlyph: string;
  avatarColor: string;
  avatarFrame: string;
  banner: string;
  accent: string;
  title: string;
}

export interface PublicUser {
  id: string;
  username: string;
  displayName: string;
  createdAt: string;
  look?: ProfileLook;
  stats: UserStats;
  games: UserGame[];
}
