import React from 'react'

const FIELD_LABELS = {
  seo_title:       'Título SEO',
  seo_description: 'Meta descripción',
  description:     'Descripción del producto',
  name:            'Nombre',
  tags:            'Etiquetas',
  images_alt:      'Alt text de imágenes'
}

const IMPACT_COLORS = {
  high:   'text-red-600 bg-red-50 border-red-200',
  medium: 'text-amber-600 bg-amber-50 border-amber-200',
  low:    'text-blue-600 bg-blue-50 border-blue-200'
}

const IMPACT_LABELS = {
  high:   'Impacto alto',
  medium: 'Impacto medio',
  low:    'Impacto bajo'
}

export default function ChangePreview ({ suggestion, onApprove, onReject, compact = false }) {
  const { field, current_value, suggested_value, reason, impact, entity_name, entity_type, source } = suggestion
  const fieldLabel  = FIELD_LABELS[field]  || field
  const impactClass = IMPACT_COLORS[impact] || IMPACT_COLORS.medium
  const impactLabel = IMPACT_LABELS[impact] || impact

  const displayValue = (val) => {
    if (!val || val === 'null' || val === '[]') return <em className="text-slate-400">Vacío</em>
    try {
      const parsed = JSON.parse(val)
      if (Array.isArray(parsed)) return parsed.join(', ') || <em className="text-slate-400">Vacío</em>
    } catch {}
    return val
  }

  if (compact) {
    return (
      <div className="border border-slate-200 rounded-xl p-4 hover:border-slate-300 bg-white">
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xs font-medium text-slate-500 uppercase tracking-wide">{fieldLabel}</span>
              <span className={`text-xs px-2 py-0.5 rounded-full border font-medium ${impactClass}`}>{impactLabel}</span>
              {source === 'ai' && (
                <span className="text-xs px-2 py-0.5 rounded-full bg-purple-50 text-purple-600 border border-purple-200 font-medium">✨ IA</span>
              )}
            </div>
            <p className="text-xs text-slate-500 truncate">{entity_type} · {entity_name}</p>
            <p className="text-sm text-slate-700 mt-1 line-clamp-2">{displayValue(suggested_value)}</p>
          </div>
          {(onApprove || onReject) && (
            <div className="flex gap-2 shrink-0">
              {onReject  && <button onClick={() => onReject(suggestion.id)}  className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50">Rechazar</button>}
              {onApprove && <button onClick={() => onApprove(suggestion.id)} className="px-3 py-1.5 text-xs rounded-lg bg-brand-600 text-white hover:bg-brand-700">Aprobar</button>}
            </div>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="border border-slate-200 rounded-2xl overflow-hidden bg-white hover:shadow-sm">
      <div className="px-5 py-4 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-medium text-slate-800">{fieldLabel}</span>
              <span className={`text-xs px-2 py-0.5 rounded-full border font-medium ${impactClass}`}>{impactLabel}</span>
              {source === 'ai' && (
                <span className="text-xs px-2 py-0.5 rounded-full bg-purple-50 text-purple-600 border border-purple-200 font-medium">✨ Generado con IA</span>
              )}
            </div>
            <p className="text-xs text-slate-500 mt-0.5">{entity_type === 'product' ? 'Producto' : entity_type === 'category' ? 'Categoría' : 'Tienda'} · {entity_name}</p>
          </div>
        </div>
        {(onApprove || onReject) && (
          <div className="flex gap-2">
            {onReject  && <button onClick={() => onReject(suggestion.id)}  className="px-4 py-2 text-sm rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 font-medium">Rechazar</button>}
            {onApprove && <button onClick={() => onApprove(suggestion.id)} className="px-4 py-2 text-sm rounded-xl bg-brand-600 text-white hover:bg-brand-700 font-medium">Aprobar</button>}
          </div>
        )}
      </div>
      <div className="p-5 grid grid-cols-2 gap-4">
        <div>
          <p className="text-xs font-medium text-slate-400 uppercase tracking-wide mb-2">Valor actual</p>
          <div className="p-3 bg-red-50 border border-red-100 rounded-xl text-sm text-slate-700 min-h-[60px]">
            {displayValue(current_value)}
          </div>
        </div>
        <div>
          <p className="text-xs font-medium text-slate-400 uppercase tracking-wide mb-2">Valor propuesto</p>
          <div className="p-3 bg-green-50 border border-green-100 rounded-xl text-sm text-slate-700 min-h-[60px]">
            {displayValue(suggested_value)}
          </div>
        </div>
      </div>
      <div className="px-5 pb-4">
        <p className="text-xs font-medium text-slate-400 uppercase tracking-wide mb-1">Razón</p>
        <p className="text-sm text-slate-600">{reason}</p>
      </div>
    </div>
  )
}
