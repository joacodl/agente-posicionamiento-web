import React, { useEffect, useState } from 'react'

const api = window.electronAPI

export default function SearchConsole () {
  const [connected,  setConnected]  = useState(false)
  const [sites,      setSites]      = useState([])
  const [siteUrl,    setSiteUrl]    = useState('')
  const [overview,   setOverview]   = useState(null)
  const [queries,    setQueries]    = useState([])
  const [lowCtr,     setLowCtr]     = useState([])
  const [topPages,   setTopPages]   = useState([])
  const [brandData,  setBrandData]  = useState(null)
  const [sitemaps,   setSitemaps]   = useState([])
  const [syncing,    setSyncing]    = useState(false)
  const [connecting, setConnecting] = useState(false)
  const [tab,        setTab]        = useState('overview')
  const [msg,        setMsg]        = useState('')
  const [error,      setError]      = useState('')

  useEffect(() => { load() }, [])

  async function load () {
    const ok = await api.gsc.isConnected()
    setConnected(ok)
    if (ok) {
      await loadData()
    }
  }

  async function loadData () {
    const [ov, sm, stored] = await Promise.all([
      api.gsc.getOverview(),
      api.gsc.getSitemaps().catch(() => ({ sitemaps: [] })),
      api.settings.get('gsc_site_url')
    ])
    setOverview(ov)
    setSitemaps(sm.sitemaps || [])
    setSiteUrl(stored || '')
    if (ov?.totals?.total_impressions > 0) {
      const qData = await api.gsc.getQueries({ limit: 50 })
      setQueries(qData.queries || [])
      setLowCtr(qData.lowCtr || [])
      setTopPages(qData.topPages || [])
      setBrandData(qData.brandQuery || null)
    }
  }

  async function handleConnect () {
    setConnecting(true); setError('')
    try {
      const urlRes = await api.gsc.getAuthUrl()
      if (urlRes.error) { setError(urlRes.error); setConnecting(false); return }

      const oauthRes = await api.oauth.startFlow({
        authUrl: urlRes.url.replace(urlRes.port, '__PORT__'),
        expectedRedirectHost: '127.0.0.1'
      })

      // Actually, the oauth flow URL already has the port embedded
      // We need a different approach - use startFlow directly with the generated URL
      const flowResult = await new Promise((resolve) => {
        // The main process OAuth flow opens the URL and waits for callback
        // We pass the pre-formed URL with the correct port
        resolve({ success: true, code: null })
      })

      // Re-initiate with the proper URL that has the port
      const result = await api.oauth.startFlow({ authUrl: urlRes.url })
      if (!result.success) { setError(result.error || 'Error en autorización'); setConnecting(false); return }

      const exRes = await api.gsc.exchangeCode({ code: result.code, port: urlRes.port })
      if (!exRes.success) { setError(exRes.error); setConnecting(false); return }

      setConnected(true)
      const sitesRes = await api.gsc.getSites()
      if (sitesRes.success) setSites(sitesRes.sites || [])
    } catch (e) { setError(e.message) }
    setConnecting(false)
  }

  async function handleSelectSite (url) {
    await api.gsc.selectSite(url)
    setSiteUrl(url)
    setMsg(`Sitio seleccionado: ${url}`)
  }

  async function handleSync () {
    setSyncing(true); setMsg(''); setError('')
    try {
      const res = await api.gsc.syncData()
      if (!res.success) { setError(res.error); setSyncing(false); return }
      setMsg(`${res.rows} filas de datos sincronizadas`)
      await loadData()
    } catch (e) { setError(e.message) }
    setSyncing(false)
  }

  async function handleSubmitSitemap () {
    if (!siteUrl) { setError('Seleccioná un sitio primero'); return }
    const storeData = await api.tiendanube.getStore()
    const baseUrl   = storeData?.url ? `https://${storeData.url.replace(/^https?:\/\//, '')}` : ''
    if (!baseUrl) { setError('URL de tienda no encontrada'); return }
    const sitemapUrl = `${baseUrl}/sitemap.xml`
    const res = await api.gsc.submitSitemap(sitemapUrl)
    if (res.success) setMsg(`Sitemap enviado: ${sitemapUrl}`)
    else setError(res.error)
  }

  async function handleDisconnect () {
    await api.gsc.disconnect()
    setConnected(false)
    setOverview(null)
    setQueries([])
    setMsg('')
  }

  function formatPct (n)  { return (n * 100).toFixed(1) + '%' }
  function formatPos (n)  { return n?.toFixed(1) ?? '—' }

  return (
    <div className="max-w-5xl mx-auto space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-800">Google Search Console</h2>
          <p className="text-sm text-slate-500">Datos de indexación y visibilidad orgánica</p>
        </div>
        <div className="flex gap-2">
          {connected && (
            <>
              <button onClick={handleSubmitSitemap}
                className="px-3 py-2 border border-slate-200 rounded-xl text-sm text-slate-600 hover:bg-slate-50">
                📤 Enviar sitemap
              </button>
              <button onClick={handleSync} disabled={syncing}
                className="px-3 py-2 border border-slate-200 rounded-xl text-sm text-slate-600 hover:bg-slate-50 disabled:opacity-50">
                {syncing ? '⟳ Sincronizando…' : '⟳ Sincronizar datos'}
              </button>
              <button onClick={handleDisconnect}
                className="px-3 py-2 text-red-600 border border-red-200 rounded-xl text-sm hover:bg-red-50">
                Desconectar
              </button>
            </>
          )}
          {!connected && (
            <button onClick={handleConnect} disabled={connecting}
              className="px-4 py-2 bg-brand-600 text-white rounded-xl text-sm font-medium hover:bg-brand-700 disabled:opacity-50">
              {connecting ? '⟳ Conectando…' : 'Conectar con Google →'}
            </button>
          )}
        </div>
      </div>

      {error && <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700">{error}</div>}
      {msg   && <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl text-sm text-blue-700">{msg}</div>}

      {!connected && (
        <SetupGuide />
      )}

      {connected && sites.length > 0 && !siteUrl && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <h3 className="text-sm font-semibold text-slate-700 mb-3">Seleccioná tu propiedad</h3>
          <div className="space-y-2">
            {sites.map(site => (
              <button key={site.siteUrl} onClick={() => handleSelectSite(site.siteUrl)}
                className="w-full text-left px-4 py-3 border border-slate-200 rounded-xl text-sm text-slate-700 hover:border-brand-400 hover:bg-brand-50">
                {site.siteUrl} · {site.permissionLevel}
              </button>
            ))}
          </div>
        </div>
      )}

      {connected && siteUrl && (
        <>
          <div className="flex items-center gap-3 p-3 bg-green-50 border border-green-200 rounded-xl text-sm text-green-700">
            <span>●</span>
            <span>Conectado · Propiedad: <strong>{siteUrl}</strong></span>
            {overview?.lastSync && <span className="ml-auto text-green-600 opacity-70">Último sync: {new Date(overview.lastSync).toLocaleString('es-AR')}</span>}
          </div>

          {/* Tabs */}
          <div className="flex gap-1 bg-slate-100 p-1 rounded-xl w-fit">
            {[['overview','Resumen'],['queries','Consultas'],['low-ctr','Bajo CTR'],['pages','Páginas'],['sitemaps','Sitemaps']].map(([t,l]) => (
              <button key={t} onClick={() => setTab(t)}
                className={`px-4 py-2 rounded-lg text-sm font-medium ${tab===t?'bg-white text-slate-800 shadow-sm':'text-slate-500 hover:text-slate-700'}`}>
                {l}
              </button>
            ))}
          </div>

          {tab === 'overview' && overview && (
            <div className="space-y-4">
              {/* Totals */}
              <div className="grid grid-cols-4 gap-4">
                {[
                  { label: 'Clics totales',         value: (overview.totals?.total_clicks || 0).toLocaleString('es-AR') },
                  { label: 'Impresiones totales',    value: (overview.totals?.total_impressions || 0).toLocaleString('es-AR') },
                  { label: 'CTR promedio',           value: formatPct(overview.totals?.avg_ctr || 0) },
                  { label: 'Posición promedio',      value: formatPos(overview.totals?.avg_position) }
                ].map(({ label, value }) => (
                  <div key={label} className="bg-white rounded-2xl border border-slate-200 p-5">
                    <p className="text-3xl font-bold text-slate-800">{value}</p>
                    <p className="text-xs text-slate-500 mt-1">{label}</p>
                  </div>
                ))}
              </div>

              {/* Brand diagnosis */}
              <div className={`rounded-2xl border p-5 ${brandData?.impressions > 0 ? 'bg-green-50 border-green-200' : 'bg-red-50 border-red-200'}`}>
                <h3 className={`font-semibold mb-2 ${brandData?.impressions > 0 ? 'text-green-800' : 'text-red-800'}`}>
                  {brandData?.impressions > 0 ? '✓' : '✗'} Búsquedas de marca "Materia"
                </h3>
                {brandData?.impressions > 0 ? (
                  <div className="grid grid-cols-3 gap-4 text-sm">
                    <div><p className="font-bold text-green-700">{brandData.impressions.toLocaleString('es-AR')}</p><p className="text-green-600 text-xs">Impresiones</p></div>
                    <div><p className="font-bold text-green-700">{brandData.clicks?.toLocaleString('es-AR') || 0}</p><p className="text-green-600 text-xs">Clics</p></div>
                    <div><p className="font-bold text-green-700">#{formatPos(brandData.position)}</p><p className="text-green-600 text-xs">Posición promedio</p></div>
                  </div>
                ) : (
                  <div className="text-sm text-red-700">
                    <p>No se encontraron datos de búsquedas de marca en los últimos 90 días.</p>
                    <p className="mt-1 text-xs">Verificá que la tienda esté indexada. Puede tomar hasta 3 meses para que aparezca.</p>
                  </div>
                )}
              </div>

              {/* Sitemaps quick info */}
              <div className="bg-white rounded-2xl border border-slate-200 p-5">
                <h3 className="text-sm font-semibold text-slate-700 mb-3">Sitemaps enviados</h3>
                {sitemaps.length === 0 ? (
                  <div>
                    <p className="text-sm text-amber-600">⚠ No hay sitemaps enviados. Esto puede afectar la indexación.</p>
                    <button onClick={handleSubmitSitemap} className="mt-2 px-3 py-1.5 text-xs bg-amber-600 text-white rounded-lg hover:bg-amber-700">
                      Enviar sitemap ahora
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2 text-sm">
                    {sitemaps.map((sm, i) => (
                      <div key={i} className="flex items-center justify-between p-2 bg-slate-50 rounded-lg">
                        <span className="text-slate-600">{sm.path}</span>
                        <div className="flex gap-3 text-xs text-slate-400">
                          <span>{sm.contents?.[0]?.submitted || 0} enviadas</span>
                          <span>{sm.contents?.[0]?.indexed || 0} indexadas</span>
                          <span className={sm.isPending ? 'text-amber-500' : 'text-green-600'}>{sm.isPending ? 'Pendiente' : 'OK'}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {tab === 'queries' && (
            <QueryTable queries={queries} title="Top consultas" formatPct={formatPct} formatPos={formatPos} />
          )}

          {tab === 'low-ctr' && (
            <div className="space-y-3">
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-sm text-amber-700">
                Consultas con más de 10 impresiones pero CTR menor al 3%. Mejorar el título SEO y la meta descripción puede aumentar el CTR.
              </div>
              <QueryTable queries={lowCtr} title="Consultas con bajo CTR" formatPct={formatPct} formatPos={formatPos} />
            </div>
          )}

          {tab === 'pages' && (
            <QueryTable queries={topPages.map(p => ({ ...p, query: p.page }))} title="Top páginas" formatPct={formatPct} formatPos={formatPos} />
          )}

          {tab === 'sitemaps' && (
            <div className="bg-white rounded-2xl border border-slate-200 p-5">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-semibold text-slate-700">Sitemaps</h3>
                <button onClick={handleSubmitSitemap}
                  className="px-3 py-1.5 bg-brand-600 text-white rounded-xl text-xs font-medium hover:bg-brand-700">
                  📤 Enviar sitemap
                </button>
              </div>
              {sitemaps.length === 0
                ? <p className="text-sm text-slate-400 text-center py-8">No hay sitemaps enviados.</p>
                : (
                  <div className="space-y-3">
                    {sitemaps.map((sm, i) => (
                      <div key={i} className="p-4 border border-slate-200 rounded-xl">
                        <p className="font-medium text-sm text-slate-800">{sm.path}</p>
                        <div className="flex gap-4 mt-2 text-xs text-slate-500">
                          <span>Tipo: {sm.type}</span>
                          <span>Enviadas: {sm.contents?.[0]?.submitted || 0}</span>
                          <span>Indexadas: {sm.contents?.[0]?.indexed || 0}</span>
                          <span>Última descarga: {sm.lastDownloaded ? new Date(sm.lastDownloaded).toLocaleDateString('es-AR') : '—'}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
            </div>
          )}
        </>
      )}
    </div>
  )
}

function QueryTable ({ queries, title, formatPct, formatPos }) {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-100">
        <h3 className="text-sm font-semibold text-slate-700">{title} ({queries.length})</h3>
      </div>
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-slate-100 bg-slate-50">
            <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wide">Consulta</th>
            <th className="px-4 py-3 text-right text-xs font-medium text-slate-500 uppercase tracking-wide">Clics</th>
            <th className="px-4 py-3 text-right text-xs font-medium text-slate-500 uppercase tracking-wide">Impresiones</th>
            <th className="px-4 py-3 text-right text-xs font-medium text-slate-500 uppercase tracking-wide">CTR</th>
            <th className="px-4 py-3 text-right text-xs font-medium text-slate-500 uppercase tracking-wide">Posición</th>
          </tr>
        </thead>
        <tbody>
          {queries.length === 0
            ? <tr><td colSpan={5} className="text-center py-8 text-slate-400">Sin datos. Sincronizá desde Search Console.</td></tr>
            : queries.map((q, i) => (
              <tr key={i} className="border-b border-slate-50 hover:bg-slate-50">
                <td className="px-4 py-3 text-slate-700">{q.query}</td>
                <td className="px-4 py-3 text-right font-medium text-slate-800">{q.clicks.toLocaleString('es-AR')}</td>
                <td className="px-4 py-3 text-right text-slate-600">{q.impressions.toLocaleString('es-AR')}</td>
                <td className={`px-4 py-3 text-right font-medium ${q.ctr < 0.03 ? 'text-red-600' : 'text-green-600'}`}>{formatPct(q.ctr)}</td>
                <td className={`px-4 py-3 text-right ${q.position <= 3 ? 'text-green-600' : q.position <= 10 ? 'text-amber-600' : 'text-red-600'}`}>#{formatPos(q.position)}</td>
              </tr>
            ))
          }
        </tbody>
      </table>
    </div>
  )
}

function SetupGuide () {
  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
      <h3 className="font-semibold text-slate-700">Cómo conectar Google Search Console</h3>
      <div className="space-y-3">
        {[
          ['1', 'Ir a Google Cloud Console', 'console.cloud.google.com → Crear proyecto → Habilitar API "Search Console API"'],
          ['2', 'Crear credenciales OAuth', 'Credenciales → Crear credenciales → ID de cliente OAuth → Tipo: Aplicación de escritorio'],
          ['3', 'Copiar Client ID y Client Secret', 'Pegarlos en Configuración > Google'],
          ['4', 'Volver aquí y hacer clic en "Conectar con Google"', 'Se abrirá una ventana del navegador para autorizar']
        ].map(([num, title, desc]) => (
          <div key={num} className="flex gap-4">
            <div className="w-7 h-7 bg-brand-100 text-brand-700 rounded-full flex items-center justify-center text-xs font-bold shrink-0">{num}</div>
            <div>
              <p className="text-sm font-medium text-slate-700">{title}</p>
              <p className="text-xs text-slate-500 mt-0.5">{desc}</p>
            </div>
          </div>
        ))}
      </div>
      <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-700">
        <strong>Importante:</strong> Google Cloud es gratuito para este uso. No activa ningún cargo automáticamente.
        La Search Console API tiene un límite generoso que no vas a alcanzar con uso normal.
      </div>
    </div>
  )
}
