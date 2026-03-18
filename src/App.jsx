import { useState, useEffect, useRef } from 'react'
import { invoke } from '@tauri-apps/api/tauri'
import { appWindow } from '@tauri-apps/api/window'
import { GripVertical, X, Plus, RotateCcw, Map } from 'lucide-react'

function flash(setStatus, msg, color = 'text-accent') {
  setStatus({ msg, color })
  setTimeout(() => setStatus(null), 2500)
}

function GrfRow({ entry, index, total, onMove, onRemove, dragHandleProps }) {
  const priority = index === 0 ? 'Highest priority' : index === total - 1 ? 'Lowest priority' : `Priority ${index + 1}`
  return (
    <div className="flex items-center gap-3 px-4 py-3 bg-panel border border-border rounded-lg group">
      {/* Drag handle */}
      <div
        {...dragHandleProps}
        className="text-subtle hover:text-muted cursor-grab active:cursor-grabbing flex-shrink-0"
      >
        <GripVertical size={16} />
      </div>

      {/* Index badge */}
      <span className="text-subtle font-mono text-xs w-4 flex-shrink-0 text-right">{index}</span>

      {/* Filename */}
      <span className="flex-1 font-mono text-sm text-text">{entry}</span>

      {/* Priority hint */}
      <span className="text-subtle text-xs font-display hidden group-hover:block">{priority}</span>

      {/* Move buttons */}
      <div className="flex gap-1 flex-shrink-0">
        <button
          onClick={() => onMove(index, index - 1)}
          disabled={index === 0}
          className="w-6 h-6 flex items-center justify-center text-subtle hover:text-text disabled:opacity-20 disabled:cursor-not-allowed transition-colors text-xs"
          title="Move up"
        >▲</button>
        <button
          onClick={() => onMove(index, index + 1)}
          disabled={index === total - 1}
          className="w-6 h-6 flex items-center justify-center text-subtle hover:text-text disabled:opacity-20 disabled:cursor-not-allowed transition-colors text-xs"
          title="Move down"
        >▼</button>
      </div>

      {/* Remove */}
      <button
        onClick={() => onRemove(index)}
        className="w-6 h-6 flex items-center justify-center text-subtle hover:text-red transition-colors flex-shrink-0"
        title="Remove"
      >
        <X size={14} />
      </button>
    </div>
  )
}

