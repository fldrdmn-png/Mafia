import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import http from 'node:http';
import path from 'node:path';
import { WebSocketServer, WebSocket } from 'ws';
import { createServer as createViteServer } from 'vite';
import {
  DIAMOND_REF_UZS,
  STARS_PACKAGES,
  type CurrencyKey,
  type GameMode,
  type GraphicsQuality,
  type PassTierReward,
  type RarityKey,
  type RoomVisibility,
  type SeasonConfig,
  type ShopItem,
} from './shared/types.ts';
import {
  hashSecret,
  makeId,
  safeEqualString,
  sanitizeText,
  signSessionToken,
  verifySecret,
  verifySessionToken,
  verifyTelegramInitData,
  type SessionPayload,
} from './server/security.ts';
import { store } from './server/store.ts';
import { GameEngine } from './server/gameEngine.ts';

interface AuthedRequest extends Request {
  session?: SessionPayload;
}

interface WsClientMeta {
  ws: WebSocket;
  userId: string;
  roomId: string | null;
}

const PORT = Number(process.env.PORT || 3000);
const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(express.json({ limit: '512kb' }));

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });
const wsClients = new Map<WebSocket, WsClientMeta>();

const gameEngine = new GameEngine((_roomId, userId, event) => {
  const payload = JSON.stringify(event);
  for (const client of wsClients.values()) {
    if (client.userId === userId && client.ws.readyState === WebSocket.OPEN) {
      client.ws.send(payload);
    }
  }
});

// WebSocket auth + room sync + WebRTC voice signaling relay
wss.on('connection', (ws, req) => {
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  const token = url.searchParams.get('token') || undefined;
  const session = verifySessionToken(token);
  if (!session) {
    ws.close(4001, 'Unauthorized');
    return;
  }

  const meta: WsClientMeta = { ws, userId: session.userId, roomId: null };
  wsClients.set(ws, meta);

  ws.send(JSON.stringify({ type: 'connected', payload: { serverNow: Date.now() } }));

  ws.on('message', (raw) => {
    try {
      const msg = JSON.parse(String(raw)) as { type: string; payload?: Record<string, unknown> };
      if (msg.type === 'room:subscribe' && typeof msg.payload?.roomId === 'string') {
        const roomId = msg.payload.roomId;
        const room = gameEngine.getRoom(roomId);
        if (!room) {
          ws.send(JSON.stringify({ type: 'error', payload: { message: 'Xona topilmadi.' } }));
          return;
        }
        meta.roomId = roomId;
        const joined = gameEngine.joinRoom(roomId, meta.userId);
        if (!joined.ok) {
          ws.send(JSON.stringify({ type: 'error', payload: { message: joined.error } }));
          return;
        }
        ws.send(JSON.stringify({ type: 'room:state', payload: joined.room }));
      } else if (msg.type === 'voice:signal' && meta.roomId && msg.payload) {
        const toUserId = String(msg.payload.toUserId || '');
        if (!gameEngine.canRelayVoiceSignal(meta.roomId, meta.userId, toUserId)) {
          return;
        }
        const relay = JSON.stringify({
          type: 'voice:signal',
          payload: {
            fromUserId: meta.userId,
            signal: msg.payload.signal,
          },
        });
        for (const other of wsClients.values()) {
          if (other.userId === toUserId && other.roomId === meta.roomId && other.ws.readyState === WebSocket.OPEN) {
            other.ws.send(relay);
          }
        }
      }
    } catch {
      // Ignore malformed frame
    }
  });

  ws.on('close', () => {
    if (meta.roomId) {
      gameEngine.setDisconnected(meta.roomId, meta.userId);
    }
    wsClients.delete(ws);
  });
});

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : undefined;
  const session = verifySessionToken(token);
  if (!session) {
    res.status(401).json({ error: 'Sessiya yaroqsiz yoki tugagan.' });
    return;
  }
  req.session = session;
  next();
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction): void {
  requireAuth(req, res, () => {
    if (!req.session?.isAdmin) {
      res.status(403).json({ error: 'Super Admin huquqi talab qilinadi.' });
      return;
    }
    next();
  });
}

// ---------- Health & Public Config ----------
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, serverNow: Date.now() });
});

app.get('/api/config/public', (_req, res) => {
  const state = store.getState();
  res.json({
    telegramAuthConfigured: Boolean(process.env.TELEGRAM_BOT_TOKEN?.trim()),
    adminPasscodeEnvConfigured: Boolean(process.env.ADMIN_PASSCODE?.trim()),
    adminClaimed: Boolean(state.adminCredentialHash),
    diamondRefUzs: state.settings.diamondRefUzs,
    starsPackages: STARS_PACKAGES,
    settings: state.settings,
  });
});

