export type RoleKey =
  | 'DON'
  | 'MAFIA'
  | 'DOCTOR'
  | 'COMMISSIONER'
  | 'BODYGUARD'
  | 'CITIZEN';

export type RarityKey =
  | 'Oddiy'
  | 'Noyob'
  | 'Epik'
  | 'Afsonaviy'
  | 'Mifologik';

export type CurrencyKey = 'coins' | 'diamonds';

export type GameMode = 'CLASSIC' | 'RANKED';

export type RoomVisibility = 'PUBLIC' | 'PRIVATE';

export type GraphicsQuality = 'MAX' | 'NORMAL' | 'ECO';

export type MatchPhase =
  | 'LOBBY'
  | 'COUNTDOWN'
  | 'ROLE_REVEAL'
  | 'NIGHT'
  | 'NIGHT_RESOLVE'
  | 'DAY_DISCUSSION'
  | 'DAY_VOTING'
  | 'ELIMINATION'
  | 'GAME_OVER';

export type AdminPermission =
  | 'SUPER_ADMIN'
  | 'ECONOMY_ADMIN'
  | 'CONTENT_ADMIN'
  | 'MODERATOR';

export const ROLE_META: Record<
  RoleKey,
  { name: string; team: 'MAFIA' | 'TOWN'; shortDesc: string; nightActionLabel?: string }
> = {
  DON: {
    name: 'Don (Mafiya Boshlig‘i)',
    team: 'MAFIA',
    shortDesc: 'Tunda qurbon tanlaydi va Komissarni aniqlash uchun tekshiruv o‘tkazadi.',
    nightActionLabel: 'Nishonni tanlang',
  },
  MAFIA: {
    name: 'Mafiya',
    team: 'MAFIA',
    shortDesc: 'Klan bilan birgalikda tunda bir o‘yinchini yo‘q qilishga ovoz beradi.',
    nightActionLabel: 'Nishonni tanlang',
  },
  DOCTOR: {
    name: 'Shifokor',
    team: 'TOWN',
    shortDesc: 'Har tunda bir o‘yinchini (yoki o‘zini bir marta) hujumdan saqlab qoladi.',
    nightActionLabel: 'Qutqarish uchun tanlang',
  },
  COMMISSIONER: {
    name: 'Komissar',
    team: 'TOWN',
    shortDesc: 'Tunda bir o‘yinchining haqiqiy jamoasini (Mafiya yoki Tinch) tekshiradi.',
    nightActionLabel: 'Tekshirish uchun tanlang',
  },
  BODYGUARD: {
    name: 'Tansoqchi',
    team: 'TOWN',
    shortDesc: 'Tanlangan o‘yinchini tungi hujumdan himoya qiladi.',
    nightActionLabel: 'Himoya uchun tanlang',
  },
  CITIZEN: {
    name: 'Tinch aholi',
    team: 'TOWN',
    shortDesc: 'Kunduzgi muhokama va ovoz berish orqali Mafiyani fosh etadi.',
  },
};

export const RARITY_ORDER: RarityKey[] = [
  'Oddiy',
  'Noyob',
  'Epik',
  'Afsonaviy',
  'Mifologik',
];

export const RARITY_STYLES: Record<RarityKey, { text: string; border: string; accent: string }> = {
  Oddiy: { text: '#CFC8B9', border: 'rgba(207,200,185,0.28)', accent: '#9A9386' },
  Noyob: { text: '#7EA8BE', border: 'rgba(126,168,190,0.38)', accent: '#5D8AA8' },
  Epik: { text: '#B68CD4', border: 'rgba(182,140,212,0.4)', accent: '#8E62B0' },
  Afsonaviy: { text: '#E0C278', border: 'rgba(224,194,120,0.48)', accent: '#C9A24D' },
  Mifologik: { text: '#E69B7B', border: 'rgba(230,155,123,0.55)', accent: '#C96A4B' },
};

