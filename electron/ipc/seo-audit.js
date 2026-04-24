'use strict'

const { ipcMain } = require('electron')
const https = require('https')

// ─── Scoring weights ──────────────────────────────────────────────────────────
const WEIGHTS = {
  seo_title:       20,
  seo_description: 20,
  description:     20,
  images:          15,
  tags:            10,
  categories:      10,
  name:             5
}

// ─── Audit a single product ───────────────────────────────────────────────────
function auditProduct (product) {
  const issues = []
  let score = 100

  // SEO Title
  const title = (product.seo_title || '').trim()
  if (!title) {
    issues.push({ field: 'seo_title', severity: 'critical', message: 'Falta el título SEO', impact: 'high' })
    score -= WEIGHTS.seo_title
  } else if (title.length < 30) {
    issues.push({ field: 'seo_title', severity: 'warning', message: `Título SEO muy corto (${title.length} chars, mínimo 30)`, impact: 'medium' })
    score -= Math.round(WEIGHTS.seo_title * 0.5)
  } else if (title.length > 65) {
    issues.push({ field: 'seo_title', severity: 'info', message: `Título SEO muy largo (${title.length} chars, máximo 65)`, impact: 'low' })
    score -= Math.round(WEIGHTS.seo_title * 0.25)
  }

  // SEO Description
  const metaDesc = (product.seo_description || '').trim()
  if (!metaDesc) {
    issues.push({ field: 'seo_description', severity: 'critical', message: 'Falta la meta descripción', impact: 'high' })
    score -= WEIGHTS.seo_description
  } else if (metaDesc.length < 50) {
    issues.push({ field: 'seo_description', severity: 'warning', message: `Meta descripción muy corta (${metaDesc.length} chars, mínimo 50)`, impact: 'medium' })
    score -= Math.round(WEIGHTS.seo_description * 0.5)
  } else if (metaDesc.length > 165) {
    issues.push({ field: 'seo_description', severity: 'info', message: `Meta descripción muy larga (${metaDesc.length} chars, máximo 165)`, impact: 'low' })
    score -= Math.round(WEIGHTS.seo_description * 0.2)
  }

  // Product description
  const rawDesc = product.description || ''
  const plainDesc = rawDesc.replace(/<[^>]*>/g, '').replace(/&[a-z]+;/gi, ' ').trim()
  if (!plainDesc) {
    issues.push({ field: 'description', severity: 'high', message: 'Falta la descripción del producto', impact: 'high' })
    score -= WEIGHTS.description
  } else if (plainDesc.length < 100) {
    issues.push({ field: 'description', severity: 'warning', message: `Descripción muy corta (${plainDesc.length} chars)`, impact: 'medium' })
    score -= Math.round(WEIGHTS.description * 0.5)
  }

  // Images
  let images = []
  try { images = JSON.parse(product.images || '[]') } catch { images = [] }
  if (!images || images.length === 0) {
    issues.push({ field: 'images', severity: 'high', message: 'No tiene imágenes', impact: 'high' })
    score -= WEIGHTS.images
  } else {
    const noAlt = images.filter(img => !img.alt || !img.alt.trim())
    if (noAlt.length > 0) {
      issues.push({ field: 'images_alt', severity: 'medium', message: `${noAlt.length} imagen(es) sin texto alt`, impact: 'medium' })
      score -= Math.min(WEIGHTS.images, noAlt.length * 4)
    }
  }

  // Tags
  let tags = []
  try { tags = JSON.parse(product.tags || '[]') } catch { tags = [] }
  if (!tags || tags.length === 0) {
    issues.push({ field: 'tags', severity: 'medium', message: 'No tiene etiquetas (tags)', impact: 'low' })
    score -= WEIGHTS.tags
  } else if (tags.length < 3) {
    issues.push({ field: 'tags', severity: 'info', message: `Pocas etiquetas (${tags.length}, recomendado mínimo 3)`, impact: 'low' })
    score -= Math.round(WEIGHTS.tags * 0.3)
  }

  // Categories
  let categories = []
  try { categories = JSON.parse(product.categories || '[]') } catch { categories = [] }
  if (!categories || categories.length === 0) {
    issues.push({ field: 'categories', severity: 'high', message: 'No tiene categorías asignadas', impact: 'medium' })
    score -= WEIGHTS.categories
  }

  // Name
  const name = (product.name || '').trim()
  if (!name) {
    issues.push({ field: 'name', severity: 'critical', message: 'Sin nombre de producto', impact: 'high' })
    score -= WEIGHTS.name
  }

  return { score: Math.max(0, score), issues }
}