// ---------- Authentication ----------
app.post('/api/auth/telegram', (req, res) => {
  const initData = String(req.body?.initData || '');
  const verified = verifyTelegramInitData(initData);
  if (!verified.ok) {
    res.status(401).json({ error: verified.error });
    return;
  }
  const displayName = [verified.user.firstName, verified.user.lastName].filter(Boolean).join(' ');
  const user = store.getOrCreateUser({
    telegramId: verified.user.id,
    authProvider: 'TELEGRAM',
    displayName: displayName || 'Telegram O‘yinchi',
    username: verified.user.username || `tg_${verified.user.id}`,
  });
  if (user.banned) {
    res.status(403).json({ error: 'Hisobingiz bloklangan.' });
    return;
  }
  const token = signSessionToken({ userId: user.id, isAdmin: false, adminRole: null });
  res.json({ token, user });
});

app.post('/api/auth/guest', (req, res) => {
  if (!store.getState().settings.allowGuestPreview) {
    res.status(403).json({ error: 'Mehmon rejimi vaqtincha yopiq.' });
    return;
  }
  const rawName = sanitizeText(req.body?.displayName, 28);
  const existingUserId = typeof req.body?.existingUserId === 'string' ? req.body.existingUserId : undefined;
  const user = store.getOrCreateUser({
    telegramId: null,
    authProvider: 'GUEST',
    displayName: rawName || 'Sirli Mehmon',
    username: `guest_${makeId('u').slice(-5)}`,
    existingUserId,
  });
  if (user.banned) {
    res.status(403).json({ error: 'Hisobingiz bloklangan.' });
    return;
  }
  const token = signSessionToken({ userId: user.id, isAdmin: false, adminRole: null });
  res.json({ token, user });
});

app.get('/api/me', requireAuth, (req: AuthedRequest, res) => {
  const user = store.getState().users[req.session!.userId];
  if (!user) {
    res.status(404).json({ error: 'Profil topilmadi.' });
    return;
  }
  res.json({
    user,
    isAdmin: req.session!.isAdmin,
    adminRole: req.session!.adminRole,
  });
});

app.patch('/api/me/settings', requireAuth, (req: AuthedRequest, res) => {
  const user = store.getState().users[req.session!.userId];
  if (!user) {
    res.status(404).json({ error: 'Profil topilmadi.' });
    return;
  }
  if (typeof req.body?.displayName === 'string') {
    const clean = sanitizeText(req.body.displayName, 28);
    if (clean.length >= 2) user.displayName = clean;
  }
  if (['MAX', 'NORMAL', 'ECO'].includes(req.body?.qualityPreference)) {
    user.qualityPreference = req.body.qualityPreference as GraphicsQuality;
  }
  if (typeof req.body?.soundMuted === 'boolean') {
    user.soundMuted = req.body.soundMuted;
  }
  store.scheduleSave();
  res.json({ user });
});

app.get('/api/me/matches', requireAuth, (req: AuthedRequest, res) => {
  const uid = req.session!.userId;
  const matches = store
    .getState()
    .matches.filter((m) => m.participants.some((p) => p.userId === uid))
    .slice(0, 30);
  res.json({ matches });
});

// ---------- Rooms & Gameplay ----------
app.get('/api/rooms', requireAuth, (_req, res) => {
  res.json({ rooms: gameEngine.listPublicRooms() });
});

app.post('/api/rooms', requireAuth, (req: AuthedRequest, res) => {
  const room = gameEngine.createRoom({
    name: String(req.body?.name || 'Mafia Xonasi'),
    mode: req.body?.mode === 'RANKED' ? 'RANKED' : 'CLASSIC',
    visibility: req.body?.visibility === 'PRIVATE' ? 'PRIVATE' : 'PUBLIC',
    maxPlayers: Number(req.body?.maxPlayers || 10),
  });
  const joined = gameEngine.joinRoom(room.id, req.session!.userId);
  if (!joined.ok) {
    res.status(400).json({ error: joined.error });
    return;
  }
  res.json({ room: joined.room });
});

app.post('/api/rooms/join-code', requireAuth, (req: AuthedRequest, res) => {
  const code = String(req.body?.code || '');
  const room = gameEngine.findRoomByCode(code);
  if (!room) {
    res.status(404).json({ error: 'Ushbu kodli xona topilmadi.' });
    return;
  }
  const joined = gameEngine.joinRoom(room.id, req.session!.userId);
  if (!joined.ok) {
    res.status(400).json({ error: joined.error });
    return;
  }
  res.json({ room: joined.room });
});

