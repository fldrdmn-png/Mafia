import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Crown,
  Home,
  Shield,
  ShoppingBag,
  Users,
} from 'lucide-react';
import type {
  GameMode,
  GraphicsQuality,
  LedgerEntry,
  MatchArchive,
  MissionDef,
  RoomSnapshot,
  RoomSummary,
  RoomVisibility,
  SeasonConfig,
  ShopItem,
  Tournament,
  UserProfile,
} from '../shared/types.ts';
import { apiFetch, makeWsUrl, setSessionToken } from './lib/api.ts';
import { audio } from './lib/audio.ts';
import { ShellHeader, type AppView } from './components/ShellHeader.tsx';
import { CreateRoomModal, HomeView, RoomsView } from './components/LobbyViews.tsx';
import { LiveGameView } from './components/LiveGameView.tsx';
import { PassView, ProfileView, ShopView, TournamentsView } from './components/MetaViews.tsx';
import { AdminPanel } from './components/AdminPanel.tsx';

interface PublicConfig {
  telegramAuthConfigured: boolean;
  adminPasscodeEnvConfigured: boolean;
  adminClaimed: boolean;
  diamondRefUzs: number;
}

declare global {
  interface Window {
    Telegram?: {
      WebApp?: {
        initData?: string;
        ready?: () => void;
        expand?: () => void;
      };
    };
  }
}

