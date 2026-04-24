import React, { useEffect, useState } from 'react'
import ChangePreview from '../common/ChangePreview'

const api = window.electronAPI

export default function Tasks () {
  const [pending,   setPending]   = useState([])
  const [history,   setHistory]   = useState([])
  const [tab,       setTab]       = useState('pending')
  const [applying,  setApplying]  = useState(false)
  const [dryRun,    setDryRun]    = useState(true)
  const [selected,  setSelected]  = useState(new Set())
  const [msg,       setMsg]       = useState('')
  const [error,     setError]     = useState('')
  const [progress,  setProgress]  = useState({ done: 0, total: 0 })

  useEffect(() => { load() }, [tab])

  async function load () {
    if (tab === 'pending') {
      const p = await api.seo.getPendingChanges()
      setPending(p)
    } else {
      const h = await api.seo.getChangeHistory()
      setHistory(h)
    }
  }

  function toggleSelect (id) {
    setSelected(prev => {
      const next = new Set(prev)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })
  }

  async function handleApplySelected () {
    const toApply = pending.filter(c => selected.has(c.id))
    if (toApply.length === 0) { setError('Seleccioná al menos un cambio'); return }
    await apply(toApply)
  }

  async function handleApplyAll () {
    await apply(pending)
  }

  async function apply (changes) {
    if (dryRun) {
      setMsg(`[MODO DRY-RUN] Se aplicarían ${changes.length} cambios. Desactivá el modo de prueba para aplicar realmente.`)
      return
    }

    setApplying(true); setError(''); setMsg('')
    setProgress({ done: 0, total: changes.length })

    try {
      // Create pre-change backup
      setMsg('Creando respaldo antes de aplicar cambios…')
      await api.backups.create(`Respaldo pre-cambio: ${changes.length} cambios de SEO`)

      let done = 0
      const errors = []

      for (const change of changes) {
        try {
          await api.tiendanube.applyChange({
            ...change,
            suggestion_id: change.id
          })
          done++
          setProgress({ done, total: changes.length })
        } catch (e) {
          errors.push({ change, error: e.message })
        }
      }

      if (errors.length > 0) {
        setError(`${errors.length} cambio(s) con error: ${errors.map(e => e.error).join('; ')}`)
      }

      setMsg(`✓ ${done} cambio(s) aplicado(s) correctamente${errors.length > 0 ? ` · ${errors.length} con error` : ''}`)
      await load()
    } catch (e) {
      setError(e.message)
    }
    setApplying(false)
    setProgress({ done: 0, total: 0 })
    setSelected(new Set())
  }

  const selectedPending = pending.filter(c => selected.has(c.id))

  return (
    <div className="max-w-5xl mx-auto space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-800">Cambios pendientes</h2>
          <p className="text-sm text-slate-500">Revisá y aplicá los cambios SEO aprobados</p>
        </div>

        <div className="flex items-center gap-3">
          {/* Dry run toggle */}
          <label className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-sm cursor-pointer ${dryRun ? 'border-amber-300 bg-amber-50 text-amber-700' : 'border-slate-200 text-slate-600'}`}>
            <div className={`w-8 h-5 rounded-full transition-colors ${dryRun ? 'bg-amber-400' : 'bg-slate-300'} relative`}>
              <div className={`absolute top-0.5 w-4 h-4 bg-white rounded-full shadow transition-all ${dryRun ? 'left-3.5' : 'left-0.5'}`} />
            </div>
            <input type="checkbox" className="hidden" checked={dryRun} onChange={e => setDryRun(e.target.checked)} />
            Modo prueba (dry-run)
          </label>

          {tab === 'pending' && pending.length > 0 && (
            <>
              <button onClick={handleApplySelected} disabled={applying || selected.size === 0}
                className="px-4 py-2 border border-brand-300 text-brand-700 rounded-xl text-sm font-medium hover:bg-brand-50 disabled:opacity-50">
                Aplicar seleccionados ({selected.size})
              </button>
              <button onClick={handleApplyAll} disabled={applying}
                className="px-4 py-2 bg-brand-600 text-white rounded-xl text-sm font-medium hover:bg-brand-700 disabled:opacity-50">
                {applying ? `Aplicando ${progress.done}/${progress.total}…` : `Aplicar todos (${pending.length})`}
              </button>
            </>
          )}
        </div>
      </div>

      {dryRun && (
        <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-sm text-amber-700 flex items-center gap-2">
          <span>⚠</span>
          <span><strong>Modo de prueba activado:</strong> Los cambios NO se aplicarán a tu tienda hasta que desactivés este modo. Podés ver qué se haría sin riesgo.</span>
        </div>
      )}

      {error && <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700">{error}</div>}
      {msg   && <div className="p-3 bg-green-50 border border-green-200 rounded-xl text-sm text-green-700">{msg}</div>}

      <div className="flex gap-1 bg-slate-100 p-1 rounded-xl w-fit">
        {[['pending', `Pendientes (${pending.length})`], ['history', 'Historial']].map(([t, l]) => (
          <button key={t} onClick={() => setTab(t)}
            className={`px-4 py-2 rounded-lg text-sm font-medium ${tab===t?'bg-white text-slate-800 shadow-sm':'text-slate-500 hover:text-slate-700'}`}>
            {l}
          </button>
        ))}
      </div>

      {tab === 'pending' && (
        <div className="space-y-3">
          {pending.length === 0 ? (
            <div className="text-center py-16 bg-white rounded-2xl border border-slate-200">
              <p className="text-4xl mb-3">✅</p>
              <p className="text-slate-700 font-medium">Sin cambios pendientes</p>
              <p className="text-slate-400 text-sm mt-1">Revisá las sugerencias en Productos y Categorías para aprobar cambios.</p>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-3">
                <input type="checkbox"
                  checked={selected.size === pending.length}
                  onChange={e => setSelected(e.target.checked ? new Set(pending.map(p => p.id)) : new Set())}
                />
                <span className="text-sm text-slate-500">{selected.size > 0 ? `${selected.size} seleccionados` : `Seleccionar todo (${pending.length})`}</span>
              </div>
              {pending.map(c => (
                <div key={c.id} className={`${selected.has(c.id) ? 'ring-2 ring-brand-400' : ''} rounded-2xl`}>
                  <div className="flex items-center gap-3 mb-1 px-1">
                    <input type="checkbox" checked={selected.has(c.id)} onChange={() => toggleSelect(c.id)} />
                    <span className="text-xs text-slate-400">Aprobado el {new Date(c.updated_at).toLocaleDateString('es-AR')}</span>
                  </div>
                  <ChangePreview suggestion={c} />
                </div>
              ))}
            </>
          )}
        </div>
      )}

      {tab === 'history' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50">
                <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wide">Fecha</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wide">Entidad</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wide">Campo</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wide">Valor anterior</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wide">Valor nuevo</th>
              </tr>
            </thead>
            <tbody>
              {history.length === 0
                ? <tr><td colSpan={5} className="text-center py-8 text-slate-400">Sin historial de cambios aún.</td></tr>
                : history.map((h, i) => (
                  <tr key={i} className="border-b border-slate-50 hover:bg-slate-50">
                    <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">{new Date(h.applied_at).toLocaleString('es-AR')}</td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-700 text-xs">{h.entity_name}</p>
                      <p className="text-slate-400 text-[10px]">{h.entity_type}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600">{h.field}</td>
                    <td className="px-4 py-3 text-xs text-red-600 max-w-[150px] truncate">{h.old_value || <em className="text-slate-300">Vacío</em>}</td>
                    <td className="px-4 py-3 text-xs text-green-600 max-w-[150px] truncate">{h.new_value}</td>
                  </tr>
                ))
              }
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
