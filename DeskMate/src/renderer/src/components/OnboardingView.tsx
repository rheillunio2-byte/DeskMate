import { useState } from "react";
import { ArrowLeft, ArrowRight, Cat, Check, Dog, FileUp, Rocket, User } from "lucide-react";
import type { ComponentType } from "react";
import CharacterPreview from "./CharacterPreview";
import { PERSONALITY_INFO } from "../../../shared/personality";
import type { PersonalityId } from "../../../shared/personality";
import type { Character } from "../../../shared/appearance";
import type { DeskMateState } from "../types";

const STEPS = ["Welcome", "Character", "Personality", "Preferences", "Finish"] as const;
const CHOICES: Array<{ id: Character; label: string; icon: ComponentType<{ size?: number }> }> = [
  { id: "girl", label: "Girl", icon: User },
  { id: "boy", label: "Boy", icon: User },
  { id: "cat", label: "Cat", icon: Cat },
  { id: "dog", label: "Dog", icon: Dog }
];
const ignoreStatus = () => {};

export default function OnboardingView({ state }: { state: DeskMateState }) {
  const [step, setStep] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const s = state.settings;

  const run = async (work: () => Promise<unknown>) => {
    setError(null);
    try {
      await work();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    }
  };

  const chooseCharacter = (character: Character) =>
    run(async () => {
      await window.deskMate.setAppearance({ character });
      await window.deskMate.setActiveCharacter(null); // make sure the built-in companion is the one on the desktop
    });

  const importVrm = () =>
    run(async () => {
      setBusy(true);
      try {
        const result = await window.deskMate.importCharacter();
        if (result.status === "ok") await window.deskMate.setActiveCharacter(result.character.id);
        else if (result.status === "error") throw new Error(result.message);
      } finally {
        setBusy(false);
      }
    });

  const finish = () =>
    run(async () => {
      setBusy(true);
      try {
        await window.deskMate.completeOnboarding(true);
        await window.deskMate.bringCompanion(); // shows it mid-screen and waves
      } finally {
        setBusy(false);
      }
    });

  const skip = () => run(() => window.deskMate.completeOnboarding(true));

  const last = step === STEPS.length - 1;

  return (
    <main className="onboarding">
      <header className="onboarding-top">
        <div className="brand-mark"><Cat size={22} /></div>
        <ol className="progress" aria-label="Setup progress">
          {STEPS.map((name, i) => (
            <li key={name} className={i === step ? "current" : i < step ? "done" : ""} aria-current={i === step ? "step" : undefined}>
              <span>{i < step ? <Check size={12} /> : i + 1}</span> {name}
            </li>
          ))}
        </ol>
        <button className="link-button" onClick={skip}>Skip setup</button>
      </header>

      {error && <div className="notice error" role="alert"><span>{error}</span></div>}

      <div className="onboarding-body">
        <div className="onboarding-copy">
          {step === 0 && (
            <>
              <span className="eyebrow">WELCOME</span>
              <h1>Meet your DeskMate</h1>
              <p className="lead">A little life on your desktop.</p>
              <ul className="tips">
                <li>Your companion lives in its own small transparent window on your desktop.</li>
                <li>Closing this window does not close it. Use the tray icon to show, hide, pause or quit.</li>
                <li>Drag it to move it, click it to say hi, and scroll over it to resize it.</li>
                <li>Everything stays on your computer.</li>
              </ul>
            </>
          )}

          {step === 1 && (
            <>
              <span className="eyebrow">STEP 2</span>
              <h1>Choose your companion</h1>
              <p className="lead">Pick one of the built-in characters. You can change colors, hair, accessories and more later.</p>
              <div className="big-choices" role="radiogroup" aria-label="Character">
                {CHOICES.map(({ id, label, icon: Icon }) => (
                  <button key={id} role="radio" aria-checked={s.appearance.character === id} className={`big-choice ${s.appearance.character === id ? "selected" : ""}`} onClick={() => chooseCharacter(id)}>
                    <Icon size={22} /> {label}
                  </button>
                ))}
              </div>
              <button className="secondary-button" onClick={importVrm} disabled={busy}><FileUp size={15} /> Or import your own VRM model</button>
              <p className="muted small">Only import models you have the rights to use.</p>
            </>
          )}

          {step === 2 && (
            <>
              <span className="eyebrow">STEP 3</span>
              <h1>Pick a personality</h1>
              <p className="lead">This changes how often it walks, waves, naps and comes over to say hi.</p>
              <div className="choice-list" role="radiogroup" aria-label="Personality">
                {PERSONALITY_INFO.filter((p) => p.id !== "custom").map((p) => (
                  <button key={p.id} role="radio" aria-checked={s.personality.id === p.id} className={`choice ${s.personality.id === p.id ? "selected" : ""}`} onClick={() => run(() => window.deskMate.setPersonality({ id: p.id as PersonalityId }))}>
                    <strong>{p.name}</strong>
                    <span>{p.description}</span>
                  </button>
                ))}
              </div>
              <p className="muted small">You can design a custom personality later in the Personality screen.</p>
            </>
          )}

          {step === 3 && (
            <>
              <span className="eyebrow">STEP 4</span>
              <h1>A few preferences</h1>
              <div className="pref-list">
                <div className="pref">
                  <div><strong>Look</strong><span>3D is shaded and smooth. 2D is retro pixel art.</span></div>
                  <div className="segmented" role="radiogroup" aria-label="Look">
                    {(["3d", "2d"] as const).map((style) => (
                      <button key={style} role="radio" aria-checked={s.renderStyle === style} className={s.renderStyle === style ? "on" : ""} onClick={() => run(() => window.deskMate.setRenderStyle(style))}>{style === "3d" ? "3D" : "2D pixel art"}</button>
                    ))}
                  </div>
                </div>
                {([
                  ["Look at my cursor", "It glances toward your mouse pointer. Only the pointer position is used; nothing is recorded.", s.cursorAwareness, () => window.deskMate.setCursorOptions({ awareness: !s.cursorAwareness })],
                  ["Follow my cursor sometimes", "Now and then it walks over to say hi.", s.cursorFollow, () => window.deskMate.setCursorOptions({ follow: !s.cursorFollow })],
                  ["Roam around the screen", "It strolls along your screen instead of staying in its own window.", s.roam, () => window.deskMate.setOptions({ roam: !s.roam })],
                  ["Reduced motion", "No hops or startles, and gentler movement.", s.reducedMotion, () => window.deskMate.setOptions({ reducedMotion: !s.reducedMotion })]
                ] as Array<[string, string, boolean, () => Promise<unknown>]>).map(([title, text, on, toggle]) => (
                  <div className="pref" key={title}>
                    <div><strong>{title}</strong><span>{text}</span></div>
                    <button role="switch" aria-checked={on} aria-label={title} className={`toggle ${on ? "on" : ""}`} onClick={() => run(toggle)}><i /></button>
                  </div>
                ))}
                {state.canLaunchAtLogin && (
                  <div className="pref">
                    <div><strong>Start when I sign in</strong><span>Your companion appears quietly at sign-in.</span></div>
                    <button role="switch" aria-checked={s.launchAtLogin} aria-label="Start when I sign in" className={`toggle ${s.launchAtLogin ? "on" : ""}`} onClick={() => run(() => window.deskMate.setGeneral({ launchAtLogin: !s.launchAtLogin }))}><i /></button>
                  </div>
                )}
              </div>
            </>
          )}

          {step === 4 && (
            <>
              <span className="eyebrow">ALL SET</span>
              <h1>Ready to meet them?</h1>
              <p className="lead">Your companion will appear in the middle of your screen and wave hello.</p>
              <ul className="tips">
                <li>Can't see it? Open DeskMate from the tray icon and press “Bring it here”.</li>
                <li>Everything you chose here can be changed anytime.</li>
              </ul>
            </>
          )}
        </div>

        <div className="onboarding-preview">
          <CharacterPreview url={null} onStatus={ignoreStatus} appearance={s.appearance} flat={s.renderStyle === "2d"} pixelDetail={s.pixelDetail} />
        </div>
      </div>

      <footer className="onboarding-nav">
        <button className="secondary-button" onClick={() => setStep((n) => Math.max(0, n - 1))} disabled={step === 0}><ArrowLeft size={15} /> Back</button>
        {last ? (
          <button className="primary-button" onClick={finish} disabled={busy}><Rocket size={15} /> Launch my companion</button>
        ) : (
          <button className="primary-button" onClick={() => setStep((n) => Math.min(STEPS.length - 1, n + 1))}>{step === 0 ? "Get started" : "Next"} <ArrowRight size={15} /></button>
        )}
      </footer>
    </main>
  );
}
