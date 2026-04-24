'use strict'

const { ipcMain } = require('electron')
const fs   = require('fs')
const path = require('path')

function registerBackupHandlers (getDb, backupsPath) {
  ipcMain.handle('backups:create', async (_, description = 'Respaldo manual') => {
    const db        = getDb()
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-')
    const filename  = `backup-${timestamp}.json`
    const filePath  = path.join(backupsPath, filename)

    // Snapshot all critical tables
    const snapshot = {
      created_at: new Date().toISOString(),
      description,
      version: '1.0',
      data: {
        products:    db.prepare('SELECT * FROM products').all(),
        categories:  db.prepare('SELECT * FROM categories').all(),
        store:       db.prepare("SELECT * FROM store WHERE id = 'main'").get(),
        settings:    db.prepare("SELECT key, value FROM settings WHERE key NOT LIKE '%token%' AND key NOT LIKE '%secret%' AND key NOT LIKE '%key%'").all()
      }
    }

    fs.writeFileSync(filePath, JSON.stringify(snapshot, null, 2), 'utf-8')
    const stat = fs.statSync(filePath)

    const id = db.prepare(`
      INSERT INTO backups (type, description, file_path, size_bytes)
      VALUES (?, ?, ?, ?)
    `).run('manual', description, filePath, stat.size).lastInsertRowid

    db.prepare("INSERT INTO logs (level, category, message, data) VALUES ('info','backup','Respaldo creado',?)")
      .run(JSON.stringify({ filename, size: stat.size }))

    return { success: true, id, filename, filePath, size: stat.size }
  })

  ipcMain.handle('backups:list', () => {
    const db = getDb()
    const backups = db.prepare('SELECT * FROM backups ORDER BY created_at DESC').all()
    // Verify files still exist
    return backups.map(b => ({
      ...b,
      file_exists: fs.existsSync(b.file_path)
    }))
  })

  ipcMain.handle('backups:restore', async (_, id) => {
    const db     = getDb()
    const backup = db.prepare('SELECT * FROM backups WHERE id = ?').get(id)
    if (!backup) return { success: false, error: 'Respaldo no encontrado' }
    if (!fs.existsSync(backup.file_path)) return { success: false, error: 'Archivo de respaldo no encontrado en el disco' }

    const raw      = fs.readFileSync(backup.file_path, 'utf-8')
    const snapshot = JSON.parse(raw)

    const restore = db.transaction(() => {
      // Restore products
      if (snapshot.data.products?.length) {
        db.prepare('DELETE FROM products').run()
        const stmt = db.prepare(`
          INSERT OR REPLACE INTO products (id, name, description, seo_title, seo_description, handle, price, stock, images, tags, categories, variants, raw_data, last_synced, seo_score, audit_issues)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `)
        for (const p of snapshot.data.products) {
          stmt.run(p.id, p.name, p.description, p.seo_title, p.seo_description, p.handle, p.price, p.stock, p.images, p.tags, p.categories, p.variants, p.raw_data, p.last_synced, p.seo_score, p.audit_issues)
        }
      }

      // Restore categories
      if (snapshot.data.categories?.length) {
        db.prepare('DELETE FROM categories').run()
        const stmt = db.prepare(`
          INSERT OR REPLACE INTO categories (id, name, description, seo_title, seo_description, handle, parent_id, raw_data, last_synced, seo_score, audit_issues)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `)
        for (const c of snapshot.data.categories) {
          stmt.run(c.id, c.name, c.description, c.seo_title, c.seo_description, c.handle, c.parent_id, c.raw_data, c.last_synced, c.seo_score, c.audit_issues)
        }
      }

      // Restore store
      if (snapshot.data.store) {
        const s = snapshot.data.store
        db.prepare(`
          INSERT OR REPLACE INTO store (id, name, description, email, url, seo_title, seo_description, raw_data, last_synced, seo_score, audit_issues)
          VALUES ('main', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(s.name, s.description, s.email, s.url, s.seo_title, s.seo_description, s.raw_data, s.last_synced, s.seo_score, s.audit_issues)
      }
    })

    restore()

    db.prepare("INSERT INTO logs (level, category, message, data) VALUES ('info','backup','Respaldo restaurado',?)")
      .run(JSON.stringify({ id, description: backup.description }))

    return { success: true }
  })

  ipcMain.handle('backups:delete', (_, id) => {
    const db     = getDb()
    const backup = db.prepare('SELECT * FROM backups WHERE id = ?').get(id)
    if (!backup) return { success: false, error: 'Respaldo no encontrado' }

    // Delete file if it exists
    if (fs.existsSync(backup.file_path)) {
      fs.unlinkSync(backup.file_path)
    }
    db.prepare('DELETE FROM backups WHERE id = ?').run(id)
    return { success: true }
  })

  ipcMain.handle('backups:exportJson', async (_, id) => {
    const db     = getDb()
    const backup = db.prepare('SELECT * FROM backups WHERE id = ?').get(id)
    if (!backup || !fs.existsSync(backup.file_path)) {
      return { success: false, error: 'Archivo de respaldo no encontrado' }
    }
    return { success: true, filePath: backup.file_path }
  })

  // Auto-backup before applying changes
  ipcMain.handle('backups:createPreChange', async (_, description) => {
    const db        = getDb()
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-')
    const filename  = `pre-change-${timestamp}.json`
    const filePath  = path.join(backupsPath, filename)

    const snapshot = {
      created_at: new Date().toISOString(),
      description: description || 'Respaldo automático pre-cambio',
      version: '1.0',
      data: {
        products:   db.prepare('SELECT * FROM products').all(),
        categories: db.prepare('SELECT * FROM categories').all(),
        store:      db.prepare("SELECT * FROM store WHERE id = 'main'").get()
      }
    }

    fs.writeFileSync(filePath, JSON.stringify(snapshot, null, 2), 'utf-8')
    const stat = fs.statSync(filePath)

    const id = db.prepare(`
      INSERT INTO backups (type, description, file_path, size_bytes)
      VALUES ('pre-change', ?, ?, ?)
    `).run(description || 'Respaldo automático pre-cambio', filePath, stat.size).lastInsertRowid

    return { success: true, id, filename, filePath, size: stat.size }
  })
}

module.exports = { registerBackupHandlers }
