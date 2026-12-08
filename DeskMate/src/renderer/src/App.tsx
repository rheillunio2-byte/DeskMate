import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, Cat, Clapperboard, Crosshair, Eye, EyeOff, FileText, Maximize2, MousePointer2, Palette, Pause, Play, Power, Settings, Smile, Sparkles, Users, X } from "lucide-react";
import CompanionScene from "./components/CompanionScene";
import CharactersView from "./components/CharactersView";
import CustomizeView from "./components/CustomizeView";
import AnimationsView from "./components/AnimationsView";
import PersonalityView from "./components/PersonalityView";
import SettingsView from "./components/SettingsView";
import OnboardingView from "./components/OnboardingView";
import type { DeskMateState } from "./types";

export default function App() {
  const route = window.location.hash.replace("#/", "");
  return route === "overlay" ? <CompanionScene /> : <SettingsApp />;
}

function SettingsApp() {
  const [state, setState] = useState<DeskMateState | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sizeDraft, setSizeDraft] = useState<number | null>(null);
  const [view, setView] = useState<"overview" | "characters" | "customize" | "personality" | "animations" | "settings">("overview");

  useEffect(() => {
    window.deskMate.getState().then(setState).catch((e: unknown) => setError(String(e)));
    // Tray actions change state in the main process; keep this window in sync.
    return window.deskMate.onStateChanged(setState);
  }, []);

  // Keyboard: arrow keys move between the options of any radio group (character, look, personality, ...).
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (!target || target.getAttribute("role") !== "radio") return;
      const forward = event.key === "ArrowRight" || event.key === "ArrowDown";
      const backward = event.key === "ArrowLeft" || event.key === "ArrowUp";
      if (!forward && !backward) return;
      const group = target.closest('[role="radiogroup"]');
      if (!group) return;
      const radios = Array.from(group.querySelectorAll<HTMLElement>('[role="radio"]')).filter(
        (radio) => !(radio as HTMLButtonElement).disabled
      );
      const index = radios.indexOf(target);
      if (index < 0 || radios.length < 2) return;
      const next = radios[(index + (forward ? 1 : -1) + radios.length) % radios.length];
      event.preventDefault();
      next.focus();
      next.click();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  const act = useCallback(async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
      setState(await window.deskMate.getState());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }, []);

  const paused = state?.settings.paused ?? false;
  const visible = state?.settings.companionVisible ?? true;
  const clickThrough = state?.settings.clickThrough ?? false;
  const scale = sizeDraft ?? state?.settings.scale ?? 1;
  const changeSize = (value: number) => {
    setSizeDraft(value);
    window.deskMate.setScale(value).catch((e: unknown) => setError(e instanceof Error ? e.message : "Could not resize."));
  };

  // First run (or "Replay setup"): guide the user through choosing a character, personality and preferences.
  if (state && !state.settings.onboardingDone) return <OnboardingView state={state} />;

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark"><Cat size={22} /></div>
          <div><strong>DeskMate</strong><span>DESKTOP COMPANION</span></div>
        </div>
        <div className="nav-label">WORKSPACE</div>
        <button className={`nav-item nav-button ${view === "overview" ? "active" : ""}`} aria-current={view === "overview" ? "page" : undefined} onClick={() => setView("overview")}><Sparkles size={17}/> Overview</button>
        <button className={`nav-item nav-button ${view === "characters" ? "active" : ""}`} aria-current={view === "characters" ? "page" : undefined} onClick={() => setView("characters")}><Users size={17}/> Characters</button>
        <button className={`nav-item nav-button ${view === "customize" ? "active" : ""}`} aria-current={view === "customize" ? "page" : undefined} onClick={() => setView("customize")}><Palette size={17}/> Customize</button>
        <button className={`nav-item nav-button ${view === "animations" ? "active" : ""}`} aria-current={view === "animations" ? "page" : undefined} onClick={() => setView("animations")}><Clapperboard size={17}/> Animations</button>
        <button className={`nav-item nav-button ${view === "personality" ? "active" : ""}`} aria-current={view === "personality" ? "page" : undefined} onClick={() => setView("personality")}><Smile size={17}/> Personality</button>
        <button className={`nav-item nav-button ${view === "settings" ? "active" : ""}`} aria-current={view === "settings" ? "page" : undefined} onClick={() => setView("settings")}><Settings size={17}/> Settings</button>
        <div className="sidebar-bottom">
          <button className="nav-item nav-button" onClick={() => act(window.deskMate.quit)}><Power size={17}/> Quit DeskMate</button>
          <div className="mini-status"><span className={`status-dot ${visible ? "" : "off"}`}/> {!visible ? "Companion is hidden" : paused ? "Companion is paused" : "Companion is running"}</div>
          <span className="version">DESKMATE {state?.version ?? "0.7.0"}</span>
        </div>
      </aside>

      <section className="main-content">
        <header className="topbar">
          <div><div className="eyebrow">YOUR DESKTOP, A LITTLE MORE ALIVE</div><h1>{{ overview: "Welcome to DeskMate", characters: "Characters", customize: "Customize", animations: "Animations", personality: "Personality", settings: "Settings" }[view]}</h1></div>
          <div className="top-actions"><span className="online-pill"><span className="status-dot"/> Running locally</span><button className="icon-button" title="Close settings (DeskMate keeps running)" aria-label="Close settings window" onClick={() => window.deskMate.hideSettings()}><X size={18}/></button></div>
        </header>

        {error && <div className="notice error" role="alert"><AlertTriangle size={15}/> {error}</div>}
        {state && state.limitations.length > 0 && (
          <div className="notice" role="note"><AlertTriangle size={15}/> <span>{state.limitations.join(" ")}</span></div>
        )}

        {view === "characters" ? <CharactersView /> : view === "customize" ? <CustomizeView appearance={state?.settings.appearance} renderStyle={state?.settings.renderStyle} pixelDetail={state?.settings.pixelDetail} /> : view === "animations" ? <AnimationsView state={state} /> : view === "personality" ? <PersonalityView personality={state?.settings.personality} cursorFollow={state?.settings.cursorFollow ?? true} reducedMotion={state?.settings.reducedMotion ?? false} /> : view === "settings" ? <SettingsView state={state} /> : (<>
        <section className="hero-card">
          <div className="hero-copy">
            <div className="hero-kicker"><Sparkles size={14}/> YOUR LITTLE DESKTOP FRIEND</div>
            <h2>A little life<br/>on your desktop.</h2>
            <p>Your companion is ready to hang out. Keep working while your little friend explores its own space on your screen.</p>
            <div className="hero-buttons">
              <button className="primary-button" disabled={busy} onClick={() => act(visible ? window.deskMate.hideCompanion : window.deskMate.showCompanion)}>
                {visible ? <><EyeOff size={16}/> Hide companion</> : <><Eye size={16}/> Show companion</>}
              </button>
              <button className="secondary-button" disabled={busy} onClick={() => act(() => window.deskMate.setPaused(!paused))}>
                {paused ? <><Play size={16}/> Resume</> : <><Pause size={16}/> Pause</>}
              </button>
              <button className="secondary-button" disabled={busy} title="Show, resume and move your companion to the middle of the screen" onClick={() => act(window.deskMate.bringCompanion)}>
                <Crosshair size={16}/> Bring it here
              </button>
            </div>
          </div>
          <div className="hero-art">
            <div className="orbit orbit-one"/><div className="orbit orbit-two"/>
            <div className="art-glow"/>
            <div className="art-character"><Cat size={90} strokeWidth={1.15}/></div>
            <div className="floating-tag tag-top"><Sparkles size={13}/> Always nearby</div>
            <div className="floating-tag tag-bottom"><span className="status-dot"/> Just vibing</div>
          </div>
        </section>

        <div className="section-heading"><div><h3>Quick controls</h3><p>Make your companion feel at home.</p></div></div>
        <div className="control-grid">
          <article className="control-card">
            <div className="control-icon purple"><Eye size={19}/></div><div className="control-info"><strong>Visibility</strong><span>{visible ? "Visible on your desktop" : "Currently hidden"}</span></div>
            <button className={`toggle ${visible ? "on" : ""}`} role="switch" aria-checked={visible} aria-label="Show companion" disabled={busy} onClick={() => act(visible ? window.deskMate.hideCompanion : window.deskMate.showCompanion)}><i/></button>
          </article>
          <article className="control-card">
            <div className="control-icon blue"><Pause size={19}/></div><div className="control-info"><strong>Animation</strong><span>{paused ? "Paused for now" : "Moving and exploring"}</span></div>
            <button className={`toggle ${!paused ? "on" : ""}`} role="switch" aria-checked={!paused} aria-label="Companion animation" disabled={busy} onClick={() => act(() => window.deskMate.setPaused(!paused))}><i/></button>
          </article>
          <article className="control-card">
            <div className="control-icon pink"><MousePointer2 size={19}/></div><div className="control-info"><strong>Click-through</strong><span>{clickThrough ? "Mouse passes through" : "Companion can be dragged"}</span></div>
            <button className={`toggle ${clickThrough ? "on" : ""}`} role="switch" aria-checked={clickThrough} aria-label="Click-through mode" disabled={busy} onClick={() => act(() => window.deskMate.setClickThrough(!clickThrough))}><i/></button>
          </article>
        </div>

        <article className="size-card">
          <div className="control-icon purple"><Maximize2 size={19}/></div>
          <div className="control-info">
            <strong>Companion size</strong>
            <span>{Math.round(scale * 100)}% · drag the slider, or scroll over your companion</span>
          </div>
          <input
            className="size-slider"
            type="range"
            min={0.4}
            max={2}
            step={0.05}
            value={scale}
            aria-label="Companion size"
            onChange={(e) => changeSize(Number(e.target.value))}
            onPointerUp={() => setSizeDraft(null)}
            onKeyUp={() => setSizeDraft(null)}
            onBlur={() => setSizeDraft(null)}
          />
          <button className="secondary-button" onClick={() => changeSize(1)}>Reset</button>
        </article>

        <article className="size-card help-card">
          <div className="control-info">
            <strong>Can't see your companion?</strong>
            <span>Use “Bring it here” (or “Bring Companion Here” in the tray menu) to show it, resume it, reset its size and put it in the middle of your screen. If it still doesn't appear, open the log and send it to me.</span>
          </div>
          <button className="secondary-button" onClick={() => window.deskMate.openLogs().catch(() => setError("Could not open the log folder."))}><FileText size={15}/> Open log folder</button>
        </article>

        <div className="bottom-grid">
          <article className="info-card"><div className="info-icon"><Users size={20}/></div><div><strong>Bring your own character</strong><p>Import a VRM model, preview it, and put it on your desktop.</p></div><button className="secondary-button" onClick={() => setView("characters")}>Open library</button></article>
          <article className="info-card platform"><div><span className="eyebrow">CURRENT ENVIRONMENT</span><strong>{state?.displayServer ?? "Detecting platform"}</strong><p>Overlay {state?.overlayAvailable ? "active" : "not visible"} · Local settings</p></div><span className="platform-badge">PHASE 5</span></article>
        </div>
        </>)}
        <footer>Made to keep you company. <span>DeskMate is running locally on your device.</span></footer>
      </section>
    </main>
  );
}
