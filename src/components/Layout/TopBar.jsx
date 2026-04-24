import React, { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'

const TITLES = {
  '/':                 'Inicio',
  '/products':         'Productos',
  '/categories':       'Categorías',
  '/homepage':         'Homepage SEO',
  '/search-console':   'Google Search Console',
  '/business-profile': 'Google Business Profile',
  '/tasks':            'Cambios pendientes',
  '/backups':          'Respaldos',
  '/settings':         'Configuración'
}

const api = window.electronAPI

export default function TopBar ({ onMenuToggle }) {
  const location = useLocation()
  const [pending, setPending] = useState(0)

  const title = TITLES[location.pathname] ||
    (location.pathname.startsWith('/products/') ? 'Detalle de producto' : 'Materia SEO')

  useEffect(() => {
    loadPending()
    const interval = setInterval(loadPending, 30_000)
    return () => clearInterval(interval)
  }, [])

  async function loadPending () {
    try {
      const stats = await api.seo.getStats()
      setPending(stats.suggestions?.approved || 0)
    } catch {}
  }

  return (
    <header className="drag-region h-12 bg-white border-b border-slate-200 flex items-center px-4 gap-4 shrink-0">
      <div className="no-drag flex items-center gap-3 flex-1">
        <h1 className="text-sm font-semibold text-slate-700">{title}</h1>
      </div>
      {pending > 0 && (
        <a href="#/tasks" className="no-drag flex items-center gap-1.5 px-3 py-1 bg-amber-50 border border-amber-200 rounded-full text-xs text-amber-700 font-medium hover:bg-amber-100">
          <span className="w-2 h-2 bg-amber-500 rounded-full animate-pulse" />
          {pending} cambio{pending !== 1 ? 's' : ''} esperando aprobación
        </a>
      )}
    </header>
  )
}
