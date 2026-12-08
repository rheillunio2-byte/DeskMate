import { useCallback, useEffect, useRef, useState } from "react";
import { Cat, Dices, Dog, RotateCcw, User } from "lucide-react";
import type { ComponentType } from "react";
import CharacterPreview from "./CharacterPreview";
import {
  APPEARANCE_PRESETS, CHARACTERS, defaultAppearance, FUR_COLORS, isAnimal, mergeAppearance, randomAppearance,
  SKIN_TONES, supportedAccessories, supportedHairStyles
} from "../../../shared/appearance";
import type { Accessory, Appearance, Character, HairStyle, RenderStyle } from "../../../shared/appearance";
import { MANUAL_ANIMATIONS } from "../../../shared/animations";
import { PIXEL_DETAILS } from "../../../shared/pixel";
import type { PixelDetail } from "../../../shared/pixel";
import type { ManualAnimation } from "../../../shared/animations";

const CHARACTER_INFO: Record<Character, { label: string; icon: ComponentType<{ size?: number }> }> = {
  girl: { label: "Girl", icon: User },
  boy: { label: "Boy", icon: User },
  cat: { label: "Cat", icon: Cat },
  dog: { label: "Dog", icon: Dog }
};
const HAIR_LABELS: Record<HairStyle, string> = {
  fringe: "Fringe", "twin-tails": "Twin tails", long: "Long", ponytail: "Ponytail", short: "Short", spiky: "Spiky"
};
const ACCESSORY_LABELS: Record<Accessory, string> = {
  none: "None", "cat-ears": "Cat ears", headphones: "Headphones", glasses: "Glasses", beret: "Beret", bow: "Bow"
};
const ANIMATION_LABELS: Record<ManualAnimation, string> = {
  wave: "Wave", jump: "Jump", stretch: "Stretch", sit: "Sit", sleep: "Sleep", look: "Look around",
  startled: "Startled", shy: "Shy", walk: "Walk", follow: "Follow cursor"
};

type ColorKey = "hair" | "eyes" | "outfit" | "skirt" | "accent";
function colorFields(character: Character): Array<{ key: ColorKey; label: string }> {
  if (isAnimal(character)) {
    return [
      { key: "hair", label: "Markings" }, { key: "eyes", label: "Eyes" },
      { key: "outfit", label: "Hoodie" }, { key: "accent", label: "Accent" }
    ];
  }
  return [
    { key: "hair", label: "Hair" }, { key: "eyes", label: "Eyes" }, { key: "outfit", label: "Outfit" },
    { key: "skirt", label: character === "boy" ? "Shorts" : "Skirt" }, { key: "accent", label: "Accent" }
  ];
}

const ignoreStatus = () => {};
const SEND_DELAY_MS = 80;

const PIXEL_LABELS: Record<PixelDetail, string> = { fine: "Fine", medium: "Medium", chunky: "Chunky" };

type Props = { appearance: Appearance | undefined; renderStyle: RenderStyle | undefined; pixelDetail: PixelDetail | undefined };

