import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import SEOScore, { scoreColor } from '../common/SEOScore'

const api = window.electronAPI

export default function Dashboard () {
  const [stats,   setStats]   = useState(null)
  const [audit,   setAudit]   = useState(null)
  const [gscOk,   setGscOk]   = useState(false)
  const [gbpOk,   setGbpOk]   = useState(false)
  const [syncing, setSyncing] = useState(false)
  const [auditRunning, setAuditRunning] = useState(false)
  const [msg,     setMsg]     = useState('')
  const [error,   setError]   = useState('')

  useEffect(() => { load() }, [])

  async function load () {
    try {
      const [s, a, gsc, gbp] = await Promise.all([
        api.seo.getStats(),
        api.seo.getAuditResults(),
        api.gsc.isConnected(),
        api.gbp.isConnected()
      ])
      setStats(s)
      setAudit(a)
      setGscOk(gsc)
      setGbpOk(gbp)
    } catch (e) {
      setError('Error al cargar el dashboard: ' + e.message)
    }
  }

  async function handleSync () {
    setSyncing(true); setError(''); setMsg('')
    try {
      setMsg('Sincronizando tienda…')
      await api.tiendanube.syncStore()
      setMsg('Sincronizando productos…')
      await api.tiendanube.syncProducts()
      setMsg('Sincronizando categorías…')
      await api.tiendanube.syncCategories()
      setMsg('Sincronización completa')
      await load()
    } catch (e) { setError(e.message) }
    setSyncing(false)
  }

  async function handleAudit () {
    setAuditRunning(true); setError(''); setMsg('')
    try {
      setMsg('Ejecutando auditoría…')
      await api.seo.runAudit()
      setMsg('Generando sugerencias…')
      await api.seo.generateSuggestions()
      setMsg('Auditoría completada')
      await load()
    } catch (e) { setError(e.message) }
    setAuditRunning(false)
  }

  const avgScore = stats?.products?.avgScore || 0
  const { text: scoreText } = scoreColor(avgScore)

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h2 className="text-2xl font-bold text-slate-800">Dashboard SEO</h2>
          <p className="text-sm text-slate-500 mt-0.5">
            {audit?.lastRun?.completed_at
              ? `Última auditoría: ${new Date(audit.lastRun.completed_at).toLocaleString('es-AR')}`
              : 'Sin auditoría ejecutada aún'}
          </p>
        </div>
        <div className="flex gap-2">
          <button onClick={handleSync} disabled={syncing}
            className="px-4 py-2 border border-slate-200 rounded-xl text-sm font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50">
            {syncing ? '⟳ Sincronizando…' : '⟳ Sincronizar tienda'}
          </button>
          <button onClick={handleAudit} disabled={auditRunning}
            className="px-4 py-2 bg-brand-600 text-white rounded-xl text-sm font-medium hover:bg-brand-700 disabled:opacity-50">
            {auditRunning ? '⟳ Auditando…' : '▶ Ejecutar auditoría'}
          </button>
        </div>
      </div>

      {error && <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700">{error}</div>}
      {msg   && <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl text-sm text-blue-700">{msg}</div>}

      {/* Score cards */}
      <div className="grid grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl p-5 border border-slate-200 flex flex-col items-center gap-3">
          <SEOScore score={avgScore} size="lg" />
          <div className="text-center">
            <p className="text-sm font-semibold text-slate-700">Puntaje SEO promedio</p>
            <p className="text-xs text-slate-400">{stats?.products?.total || 0} productos</p>
          </div>
        </div>

        <StatCard
          label="Problemas críticos"
          value={stats?.products?.critical || 0}
          sub="productos con puntaje < 40"
          color={stats?.products?.critical > 0 ? 'red' : 'green'}
          href="/products?filter=issues"
        />
        <StatCard
          label="Sin título SEO"
          value={stats?.products?.noTitle || 0}
          sub="productos sin título SEO"
          color={stats?.products?.noTitle > 0 ? 'amber' : 'green'}
          href="/products?filter=no-title"
        />
        <StatCard
          label="Sin meta descripción"
          value={stats?.products?.noMeta || 0}
          sub="productos sin meta desc."
          color={stats?.products?.noMeta > 0 ? 'amber' : 'green'}
          href="/products?filter=no-description"
        />
      </div>

      {/* Suggestions summary */}
      <div className="grid grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl p-5 border border-slate-200">
          <p className="text-xs font-medium text-slate-400 uppercase tracking-wide mb-3">Sugerencias SEO</p>
          <div className="space-y-3">
            <div className="flex justify-between items-center">
              <span className="text-sm text-slate-600">Pendientes de revisión</span>
              <span className="font-bold text-slate-800">{stats?.suggestions?.pending || 0}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-slate-600">Aprobadas, por aplicar</span>
              <span className="font-bold text-amber-600">{stats?.suggestions?.approved || 0}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-sm text-slate-600">Aplicadas</span>
              <span className="font-bold text-green-600">{stats?.suggestions?.applied || 0}</span>
            </div>
          </div>
          <div className="mt-4 flex gap-2">
            <Link to="/products" className="flex-1 text-center py-2 text-xs border border-slate-200 rounded-lg text-slate-600 hover:bg-slate-50 font-medium">
              Ver productos
            </Link>
            <Link to="/tasks" className="flex-1 text-center py-2 text-xs bg-brand-600 text-white rounded-lg hover:bg-brand-700 font-medium">
              Ver cambios
            </Link>
          </div>
        </div>

        {/* Score distribution */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200">
          <p className="text-xs font-medium text-slate-400 uppercase tracking-wide mb-3">Distribución de puntajes</p>
          {audit?.scoreDistribution ? (
            <div className="space-y-2">
              {[
                { label: 'Excelente (90-100)', count: audit.scoreDistribution.excellent, color: 'bg-emerald-500' },
                { label: 'Bueno (70-89)',      count: audit.scoreDistribution.good,      color: 'bg-green-500'  },
                { label: 'Mejorar (40-69)',     count: audit.scoreDistribution.needs_work,color: 'bg-amber-500' },
                { label: 'Crítico (0-39)',      count: audit.scoreDistribution.critical,  color: 'bg-red-500'   }
              ].map(({ label, count, color }) => {
                const total = (audit?.totalProducts || 0) + (audit?.totalCategories || 0) + 1
                const pct   = total > 0 ? Math.round((count / total) * 100) : 0
                return (
                  <div key={label}>
                    <div className="flex justify-between text-xs text-slate-500 mb-1">
                      <span>{label}</span>
                      <span>{count}</span>
                    </div>
                    <div className="h-1.5 bg-slate-100 rounded-full">
                      <div className={`h-1.5 ${color} rounded-full transition-all`} style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                )
              })}
            </div>
          ) : (
            <p className="text-sm text-slate-400 text-center py-4">Ejecutá una auditoría primero</p>
          )}
        </div>

        {/* Integrations status */}
        <div className="bg-white rounded-2xl p-5 border border-slate-200">
          <p className="text-xs font-medium text-slate-400 uppercase tracking-wide mb-3">Integraciones</p>
          <div className="space-y-3">
            <IntegrationStatus label="Tiendanube" ok={true} href="/settings" />
            <IntegrationStatus label="Google Search Console" ok={gscOk} href="/search-console" />
            <IntegrationStatus label="Google Business Profile" ok={gbpOk} href="/business-profile" />
          </div>
          <div className="mt-4 p-3 bg-blue-50 border border-blue-100 rounded-xl">
            <p className="text-xs text-blue-700">
              <strong>Diagnóstico de marca:</strong> Si "Materia insumos pasteleros" no aparece en Google,
              revisá <Link to="/search-console" className="underline">Search Console</Link> y{' '}
              <Link to="/homepage" className="underline">Homepage SEO</Link>.
            </p>
          </div>
        </div>
      </div>

      {/* Priority items */}
      <PriorityItems stats={stats} />
    </div>
  )
}

function StatCard ({ label, value, sub, color, href }) {
  const colors = {
    red:   'text-red-600 bg-red-50 border-red-100',
    amber: 'text-amber-600 bg-amber-50 border-amber-100',
    green: 'text-emerald-600 bg-emerald-50 border-emerald-100'
  }
  return (
    <Link to={href || '#'} className={`block p-5 rounded-2xl border ${colors[color] || colors.green} hover:opacity-80`}>
      <p className="text-4xl font-bold mb-1">{value}</p>
      <p className="text-sm font-semibold">{label}</p>
      <p className="text-xs opacity-70 mt-0.5">{sub}</p>
    </Link>
  )
}

function IntegrationStatus ({ label, ok, href }) {
  return (
    <Link to={href} className="flex items-center justify-between hover:opacity-80">
      <span className="text-sm text-slate-600">{label}</span>
      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${ok ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-500'}`}>
        {ok ? '● Conectado' : '○ No conectado'}
      </span>
    </Link>
  )
}

function PriorityItems ({ stats }) {
  const items = []
  if (stats?.products?.critical > 0)
    items.push({ priority: 1, text: `${stats.products.critical} productos con puntaje crítico (< 40)`, href: '/products?filter=issues', color: 'red' })
  if (stats?.products?.noTitle > 0)
    items.push({ priority: 1, text: `${stats.products.noTitle} productos sin título SEO`, href: '/products?filter=no-title', color: 'red' })
  if (stats?.products?.noMeta > 0)
    items.push({ priority: 2, text: `${stats.products.noMeta} productos sin meta descripción`, href: '/products?filter=no-description', color: 'amber' })
  if (stats?.suggestions?.approved > 0)
    items.push({ priority: 1, text: `${stats.suggestions.approved} cambios aprobados esperando ser aplicados`, href: '/tasks', color: 'amber' })

  if (!items.length) return null

  const colorMap = {
    red:   'bg-red-50 border-red-200 text-red-700',
    amber: 'bg-amber-50 border-amber-200 text-amber-700'
  }

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5">
      <h3 className="text-sm font-semibold text-slate-700 mb-3">Acciones prioritarias</h3>
      <div className="space-y-2">
        {items.map((item, i) => (
          <Link key={i} to={item.href}
            className={`flex items-center gap-3 p-3 rounded-xl border text-sm font-medium ${colorMap[item.color]} hover:opacity-80`}>
            <span className="w-5 h-5 rounded-full border-2 border-current flex items-center justify-center text-xs font-bold shrink-0">
              {item.priority}
            </span>
            {item.text}
            <span className="ml-auto">→</span>
          </Link>
        ))}
      </div>
    </div>
  )
}
