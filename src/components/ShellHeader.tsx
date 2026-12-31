import { Coins, Gem, Shield, Volume2, VolumeX } from 'lucide-react';
import type { UserProfile } from '../../shared/types.ts';

export type AppView =
  | 'HOME'
  | 'ROOMS'
  | 'SHOP'
  | 'PASS'
  | 'TOURNAMENTS'
  | 'PROFILE'
  | 'ADMIN'
  | 'LIVE_ROOM';

interface ShellHeaderProps {
  view: AppView;
  user: UserProfile;
  soundMuted: boolean;
  onNavigate: (v: AppView) => void;
  onToggleSound: () => void;
}

const NAV_ITEMS: Array<{ id: AppView; label: string }> = [
  { id: 'HOME', label: 'Asosiy' },
  { id: 'ROOMS', label: 'Xonalar' },
  { id: 'SHOP', label: 'Do‘kon' },
  { id: 'PASS', label: 'Royale Pass' },
  { id: 'TOURNAMENTS', label: 'Turnirlar' },
];

export function ShellHeader({
  view,
  user,
  soundMuted,
  onNavigate,
  onToggleSound,
}: ShellHeaderProps) {
  return (
    <header className="safe-pt sticky top-0 z-40 border-b border-[#c9a24d]/15 bg-[#09090b]/95">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4 lg:gap-8 lg:px-6">
        {/* Zone 1: Single-line Wordmark */}
        <button
          type="button"
          onClick={() => onNavigate('HOME')}
          className="font-display shrink-0 text-base font-semibold tracking-wider text-[#e0c278] whitespace-nowrap sm:text-lg"
        >
          Mafia Online
        </button>

        {/* Zone 2: Clean single-line text nav links (Desktop) */}
        <nav className="hidden items-center gap-6 md:flex">
          {NAV_ITEMS.map((item) => {
            const active = view === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`shrink-0 border-b py-1 text-sm font-medium whitespace-nowrap transition-colors ${
                  active
                    ? 'border-[#c9a24d] text-[#f4f0e7]'
                    : 'border-transparent text-[#8f897d] hover:text-[#f4f0e7]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => onNavigate('ADMIN')}
            className={`flex shrink-0 items-center gap-1 border-b py-1 text-sm font-medium whitespace-nowrap transition-colors ${
              view === 'ADMIN'
                ? 'border-[#c9a24d] text-[#e0c278]'
                : 'border-transparent text-[#8f897d] hover:text-[#e0c278]'
            }`}
          >
            <Shield className="h-3.5 w-3.5" />
            <span>Admin</span>
          </button>
        </nav>

        {/* Zone 3: Balances + sound toggle + profile */}
        <div className="flex shrink-0 items-center gap-3">
          <div className="font-mono-num hidden items-center gap-3 text-xs text-[#cfc8b9] sm:flex">
            <span className="flex items-center gap-1">
              <Coins className="h-3.5 w-3.5 text-[#c9a24d]" />
              {user.coins.toLocaleString()}
            </span>
            <span aria-hidden="true" className="text-[#8f897d]/40">·</span>
            <span className="flex items-center gap-1">
              <Gem className="h-3.5 w-3.5 text-[#e0c278]" />
              {user.diamonds.toLocaleString()}
            </span>
          </div>

          <button
            type="button"
            onClick={onToggleSound}
            aria-label={soundMuted ? 'Ovozni yoqish' : 'Ovozni o‘chirish'}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 text-[#cfc8b9] transition hover:border-[#c9a24d]/40 hover:text-[#e0c278]"
          >
            {soundMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={() => onNavigate('PROFILE')}
            className={`shrink-0 rounded-lg px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition ${
              view === 'PROFILE'
                ? 'bg-[#c9a24d] text-[#09090b]'
                : 'border border-[#c9a24d]/35 bg-[#15151a] text-[#f4f0e7] hover:border-[#c9a24d]'
            }`}
          >
            Profil
          </button>
        </div>
      </div>
    </header>
  );
}