export default function CustomizeView({ appearance, renderStyle, pixelDetail }: Props) {
  const [draft, setDraft] = useState<Appearance>(appearance ?? defaultAppearance);
  const [style, setStyle] = useState<RenderStyle>(renderStyle ?? "3d");
  const [pixels, setPixels] = useState<PixelDetail>(pixelDetail ?? "medium");
  const [play, setPlay] = useState<{ name: ManualAnimation; nonce: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const draftRef = useRef<Appearance>(draft);
  const initialised = useRef(Boolean(appearance));
  const dirty = useRef(false);
  const timer = useRef<number | null>(null);

  // The draft is authoritative while editing; adopt the saved values once if they arrive late.
  useEffect(() => {
    if (appearance && !initialised.current) {
      initialised.current = true;
      draftRef.current = appearance;
      setDraft(appearance);
    }
  }, [appearance]);
  useEffect(() => { if (renderStyle) setStyle(renderStyle); }, [renderStyle]);
  useEffect(() => { if (pixelDetail) setPixels(pixelDetail); }, [pixelDetail]);

  const flush = useCallback(() => {
    if (timer.current !== null) {
      window.clearTimeout(timer.current);
      timer.current = null;
    }
    if (!dirty.current) return;
    dirty.current = false;
    // Always send the complete look, so ordering of rapid edits (e.g. colour then character) cannot diverge.
    window.deskMate.setAppearance(draftRef.current).catch((e: unknown) => setError(e instanceof Error ? e.message : "Could not save."));
  }, []);

  useEffect(() => flush, [flush]); // send anything still pending when leaving the screen

  // Changes show instantly in the preview; saving to the desktop companion is batched (colour pickers fire constantly).
  const update = (patch: Partial<Appearance>) => {
    draftRef.current = mergeAppearance(draftRef.current, patch);
    setDraft(draftRef.current);
    dirty.current = true;
    if (timer.current === null) timer.current = window.setTimeout(flush, SEND_DELAY_MS);
  };
  const replaceAll = (next: Appearance) => {
    draftRef.current = next;
    setDraft(next);
    dirty.current = true;
    flush();
  };
  const changeStyle = (next: RenderStyle) => {
    setStyle(next);
    window.deskMate.setRenderStyle(next).catch((e: unknown) => setError(e instanceof Error ? e.message : "Could not change style."));
  };

  const changePixels = (next: PixelDetail) => {
    setPixels(next);
    window.deskMate.setPixelDetail(next).catch((e: unknown) => setError(e instanceof Error ? e.message : "Could not change pixel size."));
  };

  const animal = isAnimal(draft.character);
  const hairStyles = supportedHairStyles(draft.character);
  const accessories = supportedAccessories(draft.character);
  const fields = colorFields(draft.character);

  return (
    <section className="customize">
      <div className="section-heading">
        <div>
          <span className="eyebrow">CUSTOMIZE</span>
          <h2>Make it yours</h2>
          <p>Design your built-in companion. Changes appear on your desktop right away. Imported VRM models are shown as their creator made them.</p>
        </div>
        <div className="heading-actions">
          <button className="secondary-button" onClick={() => replaceAll(randomAppearance(Math.random))}><Dices size={15} /> Randomize</button>
          <button className="secondary-button" onClick={() => replaceAll(defaultAppearance)}><RotateCcw size={15} /> Reset</button>
        </div>
      </div>
      {error && <div className="notice error" role="alert"><span>{error}</span></div>}

      <div className="customize-layout">
        <div className="customize-controls">
          <fieldset>
            <legend>Character</legend>
            <div className="segmented" role="radiogroup" aria-label="Character">
              {CHARACTERS.map((c) => {
                const { label, icon: Icon } = CHARACTER_INFO[c];
                return (
                  <button key={c} role="radio" aria-checked={draft.character === c} className={draft.character === c ? "on" : ""} onClick={() => update({ character: c })}>
                    <Icon size={14} /> {label}
                  </button>
                );
              })}
            </div>
          </fieldset>

          <fieldset>
            <legend>Look</legend>
            <div className="segmented" role="radiogroup" aria-label="Rendering style">
              <button role="radio" aria-checked={style === "3d"} className={style === "3d" ? "on" : ""} onClick={() => changeStyle("3d")}>3D</button>
              <button role="radio" aria-checked={style === "2d"} className={style === "2d" ? "on" : ""} onClick={() => changeStyle("2d")}>2D pixel art</button>
            </div>
            {style === "2d" && (
              <>
                <div className="segmented sub" role="radiogroup" aria-label="Pixel size">
                  {PIXEL_DETAILS.map((detail) => (
                    <button key={detail} role="radio" aria-checked={pixels === detail} className={pixels === detail ? "on" : ""} onClick={() => changePixels(detail)}>
                      {PIXEL_LABELS[detail]}
                    </button>
                  ))}
                </div>
                <p className="muted small field-note">Pixel size: Fine has more detail, Chunky looks more retro.</p>
              </>
            )}
            <p className="muted small field-note">3D is shaded and turns as it walks. 2D is flat pixel art that flips to face the way it moves, moves in whole-pixel steps, and uses the same animations.</p>
          </fieldset>

          <fieldset>
            <legend>Color palettes</legend>
            <div className="preset-row">
              {APPEARANCE_PRESETS.map((preset) => (
                <button key={preset.id} className="preset" onClick={() => update(preset.colors)} title={`Apply the ${preset.name} palette`}>
                  <span className="dots">
                    {[preset.colors.hair, preset.colors.outfit, preset.colors.skirt, preset.colors.accent].map((c) => (
                      <span key={c} className="dot" style={{ background: c }} />
                    ))}
                  </span>
                  {preset.name}
                </button>
              ))}
            </div>
          </fieldset>

          <fieldset>
            <legend>{animal ? "Fur color" : "Skin tone"}</legend>
            <div className="swatch-row">
              {(animal ? FUR_COLORS : SKIN_TONES).map((tone) => (
                <button
                  key={tone}
                  className={`swatch ${draft.skin === tone ? "selected" : ""}`}
                  style={{ background: tone }}
                  aria-label={`${animal ? "Fur" : "Skin"} color ${tone}`}
                  aria-pressed={draft.skin === tone}
                  onClick={() => update({ skin: tone })}
                />
              ))}
              <label className="color-field inline">
                <input type="color" value={draft.skin} aria-label={animal ? "Custom fur color" : "Custom skin tone"} onChange={(e) => update({ skin: e.target.value })} />
                <span>Custom</span>
              </label>
            </div>
          </fieldset>

          <fieldset>
            <legend>Colors</legend>
            <div className="color-grid">
              {fields.map(({ key, label }) => (
                <label key={key} className="color-field">
                  <input type="color" value={draft[key]} aria-label={`${label} color`} onChange={(e) => update({ [key]: e.target.value })} />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          </fieldset>

          {hairStyles.length > 0 && (
            <fieldset>
              <legend>Hair style</legend>
              <div className="segmented" role="radiogroup" aria-label="Hair style">
                {hairStyles.map((hairStyle) => (
                  <button key={hairStyle} role="radio" aria-checked={draft.hairStyle === hairStyle} className={draft.hairStyle === hairStyle ? "on" : ""} onClick={() => update({ hairStyle })}>
                    {HAIR_LABELS[hairStyle]}
                  </button>
                ))}
              </div>
              {draft.character === "girl" && (
                <label className="switch-row">
                  <button role="switch" aria-checked={draft.ahoge} aria-label="Hair sprig" className={`toggle ${draft.ahoge ? "on" : ""}`} onClick={() => update({ ahoge: !draft.ahoge })}><i /></button>
                  <span>Playful hair sprig (ahoge)</span>
                </label>
              )}
            </fieldset>
          )}

          <fieldset>
            <legend>Accessory</legend>
            <div className="segmented" role="radiogroup" aria-label="Accessory">
              {accessories.map((item) => (
                <button key={item} role="radio" aria-checked={draft.accessory === item} className={draft.accessory === item ? "on" : ""} onClick={() => update({ accessory: item })}>
                  {ACCESSORY_LABELS[item]}
                </button>
              ))}
            </div>
            {animal && <p className="muted small field-note">Animals can wear glasses, a beret, or a bow.</p>}
          </fieldset>
        </div>

        <aside className="customize-preview">
          <div className="preview-frame tall">
            <CharacterPreview url={null} onStatus={ignoreStatus} appearance={draft} play={play} flat={style === "2d"} pixelDetail={pixels} />
          </div>
          <div className="anim-chips" aria-label="Preview an animation">
            {MANUAL_ANIMATIONS.filter((name) => name !== "follow").map((name) => (
              <button key={name} className="chip-button" onClick={() => setPlay((p) => ({ name, nonce: (p?.nonce ?? 0) + 1 }))}>
                {ANIMATION_LABELS[name]}
              </button>
            ))}
          </div>
          <p className="muted small">Tap an animation to preview it here. Use the Animations screen to play it on your desktop.</p>
        </aside>
      </div>
    </section>
  );
}
