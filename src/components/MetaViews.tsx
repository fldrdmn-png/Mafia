import { useState } from 'react';
import {
  Check,
  Coins,
  Crown,
  Gem,
  Lock,
  Settings,
  ShoppingBag,
  Sparkles,
  Trophy,
} from 'lucide-react';
import {
  DIAMOND_REF_UZS,
  RARITY_ORDER,
  RARITY_STYLES,
  ROLE_META,
  STARS_PACKAGES,
  type GraphicsQuality,
  type LedgerEntry,
  type MatchArchive,
  type MissionDef,
  type RarityKey,
  type SeasonConfig,
  type ShopItem,
  type Tournament,
  type UserProfile,
} from '../../shared/types.ts';

interface ShopViewProps {
  user: UserProfile;
  items: ShopItem[];
  ledger: LedgerEntry[];
  onBuy: (itemId: string) => Promise<void>;
  onEquip: (itemId: string) => Promise<void>;
  onCreateStarsInvoice: (packageId: string) => Promise<void>;
}

export function ShopView({
  user,
  items,
  ledger,
  onBuy,
  onEquip,
  onCreateStarsInvoice,
}: ShopViewProps) {
  const [rarityFilter, setRarityFilter] = useState<'ALL' | RarityKey>('ALL');
  const [subTab, setSubTab] = useState<'CATALOG' | 'STARS' | 'LEDGER'>('CATALOG');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [imgFailed, setImgFailed] = useState<Record<string, boolean>>({});

  const filtered = items.filter((i) => rarityFilter === 'ALL' || i.rarity === rarityFilter);

  const handleBuy = async (id: string) => {
    setBusyId(id);
    try {
      await onBuy(id);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 lg:px-6">
      <div className="flex flex-col gap-4 border-b border-white/10 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold text-[#f4f0e7] sm:text-3xl">
            Do‘kon va Iqtisodiyot
          </h1>
          <p className="mt-1 text-sm text-[#8f897d]">
            Premium predmetlar haqiqiy o‘yin ustunligiga ega; narx va kuch darajasi shaffof
            ko‘rsatilgan. 1 Olmos ma’lumotnoma qiymati: {DIAMOND_REF_UZS} UZS.
          </p>
        </div>

        <div className="flex w-fit items-center gap-1 rounded-lg border border-white/10 bg-[#141418] p-1">
          {(
            [
              { id: 'CATALOG', label: 'Predmetlar' },
              { id: 'STARS', label: 'Telegram Stars' },
              { id: 'LEDGER', label: 'Balans tarixi' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition ${
                subTab === t.id
                  ? 'bg-[#c9a24d] text-[#09090b]'
                  : 'text-[#8f897d] hover:text-[#f4f0e7]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {subTab === 'CATALOG' && (
        <>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setRarityFilter('ALL')}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                rarityFilter === 'ALL'
                  ? 'bg-[#c9a24d] text-[#09090b]'
                  : 'border border-white/10 bg-[#141418] text-[#8f897d] hover:text-[#f4f0e7]'
              }`}
            >
              Barchasi
            </button>
            {RARITY_ORDER.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRarityFilter(r)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  rarityFilter === r
                    ? 'bg-[#c9a24d] text-[#09090b]'
                    : 'border border-white/10 bg-[#141418] text-[#cfc8b9] hover:border-[#c9a24d]/40'
                }`}
              >
                {r}
              </button>
            ))}
          </div>

          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {filtered.map((item) => {
              const owned = user.inventory.find((i) => i.itemId === item.id);
              const style = RARITY_STYLES[item.rarity];
              const equipped =
                owned &&
                (user.equippedRelicId === item.id ||
                  user.avatarKey === item.id ||
                  user.frameKey === item.id);

              return (
                <div
                  key={item.id}
                  style={{ borderColor: style.border }}
                  className="smoky-panel-solid flex flex-col justify-between overflow-hidden rounded-2xl border"
                >
                  <div>
                    <div className="relative h-40 w-full overflow-hidden bg-gradient-to-br from-[#19181c] via-[#121216] to-[#0a0a0d]">
                      {item.imageUrl && !imgFailed[item.id] ? (
                        <img
                          src={item.imageUrl}
                          alt={item.name}
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setImgFailed((prev) => ({ ...prev, [item.id]: true }))
                          }
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center">
                          <ShoppingBag className="h-10 w-10" style={{ color: style.accent }} />
                        </div>
                      )}
                    </div>

                    <div className="p-5">
                      <div className="flex items-center justify-between text-xs">
                        <span style={{ color: style.text }} className="font-medium">
                          {item.rarity}
                        </span>
                        {item.powerRating > 0 && (
                          <span className="font-mono-num text-[#8f897d]">
                            Kuch: {item.powerRating}/100
                          </span>
                        )}
                      </div>
                      <h3 className="mt-1.5 font-display text-lg font-semibold text-[#f4f0e7]">
                        {item.name}
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-[#8f897d]">
                        {item.description}
                      </p>
                      <p className="mt-3 rounded-lg bg-[#18181e] px-3 py-2 text-[11px] text-[#cfc8b9]">
                        {item.mechanicSummary}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-t border-white/5 px-5 py-3.5">
                    <div>
                      <div className="font-mono-num flex items-center gap-1.5 text-sm font-semibold text-[#f4f0e7]">
                        {item.currency === 'coins' ? (
                          <Coins className="h-4 w-4 text-[#c9a24d]" />
                        ) : (
                          <Gem className="h-4 w-4 text-[#e0c278]" />
                        )}
                        <span>
                          {item.price.toLocaleString()}{' '}
                          {item.currency === 'coins' ? 'Tanga' : 'Olmos'}
                        </span>
                      </div>
                      {item.currency === 'diamonds' && (
                        <p className="font-mono-num text-[10px] text-[#8f897d]">
                          ~{(item.price * DIAMOND_REF_UZS).toLocaleString()} UZS ma’lumotnoma
                        </p>
                      )}
                    </div>

                    {owned ? (
                      <button
                        type="button"
                        disabled={Boolean(equipped)}
                        onClick={() => onEquip(item.id)}
                        className={`min-h-[38px] rounded-lg px-3.5 text-xs font-semibold transition ${
                          equipped
                            ? 'bg-[#1f1c14] text-[#e0c278]'
                            : 'border border-[#c9a24d]/40 text-[#f4f0e7] hover:bg-[#c9a24d] hover:text-[#09090b]'
                        }`}
                      >
                        {equipped ? 'Faol' : 'Taqish'}
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => handleBuy(item.id)}
                        className="min-h-[38px] rounded-lg bg-[#c9a24d] px-4 text-xs font-semibold text-[#09090b] transition hover:bg-[#e0c278] disabled:opacity-50"
                      >
                        {busyId === item.id ? 'Jarayonda...' : 'Sotib olish'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {subTab === 'STARS' && (
        <div className="space-y-4">
          <div className="smoky-panel-solid rounded-xl p-4 text-xs text-[#cfc8b9]">
            Olmos xaridi Telegram Stars orqali server webhook tasdig‘i bilan amalga oshiriladi.
            1 Olmos = {DIAMOND_REF_UZS} UZS faqat ichki hisob-kitob ma’lumotnomasi bo‘lib, Telegram
            Stars konversiya kursi emas.
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {STARS_PACKAGES.map((pkg) => (
              <div
                key={pkg.id}
                className="smoky-panel-solid flex flex-col justify-between rounded-2xl p-5"
              >
                <div>
                  <p className="text-xs text-[#c9a24d]">{pkg.label}</p>
                  <p className="font-mono-num mt-2 flex items-center gap-1.5 text-2xl font-semibold text-[#f4f0e7]">
                    <Gem className="h-5 w-5 text-[#e0c278]" />
                    {pkg.diamondsAmount.toLocaleString()}
                  </p>
                  {pkg.bonusLabel && (
                    <p className="mt-1 text-xs text-[#7ea8be]">{pkg.bonusLabel}</p>
                  )}
                  <p className="font-mono-num mt-2 text-[11px] text-[#8f897d]">
                    Ma’lumotnoma: {(pkg.diamondsAmount * DIAMOND_REF_UZS).toLocaleString()} UZS
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onCreateStarsInvoice(pkg.id)}
                  className="mt-5 min-h-[40px] w-full rounded-lg bg-[#c9a24d] text-xs font-semibold text-[#09090b] transition hover:bg-[#e0c278]"
                >
                  {pkg.starsAmount} Stars bilan invoice
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {subTab === 'LEDGER' && (
        <div className="smoky-panel-solid overflow-x-auto rounded-2xl">
          <table className="w-full min-w-[560px] text-left text-xs">
            <thead className="border-b border-white/10 text-[#8f897d]">
              <tr>
                <th className="px-4 py-3 font-medium">Sana</th>
                <th className="px-4 py-3 font-medium">Sabab</th>
                <th className="px-4 py-3 font-medium text-right">O‘zgarish</th>
                <th className="px-4 py-3 font-medium text-right">Qoldiq</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {ledger.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-8 text-center text-[#8f897d]">
                    Hozircha tranzaksiyalar mavjud emas.
                  </td>
                </tr>
              ) : (
                ledger.map((entry) => (
                  <tr key={entry.id}>
                    <td className="font-mono-num px-4 py-3 text-[#8f897d]">
                      {new Date(entry.createdAt).toLocaleString('uz-UZ')}
                    </td>
                    <td className="px-4 py-3 text-[#f4f0e7]">{entry.reason}</td>
                    <td
                      className={`font-mono-num px-4 py-3 text-right font-semibold ${
                        entry.amount >= 0 ? 'text-[#7ea8be]' : 'text-[#e69b7b]'
                      }`}
                    >
                      {entry.amount >= 0 ? '+' : ''}
                      {entry.amount.toLocaleString()}{' '}
                      {entry.currency === 'coins' ? 'Tanga' : 'Olmos'}
                    </td>
                    <td className="font-mono-num px-4 py-3 text-right text-[#cfc8b9]">
                      {entry.balanceAfter.toLocaleString()}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

interface PassViewProps {
  user: UserProfile;
  season: SeasonConfig | null;
  missions: MissionDef[];
  onUpgrade: () => Promise<void>;
  onClaim: (tier: number, track: 'FREE' | 'PREMIUM') => Promise<void>;
}

export function PassView({ user, season, missions, onUpgrade, onClaim }: PassViewProps) {
  if (!season) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-10 text-center text-sm text-[#8f897d]">
        Mavsum ma’lumotlari yuklanmoqda...
      </div>
    );
  }

  const currentTier = Math.floor(user.royalePassPoints / season.pointsPerTier) + 1;
  const progressPct = Math.min(
    100,
    ((user.royalePassPoints % season.pointsPerTier) / season.pointsPerTier) * 100,
  );

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 lg:px-6">
      <div className="smoky-panel-solid flex flex-col gap-4 rounded-2xl p-6 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <p className="text-xs text-[#c9a24d]">
            Royale Pass · Versiya {season.version} · {season.tiers.length} bosqich
          </p>
          <h1 className="font-display mt-1 text-2xl font-semibold text-[#f4f0e7] sm:text-3xl">
            {season.name}
          </h1>
          <div className="mt-3 flex items-center gap-3">
            <span className="font-mono-num text-xs text-[#cfc8b9]">
              Joriy bosqich: {Math.min(currentTier, season.tiers.length)}/{season.tiers.length}
            </span>
            <span aria-hidden="true" className="text-[#8f897d]">·</span>
            <span className="font-mono-num text-xs text-[#8f897d]">
              {user.royalePassPoints} ochko
            </span>
          </div>
          <div className="mt-2 h-2 w-64 max-w-full overflow-hidden rounded-full bg-white/10">
            <div className="h-full bg-[#c9a24d]" style={{ width: `${progressPct}%` }} />
          </div>
        </div>

        {!user.royalePassPremium ? (
          <button
            type="button"
            onClick={onUpgrade}
            className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#c9a24d] px-5 text-xs font-semibold text-[#09090b] transition hover:bg-[#e0c278]"
          >
            <Crown className="h-4 w-4" />
            <span>Premium ochish ({season.premiumPriceDiamonds} Olmos)</span>
          </button>
        ) : (
          <div className="flex items-center gap-2 rounded-xl border border-[#c9a24d]/40 bg-[#1a1710] px-4 py-2.5 text-xs font-semibold text-[#e0c278]">
            <Sparkles className="h-4 w-4" />
            <span>Premium yo‘li faol</span>
          </div>
        )}
      </div>

      {/* Horizontal / Grid scrollable variable tier track */}
      <div className="overflow-x-auto pb-2">
        <div className="grid min-w-[680px] gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {season.tiers.map((t) => {
            const unlocked = currentTier >= t.tier;
            const freeKey = `${season.id}:v${season.version}:${t.tier}:FREE`;
            const premKey = `${season.id}:v${season.version}:${t.tier}:PREMIUM`;
            const freeClaimed = user.claimedPassRewards.includes(freeKey);
            const premClaimed = user.claimedPassRewards.includes(premKey);

            return (
              <div
                key={t.tier}
                className={`smoky-panel-solid rounded-xl p-4 ${
                  unlocked ? 'border-[#c9a24d]/35' : 'opacity-65'
                }`}
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono-num font-semibold text-[#e0c278]">
                    Bosqich {t.tier}
                  </span>
                  {!unlocked && <Lock className="h-3.5 w-3.5 text-[#8f897d]" />}
                </div>

                {/* FREE track */}
                <div className="mt-3 rounded-lg bg-[#17171c] p-2.5">
                  <div className="text-[10px] text-[#8f897d]">Bepul</div>
                  <div className="mt-0.5 flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[#f4f0e7]">
                      {t.freeReward.label}
                    </span>
                    <button
                      type="button"
                      disabled={!unlocked || freeClaimed}
                      onClick={() => onClaim(t.tier, 'FREE')}
                      className="rounded px-2 py-1 text-[10px] font-semibold bg-[#24242c] text-[#cfc8b9] hover:bg-[#c9a24d] hover:text-[#09090b] disabled:opacity-45"
                    >
                      {freeClaimed ? <Check className="h-3 w-3" /> : 'Olish'}
                    </button>
                  </div>
                </div>

                {/* PREMIUM track */}
                <div className="mt-2 rounded-lg border border-[#c9a24d]/25 bg-[#1b1710] p-2.5">
                  <div className="text-[10px] text-[#c9a24d]">Premium</div>
                  <div className="mt-0.5 flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[#f4f0e7]">
                      {t.premiumReward.label}
                    </span>
                    <button
                      type="button"
                      disabled={!unlocked || !user.royalePassPremium || premClaimed}
                      onClick={() => onClaim(t.tier, 'PREMIUM')}
                      className="rounded px-2 py-1 text-[10px] font-semibold bg-[#c9a24d] text-[#09090b] hover:bg-[#e0c278] disabled:opacity-40"
                    >
                      {premClaimed ? <Check className="h-3 w-3" /> : 'Olish'}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Missions */}
      <section className="space-y-3">
        <h2 className="font-display text-lg font-semibold text-[#f4f0e7]">Mavsum topshiriqlari</h2>
        <div className="grid gap-3 md:grid-cols-3">
          {missions.map((m) => (
            <div key={m.id} className="smoky-panel-solid rounded-xl p-4">
              <h3 className="text-sm font-semibold text-[#f4f0e7]">{m.title}</h3>
              <p className="mt-1 text-xs text-[#8f897d]">{m.description}</p>
              <div className="font-mono-num mt-3 flex items-center gap-3 text-xs text-[#e0c278]">
                <span>+{m.rewardPoints} ochko</span>
                <span aria-hidden="true" className="text-[#8f897d]">·</span>
                <span>+{m.rewardCoins} Tanga</span>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

interface TournamentsViewProps {
  user: UserProfile;
  tournaments: Tournament[];
  onJoin: (id: string) => Promise<void>;
}

export function TournamentsView({ user, tournaments, onJoin }: TournamentsViewProps) {
  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 lg:px-6">
      <div className="border-b border-white/10 pb-5">
        <h1 className="font-display text-2xl font-semibold text-[#f4f0e7] sm:text-3xl">
          Turnirlar va Tadbirlar
        </h1>
        <p className="mt-1 text-sm text-[#8f897d]">
          Har bir turnir sovrini boshlanishidan oldin xazinada zaxiralanadi va to‘lovlar audit
          qilinadi.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {tournaments.map((trn) => {
          const joined = trn.participantIds.includes(user.id);
          return (
            <div
              key={trn.id}
              className="smoky-panel-solid flex flex-col justify-between rounded-2xl p-6"
            >
              <div>
                <div className="flex items-center justify-between text-xs text-[#8f897d]">
                  <span>
                    {trn.mode === 'RANKED' ? 'Ranked' : 'Classic'} · {trn.status}
                  </span>
                  <span className="font-mono-num">
                    {trn.participantIds.length}/{trn.maxParticipants} qatnashchi
                  </span>
                </div>
                <h2 className="mt-2 font-display text-xl font-semibold text-[#f4f0e7]">
                  {trn.name}
                </h2>
                <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-[#18181e] p-3.5 text-xs">
                  <div>
                    <p className="text-[#8f897d]">Sovrin fondi</p>
                    <p className="font-mono-num mt-1 flex items-center gap-1 text-base font-semibold text-[#e0c278]">
                      <Trophy className="h-4 w-4" />
                      {trn.prizePoolDiamonds.toLocaleString()} Olmos
                    </p>
                  </div>
                  <div>
                    <p className="text-[#8f897d]">Zaxiralangan</p>
                    <p className="font-mono-num mt-1 text-base font-semibold text-[#7ea8be]">
                      {trn.reservedDiamonds.toLocaleString()} Olmos
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-5 flex items-center justify-between gap-3">
                <span className="font-mono-num text-xs text-[#cfc8b9]">
                  Badal: {trn.entryFeeCoins} Tanga
                </span>
                <button
                  type="button"
                  disabled={joined || trn.status !== 'OPEN'}
                  onClick={() => onJoin(trn.id)}
                  className={`min-h-[40px] rounded-xl px-5 text-xs font-semibold transition ${
                    joined
                      ? 'bg-[#1f1c14] text-[#e0c278]'
                      : 'bg-[#c9a24d] text-[#09090b] hover:bg-[#e0c278] disabled:opacity-45'
                  }`}
                >
                  {joined ? 'Ro‘yxatdan o‘tilgan' : 'Ishtirok etish'}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

interface ProfileViewProps {
  user: UserProfile;
  items: ShopItem[];
  matches: MatchArchive[];
  onSaveSettings: (patch: { displayName?: string; qualityPreference?: GraphicsQuality }) => Promise<void>;
  onEquip: (itemId: string) => Promise<void>;
}

export function ProfileView({
  user,
  items,
  matches,
  onSaveSettings,
  onEquip,
}: ProfileViewProps) {
  const [nameInput, setNameInput] = useState(user.displayName);
  const [avatarErr, setAvatarErr] = useState(false);

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 lg:px-6">
      {/* Header card */}
      <div className="smoky-panel-solid flex flex-col gap-5 rounded-2xl p-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <div className="h-16 w-16 shrink-0 overflow-hidden rounded-2xl border border-[#c9a24d]/40 bg-[#19191f]">
            {!avatarErr ? (
              <img
                src="/src/assets/images/avatar_don_portrait_1798718342432.jpg"
                alt={user.displayName}
                referrerPolicy="no-referrer"
                onError={() => setAvatarErr(true)}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center font-display text-xl text-[#e0c278]">
                {user.displayName.slice(0, 1)}
              </div>
            )}
          </div>
          <div>
            <h1 className="font-display text-2xl font-semibold text-[#f4f0e7]">
              {user.displayName}
            </h1>
            <p className="font-mono-num mt-0.5 text-xs text-[#8f897d]">
              {user.playerId} · {user.authProvider === 'TELEGRAM' ? 'Telegram hisob' : 'Mehmon sessiyasi'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-6 text-right">
          <div>
            <p className="text-xs text-[#8f897d]">Ranked Reyting</p>
            <p className="font-mono-num text-xl font-semibold text-[#e0c278]">
              {user.rankedRating}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#8f897d]">G‘alaba / Mag‘lubiyat</p>
            <p className="font-mono-num text-xl font-semibold text-[#f4f0e7]">
              {user.rankedWins + user.classicWins} / {user.rankedLosses + user.classicLosses}
            </p>
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Settings & Quality */}
        <div className="smoky-panel-solid space-y-4 rounded-2xl p-5 lg:col-span-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#f4f0e7]">
            <Settings className="h-4 w-4 text-[#c9a24d]" />
            <span>Sozlamalar va 3D Sifat</span>
          </div>

          <div>
            <label className="text-xs text-[#8f897d]">O‘yinchi ismi</label>
            <div className="mt-1.5 flex gap-2">
              <input
                type="text"
                maxLength={28}
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                className="h-10 flex-1 rounded-lg border border-white/10 bg-[#0d0d11] px-3 text-xs text-[#f4f0e7] focus:border-[#c9a24d] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => onSaveSettings({ displayName: nameInput })}
                className="h-10 rounded-lg bg-[#c9a24d] px-4 text-xs font-semibold text-[#09090b] hover:bg-[#e0c278]"
              >
                Saqlash
              </button>
            </div>
          </div>

          <div>
            <label className="text-xs text-[#8f897d]">3D Mafia Mansion sifati</label>
            <div className="mt-1.5 grid grid-cols-3 gap-1.5 rounded-lg border border-white/10 bg-[#0d0d11] p-1">
              {(['MAX', 'NORMAL', 'ECO'] as const).map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => onSaveSettings({ qualityPreference: q })}
                  className={`rounded-md py-2 text-xs font-medium transition ${
                    user.qualityPreference === q
                      ? 'bg-[#c9a24d] text-[#09090b]'
                      : 'text-[#8f897d] hover:text-[#f4f0e7]'
                  }`}
                >
                  {q}
                </button>
              ))}
            </div>
            <p className="mt-2 text-[11px] text-[#8f897d]">
              XP va account level mavjud emas. Reyting faqat Ranked o‘yin natijalaridan o‘zgaradi.
            </p>
          </div>
        </div>

        {/* Inventory */}
        <div className="smoky-panel-solid space-y-4 rounded-2xl p-5 lg:col-span-7">
          <h2 className="font-display text-lg font-semibold text-[#f4f0e7]">
            Inventar ({user.inventory.length})
          </h2>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {user.inventory.map((owned) => {
              const def = items.find((i) => i.id === owned.itemId);
              if (!def) return null;
              const isEquipped =
                user.equippedRelicId === def.id ||
                user.avatarKey === def.id ||
                user.frameKey === def.id;
              return (
                <div
                  key={owned.itemId}
                  className="flex items-center justify-between rounded-xl border border-white/5 bg-[#17171c] p-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-[#f4f0e7]">{def.name}</p>
                    <p className="text-[10px]" style={{ color: RARITY_STYLES[def.rarity].text }}>
                      {def.rarity}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={isEquipped}
                    onClick={() => onEquip(def.id)}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-medium ${
                      isEquipped
                        ? 'bg-[#1f1c14] text-[#e0c278]'
                        : 'border border-white/15 text-[#cfc8b9] hover:border-[#c9a24d]'
                    }`}
                  >
                    {isEquipped ? 'Taqilgan' : 'Taqish'}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Match History */}
      <section className="space-y-3">
        <h2 className="font-display text-lg font-semibold text-[#f4f0e7]">O‘yinlar tarixi</h2>
        {matches.length === 0 ? (
          <div className="smoky-panel-solid rounded-xl p-8 text-center text-sm text-[#8f897d]">
            Hozircha yakunlangan o‘yinlar yo‘q.
          </div>
        ) : (
          <div className="space-y-2">
            {matches.map((m) => {
              const mine = m.participants.find((p) => p.userId === user.id);
              return (
                <div
                  key={m.id}
                  className="smoky-panel-solid flex flex-wrap items-center justify-between gap-2 rounded-xl px-4 py-3 text-xs"
                >
                  <div>
                    <span className="font-semibold text-[#f4f0e7]">{m.roomName}</span>
                    <span className="ml-2 text-[#8f897d]">
                      {m.mode} · {m.playerCount} o‘yinchi · {m.rounds} raund
                    </span>
                  </div>
                  {mine && (
                    <div className="font-mono-num flex items-center gap-3">
                      <span className="text-[#cfc8b9]">{ROLE_META[mine.role].name}</span>
                      <span className={mine.won ? 'text-[#7ea8be]' : 'text-[#e69b7b]'}>
                        {mine.won ? 'G‘alaba' : 'Mag‘lubiyat'}
                      </span>
                      <span className="text-[#e0c278]">+{mine.coinsEarned} Tanga</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
