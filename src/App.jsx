import { useState, useEffect, useRef, useCallback } from 'react'
import { invoke } from '@tauri-apps/api/tauri'
import { appWindow, LogicalSize } from '@tauri-apps/api/window'
import {
  GripVertical, X, Plus, RotateCcw, Map,
  Pencil, Trash2, Check, BookMarked, AlertTriangle, Download
} from 'lucide-react'

// ─── Flash helper ─────────────────────────────────────────────────────────────

function flash(setStatus, msg, color = 'text-[#a8d8f8]') {
  setStatus({ msg, color })
  setTimeout(() => setStatus(null), 2500)
}

// ─── Window resize ────────────────────────────────────────────────────────────
// Header ~48px, profiles ~58px, hint ~28px, add-section ~72px, padding 40px each direction
const ROW_H      = 46   // px per GRF row including gap
const CHROME_H   = 260  // everything except the row list
const MIN_H      = 600
const MAX_H      = 900

async function fitWindow(rowCount) {
  const h = Math.min(MAX_H, Math.max(MIN_H, CHROME_H + rowCount * ROW_H))
  try { await appWindow.setSize(new LogicalSize(750, h)) } catch (_) {}
}

// ─── GrfRow ──────────────────────────────────────────────────────────────────

function GrfRow({ entry, index, total, onMove, onRemove, fileSize, onPointerDown, isDragging, isDragTarget }) {
  const priority =
    index === 0           ? 'Highest priority'    :
    index === total - 1   ? 'Lowest priority'      :
                            `Priority ${index + 1}`

  return (
    <div className={`flex items-center gap-3 px-3 py-2.5 rounded-lg border transition-all
      ${isDragging    ? 'opacity-40 border-border bg-panel'                          :
        isDragTarget  ? 'border-accent bg-highlight ring-2 ring-accent ring-offset-1 ring-offset-base' :
                        'border-border bg-surface hover:border-border-bright group'}`}
    >
      {/* Drag handle — pointer events only, no HTML5 drag */}
      <div
        onPointerDown={onPointerDown}
        className="text-muted/40 group-hover:text-muted cursor-grab active:cursor-grabbing flex-shrink-0 touch-none select-none transition-colors"
        title="Drag to reorder"
      >
        <GripVertical size={16} />
      </div>

      {/* Slot number */}
      <span className="font-mono font-bold text-base w-6 flex-shrink-0 text-right select-none text-muted">
        {index}
      </span>

      {/* Filename */}
      <span className="flex-1 font-mono text-sm text-text select-none">{entry}</span>

      {/* File size */}
      {fileSize && (
        <span className="text-xs font-mono text-muted/60 flex-shrink-0 tabular-nums">{fileSize}</span>
      )}

      {/* Priority hint */}
      <span className="text-muted/50 text-xs font-display hidden group-hover:block flex-shrink-0">
        {priority}
      </span>

      {/* Move buttons */}
      <div className="flex gap-0.5 flex-shrink-0">
        <button onClick={() => onMove(index, index - 1)} disabled={index === 0}
          className="w-6 h-6 flex items-center justify-center text-muted/60 hover:text-text disabled:opacity-20 disabled:cursor-not-allowed transition-colors text-xs"
          title="Move up">▲</button>
        <button onClick={() => onMove(index, index + 1)} disabled={index === total - 1}
          className="w-6 h-6 flex items-center justify-center text-muted/60 hover:text-text disabled:opacity-20 disabled:cursor-not-allowed transition-colors text-xs"
          title="Move down">▼</button>
      </div>

      {/* Remove */}
      <button onClick={() => onRemove(index)}
        className="w-6 h-6 flex items-center justify-center text-muted/50 hover:text-red transition-colors flex-shrink-0"
        title="Remove">
        <X size={14} />
      </button>
    </div>
  )
}

// ─── Profile chip ─────────────────────────────────────────────────────────────

