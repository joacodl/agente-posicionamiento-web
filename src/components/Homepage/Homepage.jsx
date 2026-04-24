import React, { useEffect, useState } from 'react'
import SEOScore from '../common/SEOScore'
import ChangePreview from '../common/ChangePreview'

const api = window.electronAPI

const RECOMMENDED = {
  seo_title:   'Materia | Insumos Pasteleros Mayorista y Minorista',
  seo_description: 'Insumos de pastelería mayorista y minorista con envíos a todo el país. Dulces de leche, chocolates, esencias, colorantes, moldes y más. Tienda online y local en Martínez, Buenos Aires.'
}

export default function Homepage () {
  const [store,       setStore]       = useState(null)
  const [suggestions, setSuggestions] = useState([])
  const [generating,  setGenerating]  = useState(false)
  const [msg,         setMsg]         = useState('')

  useEffect(() => { load() }, [])

  async function load () {
    const [s, sgs] = await Promise.all([
      api.tiendanube.getStore(),
      api.seo.getSuggestions({ status: 'pending', entity_type: 'store' })
    ])
    setStore(s)
    setSuggestions(sgs)
  }

  async function handleGenerate () {
    setGenerating(true); setMsg('')
    try {
      await api.seo.generateSuggestions()
      const sgs = await api.seo.getSuggestions({ status: 'pending', entity_type: 'store' })
      setSuggestions(sgs)
      setMsg('Sugerencias generadas')
    } catch (e) { setMsg('Error: ' + e.message) }
    setGenerating(false)
  }

  async function handleApprove (id) { await api.seo.approveSuggestion(id); await load() }
  async function handleReject  (id) { await api.seo.rejectSuggestion(id);  await load() }

  let issues = []
  try { issues = JSON.parse(store?.audit_issues || '[]') } catch {}

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-800">Homepage SEO</h2>
          <p className="text-sm text-slate-500">Configuración SEO de la página principal de tu tienda</p>
        </div>
        <button onClick={handleGenerate} disabled={generating}
          className="px-4 py-2 bg-brand-600 text-white rounded-xl text-sm font-medium hover:bg-brand-700 disabled:opacity-50">
          {generating ? '⟳ Generando…' : '⚡ Generar sugerencias'}
        </button>
      </div>

      {msg && <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl text-sm text-blue-700">{msg}</div>}

      {/* Current state */}
      <div className="grid grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col items-center gap-3">
          <SEOScore score={store?.seo_score || 0} size="lg" />
          <p className="text-sm text-slate-500 text-center">Puntaje SEO Homepage</p>
        </div>

        <div className="col-span-2 bg-white rounded-2xl border border-slate-200 p-5">
          <h3 className="text-sm font-semibold text-slate-700 mb-3">Estado actual</h3>
          <div className="space-y-3">
            <Field label="Nombre de la tienda" value={store?.name} />
            <Field label="Título SEO" value={store?.seo_title} minLen={30} maxLen={65} />
            <Field label="Meta descripción" value={store?.seo_description} minLen={50} maxLen={165} />
            <Field label="URL" value={store?.url} />
          </div>
        </div>
      </div>

      {/* Brand diagnosis */}
      <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5">
        <h3 className="font-semibold text-amber-800 mb-3">Diagnóstico: "Materia insumos pasteleros" no aparece en Google</h3>
        <div className="space-y-2 text-sm text-amber-800">
          {[
            { check: !!store?.seo_title, text: 'Título SEO de la tienda configurado' },
            { check: !!store?.seo_description, text: 'Meta descripción configurada' },
            { check: store?.seo_title?.toLowerCase().includes('materia'), text: 'Nombre "Materia" en el título SEO' },
            { check: store?.seo_description?.toLowerCase().includes('pastelero') || store?.seo_description?.toLowerCase().includes('pasteler'), text: 'Palabras "insumos pasteleros" en la descripción' },
            { check: !!store?.url, text: 'URL de la tienda configurada' }
          ].map(({ check, text }, i) => (
            <div key={i} className="flex items-center gap-2">
              <span className={check ? 'text-green-600' : 'text-red-600'}>{check ? '✓' : '✗'}</span>
              <span>{text}</span>
            </div>
          ))}
        </div>
        <p className="text-xs text-amber-600 mt-3">
          Además de estos cambios, revisá Google Search Console para verificar que la tienda esté indexada correctamente.
        </p>
      </div>

      {/* Recommended values */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5">
        <h3 className="text-sm font-semibold text-slate-700 mb-3">Valores recomendados para homepage</h3>
        <div className="space-y-4">
          <div>
            <p className="text-xs font-medium text-slate-400 uppercase tracking-wide mb-1">Título SEO recomendado</p>
            <div className="flex items-start gap-2">
              <div className="flex-1 p-3 bg-green-50 border border-green-100 rounded-xl text-sm text-slate-700">
                {RECOMMENDED.seo_title}
              </div>
              <span className="text-xs text-slate-400 mt-2 shrink-0">{RECOMMENDED.seo_title.length} chars</span>
            </div>
          </div>
          <div>
            <p className="text-xs font-medium text-slate-400 uppercase tracking-wide mb-1">Meta descripción recomendada</p>
            <div className="flex items-start gap-2">
              <div className="flex-1 p-3 bg-green-50 border border-green-100 rounded-xl text-sm text-slate-700">
                {RECOMMENDED.seo_description}
              </div>
              <span className="text-xs text-slate-400 mt-2 shrink-0">{RECOMMENDED.seo_description.length} chars</span>
            </div>
          </div>
        </div>
      </div>

      {/* Issues */}
      {issues.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <h3 className="text-sm font-semibold text-slate-700 mb-3">Problemas detectados ({issues.length})</h3>
          <div className="space-y-2">
            {issues.map((issue, i) => (
              <div key={i} className="flex items-start gap-3 p-3 bg-red-50 border border-red-100 rounded-xl text-sm text-red-700">
                <span>⚠</span>
                <span>{issue.message}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Suggestions */}
      {suggestions.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-sm font-semibold text-slate-700">Sugerencias ({suggestions.length})</h3>
          {suggestions.map(s => (
            <ChangePreview key={s.id} suggestion={s} onApprove={handleApprove} onReject={handleReject} />
          ))}
        </div>
      )}

      {/* SEO checklist */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5">
        <h3 className="text-sm font-semibold text-slate-700 mb-3">Lista de verificación SEO local</h3>
        <div className="grid grid-cols-2 gap-2 text-sm">
          {[
            'Tienda verificada en Google Search Console',
            'Sitemap enviado a Google',
            'robots.txt accesible',
            'Google Business Profile vinculado al sitio',
            'Nombre, dirección y teléfono consistentes (NAP)',
            'Tienda cargando correctamente en móvil',
            'URLs amigables (sin caracteres raros)',
            'Imágenes optimizadas (no más de 1 MB)',
            'Nombre de marca en título de todas las páginas',
            'Palabras clave locales en descripción'
          ].map((item, i) => (
            <div key={i} className="flex items-center gap-2 p-2">
              <div className="w-4 h-4 border-2 border-slate-200 rounded shrink-0" />
              <span className="text-slate-600">{item}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function Field ({ label, value, minLen = 0, maxLen = Infinity }) {
  const len   = (value || '').length
  const empty = !value || len === 0
  const ok    = !empty && len >= minLen && len <= maxLen

  return (
    <div className="flex items-start gap-3">
      <span className={`text-sm mt-0.5 shrink-0 ${ok ? 'text-green-600' : empty ? 'text-red-500' : 'text-amber-500'}`}>
        {ok ? '✓' : empty ? '✗' : '!'}
      </span>
      <div className="flex-1 min-w-0">
        <p className="text-xs font-medium text-slate-500">{label}</p>
        {value
          ? <p className="text-sm text-slate-700 line-clamp-2 mt-0.5">{value}</p>
          : <p className="text-xs text-red-400 italic mt-0.5">Sin valor</p>}
      </div>
      {!empty && (
        <span className="text-xs text-slate-400 shrink-0 mt-1">{len} chars</span>
      )}
    </div>
  )
}
