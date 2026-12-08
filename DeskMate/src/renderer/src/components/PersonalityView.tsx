import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Copy } from "lucide-react";
import {
  BUILTIN_TRAITS, defaultPersonality, mergePersonality, PERSONALITY_INFO, resolveTraits, TRAIT_INFO, TRAIT_KEYS
} from "../../../shared/personality";
import type { PersonalityId, PersonalitySetting, TraitKey, Traits } from "../../../shared/personality";
import { buildConfig } from "../behavior/personalityConfig";
import { simulateBehavior } from "../behavior/simulate";

type Props = {
  personality: PersonalitySetting | undefined;
  cursorFollow: boolean;
  reducedMotion: boolean;
};

const SEND_DELAY_MS = 80;
const HOUR = 3600;

export default function PersonalityView({ personality, cursorFollow, reducedMotion }: Props) {
  const [draft, setDraft] = useState<PersonalitySetting>(personality ?? defaultPersonality);
  const [error, setError] = useState<string | null>(null);
  const draftRef = useRef(draft);
  const initialised = useRef(Boolean(personality));
  const dirty = useRef(false);
  const timer = useRef<number | null>(null);

  useEffect(() => {
    if (personality && !initialised.current) {
      initialised.current = true;
      draftRef.current = personality;
      setDraft(personality);
    }
  }, [personality]);

  const flush = useCallback(() => {
    if (timer.current !== null) {
      window.clearTimeout(timer.current);
      timer.current = null;
    }
    if (!dirty.current) return;
    dirty.current = false;
    // Send the complete setting so rapid slider edits can never arrive out of order.
    window.deskMate.setPersonality(draftRef.current).catch((e: unknown) => setError(e instanceof Error ? e.message : "Could not save."));
  }, []);
  useEffect(() => flush, [flush]);

  const update = (patch: { id?: PersonalityId; custom?: Partial<Traits> }, immediate = false) => {
    draftRef.current = mergePersonality(draftRef.current, patch);
    setDraft(draftRef.current);
    dirty.current = true;
    if (immediate) flush();
    else if (timer.current === null) timer.current = window.setTimeout(flush, SEND_DELAY_MS);
  };

  const traits = resolveTraits(draft);
  const isCustom = draft.id === "custom";

  // What this personality actually does, measured by running the behaviour engine for simulated hours.
  const stats = useMemo(() => {
    const config = buildConfig(draft, { autonomous: true, follow: cursorFollow, reducedMotion });
    const runs = [11, 12, 13].map((seed) => simulateBehavior(config, { seconds: HOUR, seed }));
    const avg = (pick: (r: (typeof runs)[number]) => number) => runs.reduce((sum, r) => sum + pick(r), 0) / runs.length;
    const entries = (key: string) => Math.round(avg((r) => (r.entries as Record<string, number>)[key] ?? 0));
    const share = (...keys: string[]) =>
      avg((r) => keys.reduce((sum, k) => sum + ((r.time as Record<string, number>)[k] ?? 0), 0)) / HOUR;
    return {
      walks: entries("walking"), waves: entries("waving"), hops: entries("jumping"), looks: entries("looking"),
      visits: entries("following"), naps: entries("sleeping"), shy: entries("shy"),
      moving: share("walking", "following"), resting: share("sitting", "sleeping"),
      tricks: share("waving", "jumping", "stretching", "shy", "startled", "looking"),
      idle: share("idle")
    };
  }, [draft, cursorFollow, reducedMotion]);

  const copyToCustom = () => update({ id: "custom", custom: traits }, true);

  return (
    <section className="personality">
      <div className="section-heading">
        <div>
          <span className="eyebrow">PERSONALITY STUDIO</span>
          <h2>How it behaves</h2>
          <p>Personality changes real behavior: how often it walks, waves, hops, naps, looks at your cursor and comes over to say hi.</p>
        </div>
      </div>
      {error && <div className="notice error" role="alert"><span>{error}</span></div>}

      <div className="personality-grid" role="radiogroup" aria-label="Personality">
        {PERSONALITY_INFO.map((info) => (
          <button
            key={info.id}
            role="radio"
            aria-checked={draft.id === info.id}
            className={`personality-card ${draft.id === info.id ? "selected" : ""}`}
            onClick={() => update({ id: info.id }, true)}
          >
            <strong>{info.name}</strong>
            <span>{info.description}</span>
          </button>
        ))}
      </div>

      <div className="personality-layout">
        <div className="trait-panel">
          <h3>{isCustom ? "Your custom mix" : "Trait profile"}</h3>
          {!isCustom && <p className="muted small">These are this personality's settings. Choose Custom, or copy them to make your own.</p>}
          {TRAIT_KEYS.map((key: TraitKey) => (
            <label key={key} className="trait-row">
              <span className="trait-label">
                <strong>{TRAIT_INFO[key].label}</strong>
                <span className="muted small">{TRAIT_INFO[key].low} to {TRAIT_INFO[key].high}</span>
              </span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={traits[key]}
                disabled={!isCustom}
                aria-label={TRAIT_INFO[key].label}
                onChange={(e) => update({ id: "custom", custom: { [key]: Number(e.target.value) } })}
              />
              <span className="trait-value">{Math.round(traits[key] * 100)}%</span>
            </label>
          ))}
          {!isCustom && draft.id in BUILTIN_TRAITS && (
            <button className="secondary-button" onClick={copyToCustom}><Copy size={14} /> Start a custom mix from this</button>
          )}
        </div>

        <aside className="expect-panel">
          <h3>What to expect in an hour</h3>
          <div className="stack-bar" role="img" aria-label="Share of time spent moving, resting, doing little tricks, and idle">
            <span className="seg moving" style={{ width: `${stats.moving * 100}%` }} />
            <span className="seg resting" style={{ width: `${stats.resting * 100}%` }} />
            <span className="seg tricks" style={{ width: `${stats.tricks * 100}%` }} />
            <span className="seg idle" style={{ width: `${stats.idle * 100}%` }} />
          </div>
          <div className="legend">
            <span><i className="dot-moving" /> Moving {Math.round(stats.moving * 100)}%</span>
            <span><i className="dot-resting" /> Resting {Math.round(stats.resting * 100)}%</span>
            <span><i className="dot-tricks" /> Little tricks {Math.round(stats.tricks * 100)}%</span>
            <span><i className="dot-idle" /> Idle {Math.round(stats.idle * 100)}%</span>
          </div>
          <dl className="stat-grid">
            <dt>Walks</dt><dd>{stats.walks}</dd>
            <dt>Looks around</dt><dd>{stats.looks}</dd>
            <dt>Waves</dt><dd>{stats.waves}</dd>
            <dt>Hops</dt><dd>{stats.hops}</dd>
            <dt>Shy moments</dt><dd>{stats.shy}</dd>
            <dt>Naps</dt><dd>{stats.naps}</dd>
            <dt>Visits your cursor</dt><dd>{cursorFollow ? stats.visits : "Off"}</dd>
          </dl>
          <p className="muted small">An estimate from simulating the behavior engine for an hour of undisturbed desktop time. Clicking it, dragging it and your cursor add more reactions.</p>
        </aside>
      </div>
    </section>
  );
}