app.post('/api/rooms/:id/join', requireAuth, (req: AuthedRequest, res) => {
  const joined = gameEngine.joinRoom(req.params.id, req.session!.userId);
  if (!joined.ok) {
    res.status(400).json({ error: joined.error });
    return;
  }
  res.json({ room: joined.room });
});

app.post('/api/rooms/:id/leave', requireAuth, (req: AuthedRequest, res) => {
  gameEngine.leaveRoom(req.params.id, req.session!.userId);
  res.json({ ok: true });
});

app.post('/api/rooms/:id/ready', requireAuth, (req: AuthedRequest, res) => {
  const result = gameEngine.toggleReady(req.params.id, req.session!.userId, Boolean(req.body?.ready));
  if (!result.ok) {
    res.status(400).json({ error: result.error });
    return;
  }
  res.json({ ok: true });
});

app.post('/api/rooms/:id/bots', requireAuth, (req: AuthedRequest, res) => {
  const result = gameEngine.addBot(req.params.id);
  if (!result.ok) {
    res.status(400).json({ error: result.error });
    return;
  }
  res.json({ ok: true });
});

app.delete('/api/rooms/:id/bots', requireAuth, (req: AuthedRequest, res) => {
  gameEngine.removeBots(req.params.id);
  res.json({ ok: true });
});

app.post('/api/rooms/:id/action', requireAuth, (req: AuthedRequest, res) => {
  const targetUserId = String(req.body?.targetUserId || '');
  const phaseVersion = Number(req.body?.phaseVersion || 0);
  const result = gameEngine.submitNightAction(req.params.id, req.session!.userId, targetUserId, phaseVersion);
  if (!result.ok) {
    res.status(400).json({ error: result.error });
    return;
  }
  res.json({ ok: true });
});

app.post('/api/rooms/:id/vote', requireAuth, (req: AuthedRequest, res) => {
  const targetUserId = String(req.body?.targetUserId || '');
  const phaseVersion = Number(req.body?.phaseVersion || 0);
  const result = gameEngine.submitDayVote(req.params.id, req.session!.userId, targetUserId, phaseVersion);
  if (!result.ok) {
    res.status(400).json({ error: result.error });
    return;
  }
  res.json({ ok: true });
});

app.post('/api/rooms/:id/chat', requireAuth, (req: AuthedRequest, res) => {
  const result = gameEngine.postChat(req.params.id, req.session!.userId, String(req.body?.text || ''));
  if (!result.ok) {
    res.status(400).json({ error: result.error });
    return;
  }
  res.json({ ok: true });
});

app.post('/api/rooms/:id/reset', requireAuth, (req: AuthedRequest, res) => {
  gameEngine.resetToLobby(req.params.id);
  res.json({ ok: true });
});

// ---------- Social / Reports ----------
app.post('/api/social/report', requireAuth, (req: AuthedRequest, res) => {
  const targetUserId = sanitizeText(req.body?.targetUserId, 48);
  const reason = sanitizeText(req.body?.reason, 200);
  if (!targetUserId || !reason) {
    res.status(400).json({ error: 'Shikoyat sababi va o‘yinchi ko‘rsatilishi kerak.' });
    return;
  }
  store.getState().reports.unshift({
    id: makeId('rpt'),
    reporterId: req.session!.userId,
    targetUserId,
    reason,
    createdAt: new Date().toISOString(),
  });
  store.scheduleSave();
  res.json({ ok: true });
});

// ---------- Economy, Shop & Inventory ----------
app.get('/api/shop', requireAuth, (req: AuthedRequest, res) => {
  const items = store.getState().items.filter((i) => i.active);
  const user = store.getState().users[req.session!.userId];
  res.json({
    items,
    diamondRefUzs: store.getState().settings.diamondRefUzs,
    ledger: store.getState().ledger.filter((l) => l.userId === user?.id).slice(0, 40),
    reconciliation: user ? store.reconcileUserLedger(user.id) : null,
  });
});

