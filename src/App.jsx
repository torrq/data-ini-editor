import { useState, useEffect, useRef, useCallback } from 'react'
import { invoke } from '@tauri-apps/api/tauri'
import { appWindow, LogicalSize } from '@tauri-apps/api/window'
import { open } from '@tauri-apps/api/shell'
import { GripVertical, X, Plus, RotateCcw, Map, Pencil, Trash2, Check, AlertTriangle } from 'lucide-react'

// ─── Mode config ──────────────────────────────────────────────────────────────

const MODES = {
  MR: {
    label:      'MR',
    file:       'DATA.INI',
    locked:     ['datamr2.grf', 'datamr.grf', 'palettes.grf', 'data.grf'],
    ignored:    ['gepard.grf'],
    graymapUrl: 'https://osro.mr/graymap.grf',
    layout:     { rowH: 52, chromeH: 330, minH: 600, maxH: 950, bannerH: 140 },
  },
  HR: {
    label:      'HR',
    file:       'OSRO.INI',
    locked:     ['osro2.grf', 'osro.grf', 'data.grf', 'race.grf'],
    ignored:    ['gepard.grf'],
    graymapUrl: 'https://osro.gg/graymap.grf',
    layout:     { rowH: 52, chromeH: 330, minH: 600, maxH: 950, bannerH: 140 },
  },
}

// ─── Flash helper ─────────────────────────────────────────────────────────────

function flash(setStatus, msg, color = 'text-accent') {
  setStatus({ msg, color })
  setTimeout(() => setStatus(null), 2500)
}

// ─── Window resize ────────────────────────────────────────────────────────────

async function fitWindow(layout, userCount, lockedCount, hasBanner = false) {
  const { rowH, chromeH, minH, maxH, bannerH } = layout
  const h = Math.min(maxH, Math.max(minH, chromeH + (userCount + lockedCount) * rowH + (hasBanner ? bannerH : 0)))
  try { await appWindow.setSize(new LogicalSize(750, h)) } catch (_) {}
}

// ─── GrfRow (editable) ───────────────────────────────────────────────────────

function GrfRow({ entry, index, total, onMove, onRemove, fileSize, onPointerDown, isDragging, isDragTarget }) {
  const priority =
    index === 0         ? 'Highest priority' :
    index === total - 1 ? 'Lowest priority'  :
                          `Priority ${index + 1}`

  return (
    <div
      className={`flex items-center gap-3 px-3 py-2.5 rounded-lg border transition-all group ${
        isDragging   ? 'opacity-40' :
        isDragTarget ? 'ring-2 ring-accent ring-offset-1 ring-offset-base' : ''
      }`}
      style={{
        background:   isDragTarget ? 'var(--c-highlight)' : `rgb(var(--c-grf-row-bg))`,
        borderColor:  isDragTarget ? 'rgb(var(--c-accent))' : `rgb(var(--c-grf-row-border))`,
      }}
    >
      <div onPointerDown={onPointerDown}
        className="opacity-40 group-hover:opacity-100 cursor-grab active:cursor-grabbing flex-shrink-0 touch-none select-none transition-opacity"
        style={{color: 'rgb(var(--c-grf-text))'}}
        title="Drag to reorder">
        <GripVertical size={16} />
      </div>

      <span className="font-mono font-bold text-base w-6 flex-shrink-0 text-right select-none"
        style={{color: 'rgb(var(--c-grf-right))'}}>
        {index}
      </span>

      <span className="flex-1 font-mono text-sm select-none"
        style={{color: 'rgb(var(--c-grf-text))'}}>
        {entry}
      </span>

      {fileSize && (
        <span className="text-xs font-mono flex-shrink-0 tabular-nums"
          style={{color: 'rgb(var(--c-grf-right))'}}>
          {fileSize}
        </span>
      )}

      <span className="text-xs font-display hidden group-hover:block flex-shrink-0"
        style={{color: 'rgb(var(--c-grf-right))'}}>
        {priority}
      </span>

      <div className="flex gap-0.5 flex-shrink-0">
        <button onClick={() => onMove(index, index - 1)} disabled={index === 0}
          className="w-6 h-6 flex items-center justify-center disabled:opacity-20 disabled:cursor-not-allowed transition-colors text-xs"
          style={{color: 'rgb(var(--c-grf-right))'}}
          title="Move up">▲</button>
        <button onClick={() => onMove(index, index + 1)} disabled={index === total - 1}
          className="w-6 h-6 flex items-center justify-center disabled:opacity-20 disabled:cursor-not-allowed transition-colors text-xs"
          style={{color: 'rgb(var(--c-grf-right))'}}
          title="Move down">▼</button>
      </div>

      <button onClick={() => onRemove(index)}
        className="w-6 h-6 flex items-center justify-center hover:text-red transition-colors flex-shrink-0"
        style={{color: 'rgb(var(--c-grf-right))'}}
        title="Remove">
        <X size={14} />
      </button>
    </div>
  )
}

