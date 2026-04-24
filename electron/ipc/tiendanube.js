'use strict'

const { ipcMain } = require('electron')
const https = require('https')

const API_BASE = 'https://api.tiendanube.com/v1'
const USER_AGENT = 'Materia SEO Assistant (hola@materiainsumos.com.ar)'

// ─── HTTP helper ──────────────────────────────────────────────────────────────
function apiRequest (storeId, token, method, path, body) {
  return new Promise((resolve, reject) => {
    const url = new URL(`${API_BASE}/${storeId}${path}`)
    const bodyStr = body ? JSON.stringify(body) : undefined
    const options = {
      hostname: url.hostname,
      path:     url.pathname + url.search,
      method:   method || 'GET',
      headers: {
        'Authentication': `bearer ${token}`,
        'User-Agent':     USER_AGENT,
        'Content-Type':   'application/json',
        'Accept':         'application/json'
      }
    }
    if (bodyStr) options.headers['Content-Length'] = Buffer.byteLength(bodyStr)

    const req = https.request(options, (res) => {
      let data = ''
      res.on('data', chunk => { data += chunk })
      res.on('end', () => {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          try { resolve(JSON.parse(data)) } catch { resolve(data) }
        } else {
          reject(new Error(`Tiendanube API error ${res.statusCode}: ${data}`))
        }
      })
    })
    req.on('error', reject)
    if (bodyStr) req.write(bodyStr)
    req.end()
  })
}

// Paginate through all resources
async function fetchAll (storeId, token, endpoint) {
  const items = []
  let page = 1
  const perPage = 200

  while (true) {
    const url = `${endpoint}?page=${page}&per_page=${perPage}`
    const result = await apiRequest(storeId, token, 'GET', url)
    if (!Array.isArray(result) || result.length === 0) break
    items.push(...result)
    if (result.length < perPage) break
    page++
  }
  return items
}