app.post('/api/shop/purchase', requireAuth, (req: AuthedRequest, res) => {
  const itemId = String(req.body?.itemId || '');
  const idempotencyKey = sanitizeText(req.body?.idempotencyKey, 80) || makeId('idem');
  const user = store.getState().users[req.session!.userId];
  const item = store.getState().items.find((i) => i.id === itemId && i.active);
  if (!user || !item) {
    res.status(404).json({ error: 'Predmet topilmadi.' });
    return;
  }
  if (user.inventory.some((owned) => owned.itemId === item.id)) {
    res.status(400).json({ error: 'Bu predmet sizda allaqachon mavjud.' });
    return;
  }
  const debit = store.applyBalanceDelta({
    userId: user.id,
    currency: item.currency,
    amount: -item.price,
    reason: `Do‘kon xaridi: ${item.name}`,
    referenceId: item.id,
    idempotencyKey,
  });
  if (!debit.ok) {
    res.status(400).json({ error: debit.error });
    return;
  }
  if (!debit.duplicate) {
    user.inventory.push({
      itemId: item.id,
      acquiredAt: new Date().toISOString(),
      source: 'SHOP',
      equipped: false,
      usesRemaining: null,
    });
    store.addAudit(user.id, user.displayName, 'SHOP_PURCHASE', item.id, `${item.name} (${item.price} ${item.currency})`);
    store.saveNow();
  }
  res.json({ ok: true, user });
});

app.post('/api/inventory/equip', requireAuth, (req: AuthedRequest, res) => {
  const itemId = String(req.body?.itemId || '');
  const user = store.getState().users[req.session!.userId];
  if (!user) {
    res.status(404).json({ error: 'Foydalanuvchi topilmadi.' });
    return;
  }
  const owned = user.inventory.find((i) => i.itemId === itemId);
  const item = store.getState().items.find((i) => i.id === itemId);
  if (!owned || !item) {
    res.status(404).json({ error: 'Predmet inventarda topilmadi.' });
    return;
  }
  if (item.category === 'RELIC') {
    for (const entry of user.inventory) {
      const def = store.getState().items.find((i) => i.id === entry.itemId);
      if (def?.category === 'RELIC') entry.equipped = false;
    }
    owned.equipped = true;
    user.equippedRelicId = item.id;
  } else if (item.category === 'AVATAR') {
    user.avatarKey = item.id;
    owned.equipped = true;
  } else if (item.category === 'FRAME') {
    user.frameKey = item.id;
    owned.equipped = true;
  }
  store.saveNow();
  res.json({ ok: true, user });
});