export type ItemMechanicType =
  | 'COSMETIC_ONLY'
  | 'NIGHT_SHIELD'
  | 'VOTE_WEIGHT_BONUS'
  | 'INVESTIGATION_IMMUNITY'
  | 'REVIVE_TOKEN';

export interface ShopItem {
  id: string;
  name: string;
  description: string;
  category: 'RELIC' | 'AVATAR' | 'FRAME' | 'TABLE_THEME';
  rarity: RarityKey;
  currency: CurrencyKey;
  price: number;
  diamondRefUzs?: number;
  powerRating: number;
  mechanic: ItemMechanicType;
  mechanicSummary: string;
  imageUrl?: string;
  active: boolean;
  version: number;
}

export interface OwnedItem {
  itemId: string;
  acquiredAt: string;
  source: 'SHOP' | 'ROYALE_PASS' | 'TOURNAMENT' | 'ADMIN_GIFT' | 'STARTER';
  equipped: boolean;
  usesRemaining: number | null;
}

export interface UserProfile {
  id: string;
  playerId: string;
  telegramId: string | null;
  authProvider: 'TELEGRAM' | 'GUEST';
  displayName: string;
  username: string;
  avatarKey: string;
  frameKey: string;
  qualityPreference: GraphicsQuality;
  soundMuted: boolean;
  coins: number;
  diamonds: number;
  rankedRating: number;
  rankedWins: number;
  rankedLosses: number;
  classicWins: number;
  classicLosses: number;
  matchesPlayed: number;
  royalePassPremium: boolean;
  royalePassPoints: number;
  claimedPassRewards: string[];
  inventory: OwnedItem[];
  equippedRelicId: string | null;
  banned: boolean;
  blockedPlayerIds: string[];
  friends: string[];
  createdAt: string;
}

export interface LedgerEntry {
  id: string;
  userId: string;
  currency: CurrencyKey;
  amount: number;
  balanceAfter: number;
  reason: string;
  referenceId: string;
  idempotencyKey: string;
  createdAt: string;
}

