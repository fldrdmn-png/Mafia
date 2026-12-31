import fs from 'node:fs';
import path from 'node:path';
import {
  DIAMOND_REF_UZS,
  type AuditLogEntry,
  type CurrencyKey,
  type MatchArchive,
  type PassTierReward,
  type SeasonConfig,
  type ShopItem,
  type StoreState,
  type UserProfile,
} from '../shared/types.ts';
import { makeId } from './security.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.join(DATA_DIR, 'store.json');

function buildDefaultTiers(): PassTierReward[] {
  const tiers: PassTierReward[] = [];
  for (let i = 1; i <= 12; i++) {
    tiers.push({
      tier: i,
      freeReward:
        i % 4 === 0
          ? { type: 'diamonds', amount: 15 + i * 2, label: `${15 + i * 2} Olmos` }
          : { type: 'coins', amount: 150 + i * 40, label: `${150 + i * 40} Tanga` },
      premiumReward:
        i === 12
          ? {
              type: 'ITEM',
              amount: 1,
              itemId: 'item_mythic_signet',
              label: 'Mifologik Don Muhri',
            }
          : i % 3 === 0
            ? { type: 'diamonds', amount: 45 + i * 5, label: `${45 + i * 5} Olmos` }
            : { type: 'coins', amount: 400 + i * 75, label: `${400 + i * 75} Tanga` },
    });
  }
  return tiers;
}

function buildSeedItems(): ShopItem[] {
  return [
    {
      id: 'item_bronze_shield',
      name: 'Bronza Qalqon',
      description: 'Tungi dastlabki hujumni yumshatishga mo‘ljallangan klassik himoya buyumi.',
      category: 'RELIC',
      rarity: 'Oddiy',
      currency: 'coins',
      price: 600,
      powerRating: 18,
      mechanic: 'NIGHT_SHIELD',
      mechanicSummary: 'Bir o‘yinda 1 marta tungi hujumni to‘sish ehtimoli (40%).',
      active: true,
      version: 1,
    },
    {
      id: 'item_silver_mask',
      name: 'Kumush Niqob',
      description: 'Kunduzgi yig‘ilishda shaxsingizni yashiruvchi nozik bezakli niqob.',
      category: 'RELIC',
      rarity: 'Noyob',
      currency: 'coins',
      price: 1500,
      powerRating: 38,
      mechanic: 'INVESTIGATION_IMMUNITY',
      mechanicSummary: 'Birinchi tekshiruvda Komissarga "TINCH" natijasini qaytaradi.',
      active: true,
      version: 1,
    },
    {
      id: 'item_gold_signet',
      name: 'Oltin Klan Uzugi',
      description: 'Oila ichidagi nufuzni oshiruvchi antiqa oltin muhr.',
      category: 'RELIC',
      rarity: 'Epik',
      currency: 'diamonds',
      price: 120,
      diamondRefUzs: 120 * DIAMOND_REF_UZS,
      powerRating: 64,
      mechanic: 'VOTE_WEIGHT_BONUS',
      mechanicSummary: 'Kunduzgi ovoz berishda ovozingiz +1 qo‘shimcha og‘irlikka ega.',
      active: true,
      version: 1,
    },
    {
      id: 'item_legend_ledger',
      name: 'Afsonaviy Qalqon',
      description: 'Har qanday birinchi tungi suiqasddan kafolatlangan himoya.',
      category: 'RELIC',
      rarity: 'Afsonaviy',
      currency: 'diamonds',
      price: 280,
      diamondRefUzs: 280 * DIAMOND_REF_UZS,
      powerRating: 85,
      mechanic: 'NIGHT_SHIELD',
      mechanicSummary: 'Bir o‘yinda 1 marta tungi hujumdan 100% kafolatlangan himoya.',
      active: true,
      version: 1,
    },
    {
      id: 'item_mythic_signet',
      name: 'Mifologik Don Muhri',
      description: 'Eng yuqori martaba va eng kuchli tungi qayta tirilish qobiliyatiga ega buyum.',
      category: 'RELIC',
      rarity: 'Mifologik',
      currency: 'diamonds',
      price: 550,
      diamondRefUzs: 550 * DIAMOND_REF_UZS,
      powerRating: 100,
      mechanic: 'REVIVE_TOKEN',
      mechanicSummary: 'O‘yin davomida bir marta yo‘q qilinishdan avtomatik qayta tirilish (eng yuqori ustunlik).',
      imageUrl: '/src/assets/images/item_mythic_crest_1798718341569.jpg',
      active: true,
      version: 1,
    },
    {
      id: 'avatar_don_classic',
      name: 'Obsidian Don Portreti',
      description: 'Klassik shlyapa va qora palto kiygan sirli Don qiyofasi.',
      category: 'AVATAR',
      rarity: 'Epik',
      currency: 'diamonds',
      price: 90,
      diamondRefUzs: 90 * DIAMOND_REF_UZS,
      powerRating: 0,
      mechanic: 'COSMETIC_ONLY',
      mechanicSummary: 'Faqat vizual avatar ko‘rinishi.',
      imageUrl: '/src/assets/images/avatar_don_portrait_1798718342432.jpg',
      active: true,
      version: 1,
    },
    {
      id: 'frame_antique_gold',
      name: 'Antiqa Oltin Ramka',
      description: 'Profil va o‘yin stolidagi ismingiz atrofida nozik oltin hoshiya.',
      category: 'FRAME',
      rarity: 'Noyob',
      currency: 'coins',
      price: 900,
      powerRating: 0,
      mechanic: 'COSMETIC_ONLY',
      mechanicSummary: 'Faqat vizual ramka bezagi.',
      active: true,
      version: 1,
    },
    {
      id: 'theme_mahogany_royale',
      name: 'Qizil Velvet Stol Mavzusi',
      description: '3D Mafia Mansion zalidagi qimmatbaho yog‘och va qizil baxmal uyg‘unligi.',
      category: 'TABLE_THEME',
      rarity: 'Afsonaviy',
      currency: 'diamonds',
      price: 190,
      diamondRefUzs: 190 * DIAMOND_REF_UZS,
      powerRating: 0,
      mechanic: 'COSMETIC_ONLY',
      mechanicSummary: 'Faqat 3D zal bezagi.',
      active: true,
      version: 1,
    },
  ];
}

