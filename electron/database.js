'use strict'

let db = null

function initDatabase (dbPath) {
  const Database = require('better-sqlite3')
  db = new Database(dbPath, { verbose: process.env.NODE_ENV === 'development' ? console.log : undefined })

  // Performance settings
  db.pragma('journal_mode = WAL')
  db.pragma('synchronous = NORMAL')
  db.pragma('foreign_keys = ON')
  db.pragma('cache_size = -8000')

  db.exec(`
    -- ── Settings ──────────────────────────────────────────────────────────
    CREATE TABLE IF NOT EXISTS settings (
      key        TEXT PRIMARY KEY,
      value      TEXT,
      updated_at TEXT DEFAULT (datetime('now'))
    );

    -- ── Products cache ────────────────────────────────────────────────────
    CREATE TABLE IF NOT EXISTS products (
      id          TEXT PRIMARY KEY,
      name        TEXT,
      description TEXT,
      seo_title   TEXT,
      seo_description TEXT,
      handle      TEXT,
      price       REAL,
      stock       INTEGER,
      images      TEXT,
      tags        TEXT,
      categories  TEXT,
      variants    TEXT,
      raw_data    TEXT,
      last_synced TEXT,
      seo_score   INTEGER DEFAULT 0,
      audit_issues TEXT DEFAULT '[]'
    );

    -- ── Categories cache ──────────────────────────────────────────────────
    CREATE TABLE IF NOT EXISTS categories (
      id              TEXT PRIMARY KEY,
      name            TEXT,
      description     TEXT,
      seo_title       TEXT,
      seo_description TEXT,
      handle          TEXT,
      parent_id       TEXT,
      raw_data        TEXT,
      last_synced     TEXT,
      seo_score       INTEGER DEFAULT 0,
      audit_issues    TEXT DEFAULT '[]'
    );

    -- ── Store info ────────────────────────────────────────────────────────
    CREATE TABLE IF NOT EXISTS store (
      id              TEXT PRIMARY KEY DEFAULT 'main',
      name            TEXT,
      description     TEXT,
      email           TEXT,
      url             TEXT,
      seo_title       TEXT,
      seo_description TEXT,
      raw_data        TEXT,
      last_synced     TEXT,
      seo_score       INTEGER DEFAULT 0,
      audit_issues    TEXT DEFAULT '[]'
    );

    -- ── SEO suggestions ───────────────────────────────────────────────────
    CREATE TABLE IF NOT EXISTS seo_suggestions (
      id              INTEGER PRIMARY KEY AUTOINCREMENT,
      entity_type     TEXT NOT NULL,
      entity_id       TEXT NOT NULL,
      entity_name     TEXT,
      field           TEXT NOT NULL,
      current_value   TEXT,
      suggested_value TEXT,
      reason          TEXT,
      impact          TEXT DEFAULT 'medium',
      source          TEXT DEFAULT 'rule',
      status          TEXT DEFAULT 'pending',
      created_at      TEXT DEFAULT (datetime('now')),
      updated_at      TEXT DEFAULT (datetime('now'))
    );

    -- ── Change history ────────────────────────────────────────────────────
    CREATE TABLE IF NOT EXISTS change_log (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      entity_type TEXT,
      entity_id   TEXT,
      entity_name TEXT,
      field       TEXT,
      old_value   TEXT,
      new_value   TEXT,
      backup_id   INTEGER,
      applied_at  TEXT DEFAULT (datetime('now'))
    );

    -- ── Backups ───────────────────────────────────────────────────────────
    CREATE TABLE IF NOT EXISTS backups (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      type        TEXT DEFAULT 'manual',
      description TEXT,
      file_path   TEXT,
      size_bytes  INTEGER DEFAULT 0,
      created_at  TEXT DEFAULT (datetime('now'))
    );

    -- ── Audit runs ────────────────────────────────────────────────────────
    CREATE TABLE IF NOT EXISTS audit_runs (
      id                  INTEGER PRIMARY KEY AUTOINCREMENT,
      started_at          TEXT,
      completed_at        TEXT,
      total_products      INTEGER DEFAULT 0,
      total_categories    INTEGER DEFAULT 0,
      issues_found        INTEGER DEFAULT 0,
      avg_score           INTEGER DEFAULT 0,
      status              TEXT DEFAULT 'running'
    );

    -- ── GSC queries ───────────────────────────────────────────────────────
    CREATE TABLE IF NOT EXISTS gsc_queries (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      date        TEXT,
      query       TEXT,
      page        TEXT,
      clicks      INTEGER DEFAULT 0,
      impressions INTEGER DEFAULT 0,
      ctr         REAL DEFAULT 0,
      position    REAL DEFAULT 0,
      synced_at   TEXT DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_gsc_queries_date ON gsc_queries(date);
    CREATE INDEX IF NOT EXISTS idx_gsc_queries_query ON gsc_queries(query);

    -- ── Indexing issues ───────────────────────────────────────────────────
    CREATE TABLE IF NOT EXISTS indexing_issues (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      url         TEXT,
      issue_type  TEXT,
      description TEXT,
      detected_at TEXT DEFAULT (datetime('now')),
      resolved    INTEGER DEFAULT 0
    );

    -- ── GBP checklist ─────────────────────────────────────────────────────
    CREATE TABLE IF NOT EXISTS gbp_checklist (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      category    TEXT,
      item        TEXT,
      status      TEXT DEFAULT 'pending',
      notes       TEXT,
      updated_at  TEXT DEFAULT (datetime('now'))
    );

    -- ── Logs ──────────────────────────────────────────────────────────────
    CREATE TABLE IF NOT EXISTS logs (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      level      TEXT DEFAULT 'info',
      category   TEXT,
      message    TEXT,
      data       TEXT,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_logs_created ON logs(created_at);
    CREATE INDEX IF NOT EXISTS idx_suggestions_status ON seo_suggestions(status);
    CREATE INDEX IF NOT EXISTS idx_suggestions_entity ON seo_suggestions(entity_type, entity_id);
  `)

  // Seed default GBP checklist if empty
  const count = db.prepare('SELECT COUNT(*) as c FROM gbp_checklist').get()
  if (count.c === 0) {
    seedGBPChecklist()
  }

  console.log('Base de datos inicializada en:', dbPath)
  return db
}

