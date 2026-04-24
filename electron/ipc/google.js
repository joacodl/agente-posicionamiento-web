'use strict'

const { ipcMain } = require('electron')
const https = require('https')
const http  = require('http')

const GSC_SCOPE   = 'https://www.googleapis.com/auth/webmasters'
const GBP_SCOPE   = 'https://www.googleapis.com/auth/business.manage'

// ─── HTTP helper ──────────────────────────────────────────────────────────────
function googleRequest (accessToken, method, url, body) {
  return new Promise((resolve, reject) => {
    const parsed  = new URL(url)
    const bodyStr = body ? JSON.stringify(body) : undefined
    const options = {
      hostname: parsed.hostname,
      path:     parsed.pathname + parsed.search,
      method:   method || 'GET',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type':  'application/json',
        'Accept':        'application/json'
      }
    }
    if (bodyStr) options.headers['Content-Length'] = Buffer.byteLength(bodyStr)

    const req = https.request(options, (res) => {
      let data = ''
      res.on('data', c => { data += c })
      res.on('end', () => {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          try { resolve(JSON.parse(data)) } catch { resolve(data) }
        } else {
          reject(new Error(`Google API ${res.statusCode}: ${data}`))
        }
      })
    })
    req.on('error', reject)
    if (bodyStr) req.write(bodyStr)
    req.end()
  })
}

// ─── Token exchange ───────────────────────────────────────────────────────────
function exchangeCodeForTokens (code, clientId, clientSecret, redirectUri) {
  return new Promise((resolve, reject) => {
    const body = new URLSearchParams({
      code, client_id: clientId, client_secret: clientSecret,
      redirect_uri: redirectUri, grant_type: 'authorization_code'
    }).toString()

    const req = https.request({
      hostname: 'oauth2.googleapis.com',
      path:     '/token',
      method:   'POST',
      headers: {
        'Content-Type':   'application/x-www-form-urlencoded',
        'Content-Length': Buffer.byteLength(body)
      }
    }, (res) => {
      let data = ''
      res.on('data', c => { data += c })
      res.on('end', () => {
        try {
          const json = JSON.parse(data)
          if (json.error) reject(new Error(`${json.error}: ${json.error_description}`))
          else resolve(json)
        } catch { reject(new Error('Respuesta inválida de Google')) }
      })
    })
    req.on('error', reject)
    req.write(body)
    req.end()
  })
}

// Refresh an access token
function refreshAccessToken (refreshToken, clientId, clientSecret) {
  return new Promise((resolve, reject) => {
    const body = new URLSearchParams({
      refresh_token: refreshToken, client_id: clientId,
      client_secret: clientSecret, grant_type: 'refresh_token'
    }).toString()

    const req = https.request({
      hostname: 'oauth2.googleapis.com',
      path:     '/token',
      method:   'POST',
      headers: {
        'Content-Type':   'application/x-www-form-urlencoded',
        'Content-Length': Buffer.byteLength(body)
      }
    }, (res) => {
      let data = ''
      res.on('data', c => { data += c })
      res.on('end', () => {
        try {
          const json = JSON.parse(data)
          if (json.error) reject(new Error(json.error_description || json.error))
          else resolve(json)
        } catch { reject(new Error('Respuesta inválida al refrescar token')) }
      })
    })
    req.on('error', reject)
    req.write(body)
    req.end()
  })
}

