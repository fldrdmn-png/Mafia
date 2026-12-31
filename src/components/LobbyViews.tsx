import { useState } from 'react';
import {
  ArrowRight,
  Coins,
  Crown,
  Gem,
  KeyRound,
  Lock,
  Plus,
  RefreshCw,
  Shield,
  Users,
} from 'lucide-react';
import type {
  GameMode,
  RoomSummary,
  RoomVisibility,
  UserProfile,
} from '../../shared/types.ts';
import type { AppView } from './ShellHeader.tsx';

const HERO_IMAGE = '/src/assets/images/mansion_hero_banner_1798718341955.jpg';

interface HomeViewProps {
  user: UserProfile;
  rooms: RoomSummary[];
  onNavigate: (v: AppView) => void;
  onJoinRoom: (roomId: string) => void;
  onOpenCreate: () => void;
}

export function HomeView({
  user,
  rooms,
  onNavigate,
  onJoinRoom,
  onOpenCreate,
}: HomeViewProps) {
  const [heroErr, setHeroErr] = useState(false);

  return (
    <div className="mx-auto max-w-7xl space-y-10 px-4 py-6 lg:px-6 lg:py-8">
      {/* Cinematic Hero */}
      <section className="relative overflow-hidden rounded-2xl border border-[#c9a24d]/20 bg-[#111114]">
        <div className="grid items-stretch lg:grid-cols-12">
          <div className="relative z-10 flex flex-col justify-between p-6 sm:p-8 lg:col-span-6 lg:p-10">
            <div>
              <p className="text-xs font-medium tracking-wider text-[#c9a24d]">
                Telegram Mini App · 4–20 o‘yinchi · Real vaqtdagi server
              </p>
              <h1 className="font-display mt-3 text-3xl font-semibold leading-tight text-[#f4f0e7] sm:text-4xl lg:text-5xl">
                Mafia Online: Soyalar Kengashi
              </h1>
              <p className="mt-4 max-w-xl text-sm leading-relaxed text-[#cfc8b9] sm:text-base">
                Server nazoratidagi maxfiy rollar, bir vaqtdagi tungi harakatlar, 3D Mafia Mansion
                kengash zali, kunduzgi ovozli muhokama va Ranked reyting tizimi.
              </p>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onOpenCreate}
                className="flex min-h-[44px] items-center gap-2 rounded-xl bg-[#c9a24d] px-5 py-2.5 text-sm font-semibold text-[#09090b] transition hover:bg-[#e0c278]"
              >
                <Plus className="h-4 w-4" />
                <span>Xona yaratish</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('ROOMS')}
                className="flex min-h-[44px] items-center gap-2 rounded-xl border border-[#c9a24d]/35 bg-[#17171c] px-5 py-2.5 text-sm font-medium text-[#f4f0e7] transition hover:border-[#c9a24d]"
              >
                <span>Xonalarni ko‘rish</span>
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('TOURNAMENTS')}
                className="flex min-h-[44px] items-center gap-2 rounded-xl border border-white/10 bg-[#15151a] px-4 py-2.5 text-sm font-medium text-[#cfc8b9] transition hover:border-[#c9a24d]/40 hover:text-[#e0c278] md:hidden"
              >
                <span>Turnirlar</span>
              </button>
            </div>
          </div>

          <div className="relative min-h-[240px] lg:col-span-6 lg:min-h-[380px]">
            {!heroErr ? (
              <img
                src={HERO_IMAGE}
                alt="Mafia Mansion 3D Kengash Zali"
                referrerPolicy="no-referrer"
                onError={() => setHeroErr(true)}
                className="h-full w-full object-cover object-center"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#1d1710] via-[#111114] to-[#0a0b12]">
                <Crown className="h-14 w-14 text-[#c9a24d]/60" />
              </div>
            )}
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#111114] via-[#111114]/40 to-transparent lg:block hidden" />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#111114] via-transparent to-transparent lg:hidden" />
          </div>
        </div>
      </section>

      {/* Full-width compact metrics row (below hero split) */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        <div className="smoky-panel-solid rounded-xl p-4">
          <p className="text-xs text-[#8f897d]">Ranked Reyting</p>
          <p className="font-mono-num mt-1.5 text-2xl font-semibold text-[#e0c278]">
            {user.rankedRating}
          </p>
          <p className="mt-1 text-xs text-[#8f897d]">Faqat Ranked o‘yinlardan</p>
        </div>
        <div className="smoky-panel-solid rounded-xl p-4">
          <p className="text-xs text-[#8f897d]">Tangalar</p>
          <p className="font-mono-num mt-1.5 flex items-center gap-1.5 text-2xl font-semibold text-[#f4f0e7]">
            <Coins className="h-5 w-5 text-[#c9a24d]" />
            {user.coins.toLocaleString()}
          </p>
          <p className="mt-1 text-xs text-[#8f897d]">O‘yin va topshiriqlardan</p>
        </div>
        <div className="smoky-panel-solid rounded-xl p-4">
          <p className="text-xs text-[#8f897d]">Olmoslar</p>
          <p className="font-mono-num mt-1.5 flex items-center gap-1.5 text-2xl font-semibold text-[#f4f0e7]">
            <Gem className="h-5 w-5 text-[#e0c278]" />
            {user.diamonds.toLocaleString()}
          </p>
          <p className="mt-1 text-xs text-[#8f897d]">1 Olmos = 250 UZS ma’lumotnoma</p>
        </div>
        <div className="smoky-panel-solid rounded-xl p-4">
          <p className="text-xs text-[#8f897d]">Player ID</p>
          <p className="font-mono-num mt-1.5 text-2xl font-semibold text-[#f4f0e7]">
            {user.playerId}
          </p>
          <p className="mt-1 text-xs text-[#8f897d]">{user.matchesPlayed} ta o‘yin</p>
        </div>
      </section>

      {/* Active public rooms preview */}
      <section className="space-y-4">
        <div className="flex items-end justify-between border-b border-white/10 pb-3">
          <div>
            <h2 className="font-display text-xl font-semibold text-[#f4f0e7]">
              Ochiq xonalar
            </h2>
            <p className="mt-0.5 text-xs text-[#8f897d]">
              Kamida 4 tayyor o‘yinchi to‘planganda 5 soniyalik sanoq boshlanadi.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('ROOMS')}
            className="text-xs font-medium text-[#e0c278] hover:underline whitespace-nowrap"
          >
            Barchasi
          </button>
        </div>

        {rooms.length === 0 ? (
          <div className="smoky-panel-solid rounded-xl p-8 text-center text-sm text-[#8f897d]">
            Hozircha ochiq xonalar yo‘q. Birinchi bo‘lib yangi xona yarating.
          </div>
        ) : (
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {rooms.slice(0, 3).map((room) => (
              <div
                key={room.id}
                className="smoky-panel-solid flex flex-col justify-between rounded-xl p-5 transition hover:border-[#c9a24d]/40"
              >
                <div>
                  <div className="flex items-center justify-between text-xs text-[#8f897d]">
                    <span>
                      {room.mode === 'RANKED' ? 'Ranked' : 'Classic'} · {room.code}
                    </span>
                    <span className="font-mono-num">
                      {room.playerCount}/{room.maxPlayers}
                    </span>
                  </div>
                  <h3 className="mt-2 font-display text-lg font-semibold text-[#f4f0e7]">
                    {room.name}
                  </h3>
                  <p className="mt-1 text-xs text-[#8f897d]">
                    {room.phase === 'LOBBY'
                      ? `${room.readyCount} ta tayyor · Kutish jarayoni`
                      : `O‘yin davom etmoqda · ${room.round}-raund`}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={room.phase !== 'LOBBY' || room.playerCount >= room.maxPlayers}
                  onClick={() => onJoinRoom(room.id)}
                  className="mt-5 min-h-[40px] w-full rounded-lg border border-[#c9a24d]/35 bg-[#19191f] py-2 text-xs font-semibold text-[#f4f0e7] transition hover:bg-[#c9a24d] hover:text-[#09090b] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {room.phase === 'LOBBY' ? 'Xonaga kirish' : 'Tarkib muzlatilgan'}
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Feature pillars (clean editorial hairline grid) */}
      <section className="grid gap-6 border-t border-white/10 pt-8 md:grid-cols-3">
        <div>
          <Shield className="h-5 w-5 text-[#c9a24d]" />
          <h3 className="mt-3 font-display text-base font-semibold text-[#f4f0e7]">
            Adolatli server mexanikasi
          </h3>
          <p className="mt-1.5 text-sm leading-relaxed text-[#8f897d]">
            Xona egasida maxsus kuch yo‘q. Barcha rollar, tungi harakatlar va ovozlar serverda
            tekshiriladi.
          </p>
        </div>
        <div>
          <Users className="h-5 w-5 text-[#c9a24d]" />
          <h3 className="mt-3 font-display text-base font-semibold text-[#f4f0e7]">
            4–20 o‘yinchi va 3D zal
          </h3>
          <p className="mt-1.5 text-sm leading-relaxed text-[#8f897d]">
            Dinamik o‘lchamdagi mahogany kengash stoli, Max / Normal / Eco sifat rejimlari va
            bosqichga mos yorug‘lik.
          </p>
        </div>
        <div>
          <Crown className="h-5 w-5 text-[#c9a24d]" />
          <h3 className="mt-3 font-display text-base font-semibold text-[#f4f0e7]">
            Mavsum, Turnir va Admin
          </h3>
          <p className="mt-1.5 text-sm leading-relaxed text-[#8f897d]">
            O‘zgaruvchan bosqichli Royale Pass, zaxirasi tekshiriladigan turnirlar va Super Admin
            boshqaruv paneli.
          </p>
        </div>
      </section>
    </div>
  );
}

interface RoomsViewProps {
  rooms: RoomSummary[];
  onRefresh: () => void;
  onJoinRoom: (roomId: string) => void;
  onJoinCode: (code: string) => Promise<void>;
  onOpenCreate: () => void;
}

export function RoomsView({
  rooms,
  onRefresh,
  onJoinRoom,
  onJoinCode,
  onOpenCreate,
}: RoomsViewProps) {
  const [codeInput, setCodeInput] = useState('');
  const [filterMode, setFilterMode] = useState<'ALL' | GameMode>('ALL');
  const [busyCode, setBusyCode] = useState(false);

  const filtered = rooms.filter((r) => filterMode === 'ALL' || r.mode === filterMode);

  const submitCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!codeInput.trim()) return;
    setBusyCode(true);
    try {
      await onJoinCode(codeInput.trim().toUpperCase());
      setCodeInput('');
    } finally {
      setBusyCode(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 lg:px-6">
      <div className="flex flex-col gap-4 border-b border-white/10 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold text-[#f4f0e7] sm:text-3xl">
            O‘yin xonalari
          </h1>
          <p className="mt-1 text-sm text-[#8f897d]">
            Ochiq kengashga qo‘shiling yoki maxfiy taklif kodi orqali kiring.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onRefresh}
            className="flex min-h-[40px] items-center gap-1.5 rounded-lg border border-white/10 bg-[#15151a] px-3 py-2 text-xs font-medium text-[#cfc8b9] hover:border-[#c9a24d]/40"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Yangilash</span>
          </button>
          <button
            type="button"
            onClick={onOpenCreate}
            className="flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#c9a24d] px-4 py-2 text-xs font-semibold text-[#09090b] hover:bg-[#e0c278]"
          >
            <Plus className="h-4 w-4" />
            <span>Xona yaratish</span>
          </button>
        </div>
      </div>

      {/* Filter bar & private code input */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex w-fit items-center gap-1 rounded-lg bg-[#141418] p-1 border border-white/10">
          {(
            [
              { id: 'ALL', label: 'Barchasi' },
              { id: 'CLASSIC', label: 'Classic' },
              { id: 'RANKED', label: 'Ranked' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterMode(tab.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition ${
                filterMode === tab.id
                  ? 'bg-[#c9a24d] text-[#09090b]'
                  : 'text-[#8f897d] hover:text-[#f4f0e7]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <form onSubmit={submitCode} className="flex items-center gap-2">
          <div className="relative">
            <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8f897d]" />
            <input
              type="text"
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
              placeholder="Maxfiy kod (masalan: A7K9P2)"
              maxLength={8}
              className="font-mono-num h-10 rounded-lg border border-white/10 bg-[#141418] pl-9 pr-3 text-xs text-[#f4f0e7] placeholder-[#8f897d]/70 focus:border-[#c9a24d] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={busyCode || !codeInput.trim()}
            className="h-10 rounded-lg border border-[#c9a24d]/40 bg-[#18181f] px-4 text-xs font-semibold text-[#e0c278] transition hover:bg-[#c9a24d] hover:text-[#09090b] disabled:opacity-40"
          >
            Kirish
          </button>
        </form>
      </div>

      {/* Room cards */}
      {filtered.length === 0 ? (
        <div className="smoky-panel-solid rounded-xl p-10 text-center">
          <p className="text-sm text-[#cfc8b9]">Tanlangan filtr bo‘yicha xona topilmadi.</p>
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((room) => (
            <div
              key={room.id}
              className="smoky-panel-solid flex flex-col justify-between rounded-xl p-5"
            >
              <div>
                <div className="flex items-center justify-between text-xs text-[#8f897d]">
                  <span className="flex items-center gap-1.5">
                    {room.visibility === 'PRIVATE' && <Lock className="h-3 w-3" />}
                    <span>{room.mode === 'RANKED' ? 'Ranked' : 'Classic'}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-num">{room.code}</span>
                  </span>
                  <span className="font-mono-num text-[#cfc8b9]">
                    {room.playerCount}/{room.maxPlayers}
                  </span>
                </div>
                <h3 className="mt-2 font-display text-lg font-semibold text-[#f4f0e7]">
                  {room.name}
                </h3>
                <p className="mt-1 text-xs text-[#8f897d]">
                  {room.phase === 'LOBBY'
                    ? `${room.readyCount} o‘yinchi tayyor`
                    : `${room.round}-raund davom etmoqda`}
                </p>
              </div>
              <button
                type="button"
                disabled={room.phase !== 'LOBBY' || room.playerCount >= room.maxPlayers}
                onClick={() => onJoinRoom(room.id)}
                className="mt-5 min-h-[42px] w-full rounded-lg bg-[#1d1d24] border border-[#c9a24d]/30 text-xs font-semibold text-[#f4f0e7] transition hover:bg-[#c9a24d] hover:text-[#09090b] disabled:cursor-not-allowed disabled:opacity-40"
              >
                {room.phase === 'LOBBY' ? 'Qo‘shilish' : 'Yopiq (o‘yin boshlangan)'}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

interface CreateRoomModalProps {
  open: boolean;
  onClose: () => void;
  onCreate: (opts: {
    name: string;
    mode: GameMode;
    visibility: RoomVisibility;
    maxPlayers: number;
  }) => Promise<void>;
}

export function CreateRoomModal({ open, onClose, onCreate }: CreateRoomModalProps) {
  const [name, setName] = useState('Yangi Kengash');
  const [mode, setMode] = useState<GameMode>('CLASSIC');
  const [visibility, setVisibility] = useState<RoomVisibility>('PUBLIC');
  const [maxPlayers, setMaxPlayers] = useState(10);
  const [submitting, setSubmitting] = useState(false);

  if (!open) return null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await onCreate({ name, mode, visibility, maxPlayers });
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="smoky-panel-solid w-full max-w-md rounded-2xl p-6">
        <h2 className="font-display text-xl font-semibold text-[#f4f0e7]">
          Yangi xona yaratish
        </h2>
        <p className="mt-1 text-xs text-[#8f897d]">
          Xona egasida maxsus host vakolati bo‘lmaydi; barcha o‘yinchilar teng huquqli.
        </p>

        <form onSubmit={submit} className="mt-5 space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#cfc8b9]">Xona nomi</label>
            <input
              type="text"
              required
              maxLength={40}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1.5 h-11 w-full rounded-lg border border-white/10 bg-[#0d0d11] px-3 text-sm text-[#f4f0e7] focus:border-[#c9a24d] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-[#cfc8b9]">Rejim</label>
              <div className="mt-1.5 grid grid-cols-2 gap-1 rounded-lg bg-[#0d0d11] p-1 border border-white/10">
                {(['CLASSIC', 'RANKED'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMode(m)}
                    className={`rounded-md py-1.5 text-xs font-medium transition ${
                      mode === m ? 'bg-[#c9a24d] text-[#09090b]' : 'text-[#8f897d]'
                    }`}
                  >
                    {m === 'CLASSIC' ? 'Classic' : 'Ranked'}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#cfc8b9]">Ko‘rinish</label>
              <div className="mt-1.5 grid grid-cols-2 gap-1 rounded-lg bg-[#0d0d11] p-1 border border-white/10">
                {(['PUBLIC', 'PRIVATE'] as const).map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setVisibility(v)}
                    className={`rounded-md py-1.5 text-xs font-medium transition ${
                      visibility === v ? 'bg-[#c9a24d] text-[#09090b]' : 'text-[#8f897d]'
                    }`}
                  >
                    {v === 'PUBLIC' ? 'Ochiq' : 'Maxfiy'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between text-xs">
              <label className="font-medium text-[#cfc8b9]">O‘yinchilar soni</label>
              <span className="font-mono-num text-[#e0c278]">{maxPlayers} ta</span>
            </div>
            <input
              type="range"
              min={4}
              max={20}
              value={maxPlayers}
              onChange={(e) => setMaxPlayers(Number(e.target.value))}
              className="mt-2 w-full accent-[#c9a24d]"
            />
            <div className="font-mono-num flex justify-between text-[11px] text-[#8f897d]">
              <span>4</span>
              <span>12</span>
              <span>20</span>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="h-10 rounded-lg border border-white/10 px-4 text-xs font-medium text-[#cfc8b9] hover:text-[#f4f0e7]"
            >
              Bekor qilish
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="h-10 rounded-lg bg-[#c9a24d] px-5 text-xs font-semibold text-[#09090b] hover:bg-[#e0c278] disabled:opacity-50"
            >
              {submitting ? 'Yaratilmoqda...' : 'Yaratish'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
