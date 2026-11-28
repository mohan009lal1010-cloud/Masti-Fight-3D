import React, { useCallback, useRef, useState } from 'react';
import { JoystickVector } from '../types/game';

interface VirtualJoystickProps {
  deadZone: number;
  onChange: (vec: JoystickVector) => void;
}

const OUTER_RADIUS = 72; // 144px base ring for comfortable mobile thumb control
const MAX_TRAVEL = 50;

export const VirtualJoystick: React.FC<VirtualJoystickProps> = ({
  deadZone,
  onChange,
}) => {
  const baseRef = useRef<HTMLDivElement>(null);
  const activePointerId = useRef<number | null>(null);
  const centerRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const [knobPos, setKnobPos] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isActive, setIsActive] = useState(false);

  const emitFromClient = useCallback(
    (clientX: number, clientY: number) => {
      const dx = clientX - centerRef.current.x;
      const dy = clientY - centerRef.current.y;
      const dist = Math.hypot(dx, dy);
      const clampedDist = Math.min(dist, MAX_TRAVEL);
      const angle = Math.atan2(dy, dx);

      const visualX = Math.cos(angle) * clampedDist;
      const visualY = Math.sin(angle) * clampedDist;
      setKnobPos({ x: visualX, y: visualY });

      const rawMag = clampedDist / MAX_TRAVEL;
      if (rawMag <= deadZone) {
        onChange({ x: 0, y: 0, magnitude: 0 });
        return;
      }

      // Smoothly remap [deadZone..1] -> [0..1] to avoid sudden movement jump
      const remappedMag = (rawMag - deadZone) / Math.max(0.01, 1 - deadZone);
      const nx = Math.cos(angle) * remappedMag;
      const ny = Math.sin(angle) * remappedMag;
      onChange({
        x: nx,
        y: ny,
        magnitude: Math.min(1, remappedMag),
      });
    },
    [deadZone, onChange],
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerId.current !== null) return;
    e.preventDefault();
    e.stopPropagation();

    const rect = baseRef.current?.getBoundingClientRect();
    if (!rect) return;

    centerRef.current = {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    };

    activePointerId.current = e.pointerId;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture unavailable
    }

    setIsActive(true);
    emitFromClient(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerId.current !== e.pointerId) return;
    e.preventDefault();
    emitFromClient(e.clientX, e.clientY);
  };

  const handleRelease = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerId.current !== e.pointerId) return;
    e.preventDefault();
    activePointerId.current = null;
    setIsActive(false);
    setKnobPos({ x: 0, y: 0 });
    onChange({ x: 0, y: 0, magnitude: 0 });
  };

  return (
    <div
      className="touch-none-surface select-none pointer-events-auto flex items-center justify-center"
      style={{
        width: OUTER_RADIUS * 2 + 24,
        height: OUTER_RADIUS * 2 + 24,
      }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handleRelease}
      onPointerCancel={handleRelease}
      role="application"
      aria-label="Movement Joystick"
    >
      <div
        ref={baseRef}
        className={`relative rounded-full border-2 transition-colors duration-100 flex items-center justify-center ${
          isActive
            ? 'bg-slate-900/65 border-amber-400/90'
            : 'bg-slate-900/45 border-white/30'
        }`}
        style={{
          width: OUTER_RADIUS * 2,
          height: OUTER_RADIUS * 2,
        }}
      >
        {/* Subtle 4-way directional ticks */}
        <span className="absolute top-2.5 w-1.5 h-1.5 rounded-full bg-white/40" />
        <span className="absolute bottom-2.5 w-1.5 h-1.5 rounded-full bg-white/40" />
        <span className="absolute left-2.5 w-1.5 h-1.5 rounded-full bg-white/40" />
        <span className="absolute right-2.5 w-1.5 h-1.5 rounded-full bg-white/40" />

        {/* Inner movable thumbstick */}
        <div
          className={`w-15 h-15 rounded-full border-2 shadow-lg flex items-center justify-center ${
            isActive
              ? 'bg-amber-400 border-white scale-105'
              : 'bg-white/90 border-slate-300'
          }`}
          style={{
            transform: `translate3d(${knobPos.x}px, ${knobPos.y}px, 0)`,
            transition: isActive ? 'none' : 'transform 140ms cubic-bezier(0.16, 1, 0.3, 1)',
          }}
        >
          <div className="w-6 h-6 rounded-full bg-slate-900/20" />
        </div>
      </div>
    </div>
  );
};