function ProfileChip({ profile, onLoad, onStartRename, onDelete }) {
  const [confirming, setConfirming] = useState(false)
  if (confirming) {
    return (
      <div className="flex items-center gap-1.5 px-2.5 py-1 bg-panel border border-red/40 rounded-full">
        <span className="text-xs font-display text-muted">Delete?</span>
        <button onClick={() => { onDelete(); setConfirming(false) }}
          className="text-red text-xs font-bold font-display hover:text-red/80 transition-colors">Yes</button>
        <span className="text-muted/30 text-xs">/</span>
        <button onClick={() => setConfirming(false)}
          className="text-muted text-xs font-semibold font-display hover:text-text transition-colors">No</button>
      </div>
    )
  }
  return (
    <button onClick={onLoad}
      className="group flex items-center gap-1 px-2.5 py-1 bg-panel border border-border hover:border-accent/50 rounded-full transition-colors"
      title={`Load "${profile.name}"`}>
      <span className="font-display font-semibold text-xs text-muted group-hover:text-text transition-colors">
        {profile.name}
      </span>
      <span role="button" onClick={e => { e.stopPropagation(); onStartRename() }}
        className="opacity-0 group-hover:opacity-100 w-4 h-4 flex items-center justify-center text-muted/60 hover:text-text transition-all rounded"
        title="Rename"><Pencil size={10} /></span>
      <span role="button" onClick={e => { e.stopPropagation(); setConfirming(true) }}
        className="opacity-0 group-hover:opacity-100 w-4 h-4 flex items-center justify-center text-muted/60 hover:text-red transition-all rounded"
        title="Delete"><Trash2 size={10} /></span>
    </button>
  )
}

// ─── Missing files modal ──────────────────────────────────────────────────────

