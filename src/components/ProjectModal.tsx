import React from 'react';
import {
  Download,
  Sliders,
  WifiOff,
  Smartphone,
  ShieldAlert,
  X,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { GameSettings, GraphicsQuality } from '../types/game';
import { isFirebaseConfigured } from '../services/multiplayer/firebaseConfig';
import { admobService, ADMOB_PLACEHOLDERS } from '../services/ads/admobService';

interface ProjectModalProps {
  open: boolean;
  settings: GameSettings;
  onUpdateSettings: (next: GameSettings) => void;
  onClose: () => void;
}

export const ProjectModal: React.FC<ProjectModalProps> = ({
  open,
  settings,
  onUpdateSettings,
  onClose,
}) => {
  if (!open) return null;

  const firebaseReady = isFirebaseConfigured();
  const admobReady = admobService.isConfigured();

  const qualities: GraphicsQuality[] = ['low', 'medium', 'high'];

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 flex items-center justify-center p-3 sm:p-6">
      <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto bg-slate-900 border border-white/15 rounded-3xl p-5 sm:p-6 text-slate-100 shadow-2xl">
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <Sliders className="w-5 h-5 text-amber-400" />
            <h2 className="font-display font-bold text-xl">Settings & Android Package</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Settings"
            className="min-h-[40px] min-w-[40px] rounded-xl bg-slate-800 hover:bg-slate-700 flex items-center justify-center text-slate-300"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-6 mt-5">
          {/* Graphics Quality */}
          <div>
            <label className="block text-sm font-semibold text-slate-200 mb-2">
              Graphics Quality (Mid-Range Android Optimization)
            </label>
            <div className="grid grid-cols-3 gap-2">
              {qualities.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => onUpdateSettings({ ...settings, graphicsQuality: q })}
                  className={`min-h-[44px] rounded-xl font-semibold text-sm capitalize border transition-colors ${
                    settings.graphicsQuality === q
                      ? 'bg-amber-400 text-slate-950 border-amber-300'
                      : 'bg-slate-800 text-slate-300 border-white/10 hover:bg-slate-700'
                  }`}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          {/* Camera Distance */}
          <div>
            <label className="block text-sm font-semibold text-slate-200 mb-2">
              Third-Person Camera Distance
            </label>
            <div className="grid grid-cols-2 gap-2">
              {(['close', 'medium'] as const).map((cam) => (
                <button
                  key={cam}
                  type="button"
                  onClick={() => onUpdateSettings({ ...settings, cameraCloseness: cam })}
                  className={`min-h-[44px] rounded-xl font-semibold text-sm capitalize border transition-colors ${
                    settings.cameraCloseness === cam
                      ? 'bg-sky-400 text-slate-950 border-sky-300'
                      : 'bg-slate-800 text-slate-300 border-white/10 hover:bg-slate-700'
                  }`}
                >
                  {cam === 'close' ? 'Extra Close (Hero Big)' : 'Medium Combat View'}
                </button>
              ))}
            </div>
          </div>

          {/* Joystick Dead Zone */}
          <div>
            <div className="flex items-center justify-between text-sm mb-2">
              <span className="font-semibold text-slate-200">Joystick Dead Zone</span>
              <span className="font-mono-tabular text-amber-300 font-bold">
                {Math.round(settings.joystickDeadZone * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0.05}
              max={0.3}
              step={0.01}
              value={settings.joystickDeadZone}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  joystickDeadZone: parseFloat(e.target.value),
                })
              }
              className="w-full accent-amber-400 h-2 bg-slate-800 rounded-lg cursor-pointer"
            />
          </div>

          {/* Audio Controls */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onUpdateSettings({ ...settings, musicMuted: !settings.musicMuted })}
              className={`min-h-[44px] rounded-xl text-sm font-semibold border ${
                settings.musicMuted
                  ? 'bg-slate-800 border-white/10 text-slate-400'
                  : 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300'
              }`}
            >
              {settings.musicMuted ? 'Music: Muted' : 'Music: Active'}
            </button>
            <button
              type="button"
              onClick={() => onUpdateSettings({ ...settings, sfxMuted: !settings.sfxMuted })}
              className={`min-h-[44px] rounded-xl text-sm font-semibold border ${
                settings.sfxMuted
                  ? 'bg-slate-800 border-white/10 text-slate-400'
                  : 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300'
              }`}
            >
              {settings.sfxMuted ? 'SFX: Muted' : 'SFX: Active'}
            </button>
          </div>

          {/* Honest Multiplayer & AdMob Readiness */}
          <div className="rounded-2xl bg-slate-950/70 border border-white/10 p-4 space-y-3">
            <div className="flex items-start gap-3">
              {firebaseReady ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
              ) : (
                <WifiOff className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
              )}
              <div>
                <div className="text-sm font-bold text-white">
                  Firebase Realtime Database:{' '}
                  {firebaseReady ? 'Configured' : 'Offline Mode Active (Unconfigured)'}
                </div>
                <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                  {firebaseReady
                    ? 'Online room creation and real-time sync are enabled.'
                    : 'No Firebase credentials are bundled in source code. Add VITE_FIREBASE_* keys in .env to enable online multiplayer.'}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 pt-2 border-t border-white/10">
              {admobReady ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
              ) : (
                <ShieldAlert className="w-5 h-5 text-sky-400 shrink-0 mt-0.5" />
              )}
              <div>
                <div className="text-sm font-bold text-white">
                  AdMob Integration: {admobReady ? 'Configured' : 'Placeholder Mode (Safe No-Op)'}
                </div>
                <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                  Placeholder App ID:{' '}
                  <span className="font-mono-tabular text-slate-300">
                    {ADMOB_PLACEHOLDERS.ANDROID_APP_ID}
                  </span>
                  . Replace IDs in <code className="text-sky-300">admobService.ts</code> &amp;{' '}
                  <code className="text-sky-300">strings.xml</code> before Play Store release.
                </p>
              </div>
            </div>
          </div>

          {/* Downloadable Project ZIP + Code On The Go Info */}
          <div className="rounded-2xl bg-amber-400/10 border border-amber-400/30 p-4">
            <div className="flex items-center gap-2 text-amber-300 font-bold text-sm">
              <Smartphone className="w-4 h-4" />
              <span>Android APK &amp; Code On The Go Project Bundle</span>
            </div>
            <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
              Includes complete React + Three.js source, Gradle Android wrapper (
              <code>/android</code>), Capacitor config, and simple Hindi setup guide in{' '}
              <code>README.md</code>.
            </p>
            <a
              href="/MASTI_FIGHT_3D_NEW.zip"
              download="MASTI_FIGHT_3D_NEW.zip"
              className="mt-3 w-full min-h-[46px] rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 transition-colors"
            >
              <Download className="w-4 h-4" />
              Download MASTI_FIGHT_3D_NEW.zip
            </a>
            <div className="flex items-center gap-1.5 text-[11px] text-slate-400 mt-2">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>Manual steps: Configure Firebase keys &amp; AdMob IDs if needed.</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
