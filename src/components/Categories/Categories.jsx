import React, { useEffect, useState } from 'react'
import { ScoreBadge } from '../common/SEOScore'
import ChangePreview from '../common/ChangePreview'

const api = window.electronAPI

export default function Categories () {
  const [categories,  setCategories]  = useState([])
  const [suggestions, setSuggestions] = useState([])
  const [tab,         setTab]         = useState('list')
  const [generating,  setGenerating]  = useState(false)
  const [msg,         setMsg]         = useState('')

  useEffect(() => { load() }, [])
  useEffect(() => { if (tab === 'suggestions') loadSuggestions() }, [tab])

  async function load () {
    const cats = await api.tiendanube.getCategories()
    setCategories(cats || [])
  }

  async function loadSuggestions () {
    const s = await api.seo.getSuggestions({ status: 'pending', entity_type: 'category' })
    setSuggestions(s)
  }

  async function handleGenerate () {
    setGenerating(true); setMsg('')
    try {
      await api.seo.generateSuggestions()
      const s = await api.seo.getSuggestions({ status: 'pending', entity_type: 'category' })
      setSuggestions(s)
      setMsg(`Sugerencias generadas`)
      setTab('suggestions')
    } catch (e) { setMsg('Error: ' + e.message) }
    setGenerating(false)
  }

  async function handleApprove (id) { await api.seo.approveSuggestion(id); await loadSuggestions() }
  async function handleReject  (id) { await api.seo.rejectSuggestion(id);  await loadSuggestions() }

  async function handleBulkApprove () {
    await api.seo.bulkApprove(suggestions.map(s => s.id))
    setMsg(`${suggestions.length} sugerencias aprobadas`)
    await loadSuggestions()
  }

  return (
    <div className="max-w-5xl mx-auto space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-800">Categorías ({categories.length})</h2>
          <p className="text-sm text-slate-500">Auditá el SEO de las categorías de tu tienda</p>
        </div>
        <button onClick={handleGenerate} disabled={generating}
          className="px-4 py-2 bg-brand-600 text-white rounded-xl text-sm font-medium hover:bg-brand-700 disabled:opacity-50">
          {generating ? '⟳ Generando…' : '⚡ Generar sugerencias'}
        </button>
      </div>

      {msg && <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl text-sm text-blue-700">{msg}</div>}

      <div className="flex gap-1 bg-slate-100 p-1 rounded-xl w-fit">
        {[['list', 'Categorías'], ['suggestions', `Sugerencias (${suggestions.length})`]].map(([t, l]) => (
          <button key={t} onClick={() => setTab(t)}
            className={`px-4 py-2 rounded-lg text-sm font-medium ${tab === t ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>
            {l}
          </button>
        ))}
      </div>

      {tab === 'list' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50">
                <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wide">Categoría</th>
                <th className="px-4 py-3 text-center text-xs font-medium text-slate-500 uppercase tracking-wide w-28">SEO</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wide">Título SEO</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wide">Meta descripción</th>
                <th className="px-4 py-3 text-center text-xs font-medium text-slate-500 uppercase tracking-wide w-24">Problemas</th>
              </tr>
            </thead>
            <tbody>
              {categories.length === 0 ? (
                <tr><td colSpan={5} className="text-center py-12 text-slate-400">Sin categorías. Sincronizá desde el Dashboard.</td></tr>
              ) : categories.map(c => {
                let issues = []
                try { issues = JSON.parse(c.audit_issues || '[]') } catch {}
                return (
                  <tr key={c.id} className="border-b border-slate-50 hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-800">{c.name}</p>
                      <p className="text-xs text-slate-400 mt-0.5">/{c.handle}</p>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <ScoreBadge score={c.seo_score || 0} />
                    </td>
                    <td className="px-4 py-3">
                      {c.seo_title
                        ? <span className="text-slate-600 text-xs line-clamp-1">{c.seo_title}</span>
                        : <span className="text-red-400 text-xs italic">Sin título SEO</span>}
                    </td>
                    <td className="px-4 py-3">
                      {c.seo_description
                        ? <span className="text-slate-600 text-xs line-clamp-1">{c.seo_description}</span>
                        : <span className="text-red-400 text-xs italic">Sin meta descripción</span>}
                    </td>
                    <td className="px-4 py-3 text-center">
                      {issues.length > 0 && (
                        <span className="inline-flex items-center justify-center w-6 h-6 bg-red-100 text-red-600 rounded-full text-xs font-bold">{issues.length}</span>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'suggestions' && (
        <div className="space-y-3">
          {suggestions.length > 0 && (
            <div className="flex justify-between items-center">
              <p className="text-sm text-slate-500">{suggestions.length} sugerencias pendientes</p>
              <button onClick={handleBulkApprove}
                className="px-4 py-2 bg-green-600 text-white rounded-xl text-sm font-medium hover:bg-green-700">
                Aprobar todas
              </button>
            </div>
          )}
          {suggestions.length === 0
            ? <div className="text-center py-12 bg-white rounded-2xl border border-slate-200 text-slate-400">Sin sugerencias pendientes. Generalas con el botón de arriba.</div>
            : suggestions.map(s => <ChangePreview key={s.id} suggestion={s} onApprove={handleApprove} onReject={handleReject} />)
          }
        </div>
      )}
    </div>
  )
}
