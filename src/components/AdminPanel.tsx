import { useEffect, useState } from 'react';
import {
  Ban,
  Gift,
  Plus,
  RefreshCw,
  Shield,
  Trophy,
} from 'lucide-react';
import {
  RARITY_ORDER,
  type AuditLogEntry,
  type ItemMechanicType,
  type LedgerEntry,
  type PlatformSettings,
  type RarityKey,
  type SeasonConfig,
  type ShopItem,
  type Tournament,
  type UserProfile,
} from '../../shared/types.ts';
import { apiFetch, getAdminToken, setAdminToken } from '../lib/api.ts';

interface AdminPanelProps {
  adminEnvConfigured: boolean;
  adminClaimed: boolean;
  onNotify: (msg: string, type?: 'ok' | 'err') => void;
  onRefreshPublicData: () => Promise<void>;
}

interface AdminOverview {
  metrics: {
    totalUsers: number;
    totalMatches: number;
    totalCoins: number;
    totalDiamonds: number;
    treasuryReserveDiamonds: number;
    openReports: number;
    diamondRefUzs: number;
  };
  users: UserProfile[];
  items: ShopItem[];
  seasons: SeasonConfig[];
  activeSeasonId: string;
  tournaments: Tournament[];
  ledger: LedgerEntry[];
  auditLogs: AuditLogEntry[];
  settings: PlatformSettings;
}

