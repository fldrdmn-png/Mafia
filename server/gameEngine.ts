import {
  ROLE_META,
  type ChatMessage,
  type GameMode,
  type MatchArchive,
  type MatchPhase,
  type RarityKey,
  type RoleKey,
  type RoomPlayerView,
  type RoomSnapshot,
  type RoomSummary,
  type RoomVisibility,
} from '../shared/types.ts';
import { makeId, sanitizeText } from './security.ts';
import { store } from './store.ts';

interface InternalPlayer {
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
  role: RoleKey | null;
  equippedRelicId: string | null;
  equippedRelicName: string | null;
  equippedRelicRarity: RarityKey | null;
  shieldUsed: boolean;
  immunityUsed: boolean;
  reviveUsed: boolean;
  doctorSelfSaved: boolean;
  investigationLog: Array<{ round: number; targetName: string; result: 'MAFIA' | 'TINCH' }>;
}

interface InternalRoom {
  id: string;
  code: string;
  name: string;
  mode: GameMode;
  visibility: RoomVisibility;
  phase: MatchPhase;
  phaseVersion: number;
  phaseEndsAt: number | null;
  round: number;
  maxPlayers: number;
  rosterFrozen: boolean;
  nightDurationSec: number;
  dayDurationSec: number;
  voteDurationSec: number;
  speakingUserId: string | null;
  speakerQueue: string[];
  speakerTimer: NodeJS.Timeout | null;
  players: Map<string, InternalPlayer>;
  nightActions: Map<string, string>; // actorUserId -> targetUserId
  dayVotes: Map<string, string>; // voterUserId -> targetUserId
  messages: ChatMessage[];
  lastResolutionSummary: string | null;
  winner: 'TOWN' | 'MAFIA' | null;
  lastArchive: MatchArchive | null;
  phaseTimer: NodeJS.Timeout | null;
  createdAt: string;
}

type BroadcastFn = (roomId: string, userId: string, event: { type: string; payload: unknown }) => void;

const BOT_NAMES = [
  'Karim', 'Lola', 'Temur', 'Nodira', 'Rustam', 'Malika', 'Sardor', 'Zarina',
  'Bobur', 'Aziza', 'Jasur', 'Dilnoza', 'Otabek', 'Sevara', 'Shohruh', 'Kamola',
  'Farrux', 'Shahnoza', 'Diyor',
];

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function generateRoles(count: number): RoleKey[] {
  const mafiaCount = Math.max(1, Math.floor(count / 3.5));
  const roles: RoleKey[] = ['DON'];
  for (let i = 1; i < mafiaCount; i++) roles.push('MAFIA');
  if (count >= 4) roles.push('DOCTOR');
  if (count >= 5) roles.push('COMMISSIONER');
  if (count >= 8) roles.push('BODYGUARD');
  while (roles.length < count) roles.push('CITIZEN');
  return shuffle(roles);
}

function makeRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export class GameEngine {
  private rooms = new Map<string, InternalRoom>();
  private broadcast: BroadcastFn;

  constructor(broadcast: BroadcastFn) {
    this.broadcast = broadcast;
    this.seedShowcaseRoom();
  }

  private seedShowcaseRoom(): void {
    const room = this.createRoomInternal({
      name: 'Obsidian Kengashi',
      mode: 'CLASSIC',
      visibility: 'PUBLIC',
      maxPlayers: 10,
      nightDurationSec: 20,
      dayDurationSec: 35,
      voteDurationSec: 20,
    });
    // Add 3 waiting players (bots clearly marked) so a single tester can join and immediately test a 4+ player match.
    for (let i = 0; i < 3; i++) {
      this.addBot(room.id);
    }
  }

  private createRoomInternal(opts: {
    name: string;
    mode: GameMode;
    visibility: RoomVisibility;
    maxPlayers: number;
    nightDurationSec?: number;
    dayDurationSec?: number;
    voteDurationSec?: number;
  }): InternalRoom {
    const id = makeId('rm');
    let code = makeRoomCode();
    while (Array.from(this.rooms.values()).some((r) => r.code === code)) {
      code = makeRoomCode();
    }
    const maxPlayers = Math.min(20, Math.max(4, Math.floor(opts.maxPlayers || 10)));
    const room: InternalRoom = {
      id,
      code,
      name: sanitizeText(opts.name, 42) || 'Mafia Xonasi',
      mode: opts.mode === 'RANKED' ? 'RANKED' : 'CLASSIC',
      visibility: opts.visibility === 'PRIVATE' ? 'PRIVATE' : 'PUBLIC',
      phase: 'LOBBY',
      phaseVersion: 1,
      phaseEndsAt: null,
      round: 0,
      maxPlayers,
      rosterFrozen: false,
      nightDurationSec: Math.min(45, Math.max(12, opts.nightDurationSec || 22)),
      dayDurationSec: Math.min(90, Math.max(20, opts.dayDurationSec || 38)),
      voteDurationSec: Math.min(45, Math.max(12, opts.voteDurationSec || 20)),
      speakingUserId: null,
      speakerQueue: [],
      speakerTimer: null,
      players: new Map(),
      nightActions: new Map(),
      dayVotes: new Map(),
      messages: [
        {
          id: makeId('msg'),
          senderId: 'system',
          senderName: 'Tizim',
          channel: 'SYSTEM',
          text: 'Xonaga xush kelibsiz. Kamida 4 o‘yinchi tayyor bo‘lsa, 5 soniyalik sanoq boshlanadi.',
          createdAt: new Date().toISOString(),
        },
      ],
      lastResolutionSummary: null,
      winner: null,
      lastArchive: null,
      phaseTimer: null,
      createdAt: new Date().toISOString(),
    };
    this.rooms.set(id, room);
    return room;
  }

  public createRoom(opts: {
    name: string;
    mode: GameMode;
    visibility: RoomVisibility;
    maxPlayers: number;
  }): RoomSummary {
    const room = this.createRoomInternal(opts);
    return this.toSummary(room);
  }

  public listPublicRooms(): RoomSummary[] {
    return Array.from(this.rooms.values())
      .filter((r) => r.visibility === 'PUBLIC' || r.phase !== 'GAME_OVER')
      .filter((r) => r.visibility === 'PUBLIC')
      .map((r) => this.toSummary(r))
      .sort((a, b) => (a.phase === 'LOBBY' ? -1 : 1) - (b.phase === 'LOBBY' ? -1 : 1));
  }

  public findRoomByCode(code: string): InternalRoom | null {
    const normalized = sanitizeText(code, 10).toUpperCase();
    for (const room of this.rooms.values()) {
      if (room.code === normalized) return room;
    }
    return null;
  }

  public getRoom(roomId: string): InternalRoom | null {
    return this.rooms.get(roomId) || null;
  }

  public toSummary(room: InternalRoom): RoomSummary {
    const players = Array.from(room.players.values());
    return {
      id: room.id,
      code: room.code,
      name: room.name,
      mode: room.mode,
      visibility: room.visibility,
      phase: room.phase,
      playerCount: players.length,
      maxPlayers: room.maxPlayers,
      readyCount: players.filter((p) => p.ready).length,
      round: room.round,
      createdAt: room.createdAt,
    };
  }

  public joinRoom(roomId: string, userId: string): { ok: true; room: RoomSnapshot } | { ok: false; error: string } {
    const room = this.rooms.get(roomId);
    if (!room) return { ok: false, error: 'Xona topilmadi.' };
    const user = store.getState().users[userId];
    if (!user) return { ok: false, error: 'Foydalanuvchi topilmadi.' };
    if (user.banned) return { ok: false, error: 'Hisobingiz bloklangan.' };

    const existing = room.players.get(userId);
    if (existing) {
      existing.connected = true;
      this.emitRoomState(room);
      return { ok: true, room: this.buildSnapshot(room, userId) };
    }

    if (room.rosterFrozen || room.phase !== 'LOBBY') {
      return { ok: false, error: 'O‘yin boshlangan — tarkib muzlatilgan.' };
    }
    if (room.players.size >= room.maxPlayers) {
      return { ok: false, error: 'Xona to‘lgan.' };
    }

    const usedSeats = new Set(Array.from(room.players.values()).map((p) => p.seatIndex));
    let seatIndex = 0;
    while (usedSeats.has(seatIndex)) seatIndex++;

    const relic = user.equippedRelicId
      ? store.getState().items.find((i) => i.id === user.equippedRelicId) || null
      : null;

    room.players.set(userId, {
      userId: user.id,
      playerId: user.playerId,
      displayName: user.displayName,
      avatarKey: user.avatarKey,
      frameKey: user.frameKey,
      seatIndex,
      ready: false,
      connected: true,
      alive: true,
      isBot: false,
      role: null,
      equippedRelicId: relic?.id || null,
      equippedRelicName: relic?.name || null,
      equippedRelicRarity: relic?.rarity || null,
      shieldUsed: false,
      immunityUsed: false,
      reviveUsed: false,
      doctorSelfSaved: false,
      investigationLog: [],
    });

    this.pushMessage(room, 'SYSTEM', 'system', 'Tizim', `${user.displayName} xonaga qo‘shildi.`);
    this.emitRoomState(room);
    return { ok: true, room: this.buildSnapshot(room, userId) };
  }

  public addBot(roomId: string): { ok: true } | { ok: false; error: string } {
    const room = this.rooms.get(roomId);
    if (!room) return { ok: false, error: 'Xona topilmadi.' };
    if (room.rosterFrozen || room.phase !== 'LOBBY') {
      return { ok: false, error: 'Faqat kutish xonasida sinov boti qo‘shish mumkin.' };
    }
    if (room.players.size >= room.maxPlayers) {
      return { ok: false, error: 'Xona to‘lgan.' };
    }

    const usedNames = new Set(Array.from(room.players.values()).map((p) => p.displayName));
    const baseName = BOT_NAMES.find((n) => !usedNames.has(`${n} (Bot)`)) || `O‘yinchi ${room.players.size + 1}`;
    const usedSeats = new Set(Array.from(room.players.values()).map((p) => p.seatIndex));
    let seatIndex = 0;
    while (usedSeats.has(seatIndex)) seatIndex++;

    const botId = makeId('bot');
    room.players.set(botId, {
      userId: botId,
      playerId: `BOT-${String(seatIndex + 1).padStart(2, '0')}`,
      displayName: `${baseName} (Bot)`,
      avatarKey: 'bot',
      frameKey: 'obsidian',
      seatIndex,
      ready: true,
      connected: true,
      alive: true,
      isBot: true,
      role: null,
      equippedRelicId: null,
      equippedRelicName: null,
      equippedRelicRarity: null,
      shieldUsed: false,
      immunityUsed: false,
      reviveUsed: false,
      doctorSelfSaved: false,
      investigationLog: [],
    });

    this.pushMessage(room, 'SYSTEM', 'system', 'Tizim', `${baseName} (Bot) stoldan joy oldi.`);
    this.checkStartCountdown(room);
    this.emitRoomState(room);
    return { ok: true };
  }

  public removeBots(roomId: string): void {
    const room = this.rooms.get(roomId);
    if (!room || room.phase !== 'LOBBY') return;
    for (const [id, p] of room.players) {
      if (p.isBot) room.players.delete(id);
    }
    this.cancelCountdownIfNeeded(room);
    this.emitRoomState(room);
  }

  public leaveRoom(roomId: string, userId: string): void {
    const room = this.rooms.get(roomId);
    if (!room) return;
    const p = room.players.get(userId);
    if (!p) return;

    if (room.phase === 'LOBBY' || room.phase === 'COUNTDOWN' || room.phase === 'GAME_OVER') {
      room.players.delete(userId);
      this.pushMessage(room, 'SYSTEM', 'system', 'Tizim', `${p.displayName} xonani tark etdi.`);
      this.cancelCountdownIfNeeded(room);
    } else {
      p.connected = false;
      this.pushMessage(room, 'SYSTEM', 'system', 'Tizim', `${p.displayName} aloqadan uzildi.`);
    }
    this.emitRoomState(room);
  }

  public setDisconnected(roomId: string, userId: string): void {
    const room = this.rooms.get(roomId);
    if (!room) return;
    const p = room.players.get(userId);
    if (!p) return;
    p.connected = false;
    this.emitRoomState(room);
  }

  public toggleReady(roomId: string, userId: string, ready: boolean): { ok: true } | { ok: false; error: string } {
    const room = this.rooms.get(roomId);
    if (!room) return { ok: false, error: 'Xona topilmadi.' };
    if (room.rosterFrozen) return { ok: false, error: 'Tarkib muzlatilgan.' };
    const p = room.players.get(userId);
    if (!p) return { ok: false, error: 'Siz ushbu xonada emassiz.' };

    p.ready = Boolean(ready);
    this.checkStartCountdown(room);
    this.emitRoomState(room);
    return { ok: true };
  }

  private cancelCountdownIfNeeded(room: InternalRoom): void {
    if (room.phase !== 'COUNTDOWN') return;
    const players = Array.from(room.players.values());
    const minPlayers = store.getState().settings.minPlayersToStart;
    if (players.length < minPlayers || players.some((p) => !p.ready)) {
      if (room.phaseTimer) clearTimeout(room.phaseTimer);
      room.phaseTimer = null;
      room.phase = 'LOBBY';
      room.phaseVersion++;
      room.phaseEndsAt = null;
      this.pushMessage(room, 'SYSTEM', 'system', 'Tizim', 'Tayyorgarlik bekor qilindi — sanoq to‘xtatildi.');
    }
  }

  private checkStartCountdown(room: InternalRoom): void {
    if (room.phase === 'LOBBY') {
      const players = Array.from(room.players.values());
      const minPlayers = store.getState().settings.minPlayersToStart;
      if (players.length >= minPlayers && players.every((p) => p.ready)) {
        const countdownSec = store.getState().settings.countdownSeconds || 5;
        room.phase = 'COUNTDOWN';
        room.phaseVersion++;
        room.phaseEndsAt = Date.now() + countdownSec * 1000;
        this.pushMessage(room, 'SYSTEM', 'system', 'Tizim', `Barcha o‘yinchilar tayyor! O‘yin ${countdownSec} soniyada boshlanadi.`);
        this.schedulePhase(room, countdownSec * 1000, () => this.startMatch(room));
      }
    } else if (room.phase === 'COUNTDOWN') {
      this.cancelCountdownIfNeeded(room);
    }
  }

  private schedulePhase(room: InternalRoom, delayMs: number, fn: () => void): void {
    if (room.phaseTimer) clearTimeout(room.phaseTimer);
    room.phaseTimer = setTimeout(() => {
      room.phaseTimer = null;
      fn();
    }, delayMs);
  }

  private startMatch(room: InternalRoom): void {
    const players = Array.from(room.players.values());
    const minPlayers = store.getState().settings.minPlayersToStart;
    if (players.length < minPlayers || players.some((p) => !p.ready)) {
      room.phase = 'LOBBY';
      room.phaseVersion++;
      room.phaseEndsAt = null;
      this.emitRoomState(room);
      return;
    }

    // Freeze roster and distribute secret roles on the server.
    room.rosterFrozen = true;
    room.round = 1;
    room.winner = null;
    room.lastArchive = null;
    room.lastResolutionSummary = null;
    room.nightActions.clear();
    room.dayVotes.clear();

    const roles = generateRoles(players.length);
    players.forEach((p, idx) => {
      p.role = roles[idx];
      p.alive = true;
      p.shieldUsed = false;
      p.immunityUsed = false;
      p.reviveUsed = false;
      p.doctorSelfSaved = false;
      p.investigationLog = [];
    });

    room.phase = 'ROLE_REVEAL';
    room.phaseVersion++;
    room.phaseEndsAt = Date.now() + 6000;
    this.pushMessage(room, 'SYSTEM', 'system', 'Tizim', 'Tarkib muzlatildi. Har bir o‘yinchiga maxfiy rol berildi.');
    this.emitRoomState(room);

    this.schedulePhase(room, 6000, () => this.beginNight(room));
  }

  private beginNight(room: InternalRoom): void {
    room.phase = 'NIGHT';
    room.phaseVersion++;
    room.nightActions.clear();
    room.dayVotes.clear();
    room.speakingUserId = null;
    if (room.speakerTimer) {
      clearTimeout(room.speakerTimer);
      room.speakerTimer = null;
    }
    room.phaseEndsAt = Date.now() + room.nightDurationSec * 1000;
    this.pushMessage(room, 'SYSTEM', 'system', 'Tizim', `Tun ${room.round} boshlandi. Ovozli aloqa yopildi.`);
    this.emitRoomState(room);

    this.scheduleBotNightActions(room);
    this.schedulePhase(room, room.nightDurationSec * 1000, () => this.resolveNight(room));
  }

  private scheduleBotNightActions(room: InternalRoom): void {
    const alive = Array.from(room.players.values()).filter((p) => p.alive);
    for (const bot of alive) {
      if (!bot.isBot || !bot.role || bot.role === 'CITIZEN') continue;
      const candidates =
        bot.role === 'MAFIA' || bot.role === 'DON'
          ? alive.filter((t) => t.role !== 'MAFIA' && t.role !== 'DON')
          : bot.role === 'DOCTOR'
            ? alive
            : alive.filter((t) => t.userId !== bot.userId);
      if (candidates.length === 0) continue;
      const pick = candidates[Math.floor(Math.random() * candidates.length)];
      room.nightActions.set(bot.userId, pick.userId);
    }
  }

  public submitNightAction(
    roomId: string,
    userId: string,
    targetUserId: string,
    phaseVersion: number,
  ): { ok: true } | { ok: false; error: string } {
    const room = this.rooms.get(roomId);
    if (!room) return { ok: false, error: 'Xona topilmadi.' };
    if (room.phase !== 'NIGHT' || room.phaseVersion !== phaseVersion) {
      return { ok: false, error: 'Tungi harakat muddati o‘tgan yoki bosqich mos emas.' };
    }
    const actor = room.players.get(userId);
    const target = room.players.get(targetUserId);
    if (!actor || !actor.alive) return { ok: false, error: 'Siz harakat qila olmaysiz.' };
    if (!target || !target.alive) return { ok: false, error: 'Nishon tirik o‘yinchi bo‘lishi kerak.' };
    if (!actor.role || actor.role === 'CITIZEN') {
      return { ok: false, error: 'Tinch aholida tungi harakat yo‘q.' };
    }
    if (actor.role === 'DOCTOR' && target.userId === actor.userId && actor.doctorSelfSaved) {
      return { ok: false, error: 'Shifokor o‘zini faqat bir marta davolay oladi.' };
    }

    room.nightActions.set(userId, targetUserId);
    this.emitRoomState(room);

    // If all alive actors with night roles submitted, resolve early after a brief beat for snappy gameplay.
    const requiredActors = Array.from(room.players.values()).filter(
      (p) => p.alive && !p.isBot && p.role && p.role !== 'CITIZEN',
    );
    if (requiredActors.length > 0 && requiredActors.every((p) => room.nightActions.has(p.userId))) {
      this.schedulePhase(room, 900, () => this.resolveNight(room));
    }
    return { ok: true };
  }

  private resolveNight(room: InternalRoom): void {
    const alive = Array.from(room.players.values()).filter((p) => p.alive);
    const protectedIds = new Set<string>();
    const mafiaVotes = new Map<string, number>();

    // 1. Protect & Heal
    for (const p of alive) {
      const targetId = room.nightActions.get(p.userId);
      if (!targetId) continue;
      if (p.role === 'DOCTOR') {
        protectedIds.add(targetId);
        if (targetId === p.userId) p.doctorSelfSaved = true;
      } else if (p.role === 'BODYGUARD') {
        protectedIds.add(targetId);
      } else if (p.role === 'MAFIA' || p.role === 'DON') {
        const weight = p.role === 'DON' ? 2 : 1;
        mafiaVotes.set(targetId, (mafiaVotes.get(targetId) || 0) + weight);
      }
    }

    // 2. Determine Mafia target
    let killTargetId: string | null = null;
    let highestVotes = 0;
    for (const [tid, count] of mafiaVotes.entries()) {
      if (count > highestVotes) {
        highestVotes = count;
        killTargetId = tid;
      }
    }

    // 3. Apply Kill respecting Protect/Heal and transparent Premium Item mechanics
    let summary = 'Bu tunda hech kim halok bo‘lmadi.';
    if (killTargetId) {
      const victim = room.players.get(killTargetId);
      if (victim && victim.alive) {
        if (protectedIds.has(victim.userId)) {
          summary = 'Tunda hujum bo‘ldi, ammo Shifokor yoki Tansoqchi qurbonni saqlab qoldi!';
        } else {
          const itemDef = victim.equippedRelicId
            ? store.getState().items.find((i) => i.id === victim.equippedRelicId)
            : null;
          let savedByItem = false;
          if (itemDef && itemDef.mechanic === 'NIGHT_SHIELD' && !victim.shieldUsed) {
            const chance = itemDef.rarity === 'Afsonaviy' ? 1.0 : 0.4;
            if (Math.random() <= chance) {
              victim.shieldUsed = true;
              savedByItem = true;
              summary = 'Tunda hujum bo‘ldi, ammo himoya buyumi zarbani qaytardi!';
            }
          } else if (itemDef && itemDef.mechanic === 'REVIVE_TOKEN' && !victim.reviveUsed) {
            victim.reviveUsed = true;
            savedByItem = true;
            summary = 'Sirli kuch hujumni bekor qildi — barcha o‘yinchilar tongga omon yetdi!';
          }

          if (!savedByItem) {
            victim.alive = false;
            summary = `Tunda ${victim.displayName} halok bo‘ldi.`;
          }
        }
      }
    }

    // 4. Investigations (Commissioner & Don)
    for (const p of alive) {
      if (!p.alive) continue;
      const targetId = room.nightActions.get(p.userId);
      if (!targetId) continue;
      const target = room.players.get(targetId);
      if (!target) continue;
      if (p.role === 'COMMISSIONER') {
        const itemDef = target.equippedRelicId
          ? store.getState().items.find((i) => i.id === target.equippedRelicId)
          : null;
        let isMafia = target.role === 'MAFIA' || target.role === 'DON';
        if (isMafia && itemDef?.mechanic === 'INVESTIGATION_IMMUNITY' && !target.immunityUsed) {
          target.immunityUsed = true;
          isMafia = false;
        }
        p.investigationLog.unshift({
          round: room.round,
          targetName: target.displayName,
          result: isMafia ? 'MAFIA' : 'TINCH',
        });
      }
    }

    room.lastResolutionSummary = summary;
    room.phase = 'NIGHT_RESOLVE';
    room.phaseVersion++;
    room.phaseEndsAt = Date.now() + 4500;
    this.pushMessage(room, 'SYSTEM', 'system', 'Tizim', summary);

    const win = this.checkWinCondition(room);
    this.emitRoomState(room);

    if (win) {
      this.schedulePhase(room, 3500, () => this.finishMatch(room, win));
    } else {
      this.schedulePhase(room, 4500, () => this.beginDayDiscussion(room));
    }
  }

  private beginDayDiscussion(room: InternalRoom): void {
    room.phase = 'DAY_DISCUSSION';
    room.phaseVersion++;
    room.dayVotes.clear();
    room.phaseEndsAt = Date.now() + room.dayDurationSec * 1000;
    const aliveIds = Array.from(room.players.values())
      .filter((p) => p.alive)
      .sort((a, b) => a.seatIndex - b.seatIndex)
      .map((p) => p.userId);
    room.speakerQueue = [...aliveIds];
    this.advanceSpeaker(room);
    this.pushMessage(room, 'SYSTEM', 'system', 'Tizim', `Kunduz ${room.round} boshlandi. Ovozli aloqa ochildi.`);
    this.emitRoomState(room);

    this.schedulePhase(room, room.dayDurationSec * 1000, () => this.beginVoting(room));
  }

  private advanceSpeaker(room: InternalRoom): void {
    if (room.phase !== 'DAY_DISCUSSION') return;
    if (room.speakerTimer) clearTimeout(room.speakerTimer);
    if (room.speakerQueue.length === 0) {
      room.speakingUserId = null;
      return;
    }
    const nextId = room.speakerQueue.shift() || null;
    room.speakingUserId = nextId;
    const perSpeakerMs = Math.max(4000, Math.floor((room.dayDurationSec * 1000) / Math.max(2, room.players.size)));
    room.speakerTimer = setTimeout(() => {
      this.advanceSpeaker(room);
      this.emitRoomState(room);
    }, perSpeakerMs);
  }

  private beginVoting(room: InternalRoom): void {
    room.phase = 'DAY_VOTING';
    room.phaseVersion++;
    room.dayVotes.clear();
    room.speakingUserId = null;
    if (room.speakerTimer) {
      clearTimeout(room.speakerTimer);
      room.speakerTimer = null;
    }
    room.phaseEndsAt = Date.now() + room.voteDurationSec * 1000;
    this.pushMessage(room, 'SYSTEM', 'system', 'Tizim', 'Maxfiy ovoz berish boshlandi. Ovozli aloqa yopildi.');
    this.emitRoomState(room);

    // Bots cast realistic random day votes
    const alive = Array.from(room.players.values()).filter((p) => p.alive);
    for (const bot of alive) {
      if (!bot.isBot) continue;
      const options = alive.filter((t) => t.userId !== bot.userId);
      if (options.length > 0) {
        room.dayVotes.set(bot.userId, options[Math.floor(Math.random() * options.length)].userId);
      }
    }

    this.schedulePhase(room, room.voteDurationSec * 1000, () => this.resolveVoting(room));
  }

  public submitDayVote(
    roomId: string,
    userId: string,
    targetUserId: string,
    phaseVersion: number,
  ): { ok: true } | { ok: false; error: string } {
    const room = this.rooms.get(roomId);
    if (!room) return { ok: false, error: 'Xona topilmadi.' };
    if (room.phase !== 'DAY_VOTING' || room.phaseVersion !== phaseVersion) {
      return { ok: false, error: 'Ovoz berish muddati tugagan.' };
    }
    const voter = room.players.get(userId);
    const target = room.players.get(targetUserId);
    if (!voter || !voter.alive) return { ok: false, error: 'Faqat tirik o‘yinchilar ovoz berishi mumkin.' };
    if (!target || !target.alive) return { ok: false, error: 'Noto‘g‘ri nishon.' };
    if (target.userId === voter.userId) return { ok: false, error: 'O‘zingizga ovoz bera olmaysiz.' };

    room.dayVotes.set(userId, targetUserId);
    this.emitRoomState(room);

    const aliveHumans = Array.from(room.players.values()).filter((p) => p.alive && !p.isBot);
    if (aliveHumans.length > 0 && aliveHumans.every((p) => room.dayVotes.has(p.userId))) {
      this.schedulePhase(room, 900, () => this.resolveVoting(room));
    }
    return { ok: true };
  }

  private resolveVoting(room: InternalRoom): void {
    const tallies = new Map<string, number>();
    for (const [voterId, targetId] of room.dayVotes.entries()) {
      const voter = room.players.get(voterId);
      if (!voter || !voter.alive) continue;
      let weight = 1;
      if (voter.equippedRelicId) {
        const item = store.getState().items.find((i) => i.id === voter.equippedRelicId);
        if (item?.mechanic === 'VOTE_WEIGHT_BONUS') weight = 2;
      }
      tallies.set(targetId, (tallies.get(targetId) || 0) + weight);
    }

    let topId: string | null = null;
    let maxVotes = 0;
    let tie = false;
    for (const [tid, count] of tallies.entries()) {
      if (count > maxVotes) {
        maxVotes = count;
        topId = tid;
        tie = false;
      } else if (count === maxVotes && maxVotes > 0) {
        tie = true;
      }
    }

    let summary = 'Ovozlar teng keldi — hech kim chetlashtirilmadi.';
    if (topId && !tie) {
      const eliminated = room.players.get(topId);
      if (eliminated && eliminated.alive) {
        eliminated.alive = false;
        summary = `${eliminated.displayName} kengash qarori bilan chetlashtirildi.`;
      }
    }

    room.lastResolutionSummary = summary;
    room.phase = 'ELIMINATION';
    room.phaseVersion++;
    room.phaseEndsAt = Date.now() + 4500;
    this.pushMessage(room, 'SYSTEM', 'system', 'Tizim', summary);

    const win = this.checkWinCondition(room);
    this.emitRoomState(room);

    if (win) {
      this.schedulePhase(room, 3500, () => this.finishMatch(room, win));
    } else {
      room.round++;
      this.schedulePhase(room, 4500, () => this.beginNight(room));
    }
  }

  private checkWinCondition(room: InternalRoom): 'TOWN' | 'MAFIA' | null {
    const alive = Array.from(room.players.values()).filter((p) => p.alive);
    const mafiaAlive = alive.filter((p) => p.role === 'MAFIA' || p.role === 'DON').length;
    const townAlive = alive.length - mafiaAlive;
    if (mafiaAlive === 0) return 'TOWN';
    if (mafiaAlive >= townAlive) return 'MAFIA';
    return null;
  }

  private finishMatch(room: InternalRoom, winner: 'TOWN' | 'MAFIA'): void {
    if (room.phaseTimer) {
      clearTimeout(room.phaseTimer);
      room.phaseTimer = null;
    }
    if (room.speakerTimer) {
      clearTimeout(room.speakerTimer);
      room.speakerTimer = null;
    }

    room.phase = 'GAME_OVER';
    room.phaseVersion++;
    room.phaseEndsAt = null;
    room.winner = winner;
    room.speakingUserId = null;

    const participants: MatchArchive['participants'] = [];
    for (const p of room.players.values()) {
      const team = p.role ? ROLE_META[p.role].team : 'TOWN';
      const won = team === winner;
      const ratingDelta = room.mode === 'RANKED' ? (won ? 24 : -14) : 0;
      const coinsEarned = won ? 180 : 65;

      if (!p.isBot && store.getState().users[p.userId]) {
        const user = store.getState().users[p.userId];
        user.matchesPlayed += 1;
        user.royalePassPoints += won ? 85 : 35;
        if (room.mode === 'RANKED') {
          user.rankedRating = Math.max(100, user.rankedRating + ratingDelta);
          if (won) user.rankedWins += 1;
          else user.rankedLosses += 1;
        } else {
          if (won) user.classicWins += 1;
          else user.classicLosses += 1;
        }
        store.applyBalanceDelta({
          userId: user.id,
          currency: 'coins',
          amount: coinsEarned,
          reason: `${room.mode} o‘yin mukofoti (${won ? 'G‘alaba' : 'Ishtirok'})`,
          referenceId: room.id,
          idempotencyKey: `match_${room.id}_${room.round}_${user.id}`,
        });
      }

      participants.push({
        userId: p.userId,
        displayName: p.displayName,
        role: p.role || 'CITIZEN',
        survived: p.alive,
        won,
        ratingDelta,
        coinsEarned,
      });
    }

    const archive: MatchArchive = {
      id: makeId('mch'),
      roomCode: room.code,
      roomName: room.name,
      mode: room.mode,
      winner,
      rounds: room.round,
      playerCount: room.players.size,
      finishedAt: new Date().toISOString(),
      participants,
    };
    room.lastArchive = archive;
    store.archiveMatch(archive);

    this.pushMessage(
      room,
      'SYSTEM',
      'system',
      'Tizim',
      `O‘yin yakunlandi! G‘olib: ${winner === 'TOWN' ? 'Tinch aholi' : 'Mafiya klani'}.`,
    );
    this.emitRoomState(room);
  }

  public resetToLobby(roomId: string): void {
    const room = this.rooms.get(roomId);
    if (!room) return;
    if (room.phase !== 'GAME_OVER') return;
    room.phase = 'LOBBY';
    room.phaseVersion++;
    room.phaseEndsAt = null;
    room.rosterFrozen = false;
    room.round = 0;
    room.winner = null;
    room.nightActions.clear();
    room.dayVotes.clear();
    for (const p of room.players.values()) {
      p.alive = true;
      p.role = null;
      p.ready = p.isBot;
      p.shieldUsed = false;
      p.immunityUsed = false;
      p.reviveUsed = false;
      p.doctorSelfSaved = false;
      p.investigationLog = [];
    }
    this.emitRoomState(room);
  }

  public postChat(
    roomId: string,
    userId: string,
    textRaw: string,
  ): { ok: true } | { ok: false; error: string } {
    const room = this.rooms.get(roomId);
    if (!room) return { ok: false, error: 'Xona topilmadi.' };
    const sender = room.players.get(userId);
    if (!sender) return { ok: false, error: 'Xonada emassiz.' };

    const text = sanitizeText(textRaw, 240);
    if (!text) return { ok: false, error: 'Xabar bo‘sh.' };

    let channel: ChatMessage['channel'] = 'DAY';
    if (!sender.alive && room.phase !== 'GAME_OVER') {
      channel = 'DEAD';
    } else if (room.phase === 'NIGHT') {
      if (sender.role === 'MAFIA' || sender.role === 'DON') {
        channel = 'MAFIA';
      } else {
        return { ok: false, error: 'Tunda umumiy chat yopiq.' };
      }
    } else if (room.phase === 'DAY_VOTING') {
      return { ok: false, error: 'Ovoz berish vaqtida chat yopiq.' };
    }

    this.pushMessage(room, channel, sender.userId, sender.displayName, text);
    this.emitRoomState(room);
    return { ok: true };
  }

  public canRelayVoiceSignal(roomId: string, fromUserId: string, toUserId: string): boolean {
    const room = this.rooms.get(roomId);
    if (!room) return false;
    const from = room.players.get(fromUserId);
    const to = room.players.get(toUserId);
    if (!from || !to) return false;

    if (!from.alive && !to.alive) return true; // Isolated dead room voice
    if (from.alive && to.alive && room.phase === 'DAY_DISCUSSION') return true;
    return false;
  }

  private pushMessage(
    room: InternalRoom,
    channel: ChatMessage['channel'],
    senderId: string,
    senderName: string,
    text: string,
  ): void {
    room.messages.push({
      id: makeId('msg'),
      senderId,
      senderName,
      channel,
      text,
      createdAt: new Date().toISOString(),
    });
    if (room.messages.length > 100) {
      room.messages.splice(0, room.messages.length - 100);
    }
  }

  public buildSnapshot(room: InternalRoom, viewerUserId: string): RoomSnapshot {
    const viewer = room.players.get(viewerUserId) || null;
    const viewerIsMafia = viewer?.role === 'MAFIA' || viewer?.role === 'DON';
    const revealAll = room.phase === 'GAME_OVER' || (viewer ? !viewer.alive : false);

    const voteCounts = new Map<string, number>();
    if (room.phase === 'DAY_VOTING' || room.phase === 'ELIMINATION') {
      for (const targetId of room.dayVotes.values()) {
        voteCounts.set(targetId, (voteCounts.get(targetId) || 0) + 1);
      }
    }

    const players: RoomPlayerView[] = Array.from(room.players.values())
      .sort((a, b) => a.seatIndex - b.seatIndex)
      .map((p) => {
        const isSelf = p.userId === viewerUserId;
        const isMafiaMate = viewerIsMafia && (p.role === 'MAFIA' || p.role === 'DON');
        const showRole = revealAll || isSelf || isMafiaMate;
        return {
          userId: p.userId,
          playerId: p.playerId,
          displayName: p.displayName,
          avatarKey: p.avatarKey,
          frameKey: p.frameKey,
          seatIndex: p.seatIndex,
          ready: p.ready,
          connected: p.connected,
          alive: p.alive,
          isBot: p.isBot,
          equippedRelicName: p.equippedRelicName,
          equippedRelicRarity: p.equippedRelicRarity,
          shieldActiveVisible: false, // Never leak secret shield state to opponents
          revealedRole: showRole ? p.role : null,
          votesReceived: room.phase === 'DAY_VOTING' ? (isSelf ? 0 : 0) : voteCounts.get(p.userId) || 0,
          isSpeaking: room.speakingUserId === p.userId,
        };
      });

    // Strict channel isolation: living town never sees MAFIA or DEAD chats!
    const visibleMessages = room.messages.filter((m) => {
      if (m.channel === 'SYSTEM' || m.channel === 'DAY') return true;
      if (m.channel === 'MAFIA') return viewerIsMafia || revealAll;
      if (m.channel === 'DEAD') return revealAll;
      return false;
    });

    const voiceChannel: RoomSnapshot['voiceChannel'] =
      viewer && !viewer.alive && room.phase !== 'GAME_OVER'
        ? 'DEAD_ONLY'
        : room.phase === 'DAY_DISCUSSION' || room.phase === 'LOBBY'
          ? 'DAY_OPEN'
          : 'CLOSED';

    const mySubmittedTargetId =
      room.phase === 'NIGHT'
        ? room.nightActions.get(viewerUserId) || null
        : room.phase === 'DAY_VOTING'
          ? room.dayVotes.get(viewerUserId) || null
          : null;

    return {
      id: room.id,
      code: room.code,
      name: room.name,
      mode: room.mode,
      visibility: room.visibility,
      phase: room.phase,
      phaseVersion: room.phaseVersion,
      phaseEndsAt: room.phaseEndsAt,
      serverNow: Date.now(),
      round: room.round,
      maxPlayers: room.maxPlayers,
      rosterFrozen: room.rosterFrozen,
      nightDurationSec: room.nightDurationSec,
      dayDurationSec: room.dayDurationSec,
      voteDurationSec: room.voteDurationSec,
      voiceChannel,
      speakingUserId: room.speakingUserId,
      myRole: viewer?.role || null,
      myAlive: viewer?.alive ?? true,
      mySubmittedTargetId,
      myInvestigationLog: viewer?.investigationLog || [],
      lastResolutionSummary: room.lastResolutionSummary,
      winner: room.winner,
      players,
      messages: visibleMessages,
      lastArchive: room.lastArchive,
    };
  }

  public emitRoomState(room: InternalRoom): void {
    for (const p of room.players.values()) {
      if (p.isBot) continue;
      this.broadcast(room.id, p.userId, {
        type: 'room:state',
        payload: this.buildSnapshot(room, p.userId),
      });
    }
  }
}
