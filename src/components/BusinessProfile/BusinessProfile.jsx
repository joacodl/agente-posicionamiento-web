import React, { useEffect, useState } from 'react'

const api = window.electronAPI

const CATEGORY_ICONS = {
  'Información básica': '📋',
  'Descripción':        '📝',
  'Fotos':              '📸',
  'Reseñas':            '⭐',
  'Publicaciones':      '📣',
  'Atributos':          '🏷',
  'SEO local':          '📍'
}

export default function BusinessProfile () {
  const [connected,   setConnected]   = useState(false)
  const [checklist,   setChecklist]   = useState([])
  const [locations,   setLocations]   = useState([])
  const [connecting,  setConnecting]  = useState(false)
  const [msg,         setMsg]         = useState('')
  const [error,       setError]       = useState('')
  const [editItem,    setEditItem]    = useState(null)
  const [notes,       setNotes]       = useState('')

  useEffect(() => { load() }, [])

  async function load () {
    const [ok, cl] = await Promise.all([
      api.gbp.isConnected(),
      api.gbp.getChecklist()
    ])
    setConnected(ok)
    setChecklist(cl)
    if (ok) {
      const res = await api.gbp.getBusinessInfo()
      if (res.success) setLocations(res.locations || [])
    }
  }

  async function handleConnect () {
    setConnecting(true); setError('')
    try {
      const urlRes = await api.gbp.getAuthUrl()
      if (urlRes.error) { setError(urlRes.error); setConnecting(false); return }
      const result = await api.oauth.startFlow({ authUrl: urlRes.url })
      if (!result.success) { setError(result.error || 'Error en autorización'); setConnecting(false); return }
      const exRes = await api.gbp.exchangeCode({ code: result.code, port: urlRes.port })
      if (!exRes.success) { setError(exRes.error); setConnecting(false); return }
      setConnected(true)
      setMsg('Google Business Profile conectado')
      await load()
    } catch (e) { setError(e.message) }
    setConnecting(false)
  }

  async function handleToggle (item) {
    const newStatus = item.status === 'done' ? 'pending' : 'done'
    await api.gbp.saveChecklistItem({ id: item.id, status: newStatus, notes: item.notes || '' })
    await load()
  }

  async function handleSaveNotes (item) {
    await api.gbp.saveChecklistItem({ id: item.id, status: item.status, notes })
    setEditItem(null)
    await load()
  }

  // Group checklist by category
  const byCategory = checklist.reduce((acc, item) => {
    if (!acc[item.category]) acc[item.category] = []
    acc[item.category].push(item)
    return acc
  }, {})

  const total = checklist.length
  const done  = checklist.filter(i => i.status === 'done').length
  const pct   = total > 0 ? Math.round((done / total) * 100) : 0

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-800">Google Business Profile</h2>
          <p className="text-sm text-slate-500">Optimizá tu perfil de negocio en Google</p>
        </div>
        {!connected && (
          <button onClick={handleConnect} disabled={connecting}
            className="px-4 py-2 bg-brand-600 text-white rounded-xl text-sm font-medium hover:bg-brand-700 disabled:opacity-50">
            {connecting ? '⟳ Conectando…' : 'Conectar con Google →'}
          </button>
        )}
        {connected && (
          <span className="text-sm text-green-600 font-medium">● Conectado</span>
        )}
      </div>

      {error && <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700">{error}</div>}
      {msg   && <div className="p-3 bg-green-50 border border-green-200 rounded-xl text-sm text-green-700">{msg}</div>}

      {/* API note */}
      <div className="p-4 bg-blue-50 border border-blue-200 rounded-2xl text-sm text-blue-700">
        <strong>Nota sobre la API:</strong> La API de Google Business Profile requiere aprobación especial de Google para nuevas aplicaciones.
        Si la conexión no funciona, usá la lista de verificación manual de abajo — es igualmente efectiva para optimizar tu perfil.
      </div>

      {/* Progress */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold text-slate-700">Progreso de optimización</h3>
          <span className="text-2xl font-bold text-slate-800">{pct}%</span>
        </div>
        <div className="w-full bg-slate-100 rounded-full h-3">
          <div className={`h-3 rounded-full transition-all ${pct >= 80 ? 'bg-emerald-500' : pct >= 50 ? 'bg-amber-500' : 'bg-red-500'}`}
            style={{ width: `${pct}%` }} />
        </div>
        <p className="text-xs text-slate-500 mt-2">{done} de {total} elementos completados</p>
      </div>

      {/* Locations from API */}
      {locations.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <h3 className="text-sm font-semibold text-slate-700 mb-3">Locales encontrados</h3>
          {locations.map((loc, i) => (
            <div key={i} className="p-4 border border-slate-200 rounded-xl">
              <p className="font-medium text-slate-800">{loc.title}</p>
              <p className="text-sm text-slate-500 mt-1">{loc.storefrontAddress?.addressLines?.join(', ')}</p>
              {loc.websiteUri && <p className="text-xs text-brand-600 mt-1">{loc.websiteUri}</p>}
            </div>
          ))}
        </div>
      )}

      {/* Checklist */}
      <div className="space-y-4">
        {Object.entries(byCategory).map(([category, items]) => {
          const catDone = items.filter(i => i.status === 'done').length
          return (
            <div key={category} className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
              <div className="px-5 py-4 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span>{CATEGORY_ICONS[category] || '📌'}</span>
                  <h3 className="font-medium text-slate-700">{category}</h3>
                </div>
                <span className="text-xs text-slate-500">{catDone}/{items.length}</span>
              </div>
              <div className="divide-y divide-slate-50">
                {items.map(item => (
                  <div key={item.id} className={`px-5 py-3 flex items-start gap-3 ${item.status === 'done' ? 'bg-green-50/30' : ''}`}>
                    <button onClick={() => handleToggle(item)}
                      className={`mt-0.5 w-5 h-5 rounded border-2 flex items-center justify-center shrink-0 ${
                        item.status === 'done' ? 'bg-green-500 border-green-500 text-white' : 'border-slate-300 hover:border-brand-400'
                      }`}>
                      {item.status === 'done' && <span className="text-[10px] font-bold">✓</span>}
                    </button>
                    <div className="flex-1 min-w-0">
                      <p className={`text-sm ${item.status === 'done' ? 'text-slate-400 line-through' : 'text-slate-700'}`}>{item.item}</p>
                      {item.notes && <p className="text-xs text-slate-400 mt-0.5 italic">{item.notes}</p>}
                    </div>
                    <button onClick={() => { setEditItem(item); setNotes(item.notes || '') }}
                      className="text-xs text-slate-400 hover:text-slate-600 shrink-0">
                      {item.notes ? 'Editar nota' : 'Agregar nota'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )
        })}
      </div>

      {/* Edit note modal */}
      {editItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40" onClick={() => setEditItem(null)} />
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md p-6">
            <h3 className="font-semibold text-slate-800 mb-3">Agregar nota</h3>
            <p className="text-sm text-slate-600 mb-3">{editItem.item}</p>
            <textarea
              value={notes} onChange={e => setNotes(e.target.value)}
              rows={3} placeholder="Notas o detalles…"
              className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
            <div className="flex gap-2 mt-4">
              <button onClick={() => setEditItem(null)} className="flex-1 py-2 border border-slate-200 rounded-xl text-sm text-slate-600 hover:bg-slate-50">Cancelar</button>
              <button onClick={() => handleSaveNotes(editItem)} className="flex-1 py-2 bg-brand-600 text-white rounded-xl text-sm font-medium hover:bg-brand-700">Guardar</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
