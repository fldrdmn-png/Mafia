import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  LogOut,
  MessageSquare,
  Mic,
  MicOff,
  Moon,
  RotateCcw,
  Send,
  Shield,
  Sun,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  ROLE_META,
  type GraphicsQuality,
  type RoomSnapshot,
} from '../../shared/types.ts';
import { MansionScene } from '../game3d/MansionScene.tsx';
import { audio } from '../lib/audio.ts';

interface LiveGameViewProps {
  room: RoomSnapshot;
  myUserId: string;
  quality: GraphicsQuality;
  onLeave: () => void;
  onToggleReady: (ready: boolean) => void;
  onAddBot: () => void;
  onRemoveBots: () => void;
  onNightAction: (targetUserId: string) => void;
  onDayVote: (targetUserId: string) => void;
  onSendChat: (text: string) => void;
  onResetLobby: () => void;
  onChangeQuality: (q: GraphicsQuality) => void;
}

const PHASE_LABELS: Record<RoomSnapshot['phase'], string> = {
  LOBBY: 'Kutish xonasi',
  COUNTDOWN: 'Sanoq ketmoqda',
  ROLE_REVEAL: 'Rollar tarqatilmoqda',
  NIGHT: 'Tun',
  NIGHT_RESOLVE: 'Tong otmoqda',
  DAY_DISCUSSION: 'Kunduzgi muhokama',
  DAY_VOTING: 'Ovoz berish',
  ELIMINATION: 'Kengash qarori',
  GAME_OVER: 'O‘yin yakunlandi',
};