// ─── Audit a category ─────────────────────────────────────────────────────────
function auditCategory (cat) {
  const issues = []
  let score = 100

  const title = (cat.seo_title || '').trim()
  if (!title) {
    issues.push({ field: 'seo_title', severity: 'critical', message: 'Falta el título SEO', impact: 'high' })
    score -= 30
  } else if (title.length < 20) {
    issues.push({ field: 'seo_title', severity: 'warning', message: 'Título SEO muy corto', impact: 'medium' })
    score -= 15
  } else if (title.length > 65) {
    issues.push({ field: 'seo_title', severity: 'info', message: 'Título SEO muy largo', impact: 'low' })
    score -= 5
  }

  const metaDesc = (cat.seo_description || '').trim()
  if (!metaDesc) {
    issues.push({ field: 'seo_description', severity: 'critical', message: 'Falta la meta descripción', impact: 'high' })
    score -= 30
  } else if (metaDesc.length < 50) {
    issues.push({ field: 'seo_description', severity: 'warning', message: 'Meta descripción muy corta', impact: 'medium' })
    score -= 15
  }

  const desc = (cat.description || '').replace(/<[^>]*>/g, '').trim()
  if (!desc) {
    issues.push({ field: 'description', severity: 'medium', message: 'Sin descripción de categoría', impact: 'medium' })
    score -= 20
  }

  const name = (cat.name || '').trim()
  if (!name) {
    issues.push({ field: 'name', severity: 'critical', message: 'Sin nombre de categoría', impact: 'high' })
    score -= 20
  }

  return { score: Math.max(0, score), issues }
}

// ─── Audit store / homepage ───────────────────────────────────────────────────
function auditStore (store) {
  const issues = []
  let score = 100

  const title = (store?.seo_title || '').trim()
  if (!title) {
    issues.push({ field: 'seo_title', severity: 'critical', message: 'Falta el título SEO de la homepage', impact: 'high' })
    score -= 30
  } else if (title.length > 65) {
    issues.push({ field: 'seo_title', severity: 'warning', message: 'Título SEO demasiado largo', impact: 'medium' })
    score -= 10
  }

  const metaDesc = (store?.seo_description || '').trim()
  if (!metaDesc) {
    issues.push({ field: 'seo_description', severity: 'critical', message: 'Falta la meta descripción de la homepage', impact: 'high' })
    score -= 30
  }

  const name = (store?.name || '').trim()
  if (!name) {
    issues.push({ field: 'name', severity: 'high', message: 'Sin nombre de tienda configurado', impact: 'high' })
    score -= 20
  }

  const desc = (store?.description || '').replace(/<[^>]*>/g, '').trim()
  if (!desc) {
    issues.push({ field: 'description', severity: 'medium', message: 'Sin descripción de la tienda', impact: 'medium' })
    score -= 20
  }

  return { score: Math.max(0, score), issues }
}

// ─── Rule-based suggestion generator ─────────────────────────────────────────
function generateProductSuggestions (product) {
  const suggestions = []
  const name = product.name || 'Producto'

  let tags = []
  try { tags = JSON.parse(product.tags || '[]') } catch { tags = [] }
  let categories = []
  try { categories = JSON.parse(product.categories || '[]') } catch { categories = [] }
  const catName = categories[0]?.name?.es || categories[0]?.name || 'pastelería'

  // SEO Title
  const title = (product.seo_title || '').trim()
  if (!title || title.length < 30 || title.length > 65) {
    const suggested = `${name} | Materia Insumos Pasteleros`.substring(0, 65)
    if (suggested !== title) {
      suggestions.push({
        field: 'seo_title',
        current_value: title,
        suggested_value: suggested,
        reason: 'Incluye el nombre del producto y la marca. Longitud óptima para Google (30-65 caracteres).',
        impact: 'high',
        source: 'rule'
      })
    }
  }

  // SEO Description
  const metaDesc = (product.seo_description || '').trim()
  if (!metaDesc || metaDesc.length < 50) {
    const suggested = `Comprá ${name} en Materia · Insumos Pasteleros. Ideal para repostería y ${catName}. Envíos a todo el país. Mayor y menor. Local en Martínez, Buenos Aires.`.substring(0, 160)
    if (suggested !== metaDesc) {
      suggestions.push({
        field: 'seo_description',
        current_value: metaDesc,
        suggested_value: suggested,
        reason: 'Meta descripción optimizada con palabras clave, propuesta de valor y ubicación.',
        impact: 'high',
        source: 'rule'
      })
    }
  }

  // Tags
  if (!tags || tags.length < 3) {
    const nameLower = name.toLowerCase()
    const suggestedTags = ['insumos pasteleros', 'repostería', catName, nameLower, 'Materia']
      .filter((v, i, a) => a.indexOf(v) === i)
      .filter(t => t && t.length > 1)
      .slice(0, 8)
    suggestions.push({
      field: 'tags',
      current_value: JSON.stringify(tags),
      suggested_value: JSON.stringify(suggestedTags),
      reason: 'Etiquetas relevantes mejoran la búsqueda interna y la visibilidad en la tienda.',
      impact: 'medium',
      source: 'rule'
    })
  }

  return suggestions
}

