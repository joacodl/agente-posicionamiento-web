import React, { useState } from 'react'

const api = window.electronAPI

const STEPS = ['Bienvenida', 'Tiendanube', 'Google (opcional)', 'IA (opcional)', 'Listo']

export default function FirstRunWizard ({ onComplete }) {
  const [step,   setStep]   = useState(0)
  const [busy,   setBusy]   = useState(false)
  const [error,  setError]  = useState('')
  const [msg,    setMsg]    = useState('')

  // Tiendanube
  const [storeId, setStoreId] = useState('')
  const [token,   setToken]   = useState('')

  // Google
  const [googleClientId,  setGoogleClientId]  = useState('')
  const [googleClientSec, setGoogleClientSec] = useState('')

  // AI
  const [anthropicKey, setAnthropicKey] = useState('')

  async function handleTiendanube () {
    if (!storeId.trim() || !token.trim()) { setError('Completá los dos campos.'); return }
    setError(''); setBusy(true)
    try {
      const res = await api.tiendanube.testConnection({ storeId: storeId.trim(), token: token.trim() })
      if (!res.success) { setError(res.error || 'No se pudo conectar.'); setBusy(false); return }
      await api.settings.set('tiendanube_store_id', storeId.trim())
      await api.settings.set('tiendanube_token',    token.trim())
      setMsg(`Tienda conectada: ${res.storeName}`)
      setBusy(false)
      setStep(2)
    } catch (e) { setError(e.message); setBusy(false) }
  }

  async function handleGoogle () {
    if (googleClientId.trim()) {
      await api.settings.set('google_client_id',     googleClientId.trim())
      await api.settings.set('google_client_secret', googleClientSec.trim())
    }
    setStep(3)
  }

  async function handleAI () {
    if (anthropicKey.trim()) {
      await api.settings.set('anthropic_key', anthropicKey.trim())
    }
    setStep(4)
  }

  async function handleFinish () {
    setBusy(true)
    try {
      // Sync store data
      await api.tiendanube.syncStore()
      setMsg('Sincronizando productos…')
      await api.tiendanube.syncProducts()
      setMsg('Sincronizando categorías…')
      await api.tiendanube.syncCategories()
      setMsg('Creando respaldo inicial…')
      await api.backups.create('Respaldo inicial del primer inicio')
      setMsg('Ejecutando primera auditoría…')
      await api.seo.runAudit()
      await api.seo.generateSuggestions()
      setBusy(false)
      onComplete()
    } catch (e) { setError(e.message); setBusy(false) }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 to-brand-900 flex items-center justify-center p-6">
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-xl overflow-hidden">
        {/* Header */}
        <div className="bg-gradient-to-r from-brand-600 to-brand-800 px-8 py-6 text-white">
          <p className="text-xs font-bold uppercase tracking-widest opacity-70 mb-1">Configuración inicial</p>
          <h1 className="text-2xl font-bold">Materia SEO Assistant</h1>
          <p className="text-sm opacity-80 mt-1">Paso {step + 1} de {STEPS.length}</p>
          {/* Progress bar */}
          <div className="mt-4 bg-white/20 rounded-full h-1.5">
            <div className="bg-white rounded-full h-1.5 transition-all duration-500"
              style={{ width: `${((step) / (STEPS.length - 1)) * 100}%` }} />
          </div>
        </div>

        <div className="px-8 py-7">
          {error && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700">{error}</div>
          )}
          {msg && (
            <div className="mb-4 p-3 bg-green-50 border border-green-200 rounded-xl text-sm text-green-700">{msg}</div>
          )}

          {/* Step 0: Welcome */}
          {step === 0 && (
            <div>
              <h2 className="text-xl font-bold text-slate-800 mb-3">Bienvenido/a</h2>
              <p className="text-slate-600 mb-4">
                Esta herramienta te ayuda a mejorar el SEO de tu tienda <strong>Materia · Insumos Pasteleros</strong> en Google, de forma segura y local.
              </p>
              <div className="space-y-2 mb-6">
                {[
                  ['✅', 'SEO técnico y orgánico'],
                  ['✅', 'Auditoría de productos y categorías'],
                  ['✅', 'Integración con Google Search Console'],
                  ['✅', 'Respaldos automáticos antes de cada cambio'],
                  ['🚫', 'Sin publicidad paga ni Google Ads'],
                  ['🚫', 'Sin costos ni suscripciones']
                ].map(([icon, text]) => (
                  <div key={text} className="flex items-center gap-2 text-sm text-slate-600">
                    <span>{icon}</span><span>{text}</span>
                  </div>
                ))}
              </div>
              <button onClick={() => setStep(1)}
                className="w-full py-3 bg-brand-600 text-white rounded-xl font-semibold hover:bg-brand-700">
                Empezar configuración →
              </button>
            </div>
          )}

          {/* Step 1: Tiendanube */}
          {step === 1 && (
            <div>
              <h2 className="text-xl font-bold text-slate-800 mb-2">Conectar Tiendanube</h2>
              <p className="text-sm text-slate-500 mb-4">
                Necesitás tu <strong>Store ID</strong> y <strong>Access Token</strong>.<br />
                Se encuentran en: Admin Tiendanube → Mi cuenta → Credenciales API
              </p>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Store ID</label>
                  <input type="text" value={storeId} onChange={e => setStoreId(e.target.value)}
                    placeholder="ej: 1234567"
                    className="w-full px-4 py-2.5 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-500" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Access Token</label>
                  <input type="password" value={token} onChange={e => setToken(e.target.value)}
                    placeholder="tu access token"
                    className="w-full px-4 py-2.5 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-500" />
                </div>
              </div>
              <div className="mt-6 flex gap-3">
                <button onClick={() => setStep(0)} className="px-4 py-2.5 border border-slate-200 rounded-xl text-sm text-slate-600 hover:bg-slate-50">Atrás</button>
                <button onClick={handleTiendanube} disabled={busy}
                  className="flex-1 py-2.5 bg-brand-600 text-white rounded-xl font-semibold hover:bg-brand-700 disabled:opacity-50">
                  {busy ? 'Conectando…' : 'Conectar y verificar →'}
                </button>
              </div>
              <p className="text-xs text-slate-400 mt-3 text-center">Tus credenciales se guardan solo en tu computadora</p>
            </div>
          )}

          {/* Step 2: Google */}
          {step === 2 && (
            <div>
              <h2 className="text-xl font-bold text-slate-800 mb-2">Google (opcional)</h2>
              <p className="text-sm text-slate-500 mb-4">
                Para conectar Google Search Console necesitás crear credenciales OAuth en Google Cloud Console.
                Podés saltear este paso y hacerlo después desde Configuración.
              </p>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Google Client ID</label>
                  <input type="text" value={googleClientId} onChange={e => setGoogleClientId(e.target.value)}
                    placeholder="xxxxxxx.apps.googleusercontent.com"
                    className="w-full px-4 py-2.5 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-500" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Google Client Secret</label>
                  <input type="password" value={googleClientSec} onChange={e => setGoogleClientSec(e.target.value)}
                    placeholder="GOCSPX-…"
                    className="w-full px-4 py-2.5 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-500" />
                </div>
              </div>
              <div className="mt-6 flex gap-3">
                <button onClick={() => setStep(1)} className="px-4 py-2.5 border border-slate-200 rounded-xl text-sm text-slate-600 hover:bg-slate-50">Atrás</button>
                <button onClick={() => setStep(3)} className="px-4 py-2.5 border border-slate-200 rounded-xl text-sm text-slate-600 hover:bg-slate-50">Saltear por ahora</button>
                <button onClick={handleGoogle}
                  className="flex-1 py-2.5 bg-brand-600 text-white rounded-xl font-semibold hover:bg-brand-700">
                  Guardar y continuar →
                </button>
              </div>
            </div>
          )}

          {/* Step 3: AI */}
          {step === 3 && (
            <div>
              <h2 className="text-xl font-bold text-slate-800 mb-2">Inteligencia Artificial (opcional)</h2>
              <p className="text-sm text-slate-500 mb-4">
                Con una clave de API de Anthropic, la app puede generar sugerencias SEO más personalizadas con IA.
                Es completamente opcional — la app funciona perfectamente sin esto.
              </p>
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-700 mb-4">
                <strong>Costo:</strong> Claude Haiku cuesta aproximadamente $0.001 por producto analizado.
                Para una tienda de 200 productos: ~$0.20 USD. Podés controlar el gasto desde console.anthropic.com.
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Clave de API de Anthropic</label>
                <input type="password" value={anthropicKey} onChange={e => setAnthropicKey(e.target.value)}
                  placeholder="sk-ant-…"
                  className="w-full px-4 py-2.5 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-500" />
              </div>
              <div className="mt-6 flex gap-3">
                <button onClick={() => setStep(2)} className="px-4 py-2.5 border border-slate-200 rounded-xl text-sm text-slate-600 hover:bg-slate-50">Atrás</button>
                <button onClick={() => setStep(4)} className="px-4 py-2.5 border border-slate-200 rounded-xl text-sm text-slate-600 hover:bg-slate-50">Saltear</button>
                <button onClick={handleAI}
                  className="flex-1 py-2.5 bg-brand-600 text-white rounded-xl font-semibold hover:bg-brand-700">
                  Guardar y continuar →
                </button>
              </div>
            </div>
          )}

          {/* Step 4: Finish */}
          {step === 4 && (
            <div className="text-center">
              <div className="text-5xl mb-4">🎉</div>
              <h2 className="text-xl font-bold text-slate-800 mb-2">¡Todo listo!</h2>
              <p className="text-sm text-slate-500 mb-6">
                Hacé clic en "Comenzar" para sincronizar tu tienda, crear el primer respaldo y ejecutar la auditoría SEO inicial.
              </p>
              {busy && (
                <div className="mb-4">
                  <div className="w-8 h-8 border-4 border-brand-600 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                  <p className="text-sm text-slate-500">{msg || 'Procesando…'}</p>
                </div>
              )}
              <button onClick={handleFinish} disabled={busy}
                className="w-full py-3 bg-brand-600 text-white rounded-xl font-semibold hover:bg-brand-700 disabled:opacity-50 text-lg">
                {busy ? 'Configurando…' : '🚀 Comenzar'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
