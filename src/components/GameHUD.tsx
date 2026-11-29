import React from 'react';
import {
  Pause,
  Play,
  RotateCcw,
  Settings,
  Users,
  Volume2,
  VolumeX,
  Music,
  Trophy,
} from 'lucide-react';
import { ArenaProfile, CharacterProfile, GameMode, MatchHudState } from '../types/game';

interface GameHUDProps {
  p1: CharacterProfile;
  p2: CharacterProfile;
  arena: ArenaProfile;
  mode: GameMode;
  hud: MatchHudState;
  paused: boolean;
  sfxMuted: boolean;
  musicMuted: boolean;
  onTogglePause: () => void;
  onToggleSfx: () => void;
  onToggleMusic: () => void;
  onOpenSettings: () => void;
  onRematch: () => void;
  onNextArcade?: () => void;
  onExitToMenu: () => void;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  p1,
  p2,
  arena,
  mode,
  hud,
  paused,
  sfxMuted,
  musicMuted,
  onTogglePause,
  onToggleSfx,
  onToggleMusic,
  onOpenSettings,
  onRematch,
  onNextArcade,
  onExitToMenu,
}) => {
  const p1Pct = Math.max(0, Math.min(100, (hud.p1Health / hud.p1MaxHealth) * 100));
  const p2Pct = Math.max(0, Math.min(100, (hud.p2Health / hud.p2MaxHealth) * 100));

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-2.5 sm:p-4">
      {/* TOP COMPACT COMBAT HUD (No backdrop-blur over WebGL!) */}
      <div className="w-full max-w-4xl mx-auto">
        <div className="flex items-center gap-2 sm:gap-4 bg-slate-950/85 border border-white/15 rounded-2xl px-3 py-2 shadow-lg">
          {/* Player 1 Health */}
          <div className="flex-1 min-w-0">
            <div className="flex items-baseline justify-between gap-1 mb-1">
              <span className="font-display font-bold text-xs sm:text-sm text-amber-300 truncate">
                {p1.name}
              </span>
              <span className="font-mono-tabular text-[11px] font-bold text-white/90">
                {hud.p1Health}
              </span>
            </div>
            <div className="h-3 sm:h-3.5 w-full bg-slate-800 rounded-full overflow-hidden border border-white/15">
              <div
                className={`h-full transition-all duration-150 rounded-full ${
                  p1Pct > 45 ? 'bg-emerald-400' : p1Pct > 20 ? 'bg-amber-400' : 'bg-rose-500'
                }`}
                style={{ width: `${p1Pct}%` }}
              />
            </div>
          </div>

          {/* Center Timer */}
          <div className="shrink-0 flex flex-col items-center px-2 sm:px-3">
            <span className="font-mono-tabular font-extrabold text-lg sm:text-2xl leading-none text-white">
              {hud.roundTimeLeft}
            </span>
            <span className="text-[10px] text-slate-400 truncate max-w-[80px] sm:max-w-none mt-0.5">
              {arena.name}
            </span>
          </div>

          {/* Player 2 Health */}
          <div className="flex-1 min-w-0">
            <div className="flex items-baseline justify-between gap-1 mb-1">
              <span className="font-mono-tabular text-[11px] font-bold text-white/90">
                {hud.p2Health}
              </span>
              <span className="font-display font-bold text-xs sm:text-sm text-rose-300 truncate">
                {p2.name}
              </span>
            </div>
            <div className="h-3 sm:h-3.5 w-full bg-slate-800 rounded-full overflow-hidden border border-white/15">
              <div
                className="h-full ml-auto transition-all duration-150 rounded-full bg-rose-500"
                style={{ width: `${p2Pct}%` }}
              />
            </div>
          </div>
        </div>

        {/* Secondary Micro Action Row (Audio + Pause) */}
        <div className="flex items-center justify-between mt-2 px-1">
          <div className="flex items-center gap-1.5 pointer-events-auto">
            <button
              type="button"
              onClick={onToggleMusic}
              aria-label={musicMuted ? 'Unmute Music' : 'Mute Music'}
              className={`min-h-[38px] min-w-[38px] px-2.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                musicMuted
                  ? 'bg-slate-900/80 border-white/15 text-slate-400'
                  : 'bg-slate-900/90 border-amber-400/40 text-amber-300'
              }`}
            >
              <Music className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{musicMuted ? 'Music Off' : 'Music On'}</span>
            </button>
            <button
              type="button"
              onClick={onToggleSfx}
              aria-label={sfxMuted ? 'Unmute SFX' : 'Mute SFX'}
              className={`min-h-[38px] min-w-[38px] px-2.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                sfxMuted
                  ? 'bg-slate-900/80 border-white/15 text-slate-400'
                  : 'bg-slate-900/90 border-sky-400/40 text-sky-300'
              }`}
            >
              {sfxMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">{sfxMuted ? 'SFX Off' : 'SFX On'}</span>
            </button>
          </div>

          {/* Combo Callout */}
          {hud.p1Combo >= 2 && !hud.winner && (
            <div className="bg-amber-400 text-slate-950 font-display font-extrabold text-xs sm:text-sm px-3 py-1 rounded-lg shadow">
              {hud.p1Combo}x COMBO!
            </div>
          )}

          <div className="flex items-center gap-1.5 pointer-events-auto">
            <button
              type="button"
              onClick={onOpenSettings}
              aria-label="Game Settings"
              className="min-h-[38px] min-w-[38px] rounded-xl bg-slate-900/85 border border-white/20 text-white flex items-center justify-center"
            >
              <Settings className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onTogglePause}
              aria-label={paused ? 'Resume' : 'Pause'}
              className="min-h-[38px] min-w-[38px] rounded-xl bg-slate-900/85 border border-white/20 text-white flex items-center justify-center"
            >
              {paused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </div>

      {/* CENTER COMIC CALLOUT POPUP */}
      {hud.calloutText && !hud.winner && (
        <div
          key={hud.calloutId}
          className="animate-comic-pop self-center -mt-20 px-4 py-1.5 rounded-xl bg-amber-400 border-2 border-slate-950 text-slate-950 font-display font-extrabold text-lg sm:text-2xl shadow-xl tracking-tight"
        >
          {hud.calloutText}
        </div>
      )}

      {/* PAUSE OR MATCH END OVERLAY */}
      {(paused || hud.winner) && (
        <div className="pointer-events-auto fixed inset-0 z-30 bg-slate-950/75 flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-slate-900 border border-white/15 rounded-3xl p-6 text-center shadow-2xl">
            {hud.winner ? (
              <>
                <div className="w-14 h-14 mx-auto mb-3 rounded-2xl bg-amber-400/15 border border-amber-400/40 flex items-center justify-center text-amber-300">
                  <Trophy className="w-7 h-7" />
                </div>
                <h2 className="font-display font-extrabold text-3xl text-white">
                  {mode === 'multiplayer_preview'
                    ? (hud.winner === 'p1' ? 'YOU WIN!' : hud.winner === 'p2' ? 'YOU LOSE!' : 'DRAW!')
                    : (hud.winner === 'p1' ? `${p1.name} Wins!` : hud.winner === 'p2' ? `${p2.name} Wins!` : 'Time Up Draw!')}
                </h2>
                <p className="text-sm text-slate-300 mt-1.5">
                  {mode === 'multiplayer_preview'
                    ? (hud.winner === 'p1' ? 'Full Masti Champion! You won this fight!' : hud.winner === 'p2' ? 'Good fight! Better luck next time.' : 'The match is a draw.')
                    : (hud.winner === 'p1' ? 'Full Masti Champion! Ready for the next round?' : 'Great fight! Jump right back in for a rematch.')}
                </p>
              </>
            ) : (
              <>
                <h2 className="font-display font-extrabold text-2xl text-white">Game Paused</h2>
                <p className="text-sm text-slate-400 mt-1">
                  {p1.name} vs {p2.name} · {arena.name}
                </p>
              </>
            )}

            <div className="mt-6 flex flex-col gap-2.5">
              {paused && !hud.winner && (
                <button
                  type="button"
                  onClick={onTogglePause}
                  className="w-full min-h-[46px] rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm flex items-center justify-center gap-2"
                >
                  <Play className="w-4 h-4" />
                  Resume Fight
                </button>
              )}

              {hud.winner === 'p1' && mode === 'arcade' && onNextArcade && (
                <button
                  type="button"
                  onClick={onNextArcade}
                  className="w-full min-h-[46px] rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm flex items-center justify-center gap-2"
                >
                  <Trophy className="w-4 h-4" />
                  Next Arcade Challenger
                </button>
              )}

              <button
                type="button"
                onClick={onRematch}
                className="w-full min-h-[46px] rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-sm flex items-center justify-center gap-2"
              >
                <RotateCcw className="w-4 h-4" />
                Rematch
              </button>

              <button
                type="button"
                onClick={onExitToMenu}
                className="w-full min-h-[46px] rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold text-sm flex items-center justify-center gap-2 border border-white/10"
              >
                <Users className="w-4 h-4" />
                Change Fighter & Arena
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Spacer for bottom touch controls */}
      <div className="h-1" />
    </div>
  );
};