function generateCategorySuggestions (cat) {
  const suggestions = []
  const name = cat.name || 'Categoría'

  const title = (cat.seo_title || '').trim()
  if (!title || title.length < 20) {
    const suggested = `${name} | Materia Insumos Pasteleros`.substring(0, 65)
    suggestions.push({
      field: 'seo_title',
      current_value: title,
      suggested_value: suggested,
      reason: 'Título SEO optimizado para la categoría con nombre de marca.',
      impact: 'high',
      source: 'rule'
    })
  }

  const metaDesc = (cat.seo_description || '').trim()
  if (!metaDesc || metaDesc.length < 50) {
    const suggested = `Explorá nuestra categoría de ${name.toLowerCase()} en Materia · Insumos Pasteleros. Productos de calidad para repostería. Mayor y menor. Envíos a todo el país.`.substring(0, 160)
    suggestions.push({
      field: 'seo_description',
      current_value: metaDesc,
      suggested_value: suggested,
      reason: 'Meta descripción con palabras clave de la categoría y propuesta de valor.',
      impact: 'high',
      source: 'rule'
    })
  }

  return suggestions
}

function generateStoreSuggestions (store) {
  const suggestions = []

  const RECOMMENDED_TITLE = 'Materia | Insumos Pasteleros Mayorista y Minorista'
  const RECOMMENDED_META  = 'Insumos de pastelería mayorista y minorista con envíos a todo el país. Dulces de leche, chocolates, esencias, colorantes, moldes y más. Tienda online y local en Martínez, Buenos Aires.'

  const title = (store?.seo_title || '').trim()
  if (title !== RECOMMENDED_TITLE) {
    suggestions.push({
      field: 'seo_title',
      current_value: title,
      suggested_value: RECOMMENDED_TITLE,
      reason: 'Título optimizado para búsquedas de "insumos pasteleros" con diferenciación mayorista/minorista.',
      impact: 'high',
      source: 'rule'
    })
  }

  const metaDesc = (store?.seo_description || '').trim()
  if (metaDesc !== RECOMMENDED_META) {
    suggestions.push({
      field: 'seo_description',
      current_value: metaDesc,
      suggested_value: RECOMMENDED_META,
      reason: 'Meta descripción que incluye productos clave, envíos y ubicación para búsquedas locales.',
      impact: 'high',
      source: 'rule'
    })
  }

  return suggestions
}