// ─── LockedRow ────────────────────────────────────────────────────────────────

function LockedRow({ entry, index, fileSize }) {
  return (
    <div className="flex items-center gap-3 px-3 py-2.5 rounded-lg">
      <span className="flex-shrink-0 text-sm opacity-60" style={{color: 'rgb(var(--c-grf-right))'}}>🔒</span>

      <span className="font-mono font-bold text-base w-6 flex-shrink-0 text-right select-none opacity-50"
        style={{color: 'rgb(var(--c-grf-right))'}}>
        {index}
      </span>

      <span className="flex-1 font-mono text-sm select-none italic opacity-50"
        style={{color: 'rgb(var(--c-grf-text))'}}>
        {entry}
      </span>

      {fileSize && (
        <span className="text-xs font-mono flex-shrink-0 tabular-nums opacity-50"
          style={{color: 'rgb(var(--c-grf-right))'}}>
          {fileSize}
        </span>
      )}

      <span className="text-xs font-display flex-shrink-0 select-none opacity-50"
        style={{color: 'rgb(var(--c-grf-right))'}}>
        locked
      </span>
    </div>
  )
}

// ─── Profile chip ─────────────────────────────────────────────────────────────

function ProfileChip({ profile, onLoad, onStartRename, onDelete }) {
  const [confirming, setConfirming] = useState(false)

  if (confirming) {
    return (
      <div className="flex items-center gap-1.5 px-3 py-2 rounded-full border border-red-40"
        style={{background: 'rgb(var(--c-profile-bg))'}}>
        <span className="text-xs font-display text-muted">Delete?</span>
        <button onClick={() => { onDelete(); setConfirming(false) }}
          className="text-red text-xs font-bold font-display hover:text-red-80 transition-colors">Yes</button>
        <span className="text-muted-40 text-xs">/</span>
        <button onClick={() => setConfirming(false)}
          className="text-muted text-xs font-semibold font-display hover:text-text transition-colors">No</button>
      </div>
    )
  }

  return (
    <button onClick={onLoad}
      className="group flex items-center gap-1 px-3 py-2 rounded-full border transition-colors"
      style={{background: 'rgb(var(--c-profile-bg))', borderColor: 'rgb(var(--c-profile-border))'}}
      title={`Load "${profile.name}"`}>
      <span className="font-display font-semibold text-sm text-muted group-hover:text-text transition-colors">
        {profile.name}
      </span>
      <span role="button" onClick={e => { e.stopPropagation(); onStartRename() }}
        className="opacity-0 group-hover:opacity-100 w-4 h-4 flex items-center justify-center text-muted-60 hover:text-text transition-all rounded"
        title="Rename"><Pencil size={10} /></span>
      <span role="button" onClick={e => { e.stopPropagation(); setConfirming(true) }}
        className="opacity-0 group-hover:opacity-100 w-4 h-4 flex items-center justify-center text-muted-60 hover:text-red transition-all rounded"
        title="Delete"><Trash2 size={10} /></span>
    </button>
  )
}

// ─── Missing files modal ──────────────────────────────────────────────────────

