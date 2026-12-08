import { useState } from "react";
import { Armchair, ChevronsUp, Eye, Footprints, Hand, Heart, Moon, MousePointer2, MoveHorizontal, Zap } from "lucide-react";
import type { ComponentType } from "react";
import { MANUAL_ANIMATIONS } from "../../../shared/animations";
import type { ManualAnimation } from "../../../shared/animations";
import type { DeskMateState } from "../types";

const INFO: Record<ManualAnimation, { label: string; text: string; icon: ComponentType<{ size?: number }> }> = {
  wave: { label: "Wave", text: "A cheerful hello.", icon: Hand },
  jump: { label: "Jump", text: "Two happy hops.", icon: ChevronsUp },
  stretch: { label: "Stretch", text: "Arms up, with a little yawn.", icon: MoveHorizontal },
  sit: { label: "Sit", text: "Takes a seat and relaxes.", icon: Armchair },
  sleep: { label: "Sleep", text: "Dozes off. Click to wake it up.", icon: Moon },
  look: { label: "Look around", text: "Glances from side to side.", icon: Eye },
  startled: { label: "Startled", text: "A surprised little jump.", icon: Zap },
  shy: { label: "Shy", text: "Looks away and blushes.", icon: Heart },
  walk: { label: "Walk", text: "Strolls along the bottom of its window.", icon: Footprints },
  follow: { label: "Follow cursor", text: "Walks over to your mouse pointer and says hi.", icon: MousePointer2 }
};

export default function AnimationsView({ state }: { state: DeskMateState | null }) {
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const settings = state?.settings;
  const canPlay = Boolean(settings && settings.companionVisible && !settings.paused);

  const play = async (name: ManualAnimation) => {
    try {
      const ok = await window.deskMate.playAnimation(name);
      setMessage(ok ? null : {
        kind: "error",
        text: name === "follow"
          ? "It only walks over when cursor following is on and your pointer is a good distance away. Move your pointer farther from your companion and try again."
          : "Your companion can't do that right now (it may be busy, for example being dragged). Try again in a moment."
      });
    } catch (e) {
      setMessage({ kind: "error", text: e instanceof Error ? e.message : "Could not play the animation." });
    }
  };

  return (
    <section className="animations">
      <div className="section-heading">
        <div>
          <span className="eyebrow">ANIMATIONS</span>
          <h2>Bring it to life</h2>
          <p>Play any animation on your desktop companion. Click your companion on the desktop to poke it, or drag it to pick it up.</p>
        </div>
      </div>

      <article className="size-card">
        <div className="control-info">
          <strong>Let it do things on its own</strong>
          <span>When on, your companion occasionally walks, looks around, waves, stretches, sits and naps.</span>
        </div>
        <button
          role="switch"
          aria-checked={settings?.autonomous ?? true}
          aria-label="Autonomous behavior"
          className={`toggle ${(settings?.autonomous ?? true) ? "on" : ""}`}
          onClick={() => window.deskMate.setAutonomous(!(settings?.autonomous ?? true)).catch(() => {})}
        ><i /></button>
      </article>

      <article className="size-card">
        <div className="control-info">
          <strong>Gravity: stand on the bottom of the screen</strong>
          <span>Drop your companion anywhere and it falls to the bottom of the screen (landing with a little "whoa!" after a long drop), then walks along it. Turn off to let it stay wherever you leave it.</span>
        </div>
        <button
          role="switch"
          aria-checked={settings?.stayOnFloor ?? true}
          aria-label="Gravity: stand on the bottom of the screen"
          className={`toggle ${(settings?.stayOnFloor ?? true) ? "on" : ""}`}
          onClick={() => window.deskMate.setOptions({ stayOnFloor: !(settings?.stayOnFloor ?? true) }).catch(() => {})}
        ><i /></button>
      </article>

      <article className="size-card">
        <div className="control-info">
          <strong>Roam around the screen</strong>
          <span>When it walks, it strolls along your actual screen instead of staying inside its own window. It turns around at the edges.</span>
        </div>
        <button
          role="switch"
          aria-checked={settings?.roam ?? true}
          aria-label="Roam around the screen"
          className={`toggle ${(settings?.roam ?? true) ? "on" : ""}`}
          onClick={() => window.deskMate.setOptions({ roam: !(settings?.roam ?? true) }).catch(() => {})}
        ><i /></button>
      </article>

      <article className="size-card">
        <div className="control-info">
          <strong>Look at my cursor</strong>
          <span>Your companion glances toward your mouse pointer. Only the pointer's position is used, only while your companion is visible. Nothing is recorded or stored.</span>
        </div>
        <button
          role="switch"
          aria-checked={settings?.cursorAwareness ?? true}
          aria-label="Look at my cursor"
          className={`toggle ${(settings?.cursorAwareness ?? true) ? "on" : ""}`}
          onClick={() => window.deskMate.setCursorOptions({ awareness: !(settings?.cursorAwareness ?? true) }).catch(() => {})}
        ><i /></button>
      </article>

      <article className="size-card">
        <div className="control-info">
          <strong>Follow my cursor sometimes</strong>
          <span>Now and then your companion walks over to your pointer and says hello. It stays on the screen it is on.</span>
        </div>
        <button
          role="switch"
          aria-checked={settings?.cursorFollow ?? true}
          aria-label="Follow my cursor sometimes"
          className={`toggle ${(settings?.cursorFollow ?? true) ? "on" : ""}`}
          onClick={() => window.deskMate.setCursorOptions({ follow: !(settings?.cursorFollow ?? true) }).catch(() => {})}
        ><i /></button>
      </article>

      {!canPlay && <div className="notice" role="note"><span>Your companion is {settings?.paused ? "paused" : "hidden"}. Resume or show it to play animations on the desktop.</span></div>}
      {message && <div className={`notice ${message.kind === "error" ? "error" : "ok"}`} role="alert"><span>{message.text}</span></div>}

      <div className="animation-grid">
        {MANUAL_ANIMATIONS.map((name) => {
          const { label, text, icon: Icon } = INFO[name];
          return (
            <button key={name} className="animation-card" disabled={!canPlay} onClick={() => play(name)}>
              <span className="animation-icon"><Icon size={20} /></span>
              <strong>{label}</strong>
              <span>{text}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