function seedGBPChecklist () {
  const items = [
    { category: 'Información básica', item: 'Nombre del negocio correcto: "Materia · Insumos Pasteleros"' },
    { category: 'Información básica', item: 'Categoría principal: "Tienda de artículos de pastelería"' },
    { category: 'Información básica', item: 'Dirección completa con número de calle, Martínez, Buenos Aires' },
    { category: 'Información básica', item: 'Teléfono actualizado y con código de área' },
    { category: 'Información básica', item: 'Horarios de atención completos (incluyendo feriados)' },
    { category: 'Información básica', item: 'Sitio web vinculado a la tienda Tiendanube' },
    { category: 'Descripción', item: 'Descripción del negocio (750 caracteres máximo)' },
    { category: 'Descripción', item: 'Palabras clave incluidas: insumos pasteleros, mayorista, minorista' },
    { category: 'Fotos', item: 'Foto de portada atractiva (1080x608 px mínimo)' },
    { category: 'Fotos', item: 'Foto de perfil / logo de la marca' },
    { category: 'Fotos', item: 'Fotos del local o productos (mínimo 5)' },
    { category: 'Fotos', item: 'Fotos categorizadas (interior, exterior, productos, equipo)' },
    { category: 'Reseñas', item: 'Responder todas las reseñas recientes' },
    { category: 'Reseñas', item: 'Estrategia para solicitar reseñas a clientes satisfechos' },
    { category: 'Publicaciones', item: 'Al menos 1 publicación por semana' },
    { category: 'Publicaciones', item: 'Publicar novedades de productos y promociones' },
    { category: 'Atributos', item: 'Marcar si aceptan efectivo, tarjeta, transferencia' },
    { category: 'Atributos', item: 'Indicar si hacen envíos' },
    { category: 'Atributos', item: 'Indicar si tienen retiro en el local' },
    { category: 'SEO local', item: 'Nombre, dirección y teléfono consistentes con la web (NAP)' },
    { category: 'SEO local', item: 'Zona de cobertura configurada (AMBA, Argentina)' }
  ]
  const stmt = db.prepare('INSERT INTO gbp_checklist (category, item) VALUES (?, ?)')
  const insertMany = db.transaction((rows) => {
    for (const row of rows) stmt.run(row.category, row.item)
  })
  insertMany(items)
}

function getDb () {
  if (!db) throw new Error('Base de datos no inicializada')
  return db
}

module.exports = { initDatabase, getDb }