export default function App() {
  const [filePath, setFilePath] = useState(null)
  const [entries, setEntries] = useState([])
  const [dirty, setDirty] = useState(false)
  const [status, setStatus] = useState(null)
  const [fatalError, setFatalError] = useState(null)
  const [loading, setLoading] = useState(true)
  const [confirmQuit, setConfirmQuit] = useState(false)
  const [availableGrfs, setAvailableGrfs] = useState([])
  const [addSelected, setAddSelected] = useState('')
  const [dragIndex, setDragIndex] = useState(null)
  const [dragOver, setDragOver] = useState(null)

  useEffect(() => {
    invoke('auto_load_config')
      .then(([path, cfg]) => {
        setFilePath(path)
        setEntries(cfg.entries)
        setLoading(false)
      })
      .catch(err => {
        setFatalError(String(err))
        setLoading(false)
      })

    invoke('scan_grf_files')
      .then(grfs => setAvailableGrfs(grfs))
      .catch(() => {})
  }, [])

  useEffect(() => {
    const unlisten = appWindow.onCloseRequested(async (event) => {
      if (dirty) {
        event.preventDefault()
        setConfirmQuit(true)
      }
    })
    return () => { unlisten.then(fn => fn()) }
  }, [dirty])

  const setE = (newEntries) => {
    setEntries(newEntries)
    setDirty(true)
  }

  const handleSave = async () => {
    try {
      await invoke('save_config', { path: filePath, config: { entries } })
      setDirty(false)
      flash(setStatus, 'Saved')
    } catch (e) {
      flash(setStatus, `Save failed: ${e}`, 'text-red')
    }
  }

  const handleReset = async () => {
    const defaults = await invoke('get_defaults')
    setE(defaults.entries)
    flash(setStatus, 'Reset to defaults — save to apply', 'text-amber')
  }

  const handleGraymap = async () => {
    const gm = await invoke('get_graymap')
    setE(gm.entries)
    flash(setStatus, 'Graymap mode set — save to apply', 'text-accent')
  }

  const handleMove = (from, to) => {
    if (to < 0 || to >= entries.length) return
    const next = [...entries]
    const [item] = next.splice(from, 1)
    next.splice(to, 0, item)
    setE(next)
  }

  const handleRemove = (index) => {
    setE(entries.filter((_, i) => i !== index))
  }

  const handleAdd = () => {
    if (!addSelected || entries.includes(addSelected)) return
    setE([...entries, addSelected])
    setAddSelected('')
  }

  // Drag-and-drop
  const handleDragStart = (e, index) => {
    setDragIndex(index)
    e.dataTransfer.effectAllowed = 'move'
  }
  const handleDragOver = (e, index) => {
    e.preventDefault()
    setDragOver(index)
  }
  const handleDrop = (e, index) => {
    e.preventDefault()
    if (dragIndex === null || dragIndex === index) return
    const next = [...entries]
    const [item] = next.splice(dragIndex, 1)
    next.splice(index, 0, item)
    setE(next)
    setDragIndex(null)
    setDragOver(null)
  }
  const handleDragEnd = () => {
    setDragIndex(null)
    setDragOver(null)
  }

  const doQuit = async () => {
    setDirty(false)
    await appWindow.close()
  }

  const unusedGrfs = availableGrfs.filter(g => !entries.includes(g))

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-base">
        <div className="text-muted font-mono text-sm">Loading…</div>
      </div>
    )
  }

  if (fatalError) {
    return (
      <div className="flex items-center justify-center h-screen bg-base">
        <div className="bg-surface border border-red/40 rounded-xl p-8 max-w-sm w-full mx-6 text-center">
          <div className="text-red font-display font-bold text-lg mb-2">DATA.INI Not Found</div>
          <div className="text-muted text-sm font-mono mb-4 whitespace-pre-wrap">{fatalError}</div>
          <button onClick={() => appWindow.close()} className="px-4 py-2 bg-panel border border-border rounded text-muted text-sm font-display font-semibold hover:text-text transition-colors">
            Close
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col h-screen bg-base text-text overflow-hidden">
      {/* Unsaved changes modal */}
      {confirmQuit && (
        <div className="absolute inset-0 bg-base/80 backdrop-blur-sm flex items-center justify-center z-50">
          <div className="bg-surface border border-border rounded-xl p-6 max-w-xs w-full mx-4">
            <div className="font-display font-bold text-text mb-1">Unsaved changes</div>
            <div className="text-muted text-sm mb-5">You have unsaved changes. Quit anyway?</div>
            <div className="flex gap-2 justify-end">
              <button onClick={doQuit} className="px-4 py-1.5 bg-panel border border-red/40 rounded text-red text-sm font-display font-semibold hover:bg-red/10 transition-colors">
                Quit without saving
              </button>
              <button onClick={() => setConfirmQuit(false)} className="px-4 py-1.5 bg-panel border border-border rounded text-muted text-sm font-display font-semibold hover:text-text transition-colors">
                Go back
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Header */}
      <header className="flex items-center gap-3 px-5 py-3 border-b border-border bg-surface flex-shrink-0">
        <div className="flex-1 min-w-0">
          {filePath && (
            <div className="flex items-center gap-2">
              <span className="text-muted text-xs font-mono truncate" title={filePath}>
                {(() => {
                  const parts = filePath.replace(/\//g, '\\').split('\\')
                  return parts.length >= 2 ? parts.slice(-2).join('\\') : filePath
                })()}
              </span>
              {dirty && <span className="text-amber text-xs font-mono flex-shrink-0">● unsaved</span>}
            </div>
          )}
        </div>
        {status && <span className={`text-xs font-mono ${status.color}`}>{status.msg}</span>}
        <div className="flex gap-2 flex-shrink-0">
          <button
            onClick={handleReset}
            className="px-3 py-1.5 bg-panel border border-border rounded text-muted text-sm font-display font-semibold hover:border-amber hover:text-amber transition-colors"
            title="Reset to default load order"
          >
            <RotateCcw size={13} className="inline mr-1.5 -mt-0.5" />
            Defaults
          </button>
          <button
            onClick={handleGraymap}
            className="px-3 py-1.5 bg-panel border border-border rounded text-muted text-sm font-display font-semibold hover:border-accent hover:text-accent transition-colors"
            title="Set graymap mode"
          >
            <Map size={13} className="inline mr-1.5 -mt-0.5" />
            Graymap
          </button>
          <button
            onClick={handleSave}
            disabled={!dirty}
            className={`px-3 py-1.5 rounded text-sm font-display font-semibold border transition-colors
              ${dirty
                ? 'bg-accent/10 border-accent text-accent hover:bg-accent/20'
                : 'bg-panel border-border text-subtle cursor-not-allowed'}`}
          >
            Save
          </button>
        </div>
      </header>

      {/* Content */}
      <main className="flex-1 overflow-y-auto p-5">
        <p className="text-muted text-xs font-display mb-4">
          GRF files load top-to-bottom. Files higher in the list take priority over lower ones. Drag or use arrows to reorder.
        </p>

        {/* GRF list */}
        <div className="space-y-2 mb-5">
          {entries.length === 0 && (
            <div className="text-subtle text-sm font-mono text-center py-8 border border-dashed border-border rounded-lg">
              No entries. Add a GRF file below.
            </div>
          )}
          {entries.map((entry, i) => (
            <div
              key={entry}
              draggable
              onDragStart={e => handleDragStart(e, i)}
              onDragOver={e => handleDragOver(e, i)}
              onDrop={e => handleDrop(e, i)}
              onDragEnd={handleDragEnd}
              className={`transition-opacity ${dragIndex === i ? 'opacity-40' : ''} ${dragOver === i && dragIndex !== i ? 'ring-2 ring-accent ring-offset-1 ring-offset-base rounded-lg' : ''}`}
            >
              <GrfRow
                entry={entry}
                index={i}
                total={entries.length}
                onMove={handleMove}
                onRemove={handleRemove}
                dragHandleProps={{}}
              />
            </div>
          ))}
        </div>

        {/* Add GRF */}
        <div className="border-t border-border pt-4">
          <div className="text-subtle text-xs font-display uppercase tracking-wider mb-2">Add GRF</div>
          <div className="flex gap-2">
            <select
              value={addSelected}
              onChange={e => setAddSelected(e.target.value)}
              className="field-input flex-1"
            >
              <option value="">
                {unusedGrfs.length === 0 ? '— No unused GRF files found —' : '— Select a GRF file…'}
              </option>
              {unusedGrfs.map(g => (
                <option key={g} value={g}>{g}</option>
              ))}
            </select>
            <button
              onClick={handleAdd}
              disabled={!addSelected}
              className={`flex-shrink-0 px-4 py-1.5 rounded border font-display font-semibold text-sm transition-colors flex items-center gap-1.5
                ${addSelected
                  ? 'bg-accent/10 border-accent text-accent hover:bg-accent/20'
                  : 'bg-panel border-border text-subtle cursor-not-allowed'}`}
            >
              <Plus size={14} />
              Add
            </button>
          </div>
          {unusedGrfs.length === 0 && availableGrfs.length === 0 && (
            <p className="text-subtle text-xs font-mono mt-2">No .grf files found in the game folder.</p>
          )}
        </div>
      </main>
    </div>
  )
}