function createInitialStore(): StoreState {
  const seasonV1: SeasonConfig = {
    id: 'season_1',
    version: 1,
    name: 'Mavsum 1: Obsidian Soyasi',
    status: 'PUBLISHED',
    pointsPerTier: 100,
    premiumPriceDiamonds: 180,
    tiers: buildDefaultTiers(),
    publishedAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  return {
    users: {},
    items: buildSeedItems(),
    ledger: [],
    payments: [],
    seasons: [seasonV1],
    activeSeasonId: seasonV1.id,
    missions: [
      {
        id: 'm_play_1',
        title: 'Birinchi uchrashuv',
        description: 'Istalgan rejimda 1 ta o‘yinni yakunlang.',
        target: 1,
        rewardPoints: 120,
        rewardCoins: 200,
      },
      {
        id: 'm_win_1',
        title: 'Oila g‘alabasi',
        description: 'Mafiya yoki Tinch aholi jamoasi bilan g‘alaba qozoning.',
        target: 1,
        rewardPoints: 180,
        rewardCoins: 350,
      },
      {
        id: 'm_ranked_3',
        title: 'Ranked sinovi',
        description: 'Ranked rejimida ishtirok etib, reytingingizni sinang.',
        target: 3,
        rewardPoints: 300,
        rewardCoins: 600,
      },
    ],
    tournaments: [
      {
        id: 'trn_grand_council',
        name: 'Toshkent Grand Council Kubogi',
        mode: 'RANKED',
        status: 'OPEN',
        maxParticipants: 16,
        entryFeeCoins: 250,
        prizePoolDiamonds: 2000,
        reservedDiamonds: 2000,
        payoutCompleted: false,
        participantIds: [],
        winnerId: null,
        startsAt: new Date(Date.now() + 2 * 24 * 3600 * 1000).toISOString(),
        createdAt: new Date().toISOString(),
      },
      {
        id: 'trn_midnight_classic',
        name: 'Yarim Tun Klassik Turniri',
        mode: 'CLASSIC',
        status: 'OPEN',
        maxParticipants: 12,
        entryFeeCoins: 100,
        prizePoolDiamonds: 800,
        reservedDiamonds: 800,
        payoutCompleted: false,
        participantIds: [],
        winnerId: null,
        startsAt: new Date(Date.now() + 5 * 24 * 3600 * 1000).toISOString(),
        createdAt: new Date().toISOString(),
      },
    ],
    matches: [],
    auditLogs: [
      {
        id: makeId('aud'),
        actorId: 'system',
        actorLabel: 'Tizim',
        action: 'SYSTEM_INIT',
        target: 'platform',
        details: 'Mafia Online v1 sxemasi, Mavsum 1 va turnir zaxiralari ishga tushirildi.',
        createdAt: new Date().toISOString(),
      },
    ],
    reports: [],
    idempotencyKeys: {},
    treasuryReserveDiamonds: 25000,
    adminCredentialHash: null,
    settings: {
      diamondRefUzs: DIAMOND_REF_UZS,
      minPlayersToStart: 4,
      maxPlayersPerRoom: 20,
      countdownSeconds: 5,
      maintenanceMode: false,
      allowGuestPreview: true,
    },
  };
}

class StoreService {
  private state: StoreState;
  private saveTimer: NodeJS.Timeout | null = null;

  constructor() {
    this.state = this.load();
  }

  private load(): StoreState {
    try {
      if (fs.existsSync(STORE_PATH)) {
        const raw = fs.readFileSync(STORE_PATH, 'utf8');
        const parsed = JSON.parse(raw) as StoreState;
        if (parsed && parsed.users && parsed.items && parsed.seasons) {
          return parsed;
        }
      }
    } catch (err) {
      console.error('[store] Failed to read store.json, starting fresh:', err);
    }
    const fresh = createInitialStore();
    this.flushSync(fresh);
    return fresh;
  }

  private flushSync(snapshot: StoreState = this.state): void {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      const tmpPath = `${STORE_PATH}.tmp`;
      fs.writeFileSync(tmpPath, JSON.stringify(snapshot, null, 2), 'utf8');
      fs.renameSync(tmpPath, STORE_PATH);
    } catch (err) {
      console.error('[store] Atomic write failed:', err);
    }
  }

  public scheduleSave(): void {
    if (this.saveTimer) return;
    this.saveTimer = setTimeout(() => {
      this.saveTimer = null;
      this.flushSync();
    }, 150);
  }

  public saveNow(): void {
    if (this.saveTimer) {
      clearTimeout(this.saveTimer);
      this.saveTimer = null;
    }
    this.flushSync();
  }

  public getState(): StoreState {
    return this.state;
  }

  public getActiveSeason(): SeasonConfig {
    const found = this.state.seasons.find((s) => s.id === this.state.activeSeasonId);
    return found || this.state.seasons[0];
  }

  public addAudit(actorId: string, actorLabel: string, action: string, target: string, details: string): AuditLogEntry {
    const entry: AuditLogEntry = {
      id: makeId('aud'),
      actorId,
      actorLabel,
      action,
      target,
      details,
      createdAt: new Date().toISOString(),
    };
    this.state.auditLogs.unshift(entry);
    if (this.state.auditLogs.length > 500) {
      this.state.auditLogs.length = 500;
    }
    this.scheduleSave();
    return entry;
  }

  public getOrCreateUser(params: {
    telegramId: string | null;
    authProvider: 'TELEGRAM' | 'GUEST';
    displayName: string;
    username: string;
    existingUserId?: string;
  }): UserProfile {
    if (params.existingUserId && this.state.users[params.existingUserId]) {
      return this.state.users[params.existingUserId];
    }
    if (params.telegramId) {
      const existing = Object.values(this.state.users).find(
        (u) => u.telegramId === params.telegramId,
      );
      if (existing) {
        existing.displayName = params.displayName || existing.displayName;
        existing.username = params.username || existing.username;
        this.scheduleSave();
        return existing;
      }
    }

    const id = makeId('usr');
    const numericTail = String(100000 + (Object.keys(this.state.users).length + 1) * 73).slice(-6);
    const user: UserProfile = {
      id,
      playerId: `MAF-${numericTail}`,
      telegramId: params.telegramId,
      authProvider: params.authProvider,
      displayName: params.displayName,
      username: params.username,
      avatarKey: 'default',
      frameKey: 'obsidian',
      qualityPreference: 'NORMAL',
      soundMuted: false,
      coins: 1200,
      diamonds: 60,
      rankedRating: 1000,
      rankedWins: 0,
      rankedLosses: 0,
      classicWins: 0,
      classicLosses: 0,
      matchesPlayed: 0,
      royalePassPremium: false,
      royalePassPoints: 140,
      claimedPassRewards: [],
      inventory: [
        {
          itemId: 'item_bronze_shield',
          acquiredAt: new Date().toISOString(),
          source: 'STARTER',
          equipped: true,
          usesRemaining: null,
        },
      ],
      equippedRelicId: 'item_bronze_shield',
      banned: false,
      blockedPlayerIds: [],
      friends: [],
      createdAt: new Date().toISOString(),
    };
    this.state.users[id] = user;

    this.state.ledger.unshift(
      {
        id: makeId('led'),
        userId: id,
        currency: 'coins',
        amount: 1200,
        balanceAfter: 1200,
        reason: 'Boshlang‘ich Tanga bonusi',
        referenceId: 'signup',
        idempotencyKey: `signup_coins_${id}`,
        createdAt: user.createdAt,
      },
      {
        id: makeId('led'),
        userId: id,
        currency: 'diamonds',
        amount: 60,
        balanceAfter: 60,
        reason: 'Boshlang‘ich Olmos bonusi',
        referenceId: 'signup',
        idempotencyKey: `signup_diamonds_${id}`,
        createdAt: user.createdAt,
      },
    );

    this.saveNow();
    return user;
  }

  /**
   * Atomically credits or debits a user balance with immutable ledger entry and idempotency protection.
   */
  public applyBalanceDelta(params: {
    userId: string;
    currency: CurrencyKey;
    amount: number;
    reason: string;
    referenceId: string;
    idempotencyKey: string;
  }): { ok: true; balance: number; duplicate?: boolean } | { ok: false; error: string } {
    if (!Number.isFinite(params.amount) || params.amount === 0) {
      return { ok: false, error: 'Miqdor noto‘g‘ri.' };
    }
    const existingLedger = this.state.ledger.find(
      (l) => l.idempotencyKey === params.idempotencyKey,
    );
    const user = this.state.users[params.userId];
    if (!user) return { ok: false, error: 'Foydalanuvchi topilmadi.' };
    if (existingLedger) {
      return {
        ok: true,
        balance: params.currency === 'coins' ? user.coins : user.diamonds,
        duplicate: true,
      };
    }

    const current = params.currency === 'coins' ? user.coins : user.diamonds;
    const next = Math.round(current + params.amount);
    if (next < 0) {
      return {
        ok: false,
        error:
          params.currency === 'coins'
            ? 'Tangalar yetarli emas.'
            : 'Olmoslar yetarli emas.',
      };
    }

    if (params.currency === 'coins') {
      user.coins = next;
    } else {
      user.diamonds = next;
    }

    this.state.ledger.unshift({
      id: makeId('led'),
      userId: user.id,
      currency: params.currency,
      amount: Math.round(params.amount),
      balanceAfter: next,
      reason: params.reason,
      referenceId: params.referenceId,
      idempotencyKey: params.idempotencyKey,
      createdAt: new Date().toISOString(),
    });
    if (this.state.ledger.length > 2000) {
      this.state.ledger.length = 2000;
    }
    this.saveNow();
    return { ok: true, balance: next };
  }

  public reconcileUserLedger(userId: string): {
    coinsExpected: number;
    coinsActual: number;
    diamondsExpected: number;
    diamondsActual: number;
    balanced: boolean;
  } | null {
    const user = this.state.users[userId];
    if (!user) return null;
    let coinsExpected = 0;
    let diamondsExpected = 0;
    for (const entry of this.state.ledger) {
      if (entry.userId !== userId) continue;
      if (entry.currency === 'coins') coinsExpected += entry.amount;
      else diamondsExpected += entry.amount;
    }
    return {
      coinsExpected,
      coinsActual: user.coins,
      diamondsExpected,
      diamondsActual: user.diamonds,
      balanced: coinsExpected === user.coins && diamondsExpected === user.diamonds,
    };
  }

  public archiveMatch(archive: MatchArchive): void {
    this.state.matches.unshift(archive);
    if (this.state.matches.length > 200) {
      this.state.matches.length = 200;
    }
    this.scheduleSave();
  }
}

export const store = new StoreService();
