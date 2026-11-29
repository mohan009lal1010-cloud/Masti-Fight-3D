import { useCallback, useEffect, useRef, useState } from 'react';
import { App as CapacitorApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { ActionControls } from './components/ActionControls';
import { CharacterSelect } from './components/CharacterSelect';
import { GameHUD } from './components/GameHUD';
import { ProjectModal } from './components/ProjectModal';
import { VirtualJoystick } from './components/VirtualJoystick';
import { CHARACTERS, getArenaById, getCharacterById } from './data/roster';
import { soundEngine } from './game/audio/SoundEngine';
import { MastiFightEngine } from './game/three/MastiFightEngine';
import { admobService } from './services/ads/admobService';
import { multiplayerAdapter, MultiplayerRoomState } from './services/multiplayer/FirebaseMultiplayerAdapter';
import {
  ArenaId,
  CharacterId,
  GameMode,
  GameSettings,
  JoystickVector,
  MatchHudState,
} from './types/game';

const INITIAL_HUD: MatchHudState = {
  p1Health: 100,
  p2Health: 100,
  p1MaxHealth: 100,
  p2MaxHealth: 100,
  p1Combo: 0,
  p2Combo: 0,
  p1State: 'idle',
  p2State: 'idle',
  dodgeCooldownRatio: 0,
  roundTimeLeft: 99,
  winner: null,
  calloutText: null,
  calloutId: 0,
};

const DEFAULT_SETTINGS: GameSettings = {
  graphicsQuality: 'medium',
  joystickDeadZone: 0.12,
  cameraCloseness: 'close',
  sfxMuted: false,
  musicMuted: false,
};

export default function App() {
  const [screen, setScreen] = useState<'select' | 'fight'>('select');
  const [mode, setMode] = useState<GameMode>('offline_vs');
  const [p1Id, setP1Id] = useState<CharacterId>('husband');
  const [p2Id, setP2Id] = useState<CharacterId>('wife');
  const [arenaId, setArenaId] = useState<ArenaId>('indian_home');
  const [settings, setSettings] = useState<GameSettings>(DEFAULT_SETTINGS);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [paused, setPaused] = useState(false);
  const [hud, setHud] = useState<MatchHudState>(INITIAL_HUD);
  const [contextLost, setContextLost] = useState(false);
  const [roomCode, setRoomCode] = useState('');
  const [onlineRoom, setOnlineRoom] = useState<MultiplayerRoomState | null>(null);
  const [onlineBusy, setOnlineBusy] = useState(false);
  const [onlineMessage, setOnlineMessage] = useState('');

  const canvasMountRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<MastiFightEngine | null>(null);
  const keysRef = useRef<Record<string, boolean>>({});

  // Auto-match category environment & rival when P1 changes
  const handleSelectP1 = (id: CharacterId) => {
    setP1Id(id);
    const char = getCharacterById(id);
    setArenaId(char.matchedArena);
    // Pick fun default rival from the same category when available
    const pairMap: Record<CharacterId, CharacterId> = {
      husband: 'wife',
      wife: 'husband',
      boyfriend: 'girlfriend',
      girlfriend: 'boyfriend',
      brother: 'sister',
      sister: 'brother',
      boss: 'employee',
      employee: 'boss',
      young_boy: 'brother',
    };
    setP2Id(pairMap[id]);
  };

  useEffect(() => {
    admobService.initialize().catch(() => {});
  }, []);

  // Handle Android Back button and stop audio when app goes to background.
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    let disposed = false;
    let backListener: { remove: () => Promise<void> } | undefined;
    let stateListener: { remove: () => Promise<void> } | undefined;

    CapacitorApp.addListener('backButton', () => {
      if (settingsOpen) {
        setSettingsOpen(false);
      } else if (screen === 'fight') {
        setPaused(true);
        setScreen('select');
      } else {
        void CapacitorApp.exitApp();
      }
    }).then((listener) => {
      if (disposed) void listener.remove();
      else backListener = listener;
    });

    CapacitorApp.addListener('appStateChange', ({ isActive }) => {
      if (!isActive) {
        soundEngine.suspend();
        if (screen === 'fight') setPaused(true);
      }
    }).then((listener) => {
      if (disposed) void listener.remove();
      else stateListener = listener;
    });

    return () => {
      disposed = true;
      void backListener?.remove();
      void stateListener?.remove();
    };
  }, [screen, settingsOpen]);

  // Mount Three.js Fight Engine cleanly when entering fight screen
  useEffect(() => {
    if (screen !== 'fight' || !canvasMountRef.current) return;

    setContextLost(false);
    setPaused(false);
    setHud(INITIAL_HUD);

    const engine = new MastiFightEngine(
      canvasMountRef.current,
      p1Id,
      p2Id,
      arenaId,
      settings,
      {
        onHudUpdate: (nextHud) => setHud(nextHud),
        onContextLost: () => setContextLost(true),
      },
    );
    engineRef.current = engine;

    if (!settings.musicMuted) {
      soundEngine.unlock();
      soundEngine.startMusic();
    }

    return () => {
      soundEngine.suspend();
      engine.dispose();
      engineRef.current = null;
    };
    // Intentionally mount engine on fight entry/exit; live updates go through engine methods
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen]);

  // Keep host's opponent character and arena in sync when the guest joins.
  useEffect(() => {
    if (!onlineRoom) return;
    return multiplayerAdapter.subscribeRoomState((state) => {
      setOnlineRoom(state);
      if (state.guestCharacter) {
        setP2Id(state.guestCharacter);
        setArenaId(state.arenaId);
        engineRef.current?.resetMatch(p1Id, state.guestCharacter, state.arenaId);
        if (state.status === 'active') {
          setOnlineMessage('Guest connected! Match shuru ho raha hai...');
          setScreen('fight');
        }
      }
    });
  }, [onlineRoom?.roomCode, p1Id]);

  // Exchange live fighter snapshots between the two phones while an online match is open.
  useEffect(() => {
    if (screen !== 'fight' || !onlineRoom) return;
    const role = multiplayerAdapter.getCurrentRole();
    const opponentRole = multiplayerAdapter.getOpponentRole();
    if (!role || !opponentRole) return;
    engineRef.current?.setMultiplayerEnabled(true);
    const unsubscribe = multiplayerAdapter.subscribeOpponent(opponentRole, (snapshot) => {
      engineRef.current?.applyRemoteSnapshot(snapshot);
    });
    const syncId = window.setInterval(() => {
      const snapshot = engineRef.current?.getNetworkSnapshot();
      if (snapshot) void multiplayerAdapter.pushFighterState(role, snapshot);
    }, 100);
    return () => { window.clearInterval(syncId); unsubscribe(); };
  }, [screen, onlineRoom?.roomCode]);

  // Propagate settings changes without recreating WebGL canvas
  useEffect(() => {
    engineRef.current?.updateSettings(settings);
    if (screen === 'fight' && !settings.musicMuted && !paused) {
      soundEngine.startMusic();
    }
  }, [settings, screen, paused]);

  useEffect(() => {
    engineRef.current?.setPaused(paused || settingsOpen);
  }, [paused, settingsOpen]);

  // Desktop keyboard fallback (WASD / Arrows + J/Space/Shift/K/L) for testing alongside mobile touch
  useEffect(() => {
    if (screen !== 'fight') return;

    const syncKeyboardStick = () => {
      const k = keysRef.current;
      let x = 0;
      let y = 0;
      if (k['KeyA'] || k['ArrowLeft']) x -= 1;
      if (k['KeyD'] || k['ArrowRight']) x += 1;
      if (k['KeyW'] || k['ArrowUp']) y -= 1;
      if (k['KeyS'] || k['ArrowDown']) y += 1;
      const mag = Math.hypot(x, y);
      if (mag > 0) {
        engineRef.current?.setJoystick({ x: x / mag, y: y / mag, magnitude: 1 });
      } else {
        engineRef.current?.setJoystick({ x: 0, y: 0, magnitude: 0 });
      }
      engineRef.current?.setActionState({
        run: Boolean(k['ShiftLeft'] || k['ShiftRight']),
        block: Boolean(k['KeyK']),
      });
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      keysRef.current[e.code] = true;
      if (e.code === 'KeyJ' || e.code === 'Enter') engineRef.current?.triggerAttack();
      if (e.code === 'Space') engineRef.current?.triggerJump();
      if (e.code === 'KeyL') engineRef.current?.triggerDodge();
      syncKeyboardStick();
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current[e.code] = false;
      syncKeyboardStick();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      keysRef.current = {};
    };
  }, [screen]);

  const handleJoystickChange = useCallback((vec: JoystickVector) => {
    soundEngine.unlock();
    engineRef.current?.setJoystick(vec);
  }, []);

  const handleAttack = useCallback(() => {
    soundEngine.unlock();
    engineRef.current?.triggerAttack();
  }, []);

  const handleJump = useCallback(() => {
    soundEngine.unlock();
    engineRef.current?.triggerJump();
  }, []);

  const handleDodge = useCallback(() => {
    soundEngine.unlock();
    engineRef.current?.triggerDodge();
  }, []);

  const handleRunChange = useCallback((run: boolean) => {
    engineRef.current?.setActionState({ run });
  }, []);

  const handleBlockChange = useCallback((block: boolean) => {
    engineRef.current?.setActionState({ block });
  }, []);

  const handleRematch = useCallback(() => {
    setPaused(false);
    setHud(INITIAL_HUD);
    engineRef.current?.resetMatch(p1Id, p2Id, arenaId);
  }, [p1Id, p2Id, arenaId]);

  const handleNextArcade = useCallback(() => {
    const idx = CHARACTERS.findIndex((c) => c.id === p2Id);
    const nextChar = CHARACTERS[(idx + 1) % CHARACTERS.length];
    const nextOppId = nextChar.id === p1Id ? CHARACTERS[(idx + 2) % CHARACTERS.length].id : nextChar.id;
    const nextArena = getCharacterById(nextOppId).matchedArena;
    setP2Id(nextOppId);
    setArenaId(nextArena);
    setPaused(false);
    setHud(INITIAL_HUD);
    engineRef.current?.resetMatch(p1Id, nextOppId, nextArena);
  }, [p1Id, p2Id]);

  const handleCreateRoom = async () => {
    setOnlineBusy(true); setOnlineMessage('Firebase se connect ho raha hai...');
    const result = await multiplayerAdapter.createRoom(p1Id, arenaId);
    setOnlineBusy(false);
    if (!result.ok || !result.data) { setOnlineMessage(result.message); return; }
    setOnlineRoom(result.data); setRoomCode(result.data.roomCode);
    setOnlineMessage(`Room ban gaya! Code: ${result.data.roomCode} — doosre phone par Join karein.`);
    soundEngine.unlock(); // Host waits for guest in lobby.
  };

  const handleJoinRoom = async () => {
    setOnlineBusy(true); setOnlineMessage('Room join ho raha hai...');
    const result = await multiplayerAdapter.joinRoom(roomCode, p1Id);
    setOnlineBusy(false);
    if (!result.ok || !result.data) { setOnlineMessage(result.message); return; }
    setOnlineRoom(result.data); setP2Id(result.data.hostCharacter); setArenaId(result.data.arenaId);
    setOnlineMessage(`Room ${result.data.roomCode} join ho gaya. Match shuru!`);
    soundEngine.unlock(); setScreen('fight');
  };

  const handleStartFight = () => {
    if (mode === 'multiplayer_preview') {
      setOnlineMessage('Online match ke liye pehle Create Room ya Join Room karein.');
      return;
    }
    soundEngine.unlock(); setScreen('fight');
  };

  return (
    <div className="relative w-full h-full overflow-hidden bg-slate-950">
      {screen === 'select' ? (
        <CharacterSelect
          selectedP1={p1Id}
          selectedP2={p2Id}
          selectedArena={arenaId}
          mode={mode}
          onSelectP1={handleSelectP1}
          onSelectP2={setP2Id}
          onSelectArena={setArenaId}
          onSelectMode={setMode}
          onStartFight={handleStartFight}
          onOpenSettings={() => setSettingsOpen(true)}
          roomCode={roomCode}
          onRoomCodeChange={setRoomCode}
          onCreateRoom={handleCreateRoom}
          onJoinRoom={handleJoinRoom}
          onlineBusy={onlineBusy}
          onlineMessage={onlineMessage}
        />
      ) : (
        <div className="relative w-full h-full overflow-hidden">
          {/* Isolated WebGL Canvas Container */}
          <div ref={canvasMountRef} className="absolute inset-0 w-full h-full" />
          {onlineRoom && <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 rounded-xl bg-slate-950/85 border border-sky-300/40 px-4 py-2 text-center text-xs text-white shadow-lg">ONLINE ROOM: {onlineRoom.roomCode} · {onlineRoom.status === 'waiting' ? 'Guest ka intezar...' : 'Opponent connected'}</div>}

          {contextLost && (
            <div className="absolute inset-0 z-40 bg-slate-950/90 flex flex-col items-center justify-center p-6 text-center">
              <h2 className="font-display font-bold text-xl text-white">
                Graphics Context Paused
              </h2>
              <p className="text-sm text-slate-300 mt-1">
                Tap below to reload the 3D arena.
              </p>
              <button
                type="button"
                onClick={() => setScreen('select')}
                className="mt-4 min-h-[44px] px-5 rounded-xl bg-amber-400 text-slate-950 font-bold text-sm"
              >
                Return to Menu
              </button>
            </div>
          )}

          {/* Top Fighting HUD & Modals */}
          <GameHUD
            p1={getCharacterById(p1Id)}
            p2={getCharacterById(p2Id)}
            arena={getArenaById(arenaId)}
            mode={mode}
            hud={hud}
            paused={paused}
            sfxMuted={settings.sfxMuted}
            musicMuted={settings.musicMuted}
            onTogglePause={() => setPaused((p) => !p)}
            onToggleSfx={() => setSettings((s) => ({ ...s, sfxMuted: !s.sfxMuted }))}
            onToggleMusic={() => setSettings((s) => ({ ...s, musicMuted: !s.musicMuted }))}
            onOpenSettings={() => setSettingsOpen(true)}
            onRematch={handleRematch}
            onNextArcade={mode === 'arcade' ? handleNextArcade : undefined}
            onExitToMenu={() => setScreen('select')}
          />

          {/* Bottom Multi-Touch Controls Layer (LEFT Joystick + RIGHT 5 Action Buttons) */}
          {!paused && !hud.winner && !settingsOpen && (
            <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex items-end justify-between px-3 sm:px-6 pb-3 sm:pb-5">
              <VirtualJoystick
                deadZone={settings.joystickDeadZone}
                onChange={handleJoystickChange}
              />
              <ActionControls
                onAttack={handleAttack}
                onJump={handleJump}
                onDodge={handleDodge}
                onRunChange={handleRunChange}
                onBlockChange={handleBlockChange}
                dodgeCooldownRatio={hud.dodgeCooldownRatio}
              />
            </div>
          )}
        </div>
      )}

      <ProjectModal
        open={settingsOpen}
        settings={settings}
        onUpdateSettings={setSettings}
        onClose={() => setSettingsOpen(false)}
      />
    </div>
  );
}
