import React from 'react';
import {
  Download,
  Gamepad2,
  MapPin,
  Settings,
  Swords,
  Trophy,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { ARENAS, CHARACTERS, getArenaById, getCharacterById } from '../data/roster';
import { ArenaId, CharacterId, CharacterProfile, GameMode } from '../types/game';
import { isFirebaseConfigured } from '../services/multiplayer/firebaseConfig';

interface CharacterSelectProps {
  selectedP1: CharacterId;
  selectedP2: CharacterId;
  selectedArena: ArenaId;
  mode: GameMode;
  onSelectP1: (id: CharacterId) => void;
  onSelectP2: (id: CharacterId) => void;
  onSelectArena: (id: ArenaId) => void;
  onSelectMode: (mode: GameMode) => void;
  onStartFight: () => void;
  onOpenSettings: () => void;
  roomCode: string;
  onRoomCodeChange: (value: string) => void;
  onCreateRoom: () => void;
  onJoinRoom: () => void;
  onlineBusy: boolean;
  onlineMessage: string;
}

const CharacterAvatarSvg: React.FC<{ char: CharacterProfile }> = ({ char }) => {
  const { colors, accessory } = char;
  return (
    <svg viewBox="0 0 64 64" className="w-12 h-12 shrink-0 rounded-xl bg-slate-800/80 border border-white/10">
      {/* Shirt */}
      <path d="M14 64 C14 46, 50 46, 50 64 Z" fill={colors.shirt} />
      {/* Accent collar/sash */}
      <path d="M24 50 L32 60 L40 50" fill="none" stroke={colors.accent} strokeWidth="4" strokeLinecap="round" />
      {/* Head */}
      <circle cx="32" cy="30" r="15" fill={colors.skin} />
      {/* Hair crown */}
      <path d="M17 28 C17 13, 47 13, 47 28 C41 21, 23 21, 17 28 Z" fill={colors.hair} />
      {/* Eyes */}
      <circle cx="26.5" cy="30" r="2.2" fill="#0F172A" />
      <circle cx="37.5" cy="30" r="2.2" fill="#0F172A" />
      {/* Smile */}
      <path d="M27 37 Q32 41 37 37" fill="none" stroke="#0F172A" strokeWidth="2" strokeLinecap="round" />
      {/* Signature Accessory */}
      {accessory === 'mustache_glasses' && (
        <>
          <circle cx="26.5" cy="30" r="4.2" fill="none" stroke="#E2E8F0" strokeWidth="1.5" />
          <circle cx="37.5" cy="30" r="4.2" fill="none" stroke="#E2E8F0" strokeWidth="1.5" />
          <path d="M25 35 Q32 32 39 35" stroke={colors.hair} strokeWidth="2.5" fill="none" />
        </>
      )}
      {accessory === 'belan_bun' && (
        <>
          <circle cx="32" cy="12" r="5" fill={colors.hair} />
          <circle cx="32" cy="24" r="1.5" fill={colors.accent} />
        </>
      )}
      {accessory === 'cap_shades' && (
        <>
          <rect x="20" y="27" width="24" height="5" rx="2" fill="#0F172A" />
          <path d="M18 22 C20 12, 44 12, 46 22 Z" fill={colors.accent} />
        </>
      )}
      {accessory === 'headband_spiky' && (
        <rect x="17" y="21" width="30" height="4" rx="1.5" fill={colors.accent} />
      )}
      {accessory === 'pigtails_ribbon' && (
        <>
          <circle cx="15" cy="26" r="5" fill={colors.hair} />
          <circle cx="49" cy="26" r="5" fill={colors.hair} />
        </>
      )}
      {accessory === 'tie_briefcase' && (
        <polygon points="32,48 29,62 35,62" fill={colors.accent} />
      )}
      {accessory === 'propeller_backpack' && (
        <>
          <line x1="22" y1="12" x2="42" y2="12" stroke={colors.accent} strokeWidth="2.5" strokeLinecap="round" />
          <line x1="32" y1="12" x2="32" y2="17" stroke="#E2E8F0" strokeWidth="2" />
        </>
      )}
    </svg>
  );
};

export const CharacterSelect: React.FC<CharacterSelectProps> = ({
  selectedP1,
  selectedP2,
  selectedArena,
  mode,
  onSelectP1,
  onSelectP2,
  onSelectArena,
  onSelectMode,
  onStartFight,
  onOpenSettings,
  roomCode, onRoomCodeChange, onCreateRoom, onJoinRoom, onlineBusy, onlineMessage,
}) => {
  const p1 = getCharacterById(selectedP1);
  const p2 = getCharacterById(selectedP2);
  const arena = getArenaById(selectedArena);
  const firebaseReady = isFirebaseConfigured();

  return (
    <div className="h-full w-full bg-slate-950 text-slate-100 flex flex-col overflow-hidden">
      {/* Clean Single-Row Top Bar */}
      <header className="shrink-0 flex items-center justify-between gap-4 px-4 sm:px-6 py-3 border-b border-white/10 bg-slate-900/70">
        <div className="font-display font-extrabold text-xl sm:text-2xl tracking-tight text-white whitespace-nowrap shrink-0">
          Masti Fight <span className="text-amber-400">3D</span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <a
            href="/MASTI_FIGHT_3D_NEW.zip"
            download="MASTI_FIGHT_3D_NEW.zip"
            className="hidden sm:inline-flex min-h-[42px] px-3.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/10 text-xs font-semibold text-amber-300 items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
          >
            <Download className="w-4 h-4" />
            Download ZIP
          </a>
          <button
            type="button"
            onClick={onOpenSettings}
            className="min-h-[42px] px-3.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/10 text-xs sm:text-sm font-semibold text-white flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors"
          >
            <Settings className="w-4 h-4 text-sky-400" />
            <span>Settings &amp; APK</span>
          </button>
        </div>
      </header>

      {/* Main Scrollable Selection Area */}
      <main className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 max-w-6xl w-full mx-auto space-y-5">
        {/* Game Mode Segmented Bar */}
        <section className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 p-1 bg-slate-900 border border-white/10 rounded-xl w-full sm:w-auto">
            <button
              type="button"
              onClick={() => onSelectMode('offline_vs')}
              className={`flex-1 sm:flex-none min-h-[42px] px-3.5 rounded-lg text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors ${
                mode === 'offline_vs'
                  ? 'bg-amber-400 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Gamepad2 className="w-4 h-4" />
              Offline VS AI
            </button>
            <button
              type="button"
              onClick={() => onSelectMode('arcade')}
              className={`flex-1 sm:flex-none min-h-[42px] px-3.5 rounded-lg text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors ${
                mode === 'arcade'
                  ? 'bg-amber-400 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Trophy className="w-4 h-4" />
              Arcade
            </button>
            <button
              type="button"
              onClick={() => onSelectMode('multiplayer_preview')}
              className={`flex-1 sm:flex-none min-h-[42px] px-3.5 rounded-lg text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors ${
                mode === 'multiplayer_preview'
                  ? 'bg-sky-400 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              {firebaseReady ? <Wifi className="w-4 h-4" /> : <WifiOff className="w-4 h-4" />}
              Online
            </button>
          </div>

          <div className="text-xs text-slate-400">
            Touch joystick + 5 action buttons ready · Offline playable
          </div>
        </section>

        {/* Honest Firebase Multiplayer Status Notice when Online Mode selected */}
        {mode === 'multiplayer_preview' && (
          <section className="rounded-2xl bg-slate-900 border border-sky-400/30 p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div>
              <h3 className="font-display font-bold text-base text-white">
                {firebaseReady
                  ? 'Firebase Realtime Database Connected'
                  : 'Firebase Realtime Database Not Configured'}
              </h3>
              <p className="text-xs sm:text-sm text-slate-300 mt-0.5">
                {firebaseReady
                  ? 'Realtime room sync is ready. Launch a match to connect.'
                  : 'No Firebase credentials are stored in source code. Add VITE_FIREBASE_* variables in .env to enable live online rooms. You can fight Offline VS AI immediately!'}
              </p>
            </div>
            {!firebaseReady && (
              <button
                type="button"
                onClick={() => onSelectMode('offline_vs')}
                className="min-h-[42px] px-4 rounded-xl bg-amber-400 text-slate-950 font-bold text-xs whitespace-nowrap shrink-0"
              >
                Switch to Offline VS AI
              </button>
            )}
          </section>
        )}

        {mode === 'multiplayer_preview' && firebaseReady && (
          <section className="rounded-2xl bg-slate-900 border border-sky-400/30 p-4 space-y-3">
            <h3 className="font-display font-bold text-white">Online Room</h3>
            <p className="text-xs text-slate-300">Ek phone par room banayein. Doosre phone par 6 digit code daalkar Join karein.</p>
            <div className="flex flex-col sm:flex-row gap-2">
              <button type="button" disabled={onlineBusy} onClick={onCreateRoom} className="min-h-[44px] px-4 rounded-xl bg-sky-400 text-slate-950 font-bold text-sm disabled:opacity-50">Create Room</button>
              <input value={roomCode} onChange={(e) => onRoomCodeChange(e.target.value.toUpperCase().slice(0,6))} maxLength={6} placeholder="6 digit room code" className="min-h-[44px] min-w-0 flex-1 rounded-xl bg-slate-950 border border-white/15 px-3 text-white uppercase tracking-widest" />
              <button type="button" disabled={onlineBusy || roomCode.trim().length !== 6} onClick={onJoinRoom} className="min-h-[44px] px-4 rounded-xl bg-amber-400 text-slate-950 font-bold text-sm disabled:opacity-50">Join Room</button>
            </div>
            {onlineMessage && <p className="text-xs text-sky-200 break-words">{onlineMessage}</p>}
          </section>
        )}

        {/* Two-Column Split: 9 Fighters Grid + Match Preview & 5 Arenas */}
        <div className="grid grid-cols-1 lg:grid-cols-[1.45fr_1fr] gap-5 items-start">
          {/* Fighters Roster */}
          <section className="space-y-3">
            <div className="flex items-baseline justify-between">
              <h2 className="font-display font-bold text-lg text-white">
                Choose Your Fighter
              </h2>
              <span className="text-xs text-slate-400">9 Cartoon Characters</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2.5">
              {CHARACTERS.map((char) => {
                const isP1 = char.id === selectedP1;
                const matched = getArenaById(char.matchedArena);
                return (
                  <button
                    key={char.id}
                    type="button"
                    onClick={() => onSelectP1(char.id)}
                    className={`text-left p-3 rounded-2xl border transition-all flex items-center gap-3 min-h-[76px] ${
                      isP1
                        ? 'bg-amber-400/15 border-amber-400 shadow-lg'
                        : 'bg-slate-900 border-white/10 hover:border-white/25'
                    }`}
                  >
                    <CharacterAvatarSvg char={char} />
                    <div className="min-w-0 flex-1">
                      <div className="font-display font-bold text-sm text-white truncate">
                        {char.name}
                      </div>
                      <div className="text-[11px] text-slate-400 truncate mt-0.5">
                        {char.hindiTag} · {matched.name}
                      </div>
                      <div className="flex items-center gap-2 mt-1.5 text-[10px] font-mono-tabular text-slate-300">
                        <span>PWR {char.power}</span>
                        <span>·</span>
                        <span>SPD {char.speed}</span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Matchup & Arena Panel */}
          <section className="bg-slate-900 border border-white/10 rounded-3xl p-4 sm:p-5 space-y-4">
            <div>
              <div className="text-xs text-slate-400 font-medium">Matchup</div>
              <div className="mt-2 flex items-center justify-between gap-2 bg-slate-950/70 border border-white/10 rounded-2xl p-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <CharacterAvatarSvg char={p1} />
                  <div className="min-w-0">
                    <div className="font-display font-bold text-sm text-amber-300 truncate">
                      {p1.name}
                    </div>
                    <div className="text-[11px] text-slate-400 truncate">{p1.hindiTag}</div>
                  </div>
                </div>

                <span className="font-display font-extrabold text-sm text-rose-400 shrink-0 px-1">
                  VS
                </span>

                <div className="flex items-center gap-2.5 min-w-0 text-right">
                  <div className="min-w-0">
                    <div className="font-display font-bold text-sm text-rose-300 truncate">
                      {p2.name}
                    </div>
                    <div className="text-[11px] text-slate-400 truncate">{p2.hindiTag}</div>
                  </div>
                  <CharacterAvatarSvg char={p2} />
                </div>
              </div>
            </div>

            {/* Opponent Selector */}
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1.5">
                Select Opponent
              </label>
              <div className="flex flex-wrap gap-1.5">
                {CHARACTERS.map((opp) => (
                  <button
                    key={opp.id}
                    type="button"
                    onClick={() => onSelectP2(opp.id)}
                    className={`min-h-[36px] px-2.5 rounded-lg text-xs font-semibold border transition-colors ${
                      opp.id === selectedP2
                        ? 'bg-rose-500/25 border-rose-400 text-rose-200'
                        : 'bg-slate-950/60 border-white/10 text-slate-300 hover:border-white/25'
                    }`}
                  >
                    {opp.name}
                  </button>
                ))}
              </div>
            </div>

            {/* 5 Matching 3D Environments */}
            <div>
              <div className="flex items-center justify-between text-xs text-slate-400 mb-1.5">
                <span className="flex items-center gap-1 font-medium">
                  <MapPin className="w-3.5 h-3.5 text-amber-400" />
                  3D Arena Environment
                </span>
                <span className="text-[11px] text-amber-300 truncate max-w-[140px]">
                  {arena.categoryLabel}
                </span>
              </div>
              <div className="grid grid-cols-1 gap-1.5">
                {ARENAS.map((a) => {
                  const active = a.id === selectedArena;
                  return (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => onSelectArena(a.id)}
                      className={`min-h-[44px] px-3 py-2 rounded-xl border text-left flex items-center justify-between gap-2 transition-colors ${
                        active
                          ? 'bg-sky-500/20 border-sky-400 text-white'
                          : 'bg-slate-950/50 border-white/10 text-slate-300 hover:border-white/25'
                      }`}
                    >
                      <span className="font-semibold text-xs sm:text-sm truncate">{a.name}</span>
                      <span className="text-[11px] text-slate-400 shrink-0">{a.categoryLabel}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Primary Start Fight CTA */}
            <button
              type="button"
              onClick={onStartFight}
              className="w-full min-h-[54px] rounded-2xl bg-rose-600 hover:bg-rose-500 active:scale-[0.99] text-white font-display font-extrabold text-lg tracking-wide shadow-xl flex items-center justify-center gap-2.5 transition-all"
            >
              <Swords className="w-5 h-5" />
              <span>START FIGHT</span>
            </button>
          </section>
        </div>
      </main>
    </div>
  );
};