// ─── Register handlers ────────────────────────────────────────────────────────
function registerSeoAuditHandlers (getDb, userDataPath) {
  // Full audit run
  ipcMain.handle('seo:runAudit', async () => {
    const db = getDb()
    const runId = db.prepare(
      "INSERT INTO audit_runs (started_at, status) VALUES (datetime('now'), 'running')"
    ).run().lastInsertRowid

    try {
      const products   = db.prepare('SELECT * FROM products').all()
      const categories = db.prepare('SELECT * FROM categories').all()
      const store      = db.prepare("SELECT * FROM store WHERE id = 'main'").get()

      let totalIssues = 0
      let totalScore  = 0

      // Audit products
      const updateProduct = db.prepare('UPDATE products SET seo_score = ?, audit_issues = ? WHERE id = ?')
      const auditProducts = db.transaction((prods) => {
        for (const p of prods) {
          const { score, issues } = auditProduct(p)
          updateProduct.run(score, JSON.stringify(issues), p.id)
          totalIssues += issues.length
          totalScore  += score
        }
      })
      auditProducts(products)

      // Audit categories
      const updateCat = db.prepare('UPDATE categories SET seo_score = ?, audit_issues = ? WHERE id = ?')
      const auditCats = db.transaction((cats) => {
        for (const c of cats) {
          const { score, issues } = auditCategory(c)
          updateCat.run(score, JSON.stringify(issues), c.id)
          totalIssues += issues.length
          totalScore  += score
        }
      })
      auditCats(categories)

      // Audit store
      if (store) {
        const { score, issues } = auditStore(store)
        db.prepare("UPDATE store SET seo_score = ?, audit_issues = ? WHERE id = 'main'")
          .run(score, JSON.stringify(issues))
        totalIssues += issues.length
        totalScore  += score
      }

      const total    = products.length + categories.length + (store ? 1 : 0)
      const avgScore = total > 0 ? Math.round(totalScore / total) : 0

      db.prepare(`
        UPDATE audit_runs
        SET completed_at = datetime('now'), status = 'completed',
            total_products = ?, total_categories = ?, issues_found = ?, avg_score = ?
        WHERE id = ?
      `).run(products.length, categories.length, totalIssues, avgScore, runId)

      db.prepare("INSERT INTO logs (level, category, message, data) VALUES ('info','audit','Auditoría completada',?)")
        .run(JSON.stringify({ products: products.length, categories: categories.length, issues: totalIssues, avgScore }))

      return { success: true, products: products.length, categories: categories.length, issues: totalIssues, avgScore }
    } catch (err) {
      db.prepare("UPDATE audit_runs SET status = 'error', completed_at = datetime('now') WHERE id = ?").run(runId)
      throw err
    }
  })

  // Get audit results summary
  ipcMain.handle('seo:getAuditResults', () => {
    const db = getDb()
    const lastRun    = db.prepare('SELECT * FROM audit_runs ORDER BY id DESC LIMIT 1').get()
    const products   = db.prepare('SELECT seo_score, audit_issues FROM products').all()
    const categories = db.prepare('SELECT seo_score, audit_issues FROM categories').all()
    const store      = db.prepare("SELECT seo_score, audit_issues FROM store WHERE id = 'main'").get()

    const scoreDistribution = { excellent: 0, good: 0, needs_work: 0, critical: 0 }
    const allEntities = [...products, ...categories, ...(store ? [store] : [])]
    for (const e of allEntities) {
      const s = e.seo_score || 0
      if (s >= 90) scoreDistribution.excellent++
      else if (s >= 70) scoreDistribution.good++
      else if (s >= 40) scoreDistribution.needs_work++
      else scoreDistribution.critical++
    }

    return { lastRun, scoreDistribution, totalProducts: products.length, totalCategories: categories.length }
  })

  // Get suggestions
  ipcMain.handle('seo:getSuggestions', (_, opts = {}) => {
    const db = getDb()
    const status = opts.status || 'pending'
    const limit  = opts.limit  || 200
    const entityType = opts.entity_type

    let q = 'SELECT * FROM seo_suggestions WHERE status = ?'
    const params = [status]
    if (entityType) { q += ' AND entity_type = ?'; params.push(entityType) }
    q += ' ORDER BY CASE impact WHEN "high" THEN 1 WHEN "medium" THEN 2 ELSE 3 END, created_at DESC'
    q += ` LIMIT ${limit}`

    return db.prepare(q).all(...params)
  })

  // Generate rule-based suggestions
  ipcMain.handle('seo:generateSuggestions', async (_, productIds) => {
    const db = getDb()
    const products   = productIds?.length
      ? db.prepare(`SELECT * FROM products WHERE id IN (${productIds.map(() => '?').join(',')})  `).all(...productIds)
      : db.prepare('SELECT * FROM products').all()
    const categories = db.prepare('SELECT * FROM categories').all()
    const store      = db.prepare("SELECT * FROM store WHERE id = 'main'").get()

    // Clear old pending suggestions first
    db.prepare("DELETE FROM seo_suggestions WHERE status = 'pending' AND source = 'rule'").run()

    const insertStmt = db.prepare(`
      INSERT INTO seo_suggestions (entity_type, entity_id, entity_name, field, current_value, suggested_value, reason, impact, source)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)

    let count = 0
    const insertAll = db.transaction(() => {
      for (const p of products) {
        const suggs = generateProductSuggestions(p)
        for (const s of suggs) {
          insertStmt.run('product', p.id, p.name, s.field, s.current_value, s.suggested_value, s.reason, s.impact, 'rule')
          count++
        }
      }
      for (const c of categories) {
        const suggs = generateCategorySuggestions(c)
        for (const s of suggs) {
          insertStmt.run('category', c.id, c.name, s.field, s.current_value, s.suggested_value, s.reason, s.impact, 'rule')
          count++
        }
      }
      if (store) {
        const suggs = generateStoreSuggestions(store)
        for (const s of suggs) {
          insertStmt.run('store', 'main', store.name, s.field, s.current_value, s.suggested_value, s.reason, s.impact, 'rule')
          count++
        }
      }
    })
    insertAll()

    db.prepare("INSERT INTO logs (level, category, message, data) VALUES ('info','seo','Sugerencias generadas',?)")
      .run(JSON.stringify({ count }))

    return { success: true, count }
  })

  // Generate AI suggestions (requires Anthropic API key)
  ipcMain.handle('seo:generateAISuggestions', async (_, productIds) => {
    const db     = getDb()
    const apiKey = db.prepare("SELECT value FROM settings WHERE key = 'anthropic_key'").get()
    if (!apiKey?.value) {
      return { success: false, error: 'No hay clave de API de IA configurada. Ir a Configuración > IA para agregar una clave.' }
    }
    const key = apiKey.value.replace(/"/g, '')

    const products = productIds?.length
      ? db.prepare(`SELECT * FROM products WHERE id IN (${productIds.map(() => '?').join(',')})`).all(...productIds)
      : db.prepare('SELECT * FROM products LIMIT 50').all()

    const insertStmt = db.prepare(`
      INSERT INTO seo_suggestions (entity_type, entity_id, entity_name, field, current_value, suggested_value, reason, impact, source)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'ai')
    `)

    let count = 0
    const errors = []

    for (const product of products) {
      try {
        let tags = []
        try { tags = JSON.parse(product.tags || '[]') } catch {}
        let categories = []
        try { categories = JSON.parse(product.categories || '[]') } catch {}
        const catNames = categories.map(c => c.name?.es || c.name || '').filter(Boolean).join(', ')

        const prompt = `Sos un experto en SEO para ecommerce latinoamericano.
Generá mejoras SEO para este producto de una tienda de insumos pasteleros argentina.

Producto: ${product.name}
Descripción actual: ${(product.description || '').replace(/<[^>]*>/g, '').trim().substring(0, 300) || 'Sin descripción'}
Categorías: ${catNames || 'Sin categorías'}
Tags actuales: ${tags.join(', ') || 'Sin tags'}
SEO title actual: ${product.seo_title || 'Vacío'}
SEO description actual: ${product.seo_description || 'Vacío'}

Tienda: Materia · Insumos Pasteleros
Ubicación: Martínez, Buenos Aires, Argentina
Audiencia: reposteros, pastelerías, emprendedores gastronómicos
Tono: claro, cálido, profesional, español rioplatense (vos)

Respondé SOLO con JSON válido, sin texto adicional:
{
  "seo_title": "título entre 40 y 65 caracteres",
  "seo_description": "descripción entre 120 y 155 caracteres",
  "tags": ["tag1", "tag2", "tag3", "tag4", "tag5"],
  "description_improvement": "una sugerencia concreta para mejorar la descripción"
}

Reglas:
- No inventar datos que no estén en el producto
- No frases genéricas ("calidad premium", "lo mejor del mercado")
- Natural, no robótico
- Incluir palabras clave de forma orgánica`

        const response = await new Promise((resolve, reject) => {
          const body = JSON.stringify({
            model: 'claude-haiku-4-5-20251001',
            max_tokens: 600,
            messages: [{ role: 'user', content: prompt }]
          })
          const req = https.request({
            hostname: 'api.anthropic.com',
            path: '/v1/messages',
            method: 'POST',
            headers: {
              'Content-Type':      'application/json',
              'x-api-key':         key,
              'anthropic-version': '2023-06-01',
              'Content-Length':    Buffer.byteLength(body)
            }
          }, (res) => {
            let data = ''
            res.on('data', c => { data += c })
            res.on('end', () => {
              if (res.statusCode === 200) {
                try { resolve(JSON.parse(data)) } catch { reject(new Error('Respuesta inválida de la API')) }
              } else {
                reject(new Error(`API error ${res.statusCode}: ${data}`))
              }
            })
          })
          req.on('error', reject)
          req.write(body)
          req.end()
        })

        const text = response.content?.[0]?.text || ''
        const jsonMatch = text.match(/\{[\s\S]*\}/)
        if (!jsonMatch) continue
        const ai = JSON.parse(jsonMatch[0])

        const db2 = getDb()
        const insertAI = db2.transaction(() => {
          if (ai.seo_title && ai.seo_title !== product.seo_title) {
            insertStmt.run('product', product.id, product.name, 'seo_title', product.seo_title || '', ai.seo_title, 'Generado por IA: título SEO optimizado', 'high')
            count++
          }
          if (ai.seo_description && ai.seo_description !== product.seo_description) {
            insertStmt.run('product', product.id, product.name, 'seo_description', product.seo_description || '', ai.seo_description, 'Generado por IA: meta descripción optimizada', 'high')
            count++
          }
          if (ai.tags && Array.isArray(ai.tags)) {
            insertStmt.run('product', product.id, product.name, 'tags', product.tags || '[]', JSON.stringify(ai.tags), 'Generado por IA: etiquetas relevantes', 'medium')
            count++
          }
        })
        insertAI()

        // Delay to avoid rate limits
        await new Promise(r => setTimeout(r, 300))
      } catch (err) {
        errors.push({ productId: product.id, error: err.message })
      }
    }

    db.prepare("INSERT INTO logs (level, category, message, data) VALUES ('info','seo','Sugerencias IA generadas',?)")
      .run(JSON.stringify({ count, errors: errors.length }))

    return { success: true, count, errors }
  })

  // Approve suggestion
  ipcMain.handle('seo:approveSuggestion', (_, id) => {
    const db = getDb()
    db.prepare("UPDATE seo_suggestions SET status = 'approved', updated_at = datetime('now') WHERE id = ?").run(id)
    return { success: true }
  })

  // Reject suggestion
  ipcMain.handle('seo:rejectSuggestion', (_, id) => {
    const db = getDb()
    db.prepare("UPDATE seo_suggestions SET status = 'rejected', updated_at = datetime('now') WHERE id = ?").run(id)
    return { success: true }
  })

  // Bulk approve
  ipcMain.handle('seo:bulkApprove', (_, ids) => {
    const db = getDb()
    const update = db.prepare("UPDATE seo_suggestions SET status = 'approved', updated_at = datetime('now') WHERE id = ?")
    const bulkUpdate = db.transaction((idList) => { for (const id of idList) update.run(id) })
    bulkUpdate(ids)
    return { success: true, count: ids.length }
  })

  // Get pending changes (approved suggestions)
  ipcMain.handle('seo:getPendingChanges', () => {
    const db = getDb()
    return db.prepare("SELECT * FROM seo_suggestions WHERE status = 'approved' ORDER BY impact ASC, entity_type ASC").all()
  })

  // Get change history
  ipcMain.handle('seo:getChangeHistory', () => {
    const db = getDb()
    return db.prepare('SELECT * FROM change_log ORDER BY applied_at DESC LIMIT 500').all()
  })

  // Get overall stats
  ipcMain.handle('seo:getStats', () => {
    const db = getDb()
    const pending  = db.prepare("SELECT COUNT(*) as c FROM seo_suggestions WHERE status = 'pending'").get().c
    const approved = db.prepare("SELECT COUNT(*) as c FROM seo_suggestions WHERE status = 'approved'").get().c
    const applied  = db.prepare("SELECT COUNT(*) as c FROM seo_suggestions WHERE status = 'applied'").get().c
    const products = db.prepare('SELECT AVG(seo_score) as avg, COUNT(*) as total FROM products').get()
    const critical = db.prepare('SELECT COUNT(*) as c FROM products WHERE seo_score < 40').get().c
    const noTitle  = db.prepare("SELECT COUNT(*) as c FROM products WHERE seo_title IS NULL OR seo_title = ''").get().c
    const noMeta   = db.prepare("SELECT COUNT(*) as c FROM products WHERE seo_description IS NULL OR seo_description = ''").get().c
    const lastRun  = db.prepare('SELECT * FROM audit_runs ORDER BY id DESC LIMIT 1').get()

    return {
      suggestions: { pending, approved, applied },
      products: {
        total:    products.total,
        avgScore: Math.round(products.avg || 0),
        critical,
        noTitle,
        noMeta
      },
      lastRun
    }
  })
}

module.exports = { registerSeoAuditHandlers }
