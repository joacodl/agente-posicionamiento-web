import React, { useEffect, useState, useCallback } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ScoreBadge } from '../common/SEOScore'
import ChangePreview from '../common/ChangePreview'

const api = window.electronAPI

export default function Products () {
  const [searchParams] = useSearchParams()
  const [products,     setProducts]     = useState([])
  const [total,        setTotal]        = useState(0)
  const [search,       setSearch]       = useState('')
  const [filter,       setFilter]       = useState(searchParams.get('filter') || '')
  const [suggestions,  setSuggestions]  = useState([])
  const [selected,     setSelected]     = useState(new Set())
  const [busy,         setBusy]         = useState(false)
  const [generating,   setGenerating]   = useState(false)
  const [msg,          setMsg]          = useState('')
  const [tab,          setTab]          = useState('list')

  useEffect(() => { loadProducts() }, [search, filter])
  useEffect(() => { if (tab === 'suggestions') loadSuggestions() }, [tab])

  async function loadProducts () {
    try {
      const res = await api.tiendanube.getProducts({ search, filter, limit: 300 })
      setProducts(res.products || [])
      setTotal(res.total || 0)
    } catch (e) { console.error(e) }
  }

  async function loadSuggestions () {
    try {
      const s = await api.seo.getSuggestions({ status: 'pending', entity_type: 'product' })
      setSuggestions(s)
    } catch (e) { console.error(e) }
  }

  async function handleGenerate () {
    setGenerating(true); setMsg('')
    try {
      const ids = selected.size > 0 ? [...selected] : null
      const res = await api.seo.generateSuggestions(ids)
      setMsg(`${res.count} sugerencias generadas`)
      await loadSuggestions()
      setTab('suggestions')
    } catch (e) { setMsg('Error: ' + e.message) }
    setGenerating(false)
  }

  async function handleGenerateAI () {
    setGenerating(true); setMsg('')
    try {
      const ids = selected.size > 0 ? [...selected] : null
      const res = await api.seo.generateAISuggestions(ids)
      if (!res.success) { setMsg('Error: ' + res.error); setGenerating(false); return }
      setMsg(`${res.count} sugerencias IA generadas${res.errors?.length ? ` (${res.errors.length} errores)` : ''}`)
      await loadSuggestions()
      setTab('suggestions')
    } catch (e) { setMsg('Error: ' + e.message) }
    setGenerating(false)
  }

  async function handleApprove (id) {
    await api.seo.approveSuggestion(id)
    await loadSuggestions()
  }

  async function handleReject (id) {
    await api.seo.rejectSuggestion(id)
    await loadSuggestions()
  }

  async function handleBulkApprove () {
    const ids = suggestions.map(s => s.id)
    await api.seo.bulkApprove(ids)
    setMsg(`${ids.length} sugerencias aprobadas`)
    await loadSuggestions()
  }

  async function handleExportCSV () {
    const headers = ['ID', 'Nombre', 'Puntaje SEO', 'Título SEO', 'Meta Descripción', 'Problemas']
    const rows = products.map(p => {
      let issues = []
      try { issues = JSON.parse(p.audit_issues || '[]') } catch {}
      return [
        p.id, `"${(p.name || '').replace(/"/g, '""')}"`, p.seo_score,
        `"${(p.seo_title || '').replace(/"/g, '""')}"`,
        `"${(p.seo_description || '').replace(/"/g, '""')}"`,
        `"${issues.map(i => i.message).join('; ')}`
      ].join(',')
    })
    const csv = [headers.join(','), ...rows].join('\n')
    await api.export.csv({ filename: 'productos-seo.csv', content: csv })
  }

  const toggleSelect = (id) => {
    setSelected(prev => {
      const next = new Set(prev)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })
  }

  const selectAll = () => setSelected(new Set(products.map(p => p.id)))
  const clearAll  = () => setSelected(new Set())

  return (
    <div className="max-w-6xl mx-auto space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-800">Productos ({total})</h2>
          <p className="text-sm text-slate-500">Auditá y mejorá el SEO de tus productos</p>
        </div>
        <div className="flex gap-2">
          <button onClick={handleExportCSV} className="px-3 py-2 border border-slate-200 rounded-xl text-sm text-slate-600 hover:bg-slate-50">
            📥 Exportar CSV
          </button>
          <button onClick={handleGenerate} disabled={generating}
            className="px-3 py-2 border border-brand-200 text-brand-700 rounded-xl text-sm hover:bg-brand-50 disabled:opacity-50">
            {generating ? '⟳ Generando…' : '⚡ Sugerencias automáticas'}
          </button>
          <button onClick={handleGenerateAI} disabled={generating}
            className="px-3 py-2 bg-purple-600 text-white rounded-xl text-sm hover:bg-purple-700 disabled:opacity-50">
            {generating ? '⟳…' : '✨ Sugerencias con IA'}
          </button>
        </div>
      </div>

      {msg && <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl text-sm text-blue-700">{msg}</div>}

      {/* Tabs */}
      <div className="flex gap-1 bg-slate-100 p-1 rounded-xl w-fit">
        {[['list', 'Lista de productos'], ['suggestions', `Sugerencias (${suggestions.length})`]].map(([t, l]) => (
          <button key={t} onClick={() => setTab(t)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${tab === t ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>
            {l}
          </button>
        ))}
      </div>

      {tab === 'list' && (
        <>
          {/* Filters */}
          <div className="flex gap-3 items-center">
            <input
              type="text" value={search} onChange={e => setSearch(e.target.value)}
              placeholder="Buscar por nombre…"
              className="px-4 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 w-64"
            />
            <select value={filter} onChange={e => setFilter(e.target.value)}
              className="px-3 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-500">
              <option value="">Todos los productos</option>
              <option value="issues">Con problemas SEO</option>
              <option value="no-title">Sin título SEO</option>
              <option value="no-description">Sin meta descripción</option>
              <option value="no-images">Sin imágenes</option>
            </select>
            {selected.size > 0 && (
              <span className="text-sm text-brand-700 font-medium">
                {selected.size} seleccionado{selected.size !== 1 ? 's' : ''}
                <button onClick={clearAll} className="ml-2 text-slate-400 hover:text-slate-600">✕</button>
              </span>
            )}
            <button onClick={selected.size === products.length ? clearAll : selectAll}
              className="text-sm text-slate-500 hover:text-slate-700 underline">
              {selected.size === products.length ? 'Deseleccionar todo' : 'Seleccionar todo'}
            </button>
          </div>

          {/* Table */}
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50">
                  <th className="w-8 px-4 py-3"><input type="checkbox" onChange={e => e.target.checked ? selectAll() : clearAll()} checked={selected.size === products.length && products.length > 0} /></th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wide">Producto</th>
                  <th className="px-4 py-3 text-center text-xs font-medium text-slate-500 uppercase tracking-wide w-28">SEO</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wide">Título SEO</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wide">Meta descripción</th>
                  <th className="px-4 py-3 text-center text-xs font-medium text-slate-500 uppercase tracking-wide w-20">Problemas</th>
                  <th className="w-16" />
                </tr>
              </thead>
              <tbody>
                {products.length === 0 ? (
                  <tr><td colSpan={7} className="text-center py-12 text-slate-400">
                    No hay productos. Sincronizá tu tienda desde el Dashboard.
                  </td></tr>
                ) : products.map(p => {
                  let issues = []
                  try { issues = JSON.parse(p.audit_issues || '[]') } catch {}
                  return (
                    <tr key={p.id} className={`border-b border-slate-50 hover:bg-slate-50 ${selected.has(p.id) ? 'bg-brand-50' : ''}`}>
                      <td className="px-4 py-3">
                        <input type="checkbox" checked={selected.has(p.id)} onChange={() => toggleSelect(p.id)} />
                      </td>
                      <td className="px-4 py-3">
                        <Link to={`/products/${p.id}`} className="font-medium text-slate-800 hover:text-brand-600 line-clamp-1">{p.name}</Link>
                        <p className="text-xs text-slate-400 mt-0.5">/{p.handle}</p>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <ScoreBadge score={p.seo_score || 0} />
                      </td>
                      <td className="px-4 py-3">
                        {p.seo_title
                          ? <span className="text-slate-600 text-xs line-clamp-1">{p.seo_title}</span>
                          : <span className="text-red-400 text-xs italic">Sin título SEO</span>}
                      </td>
                      <td className="px-4 py-3">
                        {p.seo_description
                          ? <span className="text-slate-600 text-xs line-clamp-1">{p.seo_description}</span>
                          : <span className="text-red-400 text-xs italic">Sin meta descripción</span>}
                      </td>
                      <td className="px-4 py-3 text-center">
                        {issues.length > 0 && (
                          <span className="inline-flex items-center justify-center w-6 h-6 bg-red-100 text-red-600 rounded-full text-xs font-bold">{issues.length}</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <Link to={`/products/${p.id}`} className="text-xs text-brand-600 hover:text-brand-800 font-medium">Ver →</Link>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      {tab === 'suggestions' && (
        <div className="space-y-4">
          {suggestions.length > 0 && (
            <div className="flex justify-between items-center">
              <p className="text-sm text-slate-500">{suggestions.length} sugerencias pendientes de revisión</p>
              <button onClick={handleBulkApprove}
                className="px-4 py-2 bg-green-600 text-white rounded-xl text-sm font-medium hover:bg-green-700">
                Aprobar todas ({suggestions.length})
              </button>
            </div>
          )}
          {suggestions.length === 0 ? (
            <div className="text-center py-12 bg-white rounded-2xl border border-slate-200">
              <p className="text-slate-400 text-sm">No hay sugerencias pendientes.</p>
              <p className="text-slate-400 text-xs mt-1">Hacé clic en "Sugerencias automáticas" para generar.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {suggestions.map(s => (
                <ChangePreview key={s.id} suggestion={s} onApprove={handleApprove} onReject={handleReject} />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