// ─── Register handlers ────────────────────────────────────────────────────────
function registerTiendanubeHandlers (getDb) {
  function getCredentials () {
    const db = getDb()
    const storeId = db.prepare("SELECT value FROM settings WHERE key = 'tiendanube_store_id'").get()
    const token   = db.prepare("SELECT value FROM settings WHERE key = 'tiendanube_token'").get()
    if (!storeId?.value || !token?.value) throw new Error('Tiendanube no configurado. Ir a Configuración para conectar la tienda.')
    return { storeId: storeId.value.replace(/"/g, ''), token: token.value.replace(/"/g, '') }
  }

  // Test connection
  ipcMain.handle('tiendanube:testConnection', async (_, creds) => {
    try {
      const store = await apiRequest(creds.storeId, creds.token, 'GET', '')
      return { success: true, storeName: store.name?.es || store.name || 'Tienda conectada' }
    } catch (err) {
      return { success: false, error: err.message }
    }
  })

  // Sync store info
  ipcMain.handle('tiendanube:syncStore', async () => {
    const db = getDb()
    const { storeId, token } = getCredentials()
    const store = await apiRequest(storeId, token, 'GET', '')

    const name = store.name?.es || store.name?.pt || Object.values(store.name || {})[0] || ''
    const desc = store.description?.es || store.description?.pt || Object.values(store.description || {})[0] || ''

    db.prepare(`
      INSERT INTO store (id, name, description, email, url, seo_title, seo_description, raw_data, last_synced)
      VALUES ('main', ?, ?, ?, ?, ?, ?, ?, datetime('now'))
      ON CONFLICT(id) DO UPDATE SET
        name=excluded.name, description=excluded.description, email=excluded.email,
        url=excluded.url, seo_title=excluded.seo_title, seo_description=excluded.seo_description,
        raw_data=excluded.raw_data, last_synced=excluded.last_synced
    `).run(
      name,
      desc,
      store.email || '',
      store.main_domain || '',
      store.seo_title?.es || '',
      store.seo_description?.es || '',
      JSON.stringify(store)
    )

    db.prepare("INSERT INTO logs (level, category, message) VALUES ('info','tiendanube','Tienda sincronizada')").run()
    return { success: true, store: { name, email: store.email, url: store.main_domain } }
  })

  // Sync products
  ipcMain.handle('tiendanube:syncProducts', async () => {
    const db = getDb()
    const { storeId, token } = getCredentials()
    const products = await fetchAll(storeId, token, '/products')

    const stmt = db.prepare(`
      INSERT INTO products (id, name, description, seo_title, seo_description, handle, price, stock, images, tags, categories, variants, raw_data, last_synced)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
      ON CONFLICT(id) DO UPDATE SET
        name=excluded.name, description=excluded.description, seo_title=excluded.seo_title,
        seo_description=excluded.seo_description, handle=excluded.handle, price=excluded.price,
        stock=excluded.stock, images=excluded.images, tags=excluded.tags,
        categories=excluded.categories, variants=excluded.variants,
        raw_data=excluded.raw_data, last_synced=excluded.last_synced
    `)

    const syncAll = db.transaction((prods) => {
      for (const p of prods) {
        const name = p.name?.es || p.name?.pt || Object.values(p.name || {})[0] || ''
        const desc = p.description?.es || p.description?.pt || Object.values(p.description || {})[0] || ''
        const seoTitle = p.seo_title?.es || p.seo_title?.pt || Object.values(p.seo_title || {})[0] || ''
        const seoDesc  = p.seo_description?.es || p.seo_description?.pt || Object.values(p.seo_description || {})[0] || ''
        const price = p.variants?.[0]?.price ? parseFloat(p.variants[0].price) : 0
        const stock = p.variants?.[0]?.stock != null ? p.variants[0].stock : -1

        stmt.run(
          String(p.id),
          name,
          desc,
          seoTitle,
          seoDesc,
          p.handle || '',
          price,
          stock,
          JSON.stringify(p.images || []),
          JSON.stringify(Array.isArray(p.tags) ? p.tags : (p.tags ? [p.tags] : [])),
          JSON.stringify(p.categories || []),
          JSON.stringify(p.variants || []),
          JSON.stringify(p)
        )
      }
    })
    syncAll(products)

    db.prepare("INSERT INTO logs (level, category, message, data) VALUES ('info','tiendanube','Productos sincronizados',?)").run(
      JSON.stringify({ count: products.length })
    )

    return { success: true, count: products.length }
  })

  // Sync categories
  ipcMain.handle('tiendanube:syncCategories', async () => {
    const db = getDb()
    const { storeId, token } = getCredentials()
    const categories = await fetchAll(storeId, token, '/categories')

    const stmt = db.prepare(`
      INSERT INTO categories (id, name, description, seo_title, seo_description, handle, parent_id, raw_data, last_synced)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
      ON CONFLICT(id) DO UPDATE SET
        name=excluded.name, description=excluded.description, seo_title=excluded.seo_title,
        seo_description=excluded.seo_description, handle=excluded.handle, parent_id=excluded.parent_id,
        raw_data=excluded.raw_data, last_synced=excluded.last_synced
    `)

    const syncAll = db.transaction((cats) => {
      for (const c of cats) {
        const name = c.name?.es || c.name?.pt || Object.values(c.name || {})[0] || ''
        const desc = c.description?.es || c.description?.pt || Object.values(c.description || {})[0] || ''
        stmt.run(
          String(c.id), name, desc,
          c.google_shopping_category || '',
          c.seo_description?.es || '',
          c.handle || '',
          c.parent ? String(c.parent.id) : null,
          JSON.stringify(c)
        )
      }
    })
    syncAll(categories)

    db.prepare("INSERT INTO logs (level, category, message, data) VALUES ('info','tiendanube','Categorías sincronizadas',?)").run(
      JSON.stringify({ count: categories.length })
    )
    return { success: true, count: categories.length }
  })

  // Get products from local DB
  ipcMain.handle('tiendanube:getProducts', (_, opts = {}) => {
    const db = getDb()
    const limit  = opts.limit  || 500
    const offset = opts.offset || 0
    const search = opts.search ? `%${opts.search}%` : null
    const filter = opts.filter // 'issues', 'no-title', 'no-description', 'no-images'

    let query = 'SELECT * FROM products'
    const params = []
    const where = []

    if (search) {
      where.push('(name LIKE ? OR seo_title LIKE ?)')
      params.push(search, search)
    }
    if (filter === 'no-title') {
      where.push("(seo_title IS NULL OR seo_title = '')")
    } else if (filter === 'no-description') {
      where.push("(seo_description IS NULL OR seo_description = '')")
    } else if (filter === 'no-images') {
      where.push("(images = '[]' OR images IS NULL)")
    } else if (filter === 'issues') {
      where.push("seo_score < 70")
    }

    if (where.length) query += ' WHERE ' + where.join(' AND ')
    query += ' ORDER BY seo_score ASC, name ASC'
    query += ` LIMIT ${limit} OFFSET ${offset}`

    const products = db.prepare(query).all(...params)
    const total    = db.prepare('SELECT COUNT(*) as c FROM products').get().c
    return { products, total }
  })

  // Get single product
  ipcMain.handle('tiendanube:getProduct', (_, id) => {
    const db = getDb()
    return db.prepare('SELECT * FROM products WHERE id = ?').get(id)
  })

  // Get categories
  ipcMain.handle('tiendanube:getCategories', () => {
    const db = getDb()
    return db.prepare('SELECT * FROM categories ORDER BY name ASC').all()
  })

  // Get store
  ipcMain.handle('tiendanube:getStore', () => {
    const db = getDb()
    return db.prepare("SELECT * FROM store WHERE id = 'main'").get()
  })

  // Apply a single approved change to Tiendanube
  ipcMain.handle('tiendanube:applyChange', async (_, change) => {
    const db = getDb()
    const { storeId, token } = getCredentials()

    // Build update body
    const updateBody = {}

    if (change.entity_type === 'product') {
      const fieldMap = {
        seo_title:       { key: 'seo_title', wrap: true },
        seo_description: { key: 'seo_description', wrap: true },
        description:     { key: 'description', wrap: true },
        name:            { key: 'name', wrap: true },
        tags:            { key: 'tags', wrap: false }
      }
      const mapping = fieldMap[change.field]
      if (!mapping) throw new Error(`Campo no soportado: ${change.field}`)

      if (mapping.wrap) {
        updateBody[mapping.key] = { es: change.suggested_value }
      } else {
        updateBody[mapping.key] = change.suggested_value
      }

      await apiRequest(storeId, token, 'PUT', `/products/${change.entity_id}`, updateBody)

      // Update local DB
      db.prepare(`UPDATE products SET ${change.field} = ?, last_synced = datetime('now') WHERE id = ?`)
        .run(change.suggested_value, change.entity_id)

    } else if (change.entity_type === 'category') {
      const fieldMap = {
        seo_title:       { key: 'seo_title', wrap: true },
        seo_description: { key: 'seo_description', wrap: true },
        description:     { key: 'description', wrap: true },
        name:            { key: 'name', wrap: true }
      }
      const mapping = fieldMap[change.field]
      if (!mapping) throw new Error(`Campo no soportado: ${change.field}`)

      if (mapping.wrap) {
        updateBody[mapping.key] = { es: change.suggested_value }
      } else {
        updateBody[mapping.key] = change.suggested_value
      }

      await apiRequest(storeId, token, 'PUT', `/categories/${change.entity_id}`, updateBody)
      db.prepare(`UPDATE categories SET ${change.field} = ?, last_synced = datetime('now') WHERE id = ?`)
        .run(change.suggested_value, change.entity_id)

    } else if (change.entity_type === 'store') {
      updateBody[change.field] = { es: change.suggested_value }
      await apiRequest(storeId, token, 'PUT', '', updateBody)
      db.prepare(`UPDATE store SET ${change.field} = ?, last_synced = datetime('now') WHERE id = 'main'`)
        .run(change.suggested_value)
    }

    // Record in change log
    db.prepare(`
      INSERT INTO change_log (entity_type, entity_id, entity_name, field, old_value, new_value)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(change.entity_type, change.entity_id, change.entity_name, change.field, change.current_value, change.suggested_value)

    // Mark suggestion as applied
    db.prepare("UPDATE seo_suggestions SET status = 'applied', updated_at = datetime('now') WHERE id = ?")
      .run(change.suggestion_id)

    db.prepare("INSERT INTO logs (level, category, message, data) VALUES ('info','changes','Cambio aplicado',?)")
      .run(JSON.stringify(change))

    return { success: true }
  })

  // Apply multiple approved changes
  ipcMain.handle('tiendanube:applyChanges', async (_, changes) => {
    const results = []
    for (const change of changes) {
      try {
        const result = await ipcMain.emit('tiendanube:applyChange', null, change)
        results.push({ id: change.suggestion_id, success: true })
      } catch (err) {
        results.push({ id: change.suggestion_id, success: false, error: err.message })
      }
    }
    return results
  })
}

module.exports = { registerTiendanubeHandlers }