export default function App() {
  const [config, setConfig] = useState<PublicConfig>({
    telegramAuthConfigured: false,
    adminPasscodeEnvConfigured: false,
    adminClaimed: false,
    diamondRefUzs: 250,
  });
  const [user, setUser] = useState<UserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [guestName, setGuestName] = useState('Amir');
  const [authBusy, setAuthBusy] = useState(false);

  const [view, setView] = useState<AppView>('HOME');
  const [rooms, setRooms] = useState<RoomSummary[]>([]);
  const [activeRoom, setActiveRoom] = useState<RoomSnapshot | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  const [items, setItems] = useState<ShopItem[]>([]);
  const [ledger, setLedger] = useState<LedgerEntry[]>([]);
  const [season, setSeason] = useState<SeasonConfig | null>(null);
  const [missions, setMissions] = useState<MissionDef[]>([]);
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [matches, setMatches] = useState<MatchArchive[]>([]);

  const [toast, setToast] = useState<{ text: string; type: 'ok' | 'err' } | null>(null);
  const wsRef = useRef<WebSocket | null>(null);

  const notify = useCallback((text: string, type: 'ok' | 'err' = 'ok') => {
    setToast({ text, type });
    setTimeout(() => {
      setToast((curr) => (curr?.text === text ? null : curr));
    }, 3200);
  }, []);

  const loadAllData = useCallback(async () => {
    try {
      const [meRes, roomsRes, shopRes, passRes, trnRes, mchRes] = await Promise.all([
        apiFetch<{ user: UserProfile }>('/api/me'),
        apiFetch<{ rooms: RoomSummary[] }>('/api/rooms'),
        apiFetch<{ items: ShopItem[]; ledger: LedgerEntry[] }>('/api/shop'),
        apiFetch<{ season: SeasonConfig; missions: MissionDef[] }>('/api/pass'),
        apiFetch<{ tournaments: Tournament[] }>('/api/tournaments'),
        apiFetch<{ matches: MatchArchive[] }>('/api/me/matches'),
      ]);
      setUser(meRes.user);
      setRooms(roomsRes.rooms);
      setItems(shopRes.items);
      setLedger(shopRes.ledger);
      setSeason(passRes.season);
      setMissions(passRes.missions);
      setTournaments(trnRes.tournaments);
      setMatches(mchRes.matches);
    } catch {
      // Handled gracefully if session expired
    }
  }, []);

  const connectWebSocket = useCallback(
    (roomIdToSubscribe?: string) => {
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
      const ws = new WebSocket(makeWsUrl());
      wsRef.current = ws;
      ws.onopen = () => {
        if (roomIdToSubscribe) {
          ws.send(JSON.stringify({ type: 'room:subscribe', payload: { roomId: roomIdToSubscribe } }));
        }
      };
      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data) as { type: string; payload?: unknown };
          if (msg.type === 'room:state' && msg.payload) {
            setActiveRoom(msg.payload as RoomSnapshot);
          } else if (msg.type === 'error' && msg.payload) {
            const err = (msg.payload as { message?: string }).message;
            if (err) notify(err, 'err');
          }
        } catch {
          // ignore malformed frame
        }
      };
      ws.onclose = () => {
        if (wsRef.current === ws) wsRef.current = null;
      };
    },
    [notify],
  );

  // Initial config + Telegram WebApp auto-auth check
  useEffect(() => {
    (async () => {
      try {
        const cfg = await apiFetch<PublicConfig>('/api/config/public');
        setConfig(cfg);

        const tgInitData = window.Telegram?.WebApp?.initData;
        window.Telegram?.WebApp?.ready?.();
        window.Telegram?.WebApp?.expand?.();

        if (tgInitData && cfg.telegramAuthConfigured) {
          const res = await apiFetch<{ token: string; user: UserProfile }>('/api/auth/telegram', {
            method: 'POST',
            body: JSON.stringify({ initData: tgInitData }),
          });
          setSessionToken(res.token);
          setUser(res.user);
          audio.setMuted(res.user.soundMuted);
          connectWebSocket();
          await loadAllData();
        }
      } catch {
        // Fallback to manual entry screen
      } finally {
        setAuthLoading(false);
      }
    })();

    return () => {
      wsRef.current?.close();
    };
  }, [connectWebSocket, loadAllData]);

  const enterAsGuest = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthBusy(true);
    try {
      const res = await apiFetch<{ token: string; user: UserProfile }>('/api/auth/guest', {
        method: 'POST',
        body: JSON.stringify({ displayName: guestName.trim() || 'Mehmon' }),
      });
      setSessionToken(res.token);
      setUser(res.user);
      audio.setMuted(res.user.soundMuted);
      connectWebSocket();
      await loadAllData();
      notify(`Xush kelibsiz, ${res.user.displayName}`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Kirish xatosi', 'err');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleJoinRoom = async (roomId: string) => {
    try {
      const res = await apiFetch<{ room: RoomSnapshot }>(`/api/rooms/${roomId}/join`, {
        method: 'POST',
      });
      setActiveRoom(res.room);
      setView('LIVE_ROOM');
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: 'room:subscribe', payload: { roomId } }));
      } else {
        connectWebSocket(roomId);
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Xonaga kirishda xatolik', 'err');
    }
  };

  const handleCreateRoom = async (opts: {
    name: string;
    mode: GameMode;
    visibility: RoomVisibility;
    maxPlayers: number;
  }) => {
    const res = await apiFetch<{ room: RoomSnapshot }>('/api/rooms', {
      method: 'POST',
      body: JSON.stringify(opts),
    });
    setActiveRoom(res.room);
    setView('LIVE_ROOM');
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'room:subscribe', payload: { roomId: res.room.id } }));
    } else {
      connectWebSocket(res.room.id);
    }
    notify(`Xona yaratildi: ${res.room.code}`);
  };

  const handleJoinCode = async (code: string) => {
    try {
      const res = await apiFetch<{ room: RoomSnapshot }>('/api/rooms/join-code', {
        method: 'POST',
        body: JSON.stringify({ code }),
      });
      setActiveRoom(res.room);
      setView('LIVE_ROOM');
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: 'room:subscribe', payload: { roomId: res.room.id } }));
      } else {
        connectWebSocket(res.room.id);
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Kod noto‘g‘ri', 'err');
    }
  };

  const handleLeaveRoom = async () => {
    if (activeRoom) {
      await apiFetch(`/api/rooms/${activeRoom.id}/leave`, { method: 'POST' }).catch(() => {});
    }
    setActiveRoom(null);
    setView('ROOMS');
    await loadAllData();
  };

  const handleToggleSound = async () => {
    if (!user) return;
    const next = !user.soundMuted;
    audio.setMuted(next);
    setUser({ ...user, soundMuted: next });
    await apiFetch('/api/me/settings', {
      method: 'PATCH',
      body: JSON.stringify({ soundMuted: next }),
    }).catch(() => {});
  };

  const handleSaveSettings = async (patch: {
    displayName?: string;
    qualityPreference?: GraphicsQuality;
  }) => {
    try {
      const res = await apiFetch<{ user: UserProfile }>('/api/me/settings', {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      setUser(res.user);
      notify('Sozlamalar saqlandi.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Xatolik', 'err');
    }
  };

  const handleBuyItem = async (itemId: string) => {
    try {
      const idempotencyKey = `buy_${user?.id}_${itemId}_${Date.now()}`;
      const res = await apiFetch<{ user: UserProfile }>('/api/shop/purchase', {
        method: 'POST',
        body: JSON.stringify({ itemId, idempotencyKey }),
      });
      setUser(res.user);
      audio.playChime();
      notify('Predmet xarid qilindi!');
      await loadAllData();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Xarid xatosi', 'err');
    }
  };

  const handleEquip = async (itemId: string) => {
    try {
      const res = await apiFetch<{ user: UserProfile }>('/api/inventory/equip', {
        method: 'POST',
        body: JSON.stringify({ itemId }),
      });
      setUser(res.user);
      audio.playSelect();
      notify('Predmet faollashtirildi.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Xatolik', 'err');
    }
  };

  const handleStarsInvoice = async (packageId: string) => {
    try {
      const res = await apiFetch<{ note: string }>('/api/payments/stars/invoice', {
        method: 'POST',
        body: JSON.stringify({ packageId }),
      });
      notify(res.note);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'To‘lov xatosi', 'err');
    }
  };

  const handleUpgradePass = async () => {
    try {
      const res = await apiFetch<{ user: UserProfile }>('/api/pass/upgrade', { method: 'POST' });
      setUser(res.user);
      audio.playChime();
      notify('Royale Pass Premium faollashtirildi!');
      await loadAllData();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Xatolik', 'err');
    }
  };

  const handleClaimPass = async (tier: number, track: 'FREE' | 'PREMIUM') => {
    try {
      const res = await apiFetch<{ user: UserProfile }>('/api/pass/claim', {
        method: 'POST',
        body: JSON.stringify({ tier, track }),
      });
      setUser(res.user);
      audio.playChime();
      notify(`${tier}-bosqich mukofoti olindi!`);
      await loadAllData();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Xatolik', 'err');
    }
  };

  const handleJoinTournament = async (id: string) => {
    try {
      const res = await apiFetch<{ user: UserProfile }>(`/api/tournaments/${id}/join`, {
        method: 'POST',
      });
      setUser(res.user);
      audio.playChime();
      notify('Turnirga muvaffaqiyatli yozildingiz!');
      await loadAllData();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Xatolik', 'err');
    }
  };

  if (authLoading) {
    return (
      <div className="flex h-full items-center justify-center bg-[#09090b] text-sm text-[#c9a24d]">
        Yuklanmoqda...
      </div>
    );
  }

  // Entry gate when not authenticated
  if (!user) {
    return (
      <div className="relative flex min-h-full items-center justify-center bg-[#09090b] p-4">
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <img
            src="/src/assets/images/mansion_hero_banner_1798718341955.jpg"
            alt=""
            className="h-full w-full object-cover opacity-25"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#09090b] via-[#09090b]/80 to-[#09090b]/60" />
        </div>

        <div className="smoky-panel-solid relative z-10 w-full max-w-md rounded-2xl p-7">
          <p className="text-xs font-medium tracking-wider text-[#c9a24d]">
            Telegram Mini App Platformasi
          </p>
          <h1 className="font-display mt-2 text-3xl font-semibold text-[#f4f0e7]">
            Mafia Online
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#cfc8b9]">
            4–20 o‘yinchi xonalari, 3D Mafia Mansion, server nazoratidagi o‘yin mexanikasi, do‘kon,
            Royale Pass va turnirlar.
          </p>

          <form onSubmit={enterAsGuest} className="mt-6 space-y-3">
            <div>
              <label className="text-xs text-[#8f897d]">O‘yinchi ismingiz</label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={28}
                value={guestName}
                onChange={(e) => setGuestName(e.target.value)}
                className="mt-1.5 h-11 w-full rounded-xl border border-[#c9a24d]/25 bg-[#0c0c10] px-3.5 text-sm text-[#f4f0e7] focus:border-[#c9a24d] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={authBusy}
              className="min-h-[46px] w-full rounded-xl bg-[#c9a24d] text-sm font-semibold text-[#09090b] transition hover:bg-[#e0c278] disabled:opacity-50"
            >
              {authBusy ? 'Kirilmoqda...' : 'Kengashga kirish'}
            </button>
          </form>

          <p className="mt-4 text-[11px] leading-relaxed text-[#8f897d]">
            {config.telegramAuthConfigured
              ? 'Telegram Mini App ichida ochilganda initData avtomatik tekshiriladi.'
              : 'Telegram Bot tokeni ulanmagan; hozircha mehmon sessiyasi bilan to‘liq server funksiyalarini sinashingiz mumkin.'}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-full flex-col bg-[#09090b] text-[#f4f0e7]">
      <ShellHeader
        view={view}
        user={user}
        soundMuted={user.soundMuted}
        onNavigate={setView}
        onToggleSound={handleToggleSound}
      />

      <main className={`flex-1 ${view === 'LIVE_ROOM' ? '' : 'pb-20 md:pb-8'}`}>
        {view === 'HOME' && (
          <HomeView
            user={user}
            rooms={rooms}
            onNavigate={setView}
            onJoinRoom={handleJoinRoom}
            onOpenCreate={() => setCreateOpen(true)}
          />
        )}

        {view === 'ROOMS' && (
          <RoomsView
            rooms={rooms}
            onRefresh={loadAllData}
            onJoinRoom={handleJoinRoom}
            onJoinCode={handleJoinCode}
            onOpenCreate={() => setCreateOpen(true)}
          />
        )}

        {view === 'LIVE_ROOM' && activeRoom && (
          <LiveGameView
            room={activeRoom}
            myUserId={user.id}
            quality={user.qualityPreference}
            onLeave={handleLeaveRoom}
            onToggleReady={async (ready) => {
              await apiFetch(`/api/rooms/${activeRoom.id}/ready`, {
                method: 'POST',
                body: JSON.stringify({ ready }),
              }).catch((err) => notify(err.message, 'err'));
            }}
            onAddBot={async () => {
              await apiFetch(`/api/rooms/${activeRoom.id}/bots`, { method: 'POST' }).catch((err) =>
                notify(err.message, 'err'),
              );
            }}
            onRemoveBots={async () => {
              await apiFetch(`/api/rooms/${activeRoom.id}/bots`, { method: 'DELETE' }).catch(() => {});
            }}
            onNightAction={async (targetUserId) => {
              await apiFetch(`/api/rooms/${activeRoom.id}/action`, {
                method: 'POST',
                body: JSON.stringify({ targetUserId, phaseVersion: activeRoom.phaseVersion }),
              }).catch((err) => notify(err.message, 'err'));
            }}
            onDayVote={async (targetUserId) => {
              await apiFetch(`/api/rooms/${activeRoom.id}/vote`, {
                method: 'POST',
                body: JSON.stringify({ targetUserId, phaseVersion: activeRoom.phaseVersion }),
              }).catch((err) => notify(err.message, 'err'));
            }}
            onSendChat={async (text) => {
              await apiFetch(`/api/rooms/${activeRoom.id}/chat`, {
                method: 'POST',
                body: JSON.stringify({ text }),
              }).catch((err) => notify(err.message, 'err'));
            }}
            onResetLobby={async () => {
              await apiFetch(`/api/rooms/${activeRoom.id}/reset`, { method: 'POST' }).catch(() => {});
            }}
            onChangeQuality={(q) => handleSaveSettings({ qualityPreference: q })}
          />
        )}

        {view === 'SHOP' && (
          <ShopView
            user={user}
            items={items}
            ledger={ledger}
            onBuy={handleBuyItem}
            onEquip={handleEquip}
            onCreateStarsInvoice={handleStarsInvoice}
          />
        )}

        {view === 'PASS' && (
          <PassView
            user={user}
            season={season}
            missions={missions}
            onUpgrade={handleUpgradePass}
            onClaim={handleClaimPass}
          />
        )}

        {view === 'TOURNAMENTS' && (
          <TournamentsView
            user={user}
            tournaments={tournaments}
            onJoin={handleJoinTournament}
          />
        )}

        {view === 'PROFILE' && (
          <ProfileView
            user={user}
            items={items}
            matches={matches}
            onSaveSettings={handleSaveSettings}
            onEquip={handleEquip}
          />
        )}

        {view === 'ADMIN' && (
          <AdminPanel
            adminEnvConfigured={config.adminPasscodeEnvConfigured}
            adminClaimed={config.adminClaimed}
            onNotify={notify}
            onRefreshPublicData={loadAllData}
          />
        )}
      </main>

      {/* Mobile bottom thumb-zone tab bar (hidden inside active 3D live room) */}
      {view !== 'LIVE_ROOM' && (
        <nav className="safe-pb fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-[#c9a24d]/15 bg-[#0c0c10]/95 md:hidden">
          {(
            [
              { id: 'HOME', label: 'Asosiy', icon: Home },
              { id: 'ROOMS', label: 'Xonalar', icon: Users },
              { id: 'SHOP', label: 'Do‘kon', icon: ShoppingBag },
              { id: 'PASS', label: 'Pass', icon: Crown },
              { id: 'ADMIN', label: 'Admin', icon: Shield },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = view === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setView(item.id)}
                className={`flex min-h-[54px] flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
                  active ? 'text-[#e0c278]' : 'text-[#8f897d]'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      )}

      {/* Tournaments shortcut toast/modal */}
      <CreateRoomModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreate={handleCreateRoom}
      />

      {toast && (
        <div
          className={`fixed bottom-20 left-1/2 z-50 -translate-x-1/2 rounded-xl border px-4 py-2.5 text-xs font-medium shadow-lg md:bottom-6 ${
            toast.type === 'err'
              ? 'border-[#9f2d2d] bg-[#241012] text-[#f3b6a4]'
              : 'border-[#c9a24d]/45 bg-[#161510] text-[#f4f0e7]'
          }`}
        >
          {toast.text}
        </div>
      )}
    </div>
  );
}
