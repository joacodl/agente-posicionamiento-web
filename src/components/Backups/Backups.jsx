import React, { useEffect, useState } from 'react'

const api = window.electronAPI

export default function Backups () {
  const [backups,   setBackups]   = useState([])
  const [creating,  setCreating]  = useState(false)
  const [restoring, setRestoring] = useState(null)
  const [msg,       setMsg]       = useState('')
  const [error,     setError]     = useState('')
  const [confirm,   setConfirm]   = useState(null)

  useEffect(() => { load() }, [])

  async function load () {
    const list = await api.backups.list()
    setBackups(list)
  }

  async function handleCreate () {
    setCreating(true); setMsg(''); setError('')
    try {
      const res = await api.backups.create('Respaldo manual')
      setMsg(`Respaldo creado: ${(res.size / 1024).toFixed(1)} KB guardados`)
      await load()
    } catch (e) { setError(e.message) }
    setCreating(false)
  }

  async function handleRestore (backup) {
    setConfirm(backup)
  }

  async function confirmRestore () {
    setRestoring(confirm.id); setError(''); setMsg('')
    try {
      const res = await api.backups.restore(confirm.id)
      if (!res.success) { setError(res.error); return }
      setMsg('Respaldo restaurado correctamente. Los datos se han vuelto al estado anterior.')
    } catch (e) { setError(e.message) }
    setRestoring(null)
    setConfirm(null)
    await load()
  }

  async function handleDelete (id) {
    await api.backups.delete(id)
    setMsg('Respaldo eliminado')
    await load()
  }

  async function handleExport (id) {
    const res = await api.backups.exportJson(id)
    if (res.success) setMsg(`Archivo ubicado en: ${res.filePath}`)
    else setError(res.error)
  }

  function formatBytes (bytes) {
    if (!bytes) return '—'
    if (bytes < 1024) return bytes + ' B'
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB'
    return (bytes / 1024 / 1024).toFixed(1) + ' MB'
  }

  function typeLabel (type) {
    return { manual: 'Manual', auto: 'Automático', 'pre-change': 'Pre-cambio' }[type] || type
  }

  function typeColor (type) {
    return {
      manual:       'bg-blue-100 text-blue-700',
      auto:         'bg-slate-100 text-slate-600',
      'pre-change': 'bg-amber-100 text-amber-700'
    }[type] || 'bg-slate-100 text-slate-600'
  }

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-800">Respaldos</h2>
          <p className="text-sm text-slate-500">Guardá y restaurá el estado de tus datos SEO</p>
        </div>
        <button onClick={handleCreate} disabled={creating}
          className="px-4 py-2 bg-brand-600 text-white rounded-xl text-sm font-medium hover:bg-brand-700 disabled:opacity-50">
          {creating ? '⟳ Creando…' : '💾 Crear respaldo'}
        </button>
      </div>

      {error && <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700">{error}</div>}
      {msg   && <div className="p-3 bg-green-50 border border-green-200 rounded-xl text-sm text-green-700">{msg}</div>}

      {/* Info box */}
      <div className="p-4 bg-blue-50 border border-blue-200 rounded-2xl text-sm text-blue-700">
        <p className="font-medium mb-1">¿Cómo funcionan los respaldos?</p>
        <ul className="space-y-1 text-xs text-blue-600 list-disc list-inside">
          <li>Se guarda automáticamente antes de cada cambio aplicado a la tienda</li>
          <li>Podés crear respaldos manuales en cualquier momento</li>
          <li>Para restaurar: se recuperan productos, categorías y configuración de la tienda</li>
          <li>Los respaldos se guardan localmente en tu Mac, no en ningún servidor</li>
        </ul>
      </div>

      {/* Backups list */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        {backups.length === 0 ? (
          <div className="text-center py-12 text-slate-400">
            <p className="text-4xl mb-3">💾</p>
            <p>Sin respaldos aún. Creá el primero con el botón de arriba.</p>
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50">
                <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wide">Fecha y hora</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wide">Tipo</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wide">Descripción</th>
                <th className="px-4 py-3 text-right text-xs font-medium text-slate-500 uppercase tracking-wide">Tamaño</th>
                <th className="px-4 py-3 text-center text-xs font-medium text-slate-500 uppercase tracking-wide">Archivo</th>
                <th className="px-4 py-3 text-right text-xs font-medium text-slate-500 uppercase tracking-wide">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {backups.map(b => (
                <tr key={b.id} className={`border-b border-slate-50 hover:bg-slate-50 ${!b.file_exists ? 'opacity-50' : ''}`}>
                  <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                    {new Date(b.created_at).toLocaleString('es-AR')}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${typeColor(b.type)}`}>
                      {typeLabel(b.type)}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600">{b.description}</td>
                  <td className="px-4 py-3 text-xs text-slate-500 text-right">{formatBytes(b.size_bytes)}</td>
                  <td className="px-4 py-3 text-center">
                    {b.file_exists
                      ? <span className="text-xs text-green-600">✓ Disponible</span>
                      : <span className="text-xs text-red-500">✗ No encontrado</span>}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex justify-end gap-2">
                      <button onClick={() => handleExport(b.id)}
                        className="text-xs text-slate-500 hover:text-brand-600 px-2 py-1 rounded-lg hover:bg-slate-100">
                        Ver archivo
                      </button>
                      {b.file_exists && (
                        <button onClick={() => handleRestore(b)} disabled={restoring === b.id}
                          className="text-xs text-amber-600 hover:text-amber-800 px-2 py-1 rounded-lg hover:bg-amber-50">
                          Restaurar
                        </button>
                      )}
                      <button onClick={() => handleDelete(b.id)}
                        className="text-xs text-red-500 hover:text-red-700 px-2 py-1 rounded-lg hover:bg-red-50">
                        Eliminar
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Confirm restore modal */}
      {confirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40" onClick={() => setConfirm(null)} />
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md p-6">
            <h3 className="font-bold text-slate-800 text-lg mb-2">⚠ Restaurar respaldo</h3>
            <p className="text-sm text-slate-600 mb-4">
              Vas a restaurar el estado de tus datos al respaldo del <strong>{new Date(confirm.created_at).toLocaleString('es-AR')}</strong>.
            </p>
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-sm text-amber-700 mb-4">
              <strong>Importante:</strong> Esto va a reemplazar los datos actuales de productos, categorías y tienda con los del respaldo.
              Esta acción no se puede deshacer (aunque se crea un respaldo automáticamente antes).
            </div>
            <div className="flex gap-3">
              <button onClick={() => setConfirm(null)} className="flex-1 py-2.5 border border-slate-200 rounded-xl text-sm text-slate-600 hover:bg-slate-50">Cancelar</button>
              <button onClick={confirmRestore} disabled={restoring !== null}
                className="flex-1 py-2.5 bg-amber-500 text-white rounded-xl text-sm font-medium hover:bg-amber-600 disabled:opacity-50">
                {restoring ? 'Restaurando…' : 'Sí, restaurar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