export function LiveGameView({
  room,
  myUserId,
  quality,
  onLeave,
  onToggleReady,
  onAddBot,
  onRemoveBots,
  onNightAction,
  onDayVote,
  onSendChat,
  onResetLobby,
  onChangeQuality,
}: LiveGameViewProps) {
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [chatText, setChatText] = useState('');
  const [drawerTab, setDrawerTab] = useState<'PLAYERS' | 'CHAT' | 'ROLE'>('PLAYERS');
  const [micMuted, setMicMuted] = useState(true);
  const [copiedCode, setCopiedCode] = useState(false);

  const me = useMemo(
    () => room.players.find((p) => p.userId === myUserId) || null,
    [room.players, myUserId],
  );

  // Sync phase countdown timer with server clock
  useEffect(() => {
    const update = () => {
      if (!room.phaseEndsAt) {
        setSecondsLeft(0);
        return;
      }
      const rem = Math.max(0, Math.ceil((room.phaseEndsAt - Date.now()) / 1000));
      setSecondsLeft(rem);
    };
    update();
    const id = window.setInterval(update, 250);
    return () => clearInterval(id);
  }, [room.phaseEndsAt]);

  // Procedural audio cues on phase change
  useEffect(() => {
    if (room.phase === 'ROLE_REVEAL') audio.playCardFlip();
    else if (room.phase === 'NIGHT') audio.playGong(78);
    else if (room.phase === 'DAY_DISCUSSION') audio.playGong(132);
    else if (room.phase === 'DAY_VOTING') audio.playSelect();
    else if (room.phase === 'GAME_OVER') audio.playChime();
  }, [room.phase, room.round]);

  const canActNight =
    room.phase === 'NIGHT' &&
    room.myAlive &&
    room.myRole !== null &&
    room.myRole !== 'CITIZEN';
  const canVoteDay = room.phase === 'DAY_VOTING' && room.myAlive;
  const targetable = canActNight || canVoteDay;

  const handleSelectTarget = (targetUserId: string) => {
    if (!targetable) return;
    if (targetUserId === myUserId && room.myRole !== 'DOCTOR') return;
    audio.playSelect();
    if (canActNight) onNightAction(targetUserId);
    else if (canVoteDay) onDayVote(targetUserId);
  };

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatText.trim()) return;
    onSendChat(chatText.trim());
    setChatText('');
  };

  const copyCode = () => {
    navigator.clipboard?.writeText(room.code).catch(() => {});
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1800);
  };

  const roleInfo = room.myRole ? ROLE_META[room.myRole] : null;
  const isNightPhase = room.phase === 'NIGHT' || room.phase === 'NIGHT_RESOLVE';
  const voiceOpen = room.voiceChannel !== 'CLOSED';

  return (
    <div className="relative flex h-[calc(100vh-56px)] w-full flex-col overflow-hidden bg-[#09090b] lg:flex-row">
      {/* Main 3D Mafia Mansion Viewport */}
      <div className="relative flex-1 min-h-[340px]">
        <MansionScene
          players={room.players}
          phase={room.phase}
          quality={quality}
          selectedTargetId={room.mySubmittedTargetId}
          targetable={targetable}
          speakingUserId={room.speakingUserId}
          onSelectPlayer={handleSelectTarget}
        />

        {/* Minimal Top Phase HUD (solid smoky rgba — zero backdrop-blur over WebGL) */}
        <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex flex-wrap items-start justify-between gap-2 p-3">
          <div className="pointer-events-auto flex items-center gap-3 rounded-xl border border-[#c9a24d]/25 bg-[#111114]/92 px-3.5 py-2">
            {isNightPhase ? (
              <Moon className="h-4 w-4 text-[#7ea8be]" />
            ) : (
              <Sun className="h-4 w-4 text-[#e0c278]" />
            )}
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold text-[#f4f0e7]">
                <span>{PHASE_LABELS[room.phase]}</span>
                {room.round > 0 && (
                  <>
                    <span aria-hidden="true" className="text-[#8f897d]">·</span>
                    <span className="font-mono-num text-[#cfc8b9]">{room.round}-raund</span>
                  </>
                )}
              </div>
              <div className="text-[11px] text-[#8f897d]">
                {room.name} · {room.mode === 'RANKED' ? 'Ranked' : 'Classic'}
              </div>
            </div>
            {room.phaseEndsAt && (
              <div className="font-mono-num ml-2 rounded-lg bg-[#1a1a21] px-2.5 py-1 text-sm font-semibold text-[#e0c278]">
                {String(secondsLeft).padStart(2, '0')}s
              </div>
            )}
          </div>

          {/* Right compact controls: code, voice, quality, leave */}
          <div className="pointer-events-auto flex items-center gap-1.5">
            <button
              type="button"
              onClick={copyCode}
              className="flex h-9 items-center gap-1.5 rounded-lg border border-white/10 bg-[#111114]/92 px-2.5 text-xs font-medium text-[#cfc8b9] hover:border-[#c9a24d]/40"
              title="Xona kodini nusxalash"
            >
              {copiedCode ? <Check className="h-3.5 w-3.5 text-[#7ea8be]" /> : <Copy className="h-3.5 w-3.5" />}
              <span className="font-mono-num">{room.code}</span>
            </button>

            <button
              type="button"
              disabled={!voiceOpen}
              onClick={() => setMicMuted((m) => !m)}
              className={`flex h-9 items-center gap-1 rounded-lg border px-2.5 text-xs font-medium transition ${
                !voiceOpen
                  ? 'cursor-not-allowed border-white/5 bg-[#111114]/75 text-[#666]'
                  : micMuted
                    ? 'border-white/15 bg-[#111114]/92 text-[#cfc8b9]'
                    : 'border-[#c9a24d] bg-[#c9a24d]/20 text-[#e0c278]'
              }`}
              title={
                room.voiceChannel === 'DEAD_ONLY'
                  ? 'Marhumlar ovozli kanali'
                  : voiceOpen
                    ? 'Ovozli aloqa'
                    : 'Bu bosqichda ovoz yopiq'
              }
            >
              {micMuted || !voiceOpen ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">
                {room.voiceChannel === 'DEAD_ONLY'
                  ? 'Marhumlar'
                  : voiceOpen
                    ? micMuted
                      ? 'Ovoz o‘chiq'
                      : 'Gapirish'
                    : 'Yopiq'}
              </span>
            </button>

            <select
              value={quality}
              onChange={(e) => onChangeQuality(e.target.value as GraphicsQuality)}
              aria-label="3D sifat rejimi"
              className="h-9 rounded-lg border border-white/10 bg-[#111114]/92 px-2 text-xs text-[#cfc8b9] focus:border-[#c9a24d] focus:outline-none"
            >
              <option value="MAX">Max</option>
              <option value="NORMAL">Normal</option>
              <option value="ECO">Eco</option>
            </select>

            <button
              type="button"
              onClick={onLeave}
              aria-label="Xonadan chiqish"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-[#111114]/92 text-[#cfc8b9] hover:border-[#9f2d2d] hover:text-[#e69b7b]"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Center Resolution / Role Reveal Banner */}
        {room.phase === 'ROLE_REVEAL' && roleInfo && (
          <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center bg-black/55 p-4">
            <div className="pointer-events-auto max-w-sm rounded-2xl border border-[#c9a24d]/45 bg-[#121216] p-7 text-center">
              <p className="text-xs font-medium tracking-wider text-[#c9a24d]">
                Sizning maxfiy rolingiz
              </p>
              <h2 className="font-display mt-2 text-2xl font-semibold text-[#f4f0e7]">
                {roleInfo.name}
              </h2>
              <p className="mt-2 text-sm text-[#cfc8b9]">{roleInfo.shortDesc}</p>
              <p className="mt-4 text-xs text-[#8f897d]">
                Jamoa: {roleInfo.team === 'MAFIA' ? 'Mafiya klani' : 'Tinch aholi'}
              </p>
            </div>
          </div>
        )}

        {(room.phase === 'NIGHT_RESOLVE' || room.phase === 'ELIMINATION') &&
          room.lastResolutionSummary && (
            <div className="pointer-events-none absolute inset-x-0 top-20 z-20 flex justify-center px-4">
              <div className="max-w-lg rounded-xl border border-[#c9a24d]/35 bg-[#111114]/95 px-5 py-3 text-center text-sm text-[#f4f0e7]">
                {room.lastResolutionSummary}
              </div>
            </div>
          )}

        {room.phase === 'GAME_OVER' && room.winner && (
          <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center bg-black/65 p-4">
            <div className="pointer-events-auto w-full max-w-md rounded-2xl border border-[#c9a24d]/40 bg-[#121216] p-6">
              <p className="text-center text-xs font-medium text-[#c9a24d]">O‘yin yakuni</p>
              <h2 className="font-display mt-1 text-center text-2xl font-semibold text-[#f4f0e7]">
                {room.winner === 'TOWN' ? 'Tinch aholi g‘alabasi' : 'Mafiya g‘alabasi'}
              </h2>
              <div className="mt-4 max-h-52 space-y-1.5 overflow-y-auto pr-1">
                {room.lastArchive?.participants.map((p) => (
                  <div
                    key={p.userId}
                    className="flex items-center justify-between rounded-lg bg-[#19191f] px-3 py-2 text-xs"
                  >
                    <div>
                      <span className="font-medium text-[#f4f0e7]">{p.displayName}</span>
                      <span className="ml-2 text-[#8f897d]">{ROLE_META[p.role].name}</span>
                    </div>
                    <span className="font-mono-num text-[#e0c278]">
                      +{p.coinsEarned} Tanga
                      {room.mode === 'RANKED'
                        ? ` · ${p.ratingDelta >= 0 ? '+' : ''}${p.ratingDelta}`
                        : ''}
                    </span>
                  </div>
                ))}
              </div>
              <div className="mt-5 flex gap-2">
                <button
                  type="button"
                  onClick={onResetLobby}
                  className="flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#c9a24d] text-xs font-semibold text-[#09090b] hover:bg-[#e0c278]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Yangi o‘yin</span>
                </button>
                <button
                  type="button"
                  onClick={onLeave}
                  className="min-h-[42px] rounded-xl border border-white/15 px-4 text-xs font-medium text-[#cfc8b9] hover:text-[#f4f0e7]"
                >
                  Chiqish
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Right / Bottom Tactical Panel */}
      <aside className="flex h-[280px] w-full flex-col border-t border-[#c9a24d]/20 bg-[#101014] lg:h-full lg:w-[360px] lg:border-l lg:border-t-0">
        {/* Panel Tabs */}
        <div className="grid grid-cols-3 border-b border-white/10 p-1.5 gap-1">
          {(
            [
              { id: 'PLAYERS', label: `Stol (${room.players.length})`, icon: Users },
              { id: 'CHAT', label: 'Chat', icon: MessageSquare },
              { id: 'ROLE', label: 'Rol', icon: Shield },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setDrawerTab(t.id)}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium transition ${
                  drawerTab === t.id
                    ? 'bg-[#c9a24d]/20 text-[#e0c278]'
                    : 'text-[#8f897d] hover:text-[#f4f0e7]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* Target Action Hint */}
        {targetable && (
          <div className="border-b border-[#c9a24d]/20 bg-[#19150d] px-4 py-2 text-xs text-[#e0c278]">
            {canActNight
              ? `${roleInfo?.nightActionLabel || 'Nishonni tanlang'} — 3D zaldan yoki ro‘yxatdan bosing.`
              : 'Kunduzgi maxfiy ovoz berish: chetlashtirmoqchi bo‘lgan o‘yinchini tanlang.'}
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-3">
          {drawerTab === 'PLAYERS' && (
            <div className="space-y-1.5">
              {room.players.map((p) => {
                const isSelf = p.userId === myUserId;
                const isSelected = room.mySubmittedTargetId === p.userId;
                const clickable =
                  targetable && p.alive && (!isSelf || room.myRole === 'DOCTOR');

                return (
                  <div
                    key={p.userId}
                    onClick={() => clickable && handleSelectTarget(p.userId)}
                    className={`flex items-center justify-between rounded-xl border px-3 py-2.5 text-xs transition ${
                      isSelected
                        ? 'border-[#c93b3b] bg-[#2a1214]'
                        : p.isSpeaking
                          ? 'border-[#c9a24d]/60 bg-[#1c1810]'
                          : 'border-white/5 bg-[#16161b]'
                    } ${clickable ? 'cursor-pointer hover:border-[#c9a24d]/50' : ''} ${
                      !p.alive ? 'opacity-50' : ''
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono-num text-[#c9a24d]">
                          {String(p.seatIndex + 1).padStart(2, '0')}
                        </span>
                        <span className="truncate font-medium text-[#f4f0e7]">
                          {p.displayName}
                          {isSelf ? ' (Siz)' : ''}
                        </span>
                      </div>
                      <div className="mt-0.5 text-[11px] text-[#8f897d]">
                        {!p.alive
                          ? 'Chetlashtirilgan'
                          : room.phase === 'LOBBY' || room.phase === 'COUNTDOWN'
                            ? p.ready
                              ? 'Tayyor'
                              : 'Kutmoqda'
                            : p.isSpeaking
                              ? 'Gapirmoqda'
                              : p.revealedRole
                                ? ROLE_META[p.revealedRole].name
                                : 'Tirik'}
                      </div>
                    </div>

                    <div className="shrink-0 text-right">
                      {isSelected ? (
                        <span className="font-semibold text-[#e69b7b]">Tanlangan</span>
                      ) : clickable ? (
                        <span className="text-[#c9a24d]">Tanlash</span>
                      ) : p.votesReceived > 0 ? (
                        <span className="font-mono-num text-[#e0c278]">{p.votesReceived} ovoz</span>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {drawerTab === 'CHAT' && (
            <div className="space-y-2">
              {room.messages.map((m) => (
                <div
                  key={m.id}
                  className={`rounded-lg px-3 py-2 text-xs ${
                    m.channel === 'SYSTEM'
                      ? 'bg-[#171612] text-[#cfc8b9]'
                      : m.channel === 'MAFIA'
                        ? 'bg-[#261214] text-[#f0d0d0]'
                        : m.channel === 'DEAD'
                          ? 'bg-[#151821] text-[#b4bfd6]'
                          : 'bg-[#18181e] text-[#f4f0e7]'
                  }`}
                >
                  <div className="flex items-center justify-between text-[10px] text-[#8f897d]">
                    <span>
                      {m.senderName}
                      {m.channel === 'MAFIA'
                        ? ' · Mafiya'
                        : m.channel === 'DEAD'
                          ? ' · Marhumlar'
                          : ''}
                    </span>
                  </div>
                  <p className="mt-1 leading-relaxed">{m.text}</p>
                </div>
              ))}
            </div>
          )}

          {drawerTab === 'ROLE' && (
            <div className="space-y-3">
              {roleInfo ? (
                <div className="rounded-xl border border-[#c9a24d]/25 bg-[#161511] p-4">
                  <p className="text-[11px] text-[#c9a24d]">Maxfiy rolingiz</p>
                  <h3 className="font-display mt-1 text-lg font-semibold text-[#f4f0e7]">
                    {roleInfo.name}
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-[#cfc8b9]">
                    {roleInfo.shortDesc}
                  </p>
                </div>
              ) : (
                <div className="rounded-xl bg-[#16161b] p-4 text-xs text-[#8f897d]">
                  O‘yin boshlanganda sizga maxfiy rol biriktiriladi.
                </div>
              )}

              {room.myInvestigationLog.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-xs font-medium text-[#cfc8b9]">Tekshiruv jurnali</p>
                  {room.myInvestigationLog.map((entry, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between rounded-lg bg-[#18181e] px-3 py-2 text-xs"
                    >
                      <span className="text-[#f4f0e7]">
                        {entry.round}-tun · {entry.targetName}
                      </span>
                      <span
                        className={
                          entry.result === 'MAFIA' ? 'text-[#e69b7b]' : 'text-[#7ea8be]'
                        }
                      >
                        {entry.result}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Sticky Panel Footer: Lobby Ready / Bot tester / Chat Input */}
        <div className="border-t border-white/10 p-3">
          {drawerTab === 'CHAT' ? (
            <form onSubmit={handleSend} className="flex gap-2">
              <input
                type="text"
                value={chatText}
                onChange={(e) => setChatText(e.target.value)}
                placeholder={
                  room.myAlive
                    ? room.phase === 'DAY_VOTING'
                      ? 'Ovoz berishda chat yopiq'
                      : 'Xabar yozing...'
                    : 'Marhumlar kanali...'
                }
                disabled={room.myAlive && room.phase === 'DAY_VOTING'}
                className="h-10 flex-1 rounded-lg border border-white/10 bg-[#18181e] px-3 text-xs text-[#f4f0e7] focus:border-[#c9a24d] focus:outline-none disabled:opacity-45"
              />
              <button
                type="submit"
                className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#c9a24d] text-[#09090b] hover:bg-[#e0c278]"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
          ) : room.phase === 'LOBBY' || room.phase === 'COUNTDOWN' ? (
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => onToggleReady(!me?.ready)}
                className={`min-h-[44px] w-full rounded-xl text-xs font-semibold transition ${
                  me?.ready
                    ? 'border border-[#c9a24d]/40 bg-[#1f1c14] text-[#e0c278]'
                    : 'bg-[#c9a24d] text-[#09090b] hover:bg-[#e0c278]'
                }`}
              >
                {me?.ready ? 'Tayyorgarlikni bekor qilish' : 'Men tayyorman'}
              </button>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={onAddBot}
                  className="flex min-h-[36px] flex-1 items-center justify-center gap-1 rounded-lg border border-white/10 bg-[#17171d] text-[11px] font-medium text-[#cfc8b9] hover:border-[#c9a24d]/40"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  <span>Sinov boti</span>
                </button>
                <button
                  type="button"
                  onClick={onRemoveBots}
                  aria-label="Botlarni olib tashlash"
                  className="flex min-h-[36px] items-center justify-center rounded-lg border border-white/10 bg-[#17171d] px-3 text-[11px] text-[#8f897d] hover:text-[#e69b7b]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ) : (
            <div className="text-center text-xs text-[#8f897d]">
              {room.myAlive
                ? 'Tarkib muzlatilgan · Server boshqaruvi faol'
                : 'Siz kuzatuvchi / marhumlar kanalidasiz'}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