// ─── Token manager ────────────────────────────────────────────────────────────
async function getValidToken (getDb, service) {
  const db          = getDb()
  const tokenKey    = `${service}_access_token`
  const expKey      = `${service}_token_expiry`
  const refreshKey  = `${service}_refresh_token`
  const cidKey      = 'google_client_id'
  const csecKey     = 'google_client_secret'

  const token      = db.prepare(`SELECT value FROM settings WHERE key = ?`).get(tokenKey)
  const expiry     = db.prepare(`SELECT value FROM settings WHERE key = ?`).get(expKey)
  const refresh    = db.prepare(`SELECT value FROM settings WHERE key = ?`).get(refreshKey)
  const clientId   = db.prepare(`SELECT value FROM settings WHERE key = ?`).get(cidKey)
  const clientSec  = db.prepare(`SELECT value FROM settings WHERE key = ?`).get(csecKey)

  if (!token?.value) throw new Error(`${service} no está conectado. Ir a Configuración para conectar.`)

  const accessToken  = token.value.replace(/"/g, '')
  const expiryTime   = expiry ? parseInt(expiry.value.replace(/"/g, '')) : 0
  const refreshToken = refresh?.value?.replace(/"/g, '')

  // If token expires within 5 minutes, refresh it
  if (Date.now() > expiryTime - 5 * 60 * 1000 && refreshToken) {
    const cid  = clientId?.value?.replace(/"/g, '')
    const csec = clientSec?.value?.replace(/"/g, '')
    const newTokens = await refreshAccessToken(refreshToken, cid, csec)

    const setToken = db.prepare(`INSERT INTO settings (key, value, updated_at) VALUES (?, ?, datetime('now')) ON CONFLICT(key) DO UPDATE SET value=excluded.value`)
    setToken.run(tokenKey, JSON.stringify(newTokens.access_token))
    setToken.run(expKey,   JSON.stringify(Date.now() + newTokens.expires_in * 1000))
    return newTokens.access_token
  }

  return accessToken
}

// ─── Register handlers ────────────────────────────────────────────────────────
function registerGoogleHandlers (getDb, userDataPath) {

  function getSetting (key) {
    const db  = getDb()
    const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key)
    if (!row) return null
    try { return JSON.parse(row.value) } catch { return row.value }
  }

  function setSetting (key, value) {
    const db  = getDb()
    const str = typeof value === 'string' ? value : JSON.stringify(value)
    db.prepare(`INSERT INTO settings (key, value, updated_at) VALUES (?, ?, datetime('now')) ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=excluded.updated_at`).run(key, str)
  }

  // ── Search Console ──────────────────────────────────────────────────────────

  ipcMain.handle('gsc:isConnected', () => {
    const token = getSetting('gsc_access_token')
    return !!token
  })

  ipcMain.handle('gsc:getAuthUrl', async () => {
    const clientId = getSetting('google_client_id')
    if (!clientId) return { error: 'google_client_id no configurado. Ir a Configuración > Google.' }

    // Get a free port for the redirect
    const port = await new Promise((resolve, reject) => {
      const srv = http.createServer()
      srv.listen(0, '127.0.0.1', () => { const p = srv.address().port; srv.close(() => resolve(p)) })
      srv.on('error', reject)
    })

    setSetting('google_oauth_port', port)

    const params = new URLSearchParams({
      client_id:     clientId,
      redirect_uri:  `http://127.0.0.1:${port}/callback`,
      response_type: 'code',
      scope:         `${GSC_SCOPE} openid email`,
      access_type:   'offline',
      prompt:        'consent'
    })
    const url = `https://accounts.google.com/o/oauth2/v2/auth?${params}`
    return { url, port }
  })

  ipcMain.handle('gsc:exchangeCode', async (_, { code, port }) => {
    const db          = getDb()
    const clientId    = getSetting('google_client_id')
    const clientSec   = getSetting('google_client_secret')
    if (!clientId || !clientSec) return { success: false, error: 'Credenciales de Google no configuradas.' }

    try {
      const redirectUri = `http://127.0.0.1:${port}/callback`
      const tokens = await exchangeCodeForTokens(code, clientId, clientSec, redirectUri)

      const setToken = db.prepare(`INSERT INTO settings (key, value, updated_at) VALUES (?, ?, datetime('now')) ON CONFLICT(key) DO UPDATE SET value=excluded.value`)
      setToken.run('gsc_access_token',  JSON.stringify(tokens.access_token))
      setToken.run('gsc_refresh_token', JSON.stringify(tokens.refresh_token || ''))
      setToken.run('gsc_token_expiry',  JSON.stringify(Date.now() + (tokens.expires_in || 3600) * 1000))

      db.prepare("INSERT INTO logs (level, category, message) VALUES ('info','google','Google Search Console conectado')").run()
      return { success: true }
    } catch (err) {
      return { success: false, error: err.message }
    }
  })

  ipcMain.handle('gsc:disconnect', () => {
    const db = getDb()
    db.prepare("DELETE FROM settings WHERE key IN ('gsc_access_token','gsc_refresh_token','gsc_token_expiry','gsc_site_url')").run()
    return { success: true }
  })

  ipcMain.handle('gsc:getSites', async () => {
    try {
      const token = await getValidToken(getDb, 'gsc')
      const result = await googleRequest(token, 'GET', 'https://www.googleapis.com/webmasters/v3/sites')
      return { success: true, sites: result.siteEntry || [] }
    } catch (err) {
      return { success: false, error: err.message }
    }
  })

  ipcMain.handle('gsc:selectSite', (_, url) => {
    setSetting('gsc_site_url', url)
    return { success: true }
  })

  ipcMain.handle('gsc:getSitemaps', async () => {
    try {
      const token   = await getValidToken(getDb, 'gsc')
      const siteUrl = getSetting('gsc_site_url')
      if (!siteUrl) return { success: false, error: 'No hay sitio seleccionado.' }
      const enc     = encodeURIComponent(siteUrl)
      const result  = await googleRequest(token, 'GET', `https://www.googleapis.com/webmasters/v3/sites/${enc}/sitemaps`)
      return { success: true, sitemaps: result.sitemap || [] }
    } catch (err) {
      return { success: false, error: err.message }
    }
  })

  ipcMain.handle('gsc:submitSitemap', async (_, sitemapUrl) => {
    try {
      const token   = await getValidToken(getDb, 'gsc')
      const siteUrl = getSetting('gsc_site_url')
      if (!siteUrl) return { success: false, error: 'No hay sitio seleccionado.' }
      const siteEnc = encodeURIComponent(siteUrl)
      const smEnc   = encodeURIComponent(sitemapUrl)
      await googleRequest(token, 'PUT', `https://www.googleapis.com/webmasters/v3/sites/${siteEnc}/sitemaps/${smEnc}`)
      getDb().prepare("INSERT INTO logs (level, category, message, data) VALUES ('info','gsc','Sitemap enviado',?)").run(JSON.stringify({ sitemapUrl }))
      return { success: true }
    } catch (err) {
      return { success: false, error: err.message }
    }
  })

  ipcMain.handle('gsc:syncData', async () => {
    try {
      const db      = getDb()
      const token   = await getValidToken(getDb, 'gsc')
      const siteUrl = getSetting('gsc_site_url')
      if (!siteUrl) return { success: false, error: 'No hay sitio seleccionado.' }

      // Last 90 days
      const endDate   = new Date()
      const startDate = new Date()
      startDate.setDate(startDate.getDate() - 90)
      const fmt = d => d.toISOString().split('T')[0]

      const body = {
        startDate:  fmt(startDate),
        endDate:    fmt(endDate),
        dimensions: ['query', 'page', 'date'],
        rowLimit:   5000
      }

      const siteEnc = encodeURIComponent(siteUrl)
      const result  = await googleRequest(token, 'POST', `https://www.googleapis.com/webmasters/v3/sites/${siteEnc}/searchAnalytics/query`, body)
      const rows    = result.rows || []

      // Clear and reload
      db.prepare('DELETE FROM gsc_queries').run()
      const stmt = db.prepare('INSERT INTO gsc_queries (date, query, page, clicks, impressions, ctr, position) VALUES (?, ?, ?, ?, ?, ?, ?)')
      const insertAll = db.transaction((r) => {
        for (const row of r) {
          stmt.run(row.keys[2], row.keys[0], row.keys[1], row.clicks, row.impressions, row.ctr, row.position)
        }
      })
      insertAll(rows)

      db.prepare("INSERT INTO logs (level, category, message, data) VALUES ('info','gsc','Datos de Search Console sincronizados',?)").run(JSON.stringify({ rows: rows.length }))
      return { success: true, rows: rows.length }
    } catch (err) {
      return { success: false, error: err.message }
    }
  })

  ipcMain.handle('gsc:getQueries', (_, opts = {}) => {
    const db = getDb()
    const limit = opts.limit || 100
    const sort  = opts.sort  || 'impressions'
    const validSort = ['impressions', 'clicks', 'ctr', 'position']
    const sortCol = validSort.includes(sort) ? sort : 'impressions'

    const queries = db.prepare(`
      SELECT query,
             SUM(clicks) as clicks,
             SUM(impressions) as impressions,
             AVG(ctr) as ctr,
             AVG(position) as position
      FROM gsc_queries
      GROUP BY query
      ORDER BY ${sortCol} DESC
      LIMIT ?
    `).all(limit)

    const topPages = db.prepare(`
      SELECT page,
             SUM(clicks) as clicks,
             SUM(impressions) as impressions,
             AVG(ctr) as ctr,
             AVG(position) as position
      FROM gsc_queries
      GROUP BY page
      ORDER BY impressions DESC
      LIMIT 20
    `).all()

    const lowCtr = db.prepare(`
      SELECT query, SUM(impressions) as impressions, AVG(ctr) as ctr, AVG(position) as position
      FROM gsc_queries
      GROUP BY query
      HAVING impressions > 10 AND ctr < 0.03
      ORDER BY impressions DESC
      LIMIT 20
    `).all()

    const brandQuery = db.prepare(`
      SELECT SUM(clicks) as clicks, SUM(impressions) as impressions, AVG(position) as position
      FROM gsc_queries
      WHERE LOWER(query) LIKE '%materia%' OR LOWER(query) LIKE '%insumos pasteleros%'
    `).get()

    return { queries, topPages, lowCtr, brandQuery }
  })

  ipcMain.handle('gsc:getOverview', () => {
    const db = getDb()
    const totals = db.prepare(`
      SELECT SUM(clicks) as total_clicks, SUM(impressions) as total_impressions,
             AVG(ctr) as avg_ctr, AVG(position) as avg_position
      FROM gsc_queries
    `).get()

    const lastSync = db.prepare("SELECT MAX(synced_at) as last FROM gsc_queries").get()

    return { totals, lastSync: lastSync?.last }
  })

  ipcMain.handle('gsc:getIndexingStatus', async () => {
    try {
      const token   = await getValidToken(getDb, 'gsc')
      const siteUrl = getSetting('gsc_site_url')
      if (!siteUrl) return { success: false, error: 'No hay sitio seleccionado.' }

      const siteEnc = encodeURIComponent(siteUrl)
      const result  = await googleRequest(token, 'GET', `https://www.googleapis.com/webmasters/v3/sites/${siteEnc}/sitemaps`)
      return { success: true, sitemaps: result.sitemap || [] }
    } catch (err) {
      return { success: false, error: err.message }
    }
  })

  ipcMain.handle('gsc:inspectUrl', async (_, pageUrl) => {
    try {
      const token   = await getValidToken(getDb, 'gsc')
      const siteUrl = getSetting('gsc_site_url')
      if (!siteUrl) return { success: false, error: 'No hay sitio seleccionado.' }

      const body   = { inspectionUrl: pageUrl, siteUrl }
      const result = await googleRequest(token, 'POST', 'https://searchconsole.googleapis.com/v1/urlInspection/index:inspect', body)
      return { success: true, result }
    } catch (err) {
      return { success: false, error: err.message }
    }
  })

  // ── Google Business Profile ─────────────────────────────────────────────────

  ipcMain.handle('gbp:isConnected', () => {
    const token = getSetting('gbp_access_token')
    return !!token
  })

  ipcMain.handle('gbp:getAuthUrl', async () => {
    const clientId = getSetting('google_client_id')
    if (!clientId) return { error: 'google_client_id no configurado.' }

    const port = await new Promise((resolve, reject) => {
      const srv = http.createServer()
      srv.listen(0, '127.0.0.1', () => { const p = srv.address().port; srv.close(() => resolve(p)) })
      srv.on('error', reject)
    })

    setSetting('gbp_oauth_port', port)

    const params = new URLSearchParams({
      client_id:     clientId,
      redirect_uri:  `http://127.0.0.1:${port}/callback`,
      response_type: 'code',
      scope:         `${GBP_SCOPE} openid email`,
      access_type:   'offline',
      prompt:        'consent'
    })
    return { url: `https://accounts.google.com/o/oauth2/v2/auth?${params}`, port }
  })

  ipcMain.handle('gbp:exchangeCode', async (_, { code, port }) => {
    const db        = getDb()
    const clientId  = getSetting('google_client_id')
    const clientSec = getSetting('google_client_secret')
    if (!clientId || !clientSec) return { success: false, error: 'Credenciales de Google no configuradas.' }

    try {
      const tokens = await exchangeCodeForTokens(code, clientId, clientSec, `http://127.0.0.1:${port}/callback`)
      const set = db.prepare(`INSERT INTO settings (key, value, updated_at) VALUES (?, ?, datetime('now')) ON CONFLICT(key) DO UPDATE SET value=excluded.value`)
      set.run('gbp_access_token',  JSON.stringify(tokens.access_token))
      set.run('gbp_refresh_token', JSON.stringify(tokens.refresh_token || ''))
      set.run('gbp_token_expiry',  JSON.stringify(Date.now() + (tokens.expires_in || 3600) * 1000))
      db.prepare("INSERT INTO logs (level, category, message) VALUES ('info','google','Google Business Profile conectado')").run()
      return { success: true }
    } catch (err) {
      return { success: false, error: err.message }
    }
  })

  ipcMain.handle('gbp:disconnect', () => {
    const db = getDb()
    db.prepare("DELETE FROM settings WHERE key IN ('gbp_access_token','gbp_refresh_token','gbp_token_expiry')").run()
    return { success: true }
  })

  ipcMain.handle('gbp:getBusinessInfo', async () => {
    try {
      const token  = await getValidToken(getDb, 'gbp')
      // List accounts
      const accounts = await googleRequest(token, 'GET', 'https://mybusiness.googleapis.com/v4/accounts')
      const accountName = accounts.accounts?.[0]?.name
      if (!accountName) return { success: false, error: 'No se encontraron cuentas de Google Business Profile.' }

      const locations = await googleRequest(token, 'GET', `https://mybusiness.googleapis.com/v4/${accountName}/locations?readMask=name,title,storefrontAddress,websiteUri,regularHours,primaryPhone,categories`)
      return { success: true, locations: locations.locations || [] }
    } catch (err) {
      return { success: false, error: err.message, note: 'La API de Google Business Profile puede requerir aprobación especial.' }
    }
  })

  ipcMain.handle('gbp:getChecklist', () => {
    const db = getDb()
    return db.prepare('SELECT * FROM gbp_checklist ORDER BY category, id').all()
  })

  ipcMain.handle('gbp:saveChecklistItem', (_, { id, status, notes }) => {
    const db = getDb()
    db.prepare("UPDATE gbp_checklist SET status = ?, notes = ?, updated_at = datetime('now') WHERE id = ?")
      .run(status, notes || '', id)
    return { success: true }
  })
}

module.exports = { registerGoogleHandlers }