export function AdminPanel({
  adminEnvConfigured,
  adminClaimed,
  onNotify,
  onRefreshPublicData,
}: AdminPanelProps) {
  const [authed, setAuthed] = useState(Boolean(getAdminToken()));
  const [claimed, setClaimed] = useState(adminClaimed);
  const [password, setPassword] = useState('');
  const [authBusy, setAuthBusy] = useState(false);

  const [tab, setTab] = useState<'DASH' | 'PLAYERS' | 'PASS' | 'ITEMS' | 'TRN' | 'AUDIT'>('DASH');
  const [data, setData] = useState<AdminOverview | null>(null);

  // Forms
  const [seasonName, setSeasonName] = useState('Mavsum 2: Oltin Qo‘rg‘on');
  const [seasonTiers, setSeasonTiers] = useState(120);
  const [seasonPrice, setSeasonPrice] = useState(200);

  const [itemName, setItemName] = useState('');
  const [itemRarity, setItemRarity] = useState<RarityKey>('Afsonaviy');
  const [itemPrice, setItemPrice] = useState(250);
  const [itemMechanic, setItemMechanic] = useState<ItemMechanicType>('NIGHT_SHIELD');
  const [itemPower, setItemPower] = useState(80);

  const [trnName, setTrnName] = useState('Samarqand Grand Masters');
  const [trnPrize, setTrnPrize] = useState(1500);

  const loadOverview = async () => {
    try {
      const res = await apiFetch<AdminOverview>('/api/admin/overview', {}, true);
      setData(res);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Admin ma’lumoti yuklanmadi', 'err');
      setAuthed(false);
    }
  };

  useEffect(() => {
    if (authed) loadOverview();
  }, [authed]);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthBusy(true);
    try {
      const endpoint = !adminEnvConfigured && !claimed ? '/api/admin/claim' : '/api/admin/login';
      const res = await apiFetch<{ ok: true; token: string }>(endpoint, {
        method: 'POST',
        body: JSON.stringify({ password }),
      });
      setAdminToken(res.token);
      setClaimed(true);
      setAuthed(true);
      setPassword('');
      onNotify('Super Admin paneli ochildi.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Kirish xatosi', 'err');
    } finally {
      setAuthBusy(false);
    }
  };

  const giftPlayer = async (userId: string) => {
    try {
      await apiFetch(
        `/api/admin/players/${userId}/gift`,
        {
          method: 'POST',
          body: JSON.stringify({ currency: 'diamonds', amount: 100, reason: 'Super Admin sovg‘asi' }),
        },
        true,
      );
      onNotify('100 Olmos yuborildi va auditga yozildi.');
      await loadOverview();
      await onRefreshPublicData();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Xatolik', 'err');
    }
  };

  const toggleBan = async (u: UserProfile) => {
    try {
      await apiFetch(
        `/api/admin/players/${u.id}/ban`,
        {
          method: 'POST',
          body: JSON.stringify({ banned: !u.banned }),
        },
        true,
      );
      onNotify(u.banned ? 'O‘yinchi blokdan chiqarildi.' : 'O‘yinchi bloklandi.');
      await loadOverview();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Xatolik', 'err');
    }
  };

  const createDraftSeason = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch(
        '/api/admin/seasons/draft',
        {
          method: 'POST',
          body: JSON.stringify({
            name: seasonName,
            tierCount: seasonTiers,
            premiumPriceDiamonds: seasonPrice,
          }),
        },
        true,
      );
      onNotify('Yangi mavsum loyihasi (DRAFT) yaratildi.');
      await loadOverview();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Xatolik', 'err');
    }
  };

  const publishSeason = async (id: string) => {
    try {
      await apiFetch(`/api/admin/seasons/${id}/publish`, { method: 'POST' }, true);
      onNotify('Mavsum nashr etildi. Eski ma’lumotlar arxivda saqlandi.');
      await loadOverview();
      await onRefreshPublicData();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Xatolik', 'err');
    }
  };

  const createItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemName.trim()) return;
    try {
      await apiFetch(
        '/api/admin/items',
        {
          method: 'POST',
          body: JSON.stringify({
            name: itemName,
            rarity: itemRarity,
            currency: 'diamonds',
            price: itemPrice,
            powerRating: itemPower,
            mechanic: itemMechanic,
            mechanicSummary: `${itemMechanic} mexanikasi (kuch: ${itemPower}/100).`,
          }),
        },
        true,
      );
      setItemName('');
      onNotify('Yangi predmet do‘konga qo‘shildi.');
      await loadOverview();
      await onRefreshPublicData();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Xatolik', 'err');
    }
  };

  const createTournament = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch(
        '/api/admin/tournaments',
        {
          method: 'POST',
          body: JSON.stringify({
            name: trnName,
            mode: 'RANKED',
            maxParticipants: 16,
            entryFeeCoins: 200,
            prizePoolDiamonds: trnPrize,
          }),
        },
        true,
      );
      onNotify('Turnir yaratildi va sovrin xazinadan zaxiralandi.');
      await loadOverview();
      await onRefreshPublicData();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Xatolik', 'err');
    }
  };

  if (!authed) {
    const firstRun = !adminEnvConfigured && !claimed;
    return (
      <div className="mx-auto flex max-w-md flex-col justify-center px-4 py-14">
        <div className="smoky-panel-solid rounded-2xl p-6">
          <div className="flex items-center gap-2 text-[#e0c278]">
            <Shield className="h-5 w-5" />
            <h1 className="font-display text-xl font-semibold text-[#f4f0e7]">
              Super Admin Paneli
            </h1>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-[#8f897d]">
            {firstRun
              ? 'ADMIN_PASSCODE sozlanmagan. Birinchi kirishda o‘z Super Admin parolingizni o‘rnating (kamida 8 belgi, scrypt bilan shifrlanadi).'
              : 'Himoyalangan boshqaruv bo‘limiga kirish uchun Super Admin parolini kiriting.'}
          </p>
          <form onSubmit={handleAuth} className="mt-5 space-y-3">
            <input
              type="password"
              required
              minLength={firstRun ? 8 : 1}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={firstRun ? 'Yangi admin paroli (min 8 belgi)' : 'Admin paroli'}
              className="h-11 w-full rounded-lg border border-white/10 bg-[#0d0d11] px-3 text-sm text-[#f4f0e7] focus:border-[#c9a24d] focus:outline-none"
            />
            <button
              type="submit"
              disabled={authBusy}
              className="h-11 w-full rounded-xl bg-[#c9a24d] text-xs font-semibold text-[#09090b] transition hover:bg-[#e0c278] disabled:opacity-50"
            >
              {authBusy ? 'Tekshirilmoqda...' : firstRun ? 'Parolni o‘rnatish va kirish' : 'Kirish'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 lg:px-6">
      <div className="flex flex-col gap-3 border-b border-white/10 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold text-[#f4f0e7] sm:text-3xl">
            Super Admin Boshqaruvi
          </h1>
          <p className="mt-1 text-xs text-[#8f897d]">
            Draft → Publish → Archive jarayoni, xazina zaxirasi va o‘zgarmas audit jurnali.
          </p>
        </div>
        <button
          type="button"
          onClick={loadOverview}
          className="flex h-9 w-fit items-center gap-1.5 rounded-lg border border-white/10 bg-[#15151a] px-3 text-xs text-[#cfc8b9] hover:border-[#c9a24d]/40"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>Yangilash</span>
        </button>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1.5">
        {(
          [
            { id: 'DASH', label: 'Umumiy' },
            { id: 'PLAYERS', label: 'O‘yinchilar' },
            { id: 'PASS', label: 'Royale Pass Builder' },
            { id: 'ITEMS', label: 'Predmetlar' },
            { id: 'TRN', label: 'Turnirlar' },
            { id: 'AUDIT', label: 'Audit va Ledger' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              tab === t.id
                ? 'bg-[#c9a24d] text-[#09090b]'
                : 'border border-white/10 bg-[#141418] text-[#8f897d] hover:text-[#f4f0e7]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {data && tab === 'DASH' && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="smoky-panel-solid rounded-xl p-4">
            <p className="text-xs text-[#8f897d]">O‘yinchilar</p>
            <p className="font-mono-num mt-1 text-2xl font-semibold text-[#f4f0e7]">
              {data.metrics.totalUsers}
            </p>
          </div>
          <div className="smoky-panel-solid rounded-xl p-4">
            <p className="text-xs text-[#8f897d]">Yakunlangan o‘yinlar</p>
            <p className="font-mono-num mt-1 text-2xl font-semibold text-[#f4f0e7]">
              {data.metrics.totalMatches}
            </p>
          </div>
          <div className="smoky-panel-solid rounded-xl p-4">
            <p className="text-xs text-[#8f897d]">Xazina zaxirasi</p>
            <p className="font-mono-num mt-1 text-2xl font-semibold text-[#e0c278]">
              {data.metrics.treasuryReserveDiamonds.toLocaleString()} Olmos
            </p>
          </div>
          <div className="smoky-panel-solid rounded-xl p-4">
            <p className="text-xs text-[#8f897d]">Aylanma Tangalar</p>
            <p className="font-mono-num mt-1 text-2xl font-semibold text-[#cfc8b9]">
              {data.metrics.totalCoins.toLocaleString()}
            </p>
          </div>
        </div>
      )}

      {data && tab === 'PLAYERS' && (
        <div className="smoky-panel-solid overflow-x-auto rounded-2xl">
          <table className="w-full min-w-[640px] text-left text-xs">
            <thead className="border-b border-white/10 text-[#8f897d]">
              <tr>
                <th className="px-4 py-3">Player ID</th>
                <th className="px-4 py-3">Ism</th>
                <th className="px-4 py-3">Balans</th>
                <th className="px-4 py-3">Reyting</th>
                <th className="px-4 py-3 text-right">Amallar</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {data.users.map((u) => (
                <tr key={u.id}>
                  <td className="font-mono-num px-4 py-3 text-[#c9a24d]">{u.playerId}</td>
                  <td className="px-4 py-3 text-[#f4f0e7]">
                    {u.displayName} {u.banned ? '(Bloklangan)' : ''}
                  </td>
                  <td className="font-mono-num px-4 py-3 text-[#cfc8b9]">
                    {u.coins} T · {u.diamonds} O
                  </td>
                  <td className="font-mono-num px-4 py-3 text-[#e0c278]">{u.rankedRating}</td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => giftPlayer(u.id)}
                        className="flex items-center gap-1 rounded-lg border border-[#c9a24d]/35 px-2.5 py-1 text-[11px] text-[#e0c278] hover:bg-[#c9a24d] hover:text-[#09090b]"
                      >
                        <Gift className="h-3 w-3" />
                        <span>+100 Olmos</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleBan(u)}
                        className="flex items-center gap-1 rounded-lg border border-white/10 px-2.5 py-1 text-[11px] text-[#cfc8b9] hover:border-[#9f2d2d]"
                      >
                        <Ban className="h-3 w-3" />
                        <span>{u.banned ? 'Ochish' : 'Blok'}</span>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {data && tab === 'PASS' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <form onSubmit={createDraftSeason} className="smoky-panel-solid space-y-4 rounded-2xl p-5 lg:col-span-5">
            <h2 className="font-display text-lg font-semibold text-[#f4f0e7]">
              Yangi mavsum yaratish
            </h2>
            <p className="text-xs text-[#8f897d]">
              Bosqichlar soni 100 bilan cheklanmagan — 1 dan 250 gacha belgilashingiz mumkin.
            </p>
            <input
              type="text"
              value={seasonName}
              onChange={(e) => setSeasonName(e.target.value)}
              placeholder="Mavsum nomi"
              className="h-10 w-full rounded-lg border border-white/10 bg-[#0d0d11] px-3 text-xs text-[#f4f0e7]"
            />
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] text-[#8f897d]">Bosqichlar soni</label>
                <input
                  type="number"
                  min={1}
                  max={250}
                  value={seasonTiers}
                  onChange={(e) => setSeasonTiers(Number(e.target.value))}
                  className="font-mono-num mt-1 h-10 w-full rounded-lg border border-white/10 bg-[#0d0d11] px-3 text-xs text-[#f4f0e7]"
                />
              </div>
              <div>
                <label className="text-[11px] text-[#8f897d]">Premium narxi (Olmos)</label>
                <input
                  type="number"
                  min={10}
                  value={seasonPrice}
                  onChange={(e) => setSeasonPrice(Number(e.target.value))}
                  className="font-mono-num mt-1 h-10 w-full rounded-lg border border-white/10 bg-[#0d0d11] px-3 text-xs text-[#f4f0e7]"
                />
              </div>
            </div>
            <button
              type="submit"
              className="flex h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-[#c9a24d] text-xs font-semibold text-[#09090b]"
            >
              <Plus className="h-4 w-4" />
              <span>Draft sifatida saqlash</span>
            </button>
          </form>

          <div className="space-y-3 lg:col-span-7">
            {data.seasons.map((s) => (
              <div
                key={s.id}
                className="smoky-panel-solid flex flex-wrap items-center justify-between gap-3 rounded-xl p-4"
              >
                <div>
                  <p className="text-xs text-[#c9a24d]">
                    v{s.version} · {s.status} · {s.tiers.length} bosqich
                  </p>
                  <p className="font-display text-base font-semibold text-[#f4f0e7]">{s.name}</p>
                </div>
                {s.status !== 'PUBLISHED' && (
                  <button
                    type="button"
                    onClick={() => publishSeason(s.id)}
                    className="rounded-lg border border-[#c9a24d]/40 px-3.5 py-1.5 text-xs font-semibold text-[#e0c278] hover:bg-[#c9a24d] hover:text-[#09090b]"
                  >
                    Nashr etish
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {data && tab === 'ITEMS' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <form onSubmit={createItem} className="smoky-panel-solid space-y-3 rounded-2xl p-5 lg:col-span-5">
            <h2 className="font-display text-lg font-semibold text-[#f4f0e7]">
              Predmet yaratish
            </h2>
            <input
              type="text"
              required
              value={itemName}
              onChange={(e) => setItemName(e.target.value)}
              placeholder="Predmet nomi"
              className="h-10 w-full rounded-lg border border-white/10 bg-[#0d0d11] px-3 text-xs text-[#f4f0e7]"
            />
            <div className="grid grid-cols-2 gap-3">
              <select
                value={itemRarity}
                onChange={(e) => setItemRarity(e.target.value as RarityKey)}
                className="h-10 rounded-lg border border-white/10 bg-[#0d0d11] px-2 text-xs text-[#f4f0e7]"
              >
                {RARITY_ORDER.map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
              <select
                value={itemMechanic}
                onChange={(e) => setItemMechanic(e.target.value as ItemMechanicType)}
                className="h-10 rounded-lg border border-white/10 bg-[#0d0d11] px-2 text-xs text-[#f4f0e7]"
              >
                <option value="NIGHT_SHIELD">Tungi qalqon</option>
                <option value="VOTE_WEIGHT_BONUS">Ovoz +1 og‘irlik</option>
                <option value="INVESTIGATION_IMMUNITY">Tekshiruv immuniteti</option>
                <option value="REVIVE_TOKEN">Qayta tirilish</option>
                <option value="COSMETIC_ONLY">Faqat kosmetik</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input
                type="number"
                min={1}
                value={itemPrice}
                onChange={(e) => setItemPrice(Number(e.target.value))}
                placeholder="Narx (Olmos)"
                className="font-mono-num h-10 rounded-lg border border-white/10 bg-[#0d0d11] px-3 text-xs text-[#f4f0e7]"
              />
              <input
                type="number"
                min={0}
                max={100}
                value={itemPower}
                onChange={(e) => setItemPower(Number(e.target.value))}
                placeholder="Kuch (0-100)"
                className="font-mono-num h-10 rounded-lg border border-white/10 bg-[#0d0d11] px-3 text-xs text-[#f4f0e7]"
              />
            </div>
            <button
              type="submit"
              className="h-10 w-full rounded-xl bg-[#c9a24d] text-xs font-semibold text-[#09090b]"
            >
              Qo‘shish
            </button>
          </form>

          <div className="space-y-2 lg:col-span-7">
            {data.items.map((item) => (
              <div
                key={item.id}
                className="smoky-panel-solid flex items-center justify-between rounded-xl px-4 py-3 text-xs"
              >
                <div>
                  <span className="font-semibold text-[#f4f0e7]">{item.name}</span>
                  <span className="ml-2 text-[#8f897d]">{item.rarity} · {item.mechanic}</span>
                </div>
                <span className="font-mono-num text-[#e0c278]">
                  {item.price} {item.currency === 'coins' ? 'Tanga' : 'Olmos'}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {data && tab === 'TRN' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <form onSubmit={createTournament} className="smoky-panel-solid space-y-3 rounded-2xl p-5 lg:col-span-5">
            <h2 className="font-display text-lg font-semibold text-[#f4f0e7]">
              Turnir yaratish
            </h2>
            <p className="text-xs text-[#8f897d]">
              Xazinadagi zaxira: {data.metrics.treasuryReserveDiamonds.toLocaleString()} Olmos
            </p>
            <input
              type="text"
              value={trnName}
              onChange={(e) => setTrnName(e.target.value)}
              className="h-10 w-full rounded-lg border border-white/10 bg-[#0d0d11] px-3 text-xs text-[#f4f0e7]"
            />
            <input
              type="number"
              min={100}
              value={trnPrize}
              onChange={(e) => setTrnPrize(Number(e.target.value))}
              className="font-mono-num h-10 w-full rounded-lg border border-white/10 bg-[#0d0d11] px-3 text-xs text-[#f4f0e7]"
            />
            <button
              type="submit"
              className="flex h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-[#c9a24d] text-xs font-semibold text-[#09090b]"
            >
              <Trophy className="h-4 w-4" />
              <span>Zaxiralab yaratish</span>
            </button>
          </form>

          <div className="space-y-2 lg:col-span-7">
            {data.tournaments.map((t) => (
              <div
                key={t.id}
                className="smoky-panel-solid flex items-center justify-between rounded-xl px-4 py-3 text-xs"
              >
                <div>
                  <span className="font-semibold text-[#f4f0e7]">{t.name}</span>
                  <span className="ml-2 text-[#8f897d]">{t.status} · {t.participantIds.length}/{t.maxParticipants}</span>
                </div>
                <span className="font-mono-num text-[#e0c278]">{t.prizePoolDiamonds} Olmos</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {data && tab === 'AUDIT' && (
        <div className="smoky-panel-solid overflow-x-auto rounded-2xl">
          <table className="w-full min-w-[600px] text-left text-xs">
            <thead className="border-b border-white/10 text-[#8f897d]">
              <tr>
                <th className="px-4 py-3">Vaqt</th>
                <th className="px-4 py-3">Amal</th>
                <th className="px-4 py-3">Ijrochi</th>
                <th className="px-4 py-3">Tafsilot</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {data.auditLogs.map((log) => (
                <tr key={log.id}>
                  <td className="font-mono-num px-4 py-2.5 text-[#8f897d]">
                    {new Date(log.createdAt).toLocaleString('uz-UZ')}
                  </td>
                  <td className="font-mono-num px-4 py-2.5 text-[#c9a24d]">{log.action}</td>
                  <td className="px-4 py-2.5 text-[#f4f0e7]">{log.actorLabel}</td>
                  <td className="px-4 py-2.5 text-[#cfc8b9]">{log.details}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
