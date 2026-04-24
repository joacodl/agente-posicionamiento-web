'use strict'

const { ipcMain } = require('electron')

function registerSettingsHandlers (getDb) {
  ipcMain.handle('settings:get', (_, key) => {
    const db  = getDb()
    const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key)
    if (!row) return null
    try { return JSON.parse(row.value) } catch { return row.value }
  })

  ipcMain.handle('settings:set', (_, key, value) => {
    const db  = getDb()
    const str = typeof value === 'string' ? value : JSON.stringify(value)
    db.prepare(`
      INSERT INTO settings (key, value, updated_at)
      VALUES (?, ?, datetime('now'))
      ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
    `).run(key, str)
    return true
  })

  ipcMain.handle('settings:getAll', () => {
    const db   = getDb()
    const rows = db.prepare('SELECT key, value FROM settings').all()
    const result = {}
    for (const row of rows) {
      try { result[row.key] = JSON.parse(row.value) } catch { result[row.key] = row.value }
    }
    // Never expose secrets in plain form — mask tokens
    if (result.tiendanube_token) result.tiendanube_token = '***MASKED***'
    if (result.google_client_secret) result.google_client_secret = '***MASKED***'
    if (result.anthropic_key) result.anthropic_key = '***MASKED***'
    return result
  })

  ipcMain.handle('settings:delete', (_, key) => {
    const db = getDb()
    db.prepare('DELETE FROM settings WHERE key = ?').run(key)
    return true
  })

  ipcMain.handle('logs:get', (_, opts = {}) => {
    const db    = getDb()
    const limit = Math.min(opts.limit || 100, 500)
    const level = opts.level
    if (level) {
      return db.prepare('SELECT * FROM logs WHERE level = ? ORDER BY created_at DESC LIMIT ?').all(level, limit)
    }
    return db.prepare('SELECT * FROM logs ORDER BY created_at DESC LIMIT ?').all(limit)
  })

  ipcMain.handle('logs:clear', () => {
    const db = getDb()
    db.prepare("DELETE FROM logs WHERE created_at < datetime('now', '-30 days')").run()
    return true
  })
}

module.exports = { registerSettingsHandlers }