function MissingFilesModal({ data, onLoadAvailable, onCancel }) {
  const { profile, missing, available } = data
  return (
    <div className="absolute inset-0 bg-base/80 backdrop-blur-sm flex items-center justify-center z-50">
      <div className="bg-surface border border-border rounded-xl p-6 max-w-sm w-full mx-4 shadow-2xl">
        <div className="flex items-center gap-2 mb-1">
          <AlertTriangle size={15} className="text-amber flex-shrink-0" />
          <div className="font-display font-bold text-text">Some files not found</div>
        </div>
        <p className="text-muted text-sm mb-4">
          <span className="text-amber font-semibold">{missing.length}</span> of{' '}
          {profile.entries.length} file{profile.entries.length !== 1 ? 's' : ''} in{' '}
          <span className="text-text font-semibold">"{profile.name}"</span> weren't found in your game folder.
        </p>
        <div className="space-y-0.5 mb-5 max-h-48 overflow-y-auto pr-1">
          {profile.entries.map(entry => {
            const found = !missing.includes(entry)
            return (
              <div key={entry}
                className={`flex items-center gap-2 px-2 py-1 rounded text-sm font-mono ${found ? 'text-text' : 'text-muted/40'}`}>
                <span className={`text-xs flex-shrink-0 ${found ? 'text-green' : 'text-red/50'}`}>
                  {found ? '✓' : '✗'}
                </span>
                <span className={found ? '' : 'line-through'}>{entry}</span>
              </div>
            )
          })}
        </div>
        <div className="flex gap-2 justify-end">
          <button onClick={onCancel}
            className="px-4 py-1.5 bg-panel border border-border rounded text-muted text-sm font-display font-semibold hover:text-text transition-colors">
            Cancel
          </button>
          {available.length > 0 ? (
            <button onClick={() => onLoadAvailable(available)}
              className="px-4 py-1.5 bg-accent/10 border border-accent rounded text-accent text-sm font-display font-semibold hover:bg-accent/20 transition-colors">
              Load {available.length} available
            </button>
          ) : (
            <button disabled
              className="px-4 py-1.5 bg-panel border border-border rounded text-muted/30 text-sm font-display font-semibold cursor-not-allowed">
              Nothing to load
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

// ─── Graymap download banner ──────────────────────────────────────────────────

function GraymapMissingBanner({ onDismiss }) {
  return (
    <div className="mx-5 mt-3 flex items-start gap-3 px-4 py-3 bg-surface border border-amber/50 rounded-lg">
      <Download size={15} className="text-amber flex-shrink-0 mt-0.5" />
      <div className="flex-1 min-w-0">
        <div className="text-sm font-display font-semibold text-text mb-0.5">graymap.grf not found</div>
        <div className="text-xs text-muted font-mono break-all">
          Download it from{' '}
          <span className="text-accent font-semibold select-all">https://osro.mr/graymap.grf</span>
          {' '}and place it in your game folder, then try Graymap again.
        </div>
      </div>
      <button onClick={onDismiss}
        className="flex-shrink-0 w-5 h-5 flex items-center justify-center text-muted/50 hover:text-text transition-colors">
        <X size={13} />
      </button>
    </div>
  )
}

// ─── Profiles panel ───────────────────────────────────────────────────────────

function ProfilesPanel({ profiles, setProfiles, entries, availableGrfs, setE, setStatus, setMissingModal }) {
  const [saveMode, setSaveMode]       = useState(false)
  const [saveName, setSaveName]       = useState('')
  const [renamingName, setRenamingName] = useState(null)
  const [renameValue, setRenameValue] = useState('')
  const saveInputRef   = useRef(null)
  const renameInputRef = useRef(null)

  useEffect(() => { if (saveMode && saveInputRef.current) saveInputRef.current.focus() }, [saveMode])
  useEffect(() => {
    if (renamingName && renameInputRef.current) {
      renameInputRef.current.focus()
      renameInputRef.current.select()
    }
  }, [renamingName])

  const isOverwrite = saveName.trim() !== '' && profiles.some(p => p.name === saveName.trim())

  const handleLoad = (profile) => {
    const availableNames = new Set(availableGrfs.map(g => g.name))
    const missing  = profile.entries.filter(e => !availableNames.has(e))
    const available = profile.entries.filter(e => availableNames.has(e))
    if (missing.length > 0) {
      setMissingModal({ profile, missing, available })
    } else {
      setE(profile.entries)
      flash(setStatus, `Loaded "${profile.name}"`)
    }
  }

  const handleSave = async () => {
    const name = saveName.trim()
    if (!name) return
    try {
      const updated = await invoke('save_profile', { name, entries })
      setProfiles(updated)
      flash(setStatus, isOverwrite ? `Updated "${name}"` : `Saved "${name}"`)
      setSaveMode(false)
      setSaveName('')
    } catch (e) { flash(setStatus, `Save failed: ${e}`, 'text-[#ff9090]') }
  }

  const handleDelete = async (profileName) => {
    try {
      const updated = await invoke('delete_profile', { name: profileName })
      setProfiles(updated)
      flash(setStatus, `Deleted "${profileName}"`, 'text-[#ffd060]')
    } catch (e) { flash(setStatus, `Failed: ${e}`, 'text-[#ff9090]') }
  }

  const handleRenameConfirm = async () => {
    const newName = renameValue.trim()
    if (!newName || newName === renamingName) { setRenamingName(null); return }
    try {
      const updated = await invoke('rename_profile', { oldName: renamingName, newName })
      setProfiles(updated)
      flash(setStatus, `Renamed to "${newName}"`)
    } catch (e) { flash(setStatus, `Rename failed: ${e}`, 'text-[#ff9090]') }
    setRenamingName(null)
  }

  return (
    <div className="mb-4 pb-4 border-b border-border/60">
      <div className="flex items-center gap-1.5 mb-2.5">
        <BookMarked size={12} className="text-muted/50" />
        <span className="text-muted/50 text-xs font-display font-semibold uppercase tracking-wider">Profiles</span>
      </div>
      <div className="flex flex-wrap gap-2 items-center min-h-[28px]">
        {profiles.map(p =>
          renamingName === p.name ? (
            <div key={p.name} className="flex items-center gap-1 px-2 py-1 bg-panel border border-accent/60 rounded-full">
              <input ref={renameInputRef} value={renameValue}
                onChange={e => setRenameValue(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') handleRenameConfirm(); if (e.key === 'Escape') setRenamingName(null) }}
                maxLength={40}
                className="bg-transparent font-display font-semibold text-xs text-text outline-none w-28" />
              <button onClick={handleRenameConfirm}
                className="w-4 h-4 flex items-center justify-center text-green hover:text-green/80 transition-colors">
                <Check size={11} />
              </button>
              <button onClick={() => setRenamingName(null)}
                className="w-4 h-4 flex items-center justify-center text-muted/50 hover:text-text transition-colors">
                <X size={11} />
              </button>
            </div>
          ) : (
            <ProfileChip key={p.name} profile={p}
              onLoad={() => handleLoad(p)}
              onStartRename={() => { setRenamingName(p.name); setRenameValue(p.name) }}
              onDelete={() => handleDelete(p.name)} />
          )
        )}
        {profiles.length === 0 && !saveMode && (
          <span className="text-muted/30 text-xs font-mono italic">No profiles saved yet.</span>
        )}
        {saveMode ? (
          <div className="flex items-center gap-1.5">
            <input ref={saveInputRef} value={saveName}
              onChange={e => setSaveName(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') handleSave(); if (e.key === 'Escape') { setSaveMode(false); setSaveName('') } }}
              placeholder="Profile name…" maxLength={40}
              className="field-input w-36 py-0.5 text-xs h-7" />
            <button onClick={handleSave} disabled={!saveName.trim()}
              title={isOverwrite ? 'Overwrite existing profile' : 'Save'}
              className={`w-6 h-6 flex items-center justify-center rounded transition-colors ${
                !saveName.trim() ? 'text-muted/20 cursor-not-allowed'
                : isOverwrite   ? 'text-amber hover:text-amber/80'
                :                 'text-accent hover:text-accent/80'}`}>
              <Check size={13} />
            </button>
            <button onClick={() => { setSaveMode(false); setSaveName('') }}
              className="w-6 h-6 flex items-center justify-center text-muted/40 hover:text-text rounded transition-colors">
              <X size={13} />
            </button>
            {isOverwrite && <span className="text-amber text-xs font-display">overwrites existing</span>}
          </div>
        ) : (
          <button onClick={() => setSaveMode(true)}
            className="flex items-center gap-1 px-2.5 py-1 bg-panel border border-dashed border-border hover:border-accent/50 hover:text-accent text-muted/40 rounded-full text-xs font-display font-semibold transition-colors"
            title="Save current load order as a named profile">
            <Plus size={10} />
            Save current
          </button>
        )}
      </div>
    </div>
  )
}

// ─── App ──────────────────────────────────────────────────────────────────────

export default function App() {
  const [filePath, setFilePath]         = useState(null)
  const [entries, setEntries]           = useState([])
  const [dirty, setDirty]               = useState(false)
  const [status, setStatus]             = useState(null)
  const [fatalError, setFatalError]     = useState(null)
  const [loading, setLoading]           = useState(true)
  const [confirmQuit, setConfirmQuit]   = useState(false)
  const [availableGrfs, setAvailableGrfs] = useState([])
  const [addSelected, setAddSelected]   = useState('')
  const [profiles, setProfiles]         = useState([])
  const [missingModal, setMissingModal] = useState(null)
  const [graymapBanner, setGraymapBanner] = useState(false)

  // Pointer-drag state (refs to avoid stale closures in event handlers)
  const dragState = useRef({ active: false, fromIndex: -1, toIndex: -1 })
  const [dragFrom, setDragFrom] = useState(-1)
  const [dragTo,   setDragTo]   = useState(-1)
  const rowRefs   = useRef([])

  // ── Boot ────────────────────────────────────────────────────────────────────

  useEffect(() => {
    invoke('auto_load_config')
      .then(([path, cfg]) => {
        setFilePath(path)
        setEntries(cfg.entries)
        setLoading(false)
        fitWindow(cfg.entries.length)
      })
      .catch(err => { setFatalError(String(err)); setLoading(false) })

    invoke('scan_grf_files').then(setAvailableGrfs).catch(() => {})
    invoke('get_profiles').then(setProfiles).catch(() => {})
  }, [])

  // Resize whenever the entry count changes
  useEffect(() => { if (!loading) fitWindow(entries.length) }, [entries.length, loading])

  useEffect(() => {
    const unlisten = appWindow.onCloseRequested(async (event) => {
      if (dirty) { event.preventDefault(); setConfirmQuit(true) }
    })
    return () => { unlisten.then(fn => fn()) }
  }, [dirty])

  // ── Data helpers ─────────────────────────────────────────────────────────────

  const setE = (newEntries) => { setEntries(newEntries); setDirty(true) }

  const handleSave = async () => {
    try {
      await invoke('save_config', { path: filePath, config: { entries } })
      setDirty(false)
      flash(setStatus, 'Saved')
    } catch (e) { flash(setStatus, `Save failed: ${e}`, 'text-[#ff9090]') }
  }

  const handleReset = async () => {
    const defaults = await invoke('get_defaults')
    setE(defaults.entries)
    flash(setStatus, 'Reset to defaults — save to apply', 'text-[#ffd060]')
  }

  const handleGraymap = async () => {
    // Check if graymap.grf exists on disk
    const grfNames = availableGrfs.map(g => g.name.toLowerCase())
    if (!grfNames.includes('graymap.grf')) {
      setGraymapBanner(true)
      return
    }
    const gm = await invoke('get_graymap')
    setE(gm.entries)
    flash(setStatus, 'Graymap mode set — save to apply', 'text-[#a8d8f8]')
  }

  const handleMove = (from, to) => {
    if (to < 0 || to >= entries.length) return
    const next = [...entries]
    const [item] = next.splice(from, 1)
    next.splice(to, 0, item)
    setE(next)
  }

  const handleRemove = (index) => { setE(entries.filter((_, i) => i !== index)) }

  const handleAdd = () => {
    if (!addSelected || entries.includes(addSelected)) return
    setE([...entries, addSelected])
    setAddSelected('')
  }

  // ── Pointer-based drag-and-drop ──────────────────────────────────────────────

  const getRowIndexAtY = useCallback((clientY) => {
    for (let i = 0; i < rowRefs.current.length; i++) {
      const el = rowRefs.current[i]
      if (!el) continue
      const rect = el.getBoundingClientRect()
      if (clientY >= rect.top && clientY <= rect.bottom) return i
      // Allow targeting the gap between rows
      if (i < rowRefs.current.length - 1) {
        const next = rowRefs.current[i + 1]
        if (next && clientY > rect.bottom && clientY < next.getBoundingClientRect().top) return i
      }
    }
    // Past the last row
    if (rowRefs.current.length > 0) {
      const last = rowRefs.current[rowRefs.current.length - 1]
      if (last && clientY > last.getBoundingClientRect().bottom) return rowRefs.current.length - 1
    }
    return -1
  }, [])

  const handlePointerDown = useCallback((e, index) => {
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
    dragState.current = { active: true, fromIndex: index, toIndex: index }
    setDragFrom(index)
    setDragTo(index)
  }, [])

  const handlePointerMove = useCallback((e) => {
    if (!dragState.current.active) return
    const hovering = getRowIndexAtY(e.clientY)
    if (hovering !== -1 && hovering !== dragState.current.toIndex) {
      dragState.current.toIndex = hovering
      setDragTo(hovering)
    }
  }, [getRowIndexAtY])

  const handlePointerUp = useCallback((e) => {
    if (!dragState.current.active) return
    const { fromIndex, toIndex } = dragState.current
    dragState.current = { active: false, fromIndex: -1, toIndex: -1 }
    setDragFrom(-1)
    setDragTo(-1)
    if (fromIndex !== toIndex && fromIndex !== -1 && toIndex !== -1) {
      setEntries(prev => {
        const next = [...prev]
        const [item] = next.splice(fromIndex, 1)
        next.splice(toIndex, 0, item)
        setDirty(true)
        return next
      })
    }
  }, [])

  // ── Derived ──────────────────────────────────────────────────────────────────

  const grfSizeMap = {}
  for (const g of availableGrfs) grfSizeMap[g.name] = g.size
  const unusedGrfs = availableGrfs.filter(g => !entries.includes(g.name))
  const doQuit = async () => { setDirty(false); await appWindow.close() }

  // ── Loading / fatal ──────────────────────────────────────────────────────────

  if (loading) return (
    <div className="flex items-center justify-center h-screen bg-base">
      <div className="text-muted font-mono text-sm">Loading…</div>
    </div>
  )

  if (fatalError) return (
    <div className="flex items-center justify-center h-screen bg-base">
      <div className="bg-surface border border-red/40 rounded-xl p-8 max-w-sm w-full mx-6 text-center">
        <div className="text-red font-display font-bold text-lg mb-2">DATA.INI Not Found</div>
        <div className="text-muted text-sm font-mono mb-4 whitespace-pre-wrap">{fatalError}</div>
        <button onClick={() => appWindow.close()}
          className="px-4 py-2 bg-panel border border-border rounded text-muted text-sm font-display font-semibold hover:text-text transition-colors">
          Close
        </button>
      </div>
    </div>
  )

  // ── Main UI ──────────────────────────────────────────────────────────────────

  return (
    <div className="relative flex flex-col h-screen bg-base text-text overflow-hidden"
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
    >
      {/* Unsaved changes modal */}
      {confirmQuit && (
        <div className="absolute inset-0 bg-base/80 backdrop-blur-sm flex items-center justify-center z-50">
          <div className="bg-surface border border-border rounded-xl p-6 max-w-xs w-full mx-4">
            <div className="font-display font-bold text-text mb-1">Unsaved changes</div>
            <div className="text-muted text-sm mb-5">You have unsaved changes. Quit anyway?</div>
            <div className="flex gap-2 justify-end">
              <button onClick={doQuit}
                className="px-4 py-1.5 bg-panel border border-red/40 rounded text-red text-sm font-display font-semibold hover:bg-red/10 transition-colors">
                Quit without saving
              </button>
              <button onClick={() => setConfirmQuit(false)}
                className="px-4 py-1.5 bg-panel border border-border rounded text-muted text-sm font-display font-semibold hover:text-text transition-colors">
                Go back
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Missing files modal */}
      {missingModal && (
        <MissingFilesModal data={missingModal}
          onLoadAvailable={(available) => {
            const { profile, missing } = missingModal
            setMissingModal(null)
            setE(available)
            flash(setStatus, `Loaded "${profile.name}" — ${missing.length} file${missing.length !== 1 ? 's' : ''} skipped`, 'text-[#ffd060]')
          }}
          onCancel={() => setMissingModal(null)} />
      )}

      {/* Header / titlebar */}
      <header className="flex items-center gap-3 px-5 py-3 border-b border-[#0e1a38] bg-titlebar flex-shrink-0">
        <div className="flex-1 min-w-0">
          {filePath && (
            <div className="flex items-center gap-2">
              <span className="text-titlebar-text/70 text-xs font-mono truncate" title={filePath}>
                {(() => {
                  const parts = filePath.replace(/\//g, '\\').split('\\')
                  return parts.length >= 2 ? parts.slice(-2).join('\\') : filePath
                })()}
              </span>
              {dirty && <span className="text-yellow-300 text-xs font-mono flex-shrink-0">● unsaved</span>}
            </div>
          )}
        </div>
        {status && <span className={`text-xs font-mono ${status.color}`}>{status.msg}</span>}
        <div className="flex gap-2 flex-shrink-0">
          <button onClick={handleReset}
            className="px-3 py-1.5 bg-[#2a3e6c] border border-[#4a6090] rounded text-titlebar-text/80 text-sm font-display font-semibold hover:border-yellow-300 hover:text-yellow-300 transition-colors"
            title="Reset to default load order">
            <RotateCcw size={13} className="inline mr-1.5 -mt-0.5" />
            Defaults
          </button>
          <button onClick={handleGraymap}
            className="px-3 py-1.5 bg-[#2a3e6c] border border-[#4a6090] rounded text-titlebar-text/80 text-sm font-display font-semibold hover:border-titlebar-text hover:text-titlebar-text transition-colors"
            title="Set graymap mode">
            <Map size={13} className="inline mr-1.5 -mt-0.5" />
            Graymap
          </button>
          <button onClick={handleSave} disabled={!dirty}
            className={`px-3 py-1.5 rounded text-sm font-display font-semibold border transition-colors ${
              dirty
                ? 'bg-[#a8c8e8] border-[#4a6898] text-[#141e38] hover:bg-[#b8d4f0]'
                : 'bg-[#2a3e6c] border-[#3a5080] text-titlebar-text/30 cursor-not-allowed'}`}>
            Save
          </button>
        </div>
      </header>

      {/* Graymap missing banner */}
      {graymapBanner && <GraymapMissingBanner onDismiss={() => setGraymapBanner(false)} />}

      {/* Content */}
      <main className="flex-1 overflow-y-auto px-5 pt-4 pb-5">

        <ProfilesPanel profiles={profiles} setProfiles={setProfiles}
          entries={entries} availableGrfs={availableGrfs}
          setE={setE} setStatus={setStatus} setMissingModal={setMissingModal} />

        <p className="text-muted/60 text-xs font-display mb-3">
          GRF files load top-to-bottom. Higher in the list = higher priority. Drag the grip or use arrows to reorder.
        </p>

        {/* GRF list */}
        <div className="space-y-1.5 mb-5">
          {entries.length === 0 && (
            <div className="text-muted/30 text-sm font-mono text-center py-8 border border-dashed border-border/40 rounded-lg">
              No entries. Add a GRF file below.
            </div>
          )}
          {entries.map((entry, i) => (
            <div key={entry} ref={el => rowRefs.current[i] = el}>
              <GrfRow
                entry={entry} index={i} total={entries.length}
                onMove={handleMove} onRemove={handleRemove}
                fileSize={grfSizeMap[entry]}
                isDragging={dragFrom === i}
                isDragTarget={dragTo === i && dragFrom !== -1 && dragFrom !== i}
                onPointerDown={e => handlePointerDown(e, i)}
              />
            </div>
          ))}
        </div>

        {/* Add GRF */}
        <div className="border-t border-border/60 pt-4">
          <div className="text-muted/50 text-xs font-display font-semibold uppercase tracking-wider mb-2">Add GRF</div>
          <div className="flex gap-2">
            <select value={addSelected} onChange={e => setAddSelected(e.target.value)}
              className="field-input flex-1">
              <option value="">
                {unusedGrfs.length === 0 ? '— No unused GRF files found —' : '— Select a GRF file…'}
              </option>
              {unusedGrfs.map(g => (
                <option key={g.name} value={g.name}>{g.name} ({g.size})</option>
              ))}
            </select>
            <button onClick={handleAdd} disabled={!addSelected}
              className={`flex-shrink-0 px-4 py-1.5 rounded border font-display font-semibold text-sm transition-colors flex items-center gap-1.5 ${
                addSelected
                  ? 'bg-accent/10 border-accent text-accent hover:bg-accent/20'
                  : 'bg-panel border-border text-muted/30 cursor-not-allowed'}`}>
              <Plus size={14} />
              Add
            </button>
          </div>
          {unusedGrfs.length === 0 && availableGrfs.length === 0 && (
            <p className="text-muted/30 text-xs font-mono mt-2">No .grf files found in the game folder.</p>
          )}
        </div>
      </main>
    </div>
  )
}