function MissingFilesModal({ data, onLoadAvailable, onCancel }) {
  const { profile, missing, available } = data
  return (
    <div className="absolute inset-0 bg-base-80 backdrop-blur-sm flex items-center justify-center z-50">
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
                className={`flex items-center gap-2 px-2 py-1 rounded text-sm font-mono ${found ? 'text-text' : 'text-muted-40'}`}>
                <span className={`text-xs flex-shrink-0 ${found ? 'text-green' : 'text-red-50'}`}>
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
              className="px-4 py-1.5 bg-accent-10 border border-accent rounded text-accent text-sm font-display font-semibold hover:bg-accent-20 transition-colors">
              Load {available.length} available
            </button>
          ) : (
            <button disabled
              className="px-4 py-1.5 bg-panel border border-border rounded text-muted-30 text-sm font-display font-semibold cursor-not-allowed">
              Nothing to load
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

// ─── Graymap download banner ──────────────────────────────────────────────────

function GraymapMissingBanner({ url, onDismiss }) {
  return (
    <div className="mx-5 mt-3 flex items-start gap-3 px-4 py-3 bg-surface border border-amber-50 rounded-lg">
      <span className="text-base flex-shrink-0 mt-0.5" style={{color: 'rgb(var(--c-graymap-emoji))'}}>⬇</span>
      <div className="flex-1 min-w-0">
        <div className="text-base font-display font-semibold mb-0.5" style={{color: 'rgb(var(--c-graymap-title))'}}>
          graymap.grf not found
        </div>
        <div className="text-sm font-mono break-all" style={{color: 'rgb(var(--c-graymap-body))'}}>
          {url ? (
            <>Download it from{' '}
              <a onClick={() => open(url)}
                className="font-semibold select-all underline cursor-pointer transition-colors"
                style={{color: 'rgb(var(--c-accent))'}}>
                {url}
              </a>
              {' '}and place it in your game folder.
            </>
          ) : (
            'Place graymap.grf in your game folder, then try again.'
          )}
        </div>
      </div>
      <button onClick={onDismiss}
        className="flex-shrink-0 w-5 h-5 flex items-center justify-center text-muted-50 hover:text-text transition-colors">
        <X size={13} />
      </button>
    </div>
  )
}

// ─── Profiles panel ───────────────────────────────────────────────────────────

function ProfilesPanel({ mode, profiles, setProfiles, userEntries, availableGrfs, setUserEntries, setStatus, setMissingModal }) {
  const [saveMode,     setSaveMode]     = useState(false)
  const [saveName,     setSaveName]     = useState('')
  const [renamingName, setRenamingName] = useState(null)
  const [renameValue,  setRenameValue]  = useState('')
  const saveInputRef   = useRef(null)
  const renameInputRef = useRef(null)

  useEffect(() => { if (saveMode && saveInputRef.current) saveInputRef.current.focus() }, [saveMode])
  useEffect(() => {
    if (renamingName && renameInputRef.current) {
      renameInputRef.current.focus(); renameInputRef.current.select()
    }
  }, [renamingName])

  useEffect(() => { setSaveMode(false); setSaveName(''); setRenamingName(null) }, [mode])

  const isOverwrite = saveName.trim() !== '' && profiles.some(p => p.name === saveName.trim())

  const handleLoad = (profile) => {
    const availableNames = new Set(availableGrfs.map(g => g.name))
    const missing  = profile.entries.filter(e => !availableNames.has(e))
    const available = profile.entries.filter(e => availableNames.has(e))
    if (missing.length > 0) {
      setMissingModal({ profile, missing, available })
    } else {
      setUserEntries(profile.entries)
      flash(setStatus, `Loaded "${profile.name}"`)
    }
  }

  const handleSave = async () => {
    const name = saveName.trim()
    if (!name) return
    try {
      const updated = await invoke('save_profile', { mode, name, entries: userEntries })
      setProfiles(updated)
      flash(setStatus, isOverwrite ? `Updated "${name}"` : `Saved "${name}"`)
      setSaveMode(false); setSaveName('')
    } catch (e) { flash(setStatus, `Save failed: ${e}`, 'text-red') }
  }

  const handleDelete = async (profileName) => {
    try {
      const updated = await invoke('delete_profile', { mode, name: profileName })
      setProfiles(updated)
      flash(setStatus, `Deleted "${profileName}"`, 'text-amber')
    } catch (e) { flash(setStatus, `Failed: ${e}`, 'text-red') }
  }

  const handleRenameConfirm = async () => {
    const newName = renameValue.trim()
    if (!newName || newName === renamingName) { setRenamingName(null); return }
    try {
      const updated = await invoke('rename_profile', { mode, oldName: renamingName, newName })
      setProfiles(updated)
      flash(setStatus, `Renamed to "${newName}"`)
    } catch (e) { flash(setStatus, `Rename failed: ${e}`, 'text-red') }
    setRenamingName(null)
  }

  return (
    <div className="mb-4 pb-4 border-b border-border-60">
      {/* Header */}
      <div className="flex items-center gap-1.5 mb-3">
        <span className="text-sm">📑</span>
        <span className="text-sm font-display font-semibold uppercase tracking-wider text-muted-60">Profiles</span>
      </div>

      <div className="flex flex-wrap gap-2 items-center min-h-[36px]">
        {profiles.map(p =>
          renamingName === p.name ? (
            <div key={p.name} className="flex items-center gap-1 px-3 py-2 border border-accent-60 rounded-full"
              style={{background: 'rgb(var(--c-profile-bg))'}}>
              <input ref={renameInputRef} value={renameValue}
                onChange={e => setRenameValue(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') handleRenameConfirm(); if (e.key === 'Escape') setRenamingName(null) }}
                maxLength={40} className="bg-transparent font-display font-semibold text-sm text-text outline-none w-28" />
              <button onClick={handleRenameConfirm}
                className="w-4 h-4 flex items-center justify-center text-green hover:text-green-80 transition-colors">
                <Check size={11} />
              </button>
              <button onClick={() => setRenamingName(null)}
                className="w-4 h-4 flex items-center justify-center text-muted-50 hover:text-text transition-colors">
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
          <span className="text-muted-40 text-sm font-mono italic">No profiles saved yet.</span>
        )}

        {saveMode ? (
          <div className="flex items-center gap-1.5">
            <input ref={saveInputRef} value={saveName}
              onChange={e => setSaveName(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') handleSave(); if (e.key === 'Escape') { setSaveMode(false); setSaveName('') } }}
              placeholder="Profile name…" maxLength={40} className="field-input w-36 py-0.5 text-sm h-8" />
            <button onClick={handleSave} disabled={!saveName.trim()}
              title={isOverwrite ? 'Overwrite existing profile' : 'Save'}
              className={`w-6 h-6 flex items-center justify-center rounded transition-colors ${
                !saveName.trim() ? 'text-muted-20 cursor-not-allowed' :
                isOverwrite      ? 'text-amber hover:text-amber-80' :
                                   'text-accent hover:text-accent-80'}`}>
              <Check size={13} />
            </button>
            <button onClick={() => { setSaveMode(false); setSaveName('') }}
              className="w-6 h-6 flex items-center justify-center text-muted-40 hover:text-text rounded transition-colors">
              <X size={13} />
            </button>
            {isOverwrite && <span className="text-amber text-sm font-display">overwrites existing</span>}
          </div>
        ) : (
          <button onClick={() => setSaveMode(true)}
            className="flex items-center gap-1 px-3 py-2 border border-dashed border-border hover:border-accent-50 hover:text-accent text-muted-50 rounded-full text-sm font-display font-semibold transition-colors"
            title="Save current load order as a named profile">
            <Plus size={11} />Save current
          </button>
        )}
      </div>
    </div>
  )
}

// ─── App ──────────────────────────────────────────────────────────────────────

export default function App() {
  const [mode, setMode]                   = useState('MR')
  const [filePath, setFilePath]           = useState(null)
  const [userEntries, setUserEntries_]    = useState([])
  const [dirty, setDirty]                 = useState(false)
  const [status, setStatus]               = useState(null)
  const [fileError, setFileError]         = useState(null)
  const [loading, setLoading]             = useState(true)
  const [confirmQuit, setConfirmQuit]     = useState(false)
  const [availableGrfs, setAvailableGrfs] = useState([])
  const [addSelected, setAddSelected]     = useState('')
  const [profiles, setProfiles]           = useState([])
  const [missingModal, setMissingModal]   = useState(null)
  const [graymapBanner, setGraymapBanner] = useState(false)

  const dragState = useRef({ active: false, fromIndex: -1, toIndex: -1 })
  const [dragFrom, setDragFrom] = useState(-1)
  const [dragTo,   setDragTo]   = useState(-1)
  const rowRefs = useRef([])

  const modeConfig = MODES[mode]

  const setUserEntries = useCallback((v) => {
    setUserEntries_(v)
    setDirty(true)
  }, [])

  const loadMode = useCallback(async (m) => {
    const cfg = MODES[m]
    try {
      const [path, config] = await invoke('auto_load_config', { filename: cfg.file })
      const lockedSet = new Set(cfg.locked)
      const user = config.entries.filter(e => !lockedSet.has(e))
      setFilePath(path)
      setUserEntries_(user)
      setDirty(false)
      setFileError(null)
      fitWindow(cfg.layout, user.length, cfg.locked.length)
    } catch (err) {
      setFilePath(null)
      setUserEntries_([])
      setDirty(false)
      setFileError(String(err))
      fitWindow(cfg.layout, 0, cfg.locked.length)
    }
    const profs = await invoke('get_profiles', { mode: m }).catch(() => [])
    setProfiles(profs)
  }, [])

  useEffect(() => {
    invoke('scan_grf_files').then(setAvailableGrfs).catch(() => {})
    invoke('get_build_mode')
      .then(m => { setMode(m); return loadMode(m) })
      .then(() => setLoading(false))
  }, [])

  useEffect(() => {
    if (!loading) fitWindow(modeConfig.layout, userEntries.length, modeConfig.locked.length, graymapBanner)
  }, [userEntries.length, modeConfig.locked.length, loading, graymapBanner])

  useEffect(() => {
    const unlisten = appWindow.onCloseRequested(async (event) => {
      if (dirty) { event.preventDefault(); setConfirmQuit(true) }
    })
    return () => { unlisten.then(fn => fn()) }
  }, [dirty])

  const fullEntries = [...userEntries, ...modeConfig.locked]

  const handleSave = async () => {
    if (!filePath) return
    try {
      await invoke('save_config', { path: filePath, config: { entries: fullEntries } })
      setDirty(false)
      flash(setStatus, 'Saved')
    } catch (e) { flash(setStatus, `Save failed: ${e}`, 'text-red') }
  }

  const handleReset = () => {
    setUserEntries([])
    flash(setStatus, 'Reset to defaults — save to apply', 'text-amber')
  }

  const handleGraymap = () => {
    const grfNames = availableGrfs.map(g => g.name.toLowerCase())
    if (!grfNames.includes('graymap.grf')) {
      setGraymapBanner(true)
      fitWindow(modeConfig.layout, userEntries.length, modeConfig.locked.length, true)
      return
    }
    if (!userEntries.includes('graymap.grf')) {
      setUserEntries(['graymap.grf', ...userEntries.filter(e => e !== 'graymap.grf')])
    }
    flash(setStatus, 'Graymap mode set — save to apply')
  }

  const handleMove = (from, to) => {
    if (to < 0 || to >= userEntries.length) return
    const next = [...userEntries]
    const [item] = next.splice(from, 1)
    next.splice(to, 0, item)
    setUserEntries(next)
  }

  const handleRemove = (index) => { setUserEntries(userEntries.filter((_, i) => i !== index)) }

  const handleAdd = () => {
    if (!addSelected || userEntries.includes(addSelected) || modeConfig.locked.includes(addSelected)) return
    if (userEntries.length + modeConfig.locked.length >= 10) return
    setUserEntries([addSelected, ...userEntries])
    setAddSelected('')
  }

  const getRowIndexAtY = useCallback((clientY) => {
    for (let i = 0; i < rowRefs.current.length; i++) {
      const el = rowRefs.current[i]
      if (!el) continue
      const rect = el.getBoundingClientRect()
      if (clientY >= rect.top && clientY <= rect.bottom) return i
      if (i < rowRefs.current.length - 1) {
        const nextEl = rowRefs.current[i + 1]
        if (nextEl && clientY > rect.bottom && clientY < nextEl.getBoundingClientRect().top) return i
      }
    }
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
    setDragFrom(index); setDragTo(index)
  }, [])

  const handlePointerMove = useCallback((e) => {
    if (!dragState.current.active) return
    const hovering = getRowIndexAtY(e.clientY)
    if (hovering !== -1 && hovering !== dragState.current.toIndex) {
      dragState.current.toIndex = hovering
      setDragTo(hovering)
    }
  }, [getRowIndexAtY])

  const handlePointerUp = useCallback(() => {
    if (!dragState.current.active) return
    const { fromIndex, toIndex } = dragState.current
    dragState.current = { active: false, fromIndex: -1, toIndex: -1 }
    setDragFrom(-1); setDragTo(-1)
    if (fromIndex !== toIndex && fromIndex !== -1 && toIndex !== -1) {
      setUserEntries_(prev => {
        const next = [...prev]
        const [item] = next.splice(fromIndex, 1)
        next.splice(toIndex, 0, item)
        setDirty(true)
        return next
      })
    }
  }, [])

  const grfSizeMap = {}
  for (const g of availableGrfs) grfSizeMap[g.name] = g.size
  const lockedSet  = new Set(modeConfig.locked)
  const ignoredSet = new Set(modeConfig.ignored)
  const unusedGrfs = availableGrfs.filter(g =>
    !userEntries.includes(g.name) &&
    !lockedSet.has(g.name) &&
    !ignoredSet.has(g.name)
  )
  const atLimit = userEntries.length + modeConfig.locked.length >= 10
  const doQuit = async () => { setDirty(false); await appWindow.close() }

  if (loading) return (
    <div className="flex items-center justify-center h-screen bg-base">
      <div className="text-muted font-mono text-sm">Loading…</div>
    </div>
  )

  return (
    <div className="relative flex flex-col h-screen bg-base text-text overflow-hidden"
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
    >
      {/* Quit modal */}
      {confirmQuit && (
        <div className="absolute inset-0 bg-base-80 backdrop-blur-sm flex items-center justify-center z-50">
          <div className="bg-surface border border-border rounded-xl p-6 max-w-xs w-full mx-4">
            <div className="font-display font-bold text-text mb-1">Unsaved changes</div>
            <div className="text-muted text-sm mb-5">You have unsaved changes. Quit anyway?</div>
            <div className="flex gap-2 justify-end">
              <button onClick={doQuit}
                className="px-4 py-1.5 bg-panel border border-red-40 rounded text-red text-sm font-display font-semibold hover:bg-red-10 transition-colors">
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
            setUserEntries(available)
            flash(setStatus, `Loaded "${profile.name}" — ${missing.length} file${missing.length !== 1 ? 's' : ''} skipped`, 'text-amber')
          }}
          onCancel={() => setMissingModal(null)} />
      )}

      {/* Titlebar */}
      <header className="flex items-center gap-3 px-5 py-3 border-b bg-titlebar flex-shrink-0"
        style={{borderColor: 'rgb(var(--tb-border-bottom))'}}>
        <div className="flex-1 min-w-0">
          {filePath ? (
            <div className="flex items-center gap-2">
              <span className="text-titlebar-70 text-xs font-mono truncate" title={filePath}>
                {(() => {
                  const parts = filePath.replace(/\//g, '\\').split('\\')
                  return parts.length >= 2 ? parts.slice(-2).join('\\') : filePath
                })()}
              </span>
              {dirty && <span className="text-amber text-xs font-mono flex-shrink-0">● unsaved</span>}
            </div>
          ) : (
            <span className="text-titlebar-30 text-xs font-mono">{modeConfig.file} not found</span>
          )}
        </div>

        {status && <span className={`text-xs font-mono flex-shrink-0 ${status.color}`}>{status.msg}</span>}

        <div className="flex gap-2 flex-shrink-0">
          <button onClick={handleReset}
            className="px-3 py-1.5 rounded text-sm font-display font-semibold transition-colors"
            style={{
              background: 'rgb(var(--tb-btn-bg))',
              border:     '1px solid rgb(var(--tb-btn-border))',
              color:      'rgb(var(--tb-btn-text))',
            }}
            title="Reset to default load order">
            <RotateCcw size={13} className="inline mr-1.5 -mt-0.5" />
            Defaults
          </button>
          <button onClick={handleGraymap}
            className="px-3 py-1.5 rounded text-sm font-display font-semibold transition-colors"
            style={{
              background: 'rgb(var(--tb-btn-bg))',
              border:     '1px solid rgb(var(--tb-btn-border))',
              color:      'rgb(var(--tb-btn-text))',
            }}
            title="Add graymap.grf at the top">
            <Map size={13} className="inline mr-1.5 -mt-0.5" />
            Graymap
          </button>
          <button onClick={handleSave} disabled={!dirty || !filePath}
            className="px-3 py-1.5 rounded text-sm font-display font-semibold transition-colors"
            style={dirty && filePath ? {
              background: 'rgb(var(--tb-save-bg))',
              border:     '1px solid rgb(var(--tb-save-border))',
              color:      'rgb(var(--tb-save-text))',
            } : {
              background: 'rgb(var(--tb-btn-bg))',
              border:     '1px solid rgb(var(--tb-btn-border))',
              color:      'rgb(var(--c-titlebar-text))',
              opacity:    0.3,
              cursor:     'not-allowed',
            }}>
            Save
          </button>
        </div>
      </header>

      {/* Graymap banner */}
      {graymapBanner && (
        <GraymapMissingBanner url={modeConfig.graymapUrl} onDismiss={() => setGraymapBanner(false)} />
      )}

      {/* Content */}
      <main className="flex-1 overflow-y-auto px-5 pt-4 pb-5">
        {fileError ? (
          <div className="mb-4 flex items-start gap-3 px-4 py-3 bg-surface border border-red-40 rounded-lg">
            <AlertTriangle size={15} className="text-red flex-shrink-0 mt-0.5" />
            <div>
              <div className="text-sm font-display font-semibold text-red mb-0.5">{modeConfig.file} not found</div>
              <div className="text-xs text-muted font-mono whitespace-pre-wrap">{fileError}</div>
            </div>
          </div>
        ) : (
          <>
            <ProfilesPanel mode={mode} profiles={profiles} setProfiles={setProfiles}
              userEntries={userEntries} availableGrfs={availableGrfs}
              setUserEntries={setUserEntries} setStatus={setStatus} setMissingModal={setMissingModal} />

            {/* Hint */}
            <p className="text-sm font-display mb-3" style={{color: 'rgb(var(--c-hint))'}}>
              GRF files load top-to-bottom. Higher = higher priority. Drag the grip or use arrows to reorder.
            </p>

            {/* Editable rows */}
            <div className="space-y-1.5 mb-2">
              {userEntries.length === 0 && (
                <div className="text-muted-30 text-sm font-mono text-center py-6 border border-dashed border-border-40 rounded-lg">
                  No optional entries. The locked files below are always included.
                </div>
              )}
              {userEntries.map((entry, i) => (
                <div key={entry} ref={el => rowRefs.current[i] = el}>
                  <GrfRow
                    entry={entry} index={i} total={userEntries.length}
                    onMove={handleMove} onRemove={handleRemove}
                    fileSize={grfSizeMap[entry]}
                    isDragging={dragFrom === i}
                    isDragTarget={dragTo === i && dragFrom !== -1 && dragFrom !== i}
                    onPointerDown={e => handlePointerDown(e, i)}
                  />
                </div>
              ))}
            </div>

            {/* Locked rows */}
            <div className="space-y-0.5 mb-5">
              {modeConfig.locked.map((entry, i) => (
                <LockedRow key={entry} entry={entry}
                  index={userEntries.length + i}
                  fileSize={grfSizeMap[entry]} />
              ))}
            </div>

            {/* Add GRF */}
            <div className="border-t border-border-60 pt-4">
              <div className="text-sm font-display font-semibold uppercase tracking-wider mb-2 text-muted-60">
                Add GRF
              </div>
              <div className="flex gap-2">
                <select value={addSelected} onChange={e => setAddSelected(e.target.value)}
                  className="flex-1 rounded px-3 py-1.5 font-mono text-sm focus:outline-none transition-colors"
                  style={{
                    background:  'rgb(var(--c-grf-row-bg))',
                    border:      '1px solid rgb(var(--c-grf-row-border))',
                    color:       'rgb(var(--c-grf-text))',
                  }}>
                  <option value="">
                    {unusedGrfs.length === 0 ? '— No unused GRF files found —' : '— Select a GRF file…'}
                  </option>
                  {unusedGrfs.map(g => (
                    <option key={g.name} value={g.name}>{g.name} ({g.size})</option>
                  ))}
                </select>
                <button onClick={handleAdd} disabled={!addSelected || atLimit}
                  className={`flex-shrink-0 px-4 py-1.5 rounded border font-display font-semibold text-sm transition-colors flex items-center gap-1.5 ${
                    addSelected && !atLimit
                      ? 'bg-accent-10 border-accent text-accent hover:bg-accent-20'
                      : 'bg-panel border-border text-muted-30 cursor-not-allowed'}`}>
                  <Plus size={14} />{atLimit ? 'Limit reached' : 'Add'}
                </button>
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  )
}
