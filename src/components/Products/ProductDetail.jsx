import React, { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import SEOScore from '../common/SEOScore'
import ChangePreview from '../common/ChangePreview'

const api = window.electronAPI

const SEVERITY_COLORS = {
  critical: 'bg-red-50 text-red-700 border-red-200',
  high:     'bg-red-50 text-red-700 border-red-200',
  warning:  'bg-amber-50 text-amber-700 border-amber-200',
  medium:   'bg-amber-50 text-amber-700 border-amber-200',
  info:     'bg-blue-50 text-blue-700 border-blue-200',
  low:      'bg-slate-50 text-slate-600 border-slate-200'
}

export default function ProductDetail () {
  const { id } = useParams()
  const [product,     setProduct]     = useState(null)
  const [suggestions, setSuggestions] = useState([])
  const [loading,     setLoading]     = useState(true)
  const [generating,  setGenerating]  = useState(false)
  const [msg,         setMsg]         = useState('')

  useEffect(() => { load() }, [id])

  async function load () {
    setLoading(true)
    try {
      const [p, s] = await Promise.all([
        api.tiendanube.getProduct(id),
        api.seo.getSuggestions({ status: 'pending' })
      ])
      setProduct(p)
      setSuggestions(s.filter(sg => sg.entity_id === id))
    } catch (e) { console.error(e) }
    setLoading(false)
  }

  async function handleGenerate () {
    setGenerating(true); setMsg('')
    try {
      await api.seo.generateSuggestions([id])
      setMsg('Sugerencias generadas')
      await load()
    } catch (e) { setMsg('Error: ' + e.message) }
    setGenerating(false)
  }

  async function handleApprove (sgId) {
    await api.seo.approveSuggestion(sgId)
    await load()
  }

  async function handleReject (sgId) {
    await api.seo.rejectSuggestion(sgId)
    await load()
  }

  if (loading) return <div className="text-center py-12 text-slate-400">Cargando…</div>
  if (!product) return (
    <div className="text-center py-12">
      <p className="text-slate-400">Producto no encontrado.</p>
      <Link to="/products" className="text-brand-600 hover:underline text-sm mt-2 block">← Volver a productos</Link>
    </div>
  )

  let issues = []
  try { issues = JSON.parse(product.audit_issues || '[]') } catch {}
  let images = []
  try { images = JSON.parse(product.images || '[]') } catch {}
  let tags = []
  try { tags = JSON.parse(product.tags || '[]') } catch {}
  let categories = []
  try { categories = JSON.parse(product.categories || '[]') } catch {}

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      {/* Back + Header */}
      <div className="flex items-start gap-4">
        <Link to="/products" className="mt-1 text-slate-400 hover:text-slate-600 text-sm">← Volver</Link>
        <div className="flex-1">
          <h2 className="text-xl font-bold text-slate-800">{product.name}</h2>
          <p className="text-sm text-slate-400 mt-0.5">/{product.handle} · ID: {product.id}</p>
        </div>
        <div className="flex gap-2">
          <button onClick={handleGenerate} disabled={generating}
            className="px-3 py-2 border border-brand-200 text-brand-700 rounded-xl text-sm hover:bg-brand-50 disabled:opacity-50">
            {generating ? '⟳…' : '⚡ Generar sugerencias'}
          </button>
        </div>
      </div>

      {msg && <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl text-sm text-blue-700">{msg}</div>}

      <div className="grid grid-cols-3 gap-4">
        {/* SEO Score */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col items-center gap-3">
          <SEOScore score={product.seo_score || 0} size="lg" />
          <p className="text-sm text-slate-500 text-center">Puntaje SEO</p>
        </div>

        {/* Quick stats */}
        <div className="col-span-2 bg-white rounded-2xl border border-slate-200 p-5">
          <h3 className="text-sm font-semibold text-slate-700 mb-3">Campos SEO actuales</h3>
          <div className="space-y-2 text-sm">
            <FieldStatus label="Título SEO" value={product.seo_title} maxLen={65} minLen={30} />
            <FieldStatus label="Meta descripción" value={product.seo_description} maxLen={165} minLen={50} />
            <FieldStatus label="Descripción" value={product.description?.replace(/<[^>]*>/g, '')} minLen={100} />
            <FieldStatus label="Tags" value={tags.length > 0 ? tags.join(', ') : ''} minLen={1} />
            <FieldStatus label="Categorías" value={categories.length > 0 ? categories.map(c => c.name?.es || c.name || '').join(', ') : ''} minLen={1} />
          </div>
        </div>
      </div>

      {/* Issues */}
      {issues.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <h3 className="text-sm font-semibold text-slate-700 mb-3">Problemas detectados ({issues.length})</h3>
          <div className="space-y-2">
            {issues.map((issue, i) => (
              <div key={i} className={`flex items-start gap-3 p-3 rounded-xl border text-sm ${SEVERITY_COLORS[issue.severity] || SEVERITY_COLORS.info}`}>
                <span className="font-bold shrink-0">{issue.severity === 'critical' || issue.severity === 'high' ? '⚠' : 'ℹ'}</span>
                <div>
                  <p className="font-medium">{issue.message}</p>
                  <p className="opacity-70 text-xs mt-0.5">Campo: {issue.field}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Suggestions */}
      {suggestions.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-sm font-semibold text-slate-700">Sugerencias de mejora ({suggestions.length})</h3>
          {suggestions.map(s => (
            <ChangePreview key={s.id} suggestion={s} onApprove={handleApprove} onReject={handleReject} />
          ))}
        </div>
      )}

      {/* Images */}
      {images.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <h3 className="text-sm font-semibold text-slate-700 mb-3">Imágenes ({images.length})</h3>
          <div className="grid grid-cols-4 gap-3">
            {images.map((img, i) => (
              <div key={i} className="space-y-1">
                <div className="aspect-square bg-slate-100 rounded-xl overflow-hidden">
                  <img src={img.src} alt={img.alt || ''} className="w-full h-full object-cover" onError={e => e.target.style.display='none'} />
                </div>
                <p className={`text-xs truncate ${img.alt ? 'text-slate-600' : 'text-red-500 italic'}`}>
                  {img.alt || 'Sin alt text'}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

function FieldStatus ({ label, value, minLen = 0, maxLen = Infinity }) {
  const len    = (value || '').length
  const empty  = !value || len === 0
  const tooShort = !empty && len < minLen
  const tooLong  = !empty && len > maxLen

  let status = 'ok'
  if (empty) status = 'empty'
  else if (tooShort) status = 'short'
  else if (tooLong) status = 'long'

  const icons = { ok: '✓', empty: '✗', short: '↑', long: '↓' }
  const colors = {
    ok:    'text-green-600',
    empty: 'text-red-500',
    short: 'text-amber-600',
    long:  'text-amber-600'
  }
  const msgs = {
    ok:    `${len} chars`,
    empty: 'Vacío',
    short: `${len} chars (mínimo ${minLen})`,
    long:  `${len} chars (máximo ${maxLen})`
  }

  return (
    <div className="flex items-start gap-3">
      <span className={`w-4 text-sm font-bold mt-0.5 ${colors[status]}`}>{icons[status]}</span>
      <div className="flex-1 min-w-0">
        <div className="flex items-baseline justify-between">
          <span className="font-medium text-slate-600 text-xs">{label}</span>
          <span className={`text-xs ${colors[status]}`}>{msgs[status]}</span>
        </div>
        {value && <p className="text-slate-500 text-xs mt-0.5 line-clamp-2">{value}</p>}
      </div>
    </div>
  )
}