// ---------- Telegram Stars Payments ----------
app.post('/api/payments/stars/invoice', requireAuth, (req: AuthedRequest, res) => {
  const packageId = String(req.body?.packageId || '');
  const pkg = STARS_PACKAGES.find((p) => p.id === packageId);
  if (!pkg) {
    res.status(400).json({ error: 'Noto‘g‘ri Olmos to‘plami.' });
    return;
  }
  const user = store.getState().users[req.session!.userId];
  const payment = {
    id: makeId('pay'),
    userId: user.id,
    invoicePayload: `stars_${pkg.id}_${makeId('pl')}`,
    starsAmount: pkg.starsAmount,
    diamondsAmount: pkg.diamondsAmount,
    status: 'PENDING' as const,
    telegramChargeId: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  store.getState().payments.unshift(payment);
  store.saveNow();
  res.json({
    payment,
    configured: Boolean(process.env.TELEGRAM_BOT_TOKEN?.trim()),
    note: process.env.TELEGRAM_BOT_TOKEN?.trim()
      ? 'Telegram Stars hisob-fakturasi yaratildi.'
      : 'TELEGRAM_BOT_TOKEN ulanmagan: haqiqiy to‘lov server webhook orqali tasdiqlanadi.',
  });
});

app.post('/api/payments/stars/callback', (req, res) => {
  const webhookSecret = process.env.TELEGRAM_PAYMENT_WEBHOOK_SECRET?.trim();
  const providedSecret = String(req.headers['x-telegram-payment-secret'] || '');
  if (!webhookSecret || !safeEqualString(providedSecret, webhookSecret)) {
    res.status(401).json({ error: 'To‘lov webhook imzosi yaroqsiz.' });
    return;
  }
  const invoicePayload = String(req.body?.invoicePayload || '');
  const telegramChargeId = sanitizeText(req.body?.telegramChargeId, 120);
  if (!invoicePayload || !telegramChargeId) {
    res.status(400).json({ error: 'To‘lov ma’lumotlari to‘liq emas.' });
    return;
  }
  const payment = store.getState().payments.find((p) => p.invoicePayload === invoicePayload);
  if (!payment) {
    res.status(404).json({ error: 'Invoice topilmadi.' });
    return;
  }
  if (payment.status === 'PAID') {
    res.json({ ok: true, duplicate: true });
    return;
  }
  payment.status = 'PAID';
  payment.telegramChargeId = telegramChargeId;
  payment.updatedAt = new Date().toISOString();
  store.applyBalanceDelta({
    userId: payment.userId,
    currency: 'diamonds',
    amount: payment.diamondsAmount,
    reason: `Telegram Stars xaridi (${payment.starsAmount} Stars)`,
    referenceId: payment.id,
    idempotencyKey: `stars_charge_${telegramChargeId}`,
  });
  store.addAudit('telegram_webhook', 'Telegram Stars', 'PAYMENT_PAID', payment.id, `+${payment.diamondsAmount} Olmos`);
  res.json({ ok: true });
});

// ---------- Royale Pass & Versioned Seasons ----------
app.get('/api/pass', requireAuth, (_req, res) => {
  res.json({
    season: store.getActiveSeason(),
    missions: store.getState().missions,
  });
});

app.post('/api/pass/upgrade', requireAuth, (req: AuthedRequest, res) => {
  const user = store.getState().users[req.session!.userId];
  const season = store.getActiveSeason();
  if (!user) {
    res.status(404).json({ error: 'Foydalanuvchi topilmadi.' });
    return;
  }
  if (user.royalePassPremium) {
    res.status(400).json({ error: 'Premium Royale Pass allaqachon faol.' });
    return;
  }
  const debit = store.applyBalanceDelta({
    userId: user.id,
    currency: 'diamonds',
    amount: -season.premiumPriceDiamonds,
    reason: `Royale Pass Premium (${season.name})`,
    referenceId: season.id,
    idempotencyKey: `pass_upgrade_${user.id}_${season.id}_v${season.version}`,
  });
  if (!debit.ok) {
    res.status(400).json({ error: debit.error });
    return;
  }
  user.royalePassPremium = true;
  store.saveNow();
  res.json({ ok: true, user });
});

app.post('/api/pass/claim', requireAuth, (req: AuthedRequest, res) => {
  const tierNum = Number(req.body?.tier || 0);
  const track = req.body?.track === 'PREMIUM' ? 'PREMIUM' : 'FREE';
  const user = store.getState().users[req.session!.userId];
  const season = store.getActiveSeason();
  if (!user) {
    res.status(404).json({ error: 'Foydalanuvchi topilmadi.' });
    return;
  }
  const tierDef = season.tiers.find((t) => t.tier === tierNum);
  if (!tierDef) {
    res.status(404).json({ error: 'Bosqich topilmadi.' });
    return;
  }
  if (track === 'PREMIUM' && !user.royalePassPremium) {
    res.status(403).json({ error: 'Premium yo‘lini ochish talab qilinadi.' });
    return;
  }
  const currentTier = Math.floor(user.royalePassPoints / season.pointsPerTier) + 1;
  if (tierNum > currentTier) {
    res.status(400).json({ error: 'Ushbu bosqich hali ochilmagan.' });
    return;
  }
  const claimKey = `${season.id}:v${season.version}:${tierNum}:${track}`;
  if (user.claimedPassRewards.includes(claimKey)) {
    res.status(400).json({ error: 'Mukofot allaqachon olingan.' });
    return;
  }
  const reward = track === 'PREMIUM' ? tierDef.premiumReward : tierDef.freeReward;
  if (reward.type === 'ITEM' && reward.itemId) {
    if (!user.inventory.some((i) => i.itemId === reward.itemId)) {
      user.inventory.push({
        itemId: reward.itemId,
        acquiredAt: new Date().toISOString(),
        source: 'ROYALE_PASS',
        equipped: false,
        usesRemaining: null,
      });
    }
  } else if (reward.type === 'coins' || reward.type === 'diamonds') {
    store.applyBalanceDelta({
      userId: user.id,
      currency: reward.type,
      amount: reward.amount,
      reason: `Royale Pass ${tierNum}-bosqich (${track})`,
      referenceId: season.id,
      idempotencyKey: `pass_claim_${user.id}_${claimKey}`,
    });
  }
  user.claimedPassRewards.push(claimKey);
  store.saveNow();
  res.json({ ok: true, user });
});

// ---------- Tournaments ----------
app.get('/api/tournaments', requireAuth, (_req, res) => {
  res.json({ tournaments: store.getState().tournaments });
});

app.post('/api/tournaments/:id/join', requireAuth, (req: AuthedRequest, res) => {
  const user = store.getState().users[req.session!.userId];
  const trn = store.getState().tournaments.find((t) => t.id === req.params.id);
  if (!user || !trn) {
    res.status(404).json({ error: 'Turnir topilmadi.' });
    return;
  }
  if (trn.status !== 'OPEN') {
    res.status(400).json({ error: 'Ro‘yxatdan o‘tish yopiq.' });
    return;
  }
  if (trn.reservedDiamonds < trn.prizePoolDiamonds) {
    res.status(400).json({ error: 'Turnir sovrin zaxirasi tasdiqlanmagan.' });
    return;
  }
  if (trn.participantIds.includes(user.id)) {
    res.status(400).json({ error: 'Siz allaqachon ro‘yxatdan o‘tgansiz.' });
    return;
  }
  if (trn.participantIds.length >= trn.maxParticipants) {
    res.status(400).json({ error: 'Turnir joylari to‘lgan.' });
    return;
  }
  if (trn.entryFeeCoins > 0) {
    const debit = store.applyBalanceDelta({
      userId: user.id,
      currency: 'coins',
      amount: -trn.entryFeeCoins,
      reason: `Turnir badali: ${trn.name}`,
      referenceId: trn.id,
      idempotencyKey: `trn_join_${trn.id}_${user.id}`,
    });
    if (!debit.ok) {
      res.status(400).json({ error: debit.error });
      return;
    }
  }
  trn.participantIds.push(user.id);
  store.saveNow();
  res.json({ ok: true, tournament: trn, user });
});

// ---------- Super Admin Auth & Panel ----------
app.post('/api/admin/claim', requireAuth, (req: AuthedRequest, res) => {
  const envPass = process.env.ADMIN_PASSCODE?.trim();
  const state = store.getState();
  if (envPass) {
    res.status(400).json({ error: 'ADMIN_PASSCODE muhit o‘zgaruvchisi orqali sozlangan.' });
    return;
  }
  if (state.adminCredentialHash) {
    res.status(400).json({ error: 'Super Admin paroli allaqachon o‘rnatilgan.' });
    return;
  }
  const password = String(req.body?.password || '');
  if (password.length < 8) {
    res.status(400).json({ error: 'Parol kamida 8 belgidan iborat bo‘lishi kerak.' });
    return;
  }
  state.adminCredentialHash = hashSecret(password);
  store.addAudit(req.session!.userId, 'Super Admin', 'ADMIN_CLAIMED', 'security', 'Birinchi Super Admin paroli o‘rnatildi.');
  store.saveNow();
  const adminToken = signSessionToken({
    userId: req.session!.userId,
    isAdmin: true,
    adminRole: 'SUPER_ADMIN',
  }, 12);
  res.json({ ok: true, token: adminToken });
});

app.post('/api/admin/login', requireAuth, (req: AuthedRequest, res) => {
  const password = String(req.body?.password || '');
  const envPass = process.env.ADMIN_PASSCODE?.trim();
  const state = store.getState();

  let valid = false;
  if (envPass) {
    valid = safeEqualString(password, envPass);
  } else if (state.adminCredentialHash) {
    valid = verifySecret(password, state.adminCredentialHash);
  } else {
    res.status(400).json({ error: 'Avval birinchi Super Admin parolini o‘rnating.' });
    return;
  }

  if (!valid) {
    res.status(401).json({ error: 'Admin paroli noto‘g‘ri.' });
    return;
  }

  store.addAudit(req.session!.userId, 'Super Admin', 'ADMIN_LOGIN', 'panel', 'Super Admin paneliga muvaffaqiyatli kirildi.');
  const adminToken = signSessionToken({
    userId: req.session!.userId,
    isAdmin: true,
    adminRole: 'SUPER_ADMIN',
  }, 12);
  res.json({ ok: true, token: adminToken });
});

app.get('/api/admin/overview', requireAdmin, (_req, res) => {
  const state = store.getState();
  const users = Object.values(state.users);
  const totalCoins = users.reduce((s, u) => s + u.coins, 0);
  const totalDiamonds = users.reduce((s, u) => s + u.diamonds, 0);
  res.json({
    metrics: {
      totalUsers: users.length,
      totalMatches: state.matches.length,
      totalCoins,
      totalDiamonds,
      treasuryReserveDiamonds: state.treasuryReserveDiamonds,
      openReports: state.reports.length,
      diamondRefUzs: state.settings.diamondRefUzs,
    },
    users: users.slice(0, 100),
    items: state.items,
    seasons: state.seasons,
    activeSeasonId: state.activeSeasonId,
    tournaments: state.tournaments,
    ledger: state.ledger.slice(0, 80),
    auditLogs: state.auditLogs.slice(0, 80),
    settings: state.settings,
  });
});

app.post('/api/admin/players/:userId/gift', requireAdmin, (req: AuthedRequest, res) => {
  const currency: CurrencyKey = req.body?.currency === 'coins' ? 'coins' : 'diamonds';
  const amount = Math.round(Number(req.body?.amount || 0));
  const reason = sanitizeText(req.body?.reason, 120) || 'Admin sovg‘asi';
  if (amount <= 0 || amount > 100000) {
    res.status(400).json({ error: 'Miqdor 1–100,000 oralig‘ida bo‘lishi kerak.' });
    return;
  }
  const result = store.applyBalanceDelta({
    userId: req.params.userId,
    currency,
    amount,
    reason,
    referenceId: 'admin_gift',
    idempotencyKey: makeId('admgift'),
  });
  if (!result.ok) {
    res.status(400).json({ error: result.error });
    return;
  }
  store.addAudit(req.session!.userId, 'Super Admin', 'ADMIN_GIFT', req.params.userId, `+${amount} ${currency} — ${reason}`);
  res.json({ ok: true, balance: result.balance });
});

app.post('/api/admin/players/:userId/ban', requireAdmin, (req: AuthedRequest, res) => {
  const target = store.getState().users[req.params.userId];
  if (!target) {
    res.status(404).json({ error: 'O‘yinchi topilmadi.' });
    return;
  }
  target.banned = Boolean(req.body?.banned);
  store.addAudit(
    req.session!.userId,
    'Super Admin',
    target.banned ? 'PLAYER_BANNED' : 'PLAYER_UNBANNED',
    target.id,
    target.displayName,
  );
  store.saveNow();
  res.json({ ok: true, user: target });
});

app.post('/api/admin/items', requireAdmin, (req: AuthedRequest, res) => {
  const rarityList: RarityKey[] = ['Oddiy', 'Noyob', 'Epik', 'Afsonaviy', 'Mifologik'];
  const rarity = rarityList.includes(req.body?.rarity) ? (req.body.rarity as RarityKey) : 'Oddiy';
  const currency: CurrencyKey = req.body?.currency === 'coins' ? 'coins' : 'diamonds';
  const price = Math.max(1, Math.round(Number(req.body?.price || 100)));
  const mechanic = ['COSMETIC_ONLY', 'NIGHT_SHIELD', 'VOTE_WEIGHT_BONUS', 'INVESTIGATION_IMMUNITY', 'REVIVE_TOKEN'].includes(
    req.body?.mechanic,
  )
    ? req.body.mechanic
    : 'COSMETIC_ONLY';

  const item: ShopItem = {
    id: makeId('item'),
    name: sanitizeText(req.body?.name, 50) || 'Yangi Predmet',
    description: sanitizeText(req.body?.description, 220) || 'Super Admin tomonidan yaratilgan predmet.',
    category: ['RELIC', 'AVATAR', 'FRAME', 'TABLE_THEME'].includes(req.body?.category) ? req.body.category : 'RELIC',
    rarity,
    currency,
    price,
    diamondRefUzs: currency === 'diamonds' ? price * DIAMOND_REF_UZS : undefined,
    powerRating: Math.min(100, Math.max(0, Math.round(Number(req.body?.powerRating || 0)))),
    mechanic,
    mechanicSummary: sanitizeText(req.body?.mechanicSummary, 160) || 'Standart mexanika.',
    active: true,
    version: 1,
  };
  store.getState().items.unshift(item);
  store.addAudit(req.session!.userId, 'Super Admin', 'ITEM_CREATED', item.id, `${item.name} (${item.rarity})`);
  store.saveNow();
  res.json({ ok: true, item });
});

app.post('/api/admin/seasons/draft', requireAdmin, (req: AuthedRequest, res) => {
  const tierCount = Math.min(250, Math.max(1, Math.round(Number(req.body?.tierCount || 12))));
  const name = sanitizeText(req.body?.name, 60) || 'Yangi Mavsum';
  const premiumPriceDiamonds = Math.max(10, Math.round(Number(req.body?.premiumPriceDiamonds || 180)));
  const existingMaxVer = Math.max(...store.getState().seasons.map((s) => s.version), 0);
  const tiers: PassTierReward[] = [];
  for (let i = 1; i <= tierCount; i++) {
    tiers.push({
      tier: i,
      freeReward:
        i % 5 === 0
          ? { type: 'diamonds', amount: 20 + i, label: `${20 + i} Olmos` }
          : { type: 'coins', amount: 150 + i * 35, label: `${150 + i * 35} Tanga` },
      premiumReward:
        i % 3 === 0
          ? { type: 'diamonds', amount: 40 + i * 3, label: `${40 + i * 3} Olmos` }
          : { type: 'coins', amount: 350 + i * 60, label: `${350 + i * 60} Tanga` },
    });
  }
  const draft: SeasonConfig = {
    id: makeId('season'),
    version: existingMaxVer + 1,
    name,
    status: 'DRAFT',
    pointsPerTier: 100,
    premiumPriceDiamonds,
    tiers,
    publishedAt: null,
    updatedAt: new Date().toISOString(),
  };
  store.getState().seasons.unshift(draft);
  store.addAudit(req.session!.userId, 'Super Admin', 'SEASON_DRAFT', draft.id, `${draft.name} (${tierCount} bosqich)`);
  store.saveNow();
  res.json({ ok: true, season: draft });
});

app.post('/api/admin/seasons/:id/publish', requireAdmin, (req: AuthedRequest, res) => {
  const state = store.getState();
  const target = state.seasons.find((s) => s.id === req.params.id);
  if (!target) {
    res.status(404).json({ error: 'Mavsum topilmadi.' });
    return;
  }
  for (const s of state.seasons) {
    if (s.status === 'PUBLISHED') s.status = 'ARCHIVED';
  }
  target.status = 'PUBLISHED';
  target.publishedAt = new Date().toISOString();
  target.updatedAt = new Date().toISOString();
  state.activeSeasonId = target.id;
  store.addAudit(req.session!.userId, 'Super Admin', 'SEASON_PUBLISHED', target.id, `${target.name} (v${target.version})`);
  store.saveNow();
  res.json({ ok: true, season: target });
});

app.post('/api/admin/tournaments', requireAdmin, (req: AuthedRequest, res) => {
  const state = store.getState();
  const prizePoolDiamonds = Math.max(0, Math.round(Number(req.body?.prizePoolDiamonds || 0)));
  if (prizePoolDiamonds > state.treasuryReserveDiamonds) {
    res.status(400).json({ error: 'Xazinada turnir sovrini uchun yetarli Olmos zaxirasi yo‘q.' });
    return;
  }
  state.treasuryReserveDiamonds -= prizePoolDiamonds;
  const trn = {
    id: makeId('trn'),
    name: sanitizeText(req.body?.name, 64) || 'Yangi Turnir',
    mode: (req.body?.mode === 'RANKED' ? 'RANKED' : 'CLASSIC') as GameMode,
    status: 'OPEN' as const,
    maxParticipants: Math.min(64, Math.max(4, Math.round(Number(req.body?.maxParticipants || 16)))),
    entryFeeCoins: Math.max(0, Math.round(Number(req.body?.entryFeeCoins || 100))),
    prizePoolDiamonds,
    reservedDiamonds: prizePoolDiamonds,
    payoutCompleted: false,
    participantIds: [],
    winnerId: null,
    startsAt: new Date(Date.now() + 3 * 24 * 3600 * 1000).toISOString(),
    createdAt: new Date().toISOString(),
  };
  state.tournaments.unshift(trn);
  store.addAudit(req.session!.userId, 'Super Admin', 'TOURNAMENT_CREATED', trn.id, `${trn.name} (zaxira: ${prizePoolDiamonds} Olmos)`);
  store.saveNow();
  res.json({ ok: true, tournament: trn });
});

app.patch('/api/admin/settings', requireAdmin, (req: AuthedRequest, res) => {
  const settings = store.getState().settings;
  if (typeof req.body?.maintenanceMode === 'boolean') settings.maintenanceMode = req.body.maintenanceMode;
  if (typeof req.body?.allowGuestPreview === 'boolean') settings.allowGuestPreview = req.body.allowGuestPreview;
  if (typeof req.body?.countdownSeconds === 'number') {
    settings.countdownSeconds = Math.min(15, Math.max(3, Math.round(req.body.countdownSeconds)));
  }
  store.addAudit(req.session!.userId, 'Super Admin', 'SETTINGS_UPDATED', 'platform', JSON.stringify(settings));
  store.saveNow();
  res.json({ ok: true, settings });
});

// Mount Vite in dev or static dist in production
async function bootstrap(): Promise<void> {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`[Mafia Online] Server running on http://localhost:${PORT}`);
  });
}

bootstrap();
