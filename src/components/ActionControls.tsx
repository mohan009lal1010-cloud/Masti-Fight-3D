import React, { useRef, useState } from 'react';
import { Shield, Swords, ArrowUp, Zap, Wind } from 'lucide-react';

interface ActionControlsProps {
  onAttack: () => void;
  onJump: () => void;
  onDodge: () => void;
  onRunChange: (running: boolean) => void;
  onBlockChange: (blocking: boolean) => void;
  dodgeCooldownRatio: number;
}

export const ActionControls: React.FC<ActionControlsProps> = ({
  onAttack,
  onJump,
  onDodge,
  onRunChange,
  onBlockChange,
  dodgeCooldownRatio,
}) => {
  const [attackPressed, setAttackPressed] = useState(false);
  const [jumpPressed, setJumpPressed] = useState(false);
  const [dodgePressed, setDodgePressed] = useState(false);
  const [blockPressed, setBlockPressed] = useState(false);
  const [runLatched, setRunLatched] = useState(false);
  const runDownTime = useRef(0);

  const handleSimpleDown = (
    e: React.PointerEvent<HTMLButtonElement>,
    setPressed: (v: boolean) => void,
    callback: () => void,
  ) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    setPressed(true);
    callback();
  };

  const handleSimpleUp = (
    e: React.PointerEvent<HTMLButtonElement>,
    setPressed: (v: boolean) => void,
  ) => {
    e.preventDefault();
    setPressed(false);
  };

  const handleBlockDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    setBlockPressed(true);
    onBlockChange(true);
  };

  const handleBlockUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    setBlockPressed(false);
    onBlockChange(false);
  };

  const handleRunDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    runDownTime.current = performance.now();
    onRunChange(true);
  };

  const handleRunUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.preventDefault();
    const heldMs = performance.now() - runDownTime.current;
    if (heldMs < 220) {
      // Quick tap toggles Sprint Latch ON/OFF
      const next = !runLatched;
      setRunLatched(next);
      onRunChange(next);
    } else {
      // Hold-and-release turns sprint off unless latched
      setRunLatched(false);
      onRunChange(false);
    }
  };

  const dodgeReady = dodgeCooldownRatio <= 0.02;

  return (
    <div className="touch-none-surface select-none pointer-events-auto relative w-[206px] h-[196px]">
      {/* RUN Button (Top Left of right cluster) */}
      <button
        type="button"
        onPointerDown={handleRunDown}
        onPointerUp={handleRunUp}
        onPointerCancel={handleRunUp}
        aria-label="Run"
        className={`touch-none-surface absolute left-3 top-1 w-14 h-14 rounded-full border-2 flex flex-col items-center justify-center shadow-lg transition-transform duration-75 ${
          runLatched
            ? 'bg-emerald-500 border-white text-slate-950 scale-95'
            : 'bg-slate-900/75 border-white/35 text-white active:scale-90'
        }`}
      >
        <Wind className="w-5 h-5" />
        <span className="text-[10px] font-bold tracking-tight mt-0.5">RUN</span>
      </button>

      {/* JUMP Button (Top Right of right cluster) */}
      <button
        type="button"
        onPointerDown={(e) => handleSimpleDown(e, setJumpPressed, onJump)}
        onPointerUp={(e) => handleSimpleUp(e, setJumpPressed)}
        onPointerCancel={(e) => handleSimpleUp(e, setJumpPressed)}
        aria-label="Jump"
        className={`touch-none-surface absolute right-1 top-0 w-15 h-15 rounded-full border-2 flex flex-col items-center justify-center shadow-lg transition-transform duration-75 ${
          jumpPressed
            ? 'bg-sky-400 border-white text-slate-950 scale-90'
            : 'bg-slate-900/75 border-sky-300/60 text-sky-100'
        }`}
      >
        <ArrowUp className="w-5 h-5" />
        <span className="text-[10px] font-bold tracking-tight mt-0.5">JUMP</span>
      </button>

      {/* BLOCK Button (Bottom Left of right cluster) */}
      <button
        type="button"
        onPointerDown={handleBlockDown}
        onPointerUp={handleBlockUp}
        onPointerCancel={handleBlockUp}
        aria-label="Block"
        className={`touch-none-surface absolute left-0 bottom-3 w-15 h-15 rounded-full border-2 flex flex-col items-center justify-center shadow-lg transition-transform duration-75 ${
          blockPressed
            ? 'bg-cyan-400 border-white text-slate-950 scale-90'
            : 'bg-slate-900/75 border-cyan-300/60 text-cyan-100'
        }`}
      >
        <Shield className="w-5 h-5" />
        <span className="text-[10px] font-bold tracking-tight mt-0.5">BLOCK</span>
      </button>

      {/* DODGE Button (Middle Left-ish / Lower) */}
      <button
        type="button"
        onPointerDown={(e) => handleSimpleDown(e, setDodgePressed, onDodge)}
        onPointerUp={(e) => handleSimpleUp(e, setDodgePressed)}
        onPointerCancel={(e) => handleSimpleUp(e, setDodgePressed)}
        aria-label="Dodge"
        className={`touch-none-surface absolute left-16 bottom-1 w-14 h-14 rounded-full border-2 flex flex-col items-center justify-center shadow-lg transition-transform duration-75 overflow-hidden ${
          !dodgeReady
            ? 'bg-slate-900/55 border-white/20 text-slate-400'
            : dodgePressed
              ? 'bg-violet-400 border-white text-slate-950 scale-90'
              : 'bg-slate-900/75 border-violet-300/60 text-violet-100'
        }`}
      >
        <Zap className="w-5 h-5" />
        <span className="text-[10px] font-bold tracking-tight mt-0.5">DODGE</span>
      </button>

      {/* Primary ATTACK Button (Big Ergonomic Anchor Bottom Right) */}
      <button
        type="button"
        onPointerDown={(e) => handleSimpleDown(e, setAttackPressed, onAttack)}
        onPointerUp={(e) => handleSimpleUp(e, setAttackPressed)}
        onPointerCancel={(e) => handleSimpleUp(e, setAttackPressed)}
        aria-label="Attack"
        className={`touch-none-surface absolute right-0 bottom-2 w-20 h-20 rounded-full border-3 flex flex-col items-center justify-center shadow-xl transition-transform duration-75 ${
          attackPressed
            ? 'bg-amber-400 border-white text-slate-950 scale-90'
            : 'bg-rose-600 border-amber-300 text-white'
        }`}
      >
        <Swords className="w-7 h-7" />
        <span className="text-xs font-extrabold tracking-wide mt-0.5">ATTACK</span>
      </button>
    </div>
  );
};