export interface PaymentRecord {
  id: string;
  userId: string;
  invoicePayload: string;
  starsAmount: number;
  diamondsAmount: number;
  status: 'PENDING' | 'PAID' | 'REFUNDED' | 'FAILED';
  telegramChargeId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PassTierReward {
  tier: number;
  freeReward: {
    type: CurrencyKey | 'ITEM';
    amount: number;
    itemId?: string;
    label: string;
  };
  premiumReward: {
    type: CurrencyKey | 'ITEM';
    amount: number;
    itemId?: string;
    label: string;
  };
}

export interface SeasonConfig {
  id: string;
  version: number;
  name: string;
  status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
  pointsPerTier: number;
  premiumPriceDiamonds: number;
  tiers: PassTierReward[];
  publishedAt: string | null;
  updatedAt: string;
}

export interface MissionDef {
  id: string;
  title: string;
  description: string;
  target: number;
  rewardPoints: number;
  rewardCoins: number;
}

export interface Tournament {
  id: string;
  name: string;
  mode: GameMode;
  status: 'DRAFT' | 'OPEN' | 'LIVE' | 'COMPLETED' | 'CANCELLED';
  maxParticipants: number;
  entryFeeCoins: number;
  prizePoolDiamonds: number;
  reservedDiamonds: number;
  payoutCompleted: boolean;
  participantIds: string[];
  winnerId: string | null;
  startsAt: string;
  createdAt: string;
}

export interface AuditLogEntry {
  id: string;
  actorId: string;
  actorLabel: string;
  action: string;
  target: string;
  details: string;
  createdAt: string;
}

export interface MatchArchive {
  id: string;
  roomCode: string;
  roomName: string;
  mode: GameMode;
  winner: 'TOWN' | 'MAFIA';
  rounds: number;
  playerCount: number;
  finishedAt: string;
  participants: Array<{
    userId: string;
    displayName: string;
    role: RoleKey;
    survived: boolean;
    won: boolean;
    ratingDelta: number;
    coinsEarned: number;
  }>;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  channel: 'DAY' | 'MAFIA' | 'DEAD' | 'SYSTEM';
  text: string;
  createdAt: string;
}

export interface RoomPlayerView {
  userId: string;
  playerId: string;
  displayName: string;
  avatarKey: string;
  frameKey: string;
  seatIndex: number;
  ready: boolean;
  connected: boolean;
  alive: boolean;
  isBot: boolean;
  equippedRelicName: string | null;
  equippedRelicRarity: RarityKey | null;
  shieldActiveVisible: boolean;
  // Role is strictly populated ONLY for self, Mafia teammates (for Mafia), dead spectators, or GAME_OVER.
  revealedRole: RoleKey | null;
  votesReceived: number;
  isSpeaking: boolean;
}

export interface RoomSummary {
  id: string;
  code: string;
  name: string;
  mode: GameMode;
  visibility: RoomVisibility;
  phase: MatchPhase;
  playerCount: number;
  maxPlayers: number;
  readyCount: number;
  round: number;
  createdAt: string;
}

export interface RoomSnapshot {
  id: string;
  code: string;
  name: string;
  mode: GameMode;
  visibility: RoomVisibility;
  phase: MatchPhase;
  phaseVersion: number;
  phaseEndsAt: number | null;
  serverNow: number;
  round: number;
  maxPlayers: number;
  rosterFrozen: boolean;
  nightDurationSec: number;
  dayDurationSec: number;
  voteDurationSec: number;
  voiceChannel: 'CLOSED' | 'DAY_OPEN' | 'DEAD_ONLY';
  speakingUserId: string | null;
  myRole: RoleKey | null;
  myAlive: boolean;
  mySubmittedTargetId: string | null;
  myInvestigationLog: Array<{ round: number; targetName: string; result: 'MAFIA' | 'TINCH' }>;
  lastResolutionSummary: string | null;
  winner: 'TOWN' | 'MAFIA' | null;
  players: RoomPlayerView[];
  messages: ChatMessage[];
  lastArchive: MatchArchive | null;
}

export interface PlatformSettings {
  diamondRefUzs: number;
  minPlayersToStart: number;
  maxPlayersPerRoom: number;
  countdownSeconds: number;
  maintenanceMode: boolean;
  allowGuestPreview: boolean;
}

export interface StoreState {
  users: Record<string, UserProfile>;
  items: ShopItem[];
  ledger: LedgerEntry[];
  payments: PaymentRecord[];
  seasons: SeasonConfig[];
  activeSeasonId: string;
  missions: MissionDef[];
  tournaments: Tournament[];
  matches: MatchArchive[];
  auditLogs: AuditLogEntry[];
  reports: Array<{
    id: string;
    reporterId: string;
    targetUserId: string;
    reason: string;
    createdAt: string;
  }>;
  idempotencyKeys: Record<string, { response: unknown; createdAt: string }>;
  treasuryReserveDiamonds: number;
  adminCredentialHash: string | null;
  settings: PlatformSettings;
}

export interface StarsPackage {
  id: string;
  label: string;
  starsAmount: number;
  diamondsAmount: number;
  bonusLabel?: string;
}

export const STARS_PACKAGES: StarsPackage[] = [
  { id: 'pack_100', label: 'Boshlang‘ich to‘plam', starsAmount: 50, diamondsAmount: 100 },
  { id: 'pack_300', label: 'Klan to‘plami', starsAmount: 140, diamondsAmount: 300, bonusLabel: '+20 bonus' },
  { id: 'pack_750', label: 'Consigliere to‘plami', starsAmount: 325, diamondsAmount: 750, bonusLabel: '+75 bonus' },
  { id: 'pack_2000', label: 'Don xazinasi', starsAmount: 800, diamondsAmount: 2000, bonusLabel: '+300 bonus' },
];

export const DIAMOND_REF_UZS = 250;
