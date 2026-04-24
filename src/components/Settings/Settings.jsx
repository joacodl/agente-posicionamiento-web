import React, { useEffect, useState } from 'react'

const api = window.electronAPI

export default function Settings () {
  const [settings,   setSettings]   = useState({})
  const [tab,        setTab]        = useState('tiendanube')
  const [busy,       setBusy]       = useState(false)
  const [msg,        setMsg]        = useState('')
  const [error,      setError]      = useState('')
  const [paths,      setPaths]      = useState({})
  const [version,    setVersion]    = useState('')

  // Tiendanube
  const [storeId, setStoreId] = useState('')
  const [token,   setToken]   = useState('')

  // Google
  const [clientId,  setClientId]  = useState('')
  const [clientSec, setClientSec] = useState('')

  // AI
  const [anthropicKey, setAnthropicKey] = useState('')

  useEffect(() => { loadSettings() }, [])

  async function loadSettings () {
    try {
      const [s, p, v] = await Promise.all([
        api.settings.getAll(),
        api.app.getPaths(),
        api.app.getVersion()
      ])
      setSettings(s)
      setPaths(p)
      setVersion(v)
      // Pre-fill non-secret fields
      const rawStoreId = await api.settings.get('tiendanube_store_id')
      const rawCid     = await api.settings.get('google_client_id')
      if (rawStoreId) setStoreId(rawStoreId)
      if (rawCid)     setClientId(rawCid)
    } catch (e) { console.error(e) }
  }

  async function saveTiendanube () {
    if (!storeId.trim()) { setError('El Store ID es requerido'); return }
    setBusy(true); setMsg(''); setError('')
    try {
      // Test first
      if (token.trim()) {
        const res = await api.tiendanube.testConnection({ storeId: storeId.trim(), token: token.trim() })
        if (!res.success) { setError(res.error); setBusy(false); return }
        await api.settings.set('tiendanube_token', token.trim())
        setMsg(`Tiendanube conectado: ${res.storeName}`)
      }
      await api.settings.set('tiendanube_store_id', storeId.trim())
      if (!token.trim()) setMsg('Store ID guardado')
    } catch (e) { setError(e.message) }
    setBusy(false)
  }

  async function saveGoogle () {
    setBusy(true); setMsg(''); setError('')
    try {
      if (clientId.trim())  await api.settings.set('google_client_id', clientId.trim())
      if (clientSec.trim()) await api.settings.set('google_client_secret', clientSec.trim())
      setMsg('Credenciales de Google guardadas')
    } catch (e) { setError(e.message) }
    setBusy(false)
  }

  async function saveAI () {
    setBusy(true); setMsg(''); setError('')
    try {
      if (anthropicKey.trim()) {
        await api.settings.set('anthropic_key', anthropicKey.trim())
        setMsg('Clave de API de IA guardada')
      } else {
        await api.settings.delete('anthropic_key')
        setMsg('Clave de API eliminada')
      }
    } catch (e) { setError(e.message) }
    setBusy(false)
  }

  async function disconnectGoogle (service) {
    if (service === 'gsc') await api.gsc.disconnect()
    else await api.gbp.disconnect()
    setMsg(`${service === 'gsc' ? 'Google Search Console' : 'Google Business Profile'} desconectado`)
    await loadSettings()
  }

  const tabs = [
    { id: 'tiendanube', label: 'Tiendanube'       },
    { id: 'google',     label: 'Google'            },
    { id: 'ai',         label: 'Inteligencia Artificial' },
    { id: 'about',      label: 'Acerca de'         }
  ]

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div>
        <h2 className="text-xl font-bold text-slate-800">Configuración</h2>
        <p className="text-sm text-slate-500">Conectá tu tienda y servicios</p>
      </div>

      {error && <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700">{error}</div>}
      {msg   && <div className="p-3 bg-green-50 border border-green-200 rounded-xl text-sm text-green-700">{msg}</div>}

      <div className="flex gap-1 bg-slate-100 p-1 rounded-xl w-fit">
        {tabs.map(t => (
          <button key={t.id} onClick={() => setTab(t.id)}
            className={`px-4 py-2 rounded-lg text-sm font-medium ${tab===t.id?'bg-white text-slate-800 shadow-sm':'text-slate-500 hover:text-slate-700'}`}>
            {t.label}
          </button>
        ))}
      </div>

      {/* Tiendanube */}
      {tab === 'tiendanube' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
          <div>
            <h3 className="font-semibold text-slate-700 mb-1">Tiendanube / Nuvemshop</h3>
            <p className="text-sm text-slate-500">
              Encontrás las credenciales en: Admin Tiendanube → Mi cuenta → Credenciales API
            </p>
          </div>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Store ID</label>
              <input type="text" value={storeId} onChange={e => setStoreId(e.target.value)}
                placeholder="ej: 1234567"
                className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-500" />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Access Token (nuevo o reemplazar)</label>
              <input type="password" value={token} onChange={e => setToken(e.target.value)}
                placeholder="Dejá vacío para mantener el token actual"
                className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-500" />
              <p className="text-xs text-slate-400 mt-1">El token actual está guardado de forma segura y no se muestra por seguridad.</p>
            </div>
          </div>
          <div className="flex gap-3">
            <button onClick={saveTiendanube} disabled={busy}
              className="px-6 py-2.5 bg-brand-600 text-white rounded-xl text-sm font-medium hover:bg-brand-700 disabled:opacity-50">
              {busy ? 'Guardando…' : 'Guardar y verificar'}
            </button>
            <button onClick={() => api.shell.openExternal('https://admin.tiendanube.com')}
              className="px-4 py-2.5 border border-slate-200 text-slate-600 rounded-xl text-sm hover:bg-slate-50">
              Ir al admin →
            </button>
          </div>
          <div className="p-3 bg-slate-50 rounded-xl text-xs text-slate-500">
            <strong>Seguridad:</strong> Tu token se guarda solo en tu Mac, nunca se sube a ningún servidor.
          </div>
        </div>
      )}

      {/* Google */}
      {tab === 'google' && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
            <div>
              <h3 className="font-semibold text-slate-700 mb-1">Credenciales OAuth de Google</h3>
              <p className="text-sm text-slate-500">Necesarias para Search Console y Business Profile</p>
            </div>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Client ID</label>
                <input type="text" value={clientId} onChange={e => setClientId(e.target.value)}
                  placeholder="xxxxxxx.apps.googleusercontent.com"
                  className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-500" />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Client Secret</label>
                <input type="password" value={clientSec} onChange={e => setClientSec(e.target.value)}
                  placeholder="Dejar vacío para mantener el actual"
                  className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-500" />
              </div>
            </div>
            <button onClick={saveGoogle} disabled={busy}
              className="px-6 py-2.5 bg-brand-600 text-white rounded-xl text-sm font-medium hover:bg-brand-700 disabled:opacity-50">
              {busy ? 'Guardando…' : 'Guardar credenciales'}
            </button>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3">
            <h3 className="font-semibold text-slate-700">Estado de conexiones Google</h3>
            <div className="space-y-3">
              <ConnectionRow
                label="Google Search Console"
                connected={!!settings.gsc_access_token && settings.gsc_access_token !== '***MASKED***' ? false : false}
                onConnect={() => {}}
                onDisconnect={() => disconnectGoogle('gsc')}
                href="/search-console"
              />
              <ConnectionRow
                label="Google Business Profile"
                connected={false}
                onConnect={() => {}}
                onDisconnect={() => disconnectGoogle('gbp')}
                href="/business-profile"
              />
            </div>
            <p className="text-xs text-slate-400">Para conectar, ir a la sección correspondiente y hacer clic en "Conectar con Google".</p>
          </div>

          <div className="p-4 bg-blue-50 border border-blue-200 rounded-2xl text-sm text-blue-700">
            <p className="font-medium mb-2">Cómo crear credenciales OAuth en Google Cloud</p>
            <ol className="space-y-1.5 text-xs text-blue-600 list-decimal list-inside">
              <li>Ir a console.cloud.google.com y crear un proyecto nuevo</li>
              <li>APIs y Servicios → Habilitar APIs → buscar "Google Search Console API" → Habilitar</li>
              <li>Credenciales → Crear credenciales → ID de cliente OAuth 2.0</li>
              <li>Tipo de aplicación: Aplicación de escritorio</li>
              <li>Copiar el Client ID y Client Secret aquí</li>
            </ol>
            <p className="text-xs text-blue-500 mt-2">Google Cloud es completamente gratis para este uso.</p>
            <button onClick={() => api.shell.openExternal('https://console.cloud.google.com')}
              className="mt-2 text-xs text-brand-600 underline">
              Abrir Google Cloud Console →
            </button>
          </div>
        </div>
      )}

      {/* AI */}
      {tab === 'ai' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
          <div>
            <h3 className="font-semibold text-slate-700 mb-1">Inteligencia Artificial (opcional)</h3>
            <p className="text-sm text-slate-500">
              Con una clave de API de Anthropic podés generar sugerencias SEO más detalladas con IA.
              La app funciona perfectamente sin esto.
            </p>
          </div>
          <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl text-sm text-amber-700">
            <p className="font-medium">Sobre el costo:</p>
            <ul className="text-xs mt-1 space-y-1 list-disc list-inside text-amber-600">
              <li>Se usa el modelo Claude Haiku (el más económico)</li>
              <li>Costo estimado: ~$0.001 USD por producto analizado</li>
              <li>Para 200 productos: ~$0.20 USD total</li>
              <li>Podés controlar y limitar el gasto en console.anthropic.com</li>
              <li>Nunca se gasta sin que vos lo activés explícitamente</li>
            </ul>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">Clave de API de Anthropic</label>
            <input type="password" value={anthropicKey} onChange={e => setAnthropicKey(e.target.value)}
              placeholder="sk-ant-… (dejar vacío para desactivar)"
              className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-500" />
          </div>
          <button onClick={saveAI} disabled={busy}
            className="px-6 py-2.5 bg-brand-600 text-white rounded-xl text-sm font-medium hover:bg-brand-700 disabled:opacity-50">
            {busy ? 'Guardando…' : 'Guardar'}
          </button>
          <button onClick={() => api.shell.openExternal('https://console.anthropic.com')}
            className="block text-xs text-brand-600 underline">
            Obtener clave en console.anthropic.com →
          </button>
        </div>
      )}

      {/* About */}
      {tab === 'about' && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 text-center space-y-3">
            <div className="w-16 h-16 bg-brand-600 rounded-2xl flex items-center justify-center text-white text-2xl font-bold mx-auto">M</div>
            <h3 className="font-bold text-slate-800 text-xl">Materia SEO Assistant</h3>
            <p className="text-sm text-slate-500">Versión {version}</p>
            <p className="text-xs text-slate-400">Herramienta local de SEO para Materia · Insumos Pasteleros</p>
            <p className="text-xs text-slate-400">Martínez, Buenos Aires, Argentina</p>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <h3 className="text-sm font-semibold text-slate-700">Ubicación de archivos</h3>
            <div className="space-y-2 text-xs">
              <PathRow label="Base de datos" path={paths.db} />
              <PathRow label="Respaldos" path={paths.backups} />
              <PathRow label="Logs" path={paths.logs} />
            </div>
          </div>
          <div className="p-4 bg-green-50 border border-green-200 rounded-2xl text-sm text-green-700">
            <p className="font-medium">Esta herramienta:</p>
            <ul className="text-xs mt-1 space-y-1 list-disc list-inside text-green-600">
              <li>Funciona completamente local en tu Mac</li>
              <li>No envía datos a ningún servidor externo (excepto las APIs que vos configuraste)</li>
              <li>No tiene suscripciones ni costos automáticos</li>
              <li>No activa publicidad ni pagos</li>
            </ul>
          </div>
        </div>
      )}
    </div>
  )
}

function ConnectionRow ({ label, connected, onConnect, onDisconnect, href }) {
  return (
    <div className="flex items-center justify-between py-2">
      <span className="text-sm text-slate-700">{label}</span>
      <div className="flex items-center gap-2">
        <span className={`text-xs px-2 py-0.5 rounded-full ${connected ? 'bg-green-100 text-green-700' : 'bg-slate-100 text-slate-500'}`}>
          {connected ? '● Conectado' : '○ No conectado'}
        </span>
        {connected
          ? <button onClick={onDisconnect} className="text-xs text-red-500 hover:text-red-700">Desconectar</button>
          : <a href={`#${href}`} className="text-xs text-brand-600 hover:text-brand-800">Conectar →</a>}
      </div>
    </div>
  )
}

function PathRow ({ label, path }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="text-slate-500 shrink-0">{label}:</span>
      <span className="text-slate-700 font-mono text-[10px] truncate">{path}</span>
    </div>
  )
}
