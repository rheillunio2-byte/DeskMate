import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertTriangle, Check, CheckCircle2, FileUp, Loader2, Pencil, Sparkles, Trash2, User } from "lucide-react";
import CharacterPreview from "./CharacterPreview";
import type { PreviewStatus } from "./CharacterPreview";
import type { CharacterInfo, CharacterList } from "../types";

const BUILTIN = "builtin";

function formatSize(bytes: number) {
  return bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export default function CharactersView() {
  const [data, setData] = useState<CharacterList | null>(null);
  const [selectedId, setSelectedId] = useState<string>(BUILTIN);
  const [importing, setImporting] = useState(false);
  const [notice, setNotice] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [status, setStatus] = useState<PreviewStatus>({ state: "loading", progress: 0 });
  const [renaming, setRenaming] = useState(false);
  const [nameDraft, setNameDraft] = useState("");
  const [confirmRemove, setConfirmRemove] = useState(false);

  const fail = useCallback((e: unknown) => {
    setNotice({ kind: "error", text: e instanceof Error ? e.message : "Something went wrong." });
  }, []);

  const refresh = useCallback(async () => {
    try {
      setData(await window.deskMate.listCharacters());
    } catch (e) {
      fail(e);
    }
  }, [fail]);

  useEffect(() => {
    void refresh();
    return window.deskMate.onCharactersChanged(() => { void refresh(); });
  }, [refresh]);

  const characters = data?.characters ?? [];
  const selected: CharacterInfo | null = characters.find((c) => c.id === selectedId) ?? null;
  const activeId = data?.activeId ?? BUILTIN;
  const effectiveSelectedId = selected ? selected.id : BUILTIN;

  // If the selected character disappears (removed elsewhere), fall back to the built-in companion.
  useEffect(() => {
    if (data && selectedId !== BUILTIN && !selected) setSelectedId(BUILTIN);
  }, [data, selectedId, selected]);

  useEffect(() => {
    setRenaming(false);
    setConfirmRemove(false);
  }, [effectiveSelectedId]);

  const previewUrl = selected && !selected.missing ? selected.url : null;
  const showPreview = !selected || !selected.missing;

  const doImport = async () => {
    setImporting(true);
    setNotice(null);
    try {
      const result = await window.deskMate.importCharacter();
      if (result.status === "ok") {
        await refresh(); // load the new entry first, otherwise the "selection vanished" guard would reset it
        setSelectedId(result.character.id);
        setNotice({ kind: "ok", text: `Imported "${result.character.name}". Select "Use this character" to put it on your desktop.` });
      } else if (result.status === "error") {
        setNotice({ kind: "error", text: result.message });
      }
    } catch (e) {
      fail(e);
    } finally {
      setImporting(false);
    }
  };

  const setActive = async (id: string | null) => {
    try {
      await window.deskMate.setActiveCharacter(id);
      setNotice({ kind: "ok", text: id === null ? "Using the built-in companion." : "Character updated on your desktop." });
      await refresh();
    } catch (e) {
      fail(e);
    }
  };

  const saveName = async () => {
    if (!selected) return;
    try {
      await window.deskMate.renameCharacter(selected.id, nameDraft);
      setRenaming(false);
      await refresh();
    } catch (e) {
      fail(e);
    }
  };

  const remove = async () => {
    if (!selected) return;
    try {
      await window.deskMate.removeCharacter(selected.id);
      setSelectedId(BUILTIN);
      setConfirmRemove(false);
      setNotice({ kind: "ok", text: `Removed "${selected.name}".` });
      await refresh();
    } catch (e) {
      fail(e);
    }
  };

  const onThumbnail = useMemo(() => {
    if (!selected || selected.thumbnailUrl) return undefined;
    const id = selected.id;
    return (dataUrl: string) => { window.deskMate.saveThumbnail(id, dataUrl).catch(() => {}); };
  }, [selected]);

  const meta = selected?.metadata;

  return (
    <section className="characters">
      <div className="section-heading">
        <div>
          <span className="eyebrow">CHARACTER LIBRARY</span>
          <h2>Your characters</h2>
          <p>Import VRM models from your computer. Files are copied into DeskMate's local folder and never uploaded.</p>
        </div>
        <button className="primary-button" onClick={doImport} disabled={importing}>
          {importing ? <Loader2 size={16} className="spin" /> : <FileUp size={16} />} Import VRM
        </button>
      </div>

      {notice && (
        <div className={`notice ${notice.kind === "error" ? "error" : "ok"}`} role={notice.kind === "error" ? "alert" : "status"}>
          {notice.kind === "error" ? <AlertTriangle size={15} /> : <CheckCircle2 size={15} />} <span>{notice.text}</span>
        </div>
      )}

      <div className="characters-layout">
        <div className="character-grid" role="listbox" aria-label="Characters">
          <CharacterCard
            name="Built-in companion"
            subtitle="Original · no import needed"
            badge={activeId === BUILTIN ? "Active" : null}
            selected={effectiveSelectedId === BUILTIN}
            onSelect={() => setSelectedId(BUILTIN)}
            thumbnail={null}
          />
          {characters.map((c) => (
            <CharacterCard
              key={c.id}
              name={c.name}
              subtitle={c.missing ? "File missing" : `VRM ${c.vrmVersion} · ${formatSize(c.fileSize)}`}
              badge={c.missing ? "Missing" : activeId === c.id ? "Active" : null}
              danger={c.missing}
              selected={effectiveSelectedId === c.id}
              onSelect={() => setSelectedId(c.id)}
              thumbnail={c.thumbnailUrl}
            />
          ))}
          {characters.length === 0 && data && (
            <div className="empty-state">
              <User size={22} />
              <strong>No imported characters yet</strong>
              <span>Choose “Import VRM” to add your first model. Use a model you have the rights to use.</span>
            </div>
          )}
        </div>

        <aside className="character-detail">
          <div className="preview-frame">
            {showPreview ? (
              <CharacterPreview key={previewUrl ?? BUILTIN} url={previewUrl} onStatus={setStatus} onThumbnail={onThumbnail} />
            ) : (
              <div className="preview-overlay error-text"><AlertTriangle size={20} /> The model file is missing. Remove this entry and import it again.</div>
            )}
            {showPreview && status.state === "loading" && (
              <div className="preview-overlay"><Loader2 size={20} className="spin" /> Loading model… {Math.round(status.progress * 100)}%</div>
            )}
            {showPreview && status.state === "error" && (
              <div className="preview-overlay error-text"><AlertTriangle size={20} /> {status.message}</div>
            )}
          </div>

          <div className="detail-body">
            {renaming && selected ? (
              <form className="rename-row" onSubmit={(e) => { e.preventDefault(); void saveName(); }}>
                <input
                  autoFocus
                  value={nameDraft}
                  maxLength={60}
                  aria-label="Character name"
                  onChange={(e) => setNameDraft(e.target.value)}
                />
                <button className="primary-button" type="submit" disabled={nameDraft.trim().length === 0}><Check size={15} /> Save</button>
                <button className="secondary-button" type="button" onClick={() => setRenaming(false)}>Cancel</button>
              </form>
            ) : (
              <h3>{selected ? selected.name : "Built-in companion"}</h3>
            )}

            {!selected && <p className="muted">The original chibi that ships with DeskMate. It needs no model file.</p>}

            {selected && meta && (
              <dl className="meta-list">
                <dt>Creator</dt><dd>{selected.creator ?? "Not specified"}</dd>
                <dt>License</dt><dd>{selected.license ?? "Not specified"}</dd>
                <dt>VRM version</dt><dd>{meta.vrmVersion}{meta.version ? ` · model v${meta.version}` : ""}</dd>
                {meta.contact && (<><dt>Contact</dt><dd>{meta.contact}</dd></>)}
                {meta.copyright && (<><dt>Copyright</dt><dd>{meta.copyright}</dd></>)}
                <dt>Humanoid bones</dt>
                <dd>{meta.humanoidBones.length}{meta.missingRequiredBones.length > 0 ? ` (missing ${meta.missingRequiredBones.length} required)` : ""}</dd>
                <dt>Expressions</dt>
                <dd>{meta.expressions.length === 0 ? "None" : (
                  <span className="chips">
                    {meta.expressions.slice(0, 12).map((e) => <span className="chip" key={e}>{e}</span>)}
                    {meta.expressions.length > 12 && <span className="chip">+{meta.expressions.length - 12}</span>}
                  </span>
                )}</dd>
                <dt>Spring bones</dt><dd>{meta.hasSpringBones ? "Yes" : "No"}</dd>
                <dt>Look-at</dt><dd>{meta.hasLookAt ? "Yes" : "No"}</dd>
              </dl>
            )}

            {status.state === "ready" && status.report && showPreview && (
              <div className="runtime-report">
                <strong><CheckCircle2 size={14} /> Loaded successfully</strong>
                {status.report.unsupported.length > 0 ? (
                  <ul>{status.report.unsupported.map((u) => <li key={u}>{u}</li>)}</ul>
                ) : (
                  <span className="muted">All animated features are supported by this model.</span>
                )}
              </div>
            )}

            {meta && meta.warnings.length > 0 && (
              <div className="notice" role="note"><AlertTriangle size={15} /><span>{meta.warnings.join(" ")}</span></div>
            )}

            <div className="detail-actions">
              <button
                className="primary-button"
                disabled={(selected ? selected.missing : false) || activeId === effectiveSelectedId || status.state === "error"}
                onClick={() => setActive(selected ? selected.id : null)}
              >
                <Sparkles size={15} /> {activeId === effectiveSelectedId ? "Currently in use" : "Use this character"}
              </button>
              {selected && !renaming && (
                <button className="secondary-button" onClick={() => { setNameDraft(selected.name); setRenaming(true); }}>
                  <Pencil size={14} /> Rename
                </button>
              )}
              {selected && (
                confirmRemove ? (
                  <>
                    <button className="danger-button" onClick={remove}><Trash2 size={14} /> Confirm remove</button>
                    <button className="secondary-button" onClick={() => setConfirmRemove(false)}>Keep</button>
                  </>
                ) : (
                  <button className="secondary-button" onClick={() => setConfirmRemove(true)}><Trash2 size={14} /> Remove</button>
                )
              )}
            </div>
            {selected && <p className="muted small">Respect the model's license and the creator's terms. DeskMate keeps your files on this computer only.</p>}
          </div>
        </aside>
      </div>
    </section>
  );
}

function CharacterCard(props: {
  name: string;
  subtitle: string;
  badge: string | null;
  danger?: boolean;
  selected: boolean;
  thumbnail: string | null;
  onSelect: () => void;
}) {
  return (
    <button
      role="option"
      aria-selected={props.selected}
      className={`character-card ${props.selected ? "selected" : ""}`}
      onClick={props.onSelect}
    >
      <span className="thumb">
        {props.thumbnail ? <img src={props.thumbnail} alt="" /> : <span className="thumb-initial">{props.name.charAt(0).toUpperCase()}</span>}
      </span>
      <span className="card-text">
        <strong>{props.name}</strong>
        <span>{props.subtitle}</span>
      </span>
      {props.badge && <span className={`badge ${props.danger ? "danger" : ""}`}>{props.badge}</span>}
    </button>
  );
}
