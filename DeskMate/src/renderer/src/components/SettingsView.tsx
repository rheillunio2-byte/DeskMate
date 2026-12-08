import { useState } from "react";
import { Accessibility, Eye, FileText, Gauge, LogIn, MousePointer2, RotateCcw, ShieldCheck, Trash2, Zap } from "lucide-react";
import type { DeskMateState } from "../types";

type Props = { state: DeskMateState | null };

function Switch({ on, label, onToggle, disabled = false }: { on: boolean; label: string; onToggle: () => void; disabled?: boolean }) {
  return (
    <button role="switch" aria-checked={on} aria-label={label} disabled={disabled} className={`toggle ${on ? "on" : ""}`} onClick={onToggle}><i /></button>
  );
}

export default function SettingsView({ state }: Props) {
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<"reset" | "clear" | null>(null);
  const s = state?.settings;
  const fps = s?.fpsLimit ?? 30;
  const low = s?.lowPerformance ?? false;
  const reduced = s?.reducedMotion ?? false;
  const flat = s?.renderStyle === "2d";
  const awareness = s?.cursorAwareness ?? true;
  const follow = s?.cursorFollow ?? true;
  const canLaunch = state?.canLaunchAtLogin ?? false;

  const run = (promise: Promise<unknown>, success?: string) => {
    setError(null);
    setNotice(null);
    promise.then(() => { if (success) setNotice(success); }).catch((e: unknown) => setError(e instanceof Error ? e.message : "Something went wrong."));
  };

  return (
    <section className="settings-view">
      <div className="section-heading">
        <div>
          <span className="eyebrow">SETTINGS</span>
          <h2>Settings</h2>
          <p>General options, performance, comfort and privacy.</p>
        </div>
      </div>
      {error && <div className="notice error" role="alert"><span>{error}</span></div>}
      {notice && <div className="notice ok" role="status"><span>{notice}</span></div>}

      <h3 className="group-title">General</h3>
      <article className="size-card">
        <div className="control-icon purple"><LogIn size={19} /></div>
        <div className="control-info">
          <strong>Start DeskMate when I sign in</strong>
          <span>{canLaunch ? "Your companion appears quietly at sign-in, without opening this window." : "Available in the installed app on Windows and macOS (not when running from source)."}</span>
        </div>
        <Switch on={s?.launchAtLogin ?? false} label="Start when I sign in" disabled={!canLaunch} onToggle={() => run(window.deskMate.setGeneral({ launchAtLogin: !(s?.launchAtLogin ?? false) }))} />
      </article>
      <article className="size-card">
        <div className="control-info">
          <strong>Open this window when DeskMate starts</strong>
          <span>Turn off to start with just your companion and the tray icon.</span>
        </div>
        <Switch on={s?.showSettingsOnLaunch ?? true} label="Open settings when DeskMate starts" onToggle={() => run(window.deskMate.setGeneral({ showSettingsOnLaunch: !(s?.showSettingsOnLaunch ?? true) }))} />
      </article>
      <article className="size-card">
        <div className="control-info">
          <strong>Welcome setup</strong>
          <span>Go through the first-run setup again: character, personality and basic preferences.</span>
        </div>
        <button className="secondary-button" onClick={() => run(window.deskMate.completeOnboarding(false))}>Replay setup</button>
      </article>

      <h3 className="group-title">Performance</h3>
      <article className="size-card">
        <div className="control-icon purple"><Gauge size={19} /></div>
        <div className="control-info">
          <strong>Frame rate</strong>
          <span>{flat ? "Pixel-art mode always runs at 24 FPS, so this only affects 3D." : "30 FPS is smooth and light. 60 FPS is silkier but uses more power."}</span>
        </div>
        <div className="segmented" role="radiogroup" aria-label="Frame rate">
          {([30, 60] as const).map((value) => (
            <button key={value} role="radio" aria-checked={fps === value} className={fps === value ? "on" : ""} disabled={low} onClick={() => run(window.deskMate.setOptions({ fpsLimit: value }))}>{value} FPS</button>
          ))}
        </div>
      </article>
      <article className="size-card">
        <div className="control-icon purple"><Zap size={19} /></div>
        <div className="control-info">
          <strong>Low-performance mode</strong>
          <span>Draws at 15 FPS and standard resolution. Best for laptops on battery or older computers.</span>
        </div>
        <Switch on={low} label="Low-performance mode" onToggle={() => run(window.deskMate.setOptions({ lowPerformance: !low }))} />
      </article>

      <h3 className="group-title">Comfort</h3>
      <article className="size-card">
        <div className="control-icon purple"><Accessibility size={19} /></div>
        <div className="control-info">
          <strong>Reduced motion</strong>
          <span>No hops or startles, smaller and slower movements, and gentler reactions. Recommended if motion is distracting or uncomfortable.</span>
        </div>
        <Switch on={reduced} label="Reduced motion" onToggle={() => run(window.deskMate.setOptions({ reducedMotion: !reduced }))} />
      </article>

      <h3 className="group-title">Privacy and data</h3>
      <div className="notice ok" role="note">
        <ShieldCheck size={15} />
        <span>DeskMate works entirely on your computer: no accounts, no analytics, no uploads. The cursor options below read only the pointer's position relative to your companion, only while it is visible, and never record or store it. See docs/PRIVACY.md.</span>
      </div>
      <article className="size-card">
        <div className="control-icon purple"><Eye size={19} /></div>
        <div className="control-info">
          <strong>Look at my cursor</strong>
          <span>Your companion glances toward your pointer.</span>
        </div>
        <Switch on={awareness} label="Look at my cursor" onToggle={() => run(window.deskMate.setCursorOptions({ awareness: !awareness }))} />
      </article>
      <article className="size-card">
        <div className="control-icon purple"><MousePointer2 size={19} /></div>
        <div className="control-info">
          <strong>Follow my cursor sometimes</strong>
          <span>Now and then your companion walks over to your pointer.</span>
        </div>
        <Switch on={follow} label="Follow my cursor sometimes" onToggle={() => run(window.deskMate.setCursorOptions({ follow: !follow }))} />
      </article>
      <article className="size-card">
        <div className="control-icon purple"><FileText size={19} /></div>
        <div className="control-info">
          <strong>Diagnostic log</strong>
          <span>A small local file that helps fix problems. It never leaves your computer.</span>
        </div>
        <button className="secondary-button" onClick={() => run(window.deskMate.openLogs().then((ok) => { if (!ok) throw new Error("Could not open the log folder."); }))}>Open folder</button>
      </article>

      <article className="size-card">
        <div className="control-icon purple"><RotateCcw size={19} /></div>
        <div className="control-info">
          <strong>Reset settings</strong>
          <span>Put every setting back to its default. Your imported characters are kept.</span>
        </div>
        {confirm === "reset" ? (
          <span className="confirm-row">
            <button className="danger-button" onClick={() => { setConfirm(null); run(window.deskMate.resetSettings(), "Settings were reset."); }}>Yes, reset</button>
            <button className="secondary-button" onClick={() => setConfirm(null)}>Cancel</button>
          </span>
        ) : (
          <button className="secondary-button" onClick={() => setConfirm("reset")}>Reset…</button>
        )}
      </article>
      <article className="size-card">
        <div className="control-icon purple"><Trash2 size={19} /></div>
        <div className="control-info">
          <strong>Clear all local data</strong>
          <span>Deletes your imported characters (DeskMate's copies only, never your original files), the log, and all settings, and shows the welcome setup again.</span>
        </div>
        {confirm === "clear" ? (
          <span className="confirm-row">
            <button className="danger-button" onClick={() => { setConfirm(null); run(window.deskMate.clearData(), "All local data was cleared."); }}>Yes, delete everything</button>
            <button className="secondary-button" onClick={() => setConfirm(null)}>Cancel</button>
          </span>
        ) : (
          <button className="secondary-button" onClick={() => setConfirm("clear")}>Clear…</button>
        )}
      </article>
    </section>
  );
}
