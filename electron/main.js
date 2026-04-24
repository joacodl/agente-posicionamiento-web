'use strict'

const { app, BrowserWindow, ipcMain, shell, dialog, Menu, nativeTheme } = require('electron')
const path = require('path')
const fs = require('fs')
const http = require('http')
const { URL } = require('url')

const isDev = process.env.NODE_ENV === 'development' || !app.isPackaged

// ─── Database ────────────────────────────────────────────────────────────────
const { initDatabase, getDb } = require('./database')

// ─── IPC Handlers ────────────────────────────────────────────────────────────
const { registerTiendanubeHandlers } = require('./ipc/tiendanube')
const { registerGoogleHandlers }     = require('./ipc/google')
const { registerSeoAuditHandlers }   = require('./ipc/seo-audit')
const { registerBackupHandlers }     = require('./ipc/backup')
const { registerSettingsHandlers }   = require('./ipc/settings')

let mainWindow = null

// ─── Data paths ──────────────────────────────────────────────────────────────
const userDataPath = app.getPath('userData')
const dbPath       = path.join(userDataPath, 'materia-seo.db')
const backupsPath  = path.join(userDataPath, 'backups')
const logsPath     = path.join(userDataPath, 'logs')

// ensure directories
;[backupsPath, logsPath].forEach(dir => {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true })
})

// ─── Window ───────────────────────────────────────────────────────────────────
function createWindow () {
  mainWindow = new BrowserWindow({
    width:     1400,
    height:    880,
    minWidth:  1024,
    minHeight: 660,
    titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'default',
    backgroundColor: '#f8fafc',
    webPreferences: {
      nodeIntegration:    false,
      contextIsolation:   true,
      sandbox:            false,
      preload:            path.join(__dirname, 'preload.js'),
      webSecurity:        true,
      allowRunningInsecureContent: false
    }
  })

  if (isDev) {
    mainWindow.loadURL('http://localhost:5173')
    mainWindow.webContents.openDevTools({ mode: 'detach' })
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'))
  }

  mainWindow.on('closed', () => { mainWindow = null })

  // macOS menu
  if (process.platform === 'darwin') {
    const template = [
      {
        label: app.name,
        submenu: [
          { role: 'about', label: 'Acerca de Materia SEO Assistant' },
          { type: 'separator' },
          { role: 'hide', label: 'Ocultar' },
          { role: 'hideOthers', label: 'Ocultar otros' },
          { type: 'separator' },
          { role: 'quit', label: 'Salir' }
        ]
      },
      {
        label: 'Editar',
        submenu: [
          { role: 'undo', label: 'Deshacer' },
          { role: 'redo', label: 'Rehacer' },
          { type: 'separator' },
          { role: 'cut', label: 'Cortar' },
          { role: 'copy', label: 'Copiar' },
          { role: 'paste', label: 'Pegar' },
          { role: 'selectAll', label: 'Seleccionar todo' }
        ]
      },
      {
        label: 'Ver',
        submenu: [
          { role: 'reload', label: 'Recargar' },
          { role: 'toggleDevTools', label: 'Herramientas de desarrollo' },
          { type: 'separator' },
          { role: 'togglefullscreen', label: 'Pantalla completa' }
        ]
      }
    ]
    Menu.setApplicationMenu(Menu.buildFromTemplate(template))
  }
}

// ─── App lifecycle ────────────────────────────────────────────────────────────
app.whenReady().then(async () => {
  try {
    await initDatabase(dbPath)
    registerTiendanubeHandlers(getDb, userDataPath)
    registerGoogleHandlers(getDb, userDataPath)
    registerSeoAuditHandlers(getDb, userDataPath)
    registerBackupHandlers(getDb, backupsPath)
    registerSettingsHandlers(getDb)
    registerGeneralHandlers()
    createWindow()
  } catch (err) {
    console.error('Error iniciando la app:', err)
    dialog.showErrorBox('Error de inicio', `No se pudo iniciar la aplicación: ${err.message}`)
    app.quit()
  }
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow()
})

// ─── General IPC handlers ─────────────────────────────────────────────────────
function registerGeneralHandlers () {
  // Open external URL in default browser
  ipcMain.handle('shell:openExternal', async (_, url) => {
    const allowed = [
      'https://admin.tiendanube.com',
      'https://admin.nuvemshop.com.br',
      'https://console.cloud.google.com',
      'https://search.google.com',
      'https://business.google.com',
      'https://accounts.google.com',
      'https://console.anthropic.com'
    ]
    const isAllowed = allowed.some(prefix => url.startsWith(prefix))
    if (isAllowed) await shell.openExternal(url)
    return isAllowed
  })

  // Show save dialog
  ipcMain.handle('dialog:saveFile', async (_, options) => {
    const result = await dialog.showSaveDialog(mainWindow, options)
    return result
  })

  // Show open dialog
  ipcMain.handle('dialog:openFile', async (_, options) => {
    const result = await dialog.showOpenDialog(mainWindow, options)
    return result
  })

  // Get app paths
  ipcMain.handle('app:getPaths', () => ({
    userData: userDataPath,
    backups:  backupsPath,
    logs:     logsPath,
    db:       dbPath
  }))

  // Get app version
  ipcMain.handle('app:getVersion', () => app.getVersion())

  // Write log
  ipcMain.handle('app:log', (_, { level, category, message, data }) => {
    const db = getDb()
    db.prepare(
      `INSERT INTO logs (level, category, message, data) VALUES (?, ?, ?, ?)`
    ).run(level, category, message, data ? JSON.stringify(data) : null)
  })

  // Export CSV
  ipcMain.handle('export:csv', async (_, { filename, content }) => {
    const defaultPath = path.join(app.getPath('downloads'), filename)
    const result = await dialog.showSaveDialog(mainWindow, {
      defaultPath,
      filters: [{ name: 'CSV', extensions: ['csv'] }]
    })
    if (!result.canceled && result.filePath) {
      fs.writeFileSync(result.filePath, content, 'utf-8')
      return { success: true, filePath: result.filePath }
    }
    return { success: false }
  })

  // OAuth flow (Google)
  ipcMain.handle('oauth:startFlow', async (_, { authUrl, expectedRedirectHost }) => {
    return new Promise((resolve, reject) => {
      // Find a free port and start a local callback server
      const server = http.createServer((req, res) => {
        const url = new URL(req.url, `http://127.0.0.1`)
        const code  = url.searchParams.get('code')
        const error = url.searchParams.get('error')

        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
        if (code) {
          res.end(`
            <html><body style="font-family:sans-serif;text-align:center;padding:40px">
              <h2 style="color:#3245d6">✓ Autorización exitosa</h2>
              <p>Podés cerrar esta ventana y volver a <strong>Materia SEO Assistant</strong>.</p>
              <script>window.close()</script>
            </body></html>
          `)
          server.close()
          resolve({ success: true, code })
        } else {
          res.end(`
            <html><body style="font-family:sans-serif;text-align:center;padding:40px">
              <h2 style="color:#dc2626">✗ Error de autorización</h2>
              <p>${error || 'Ocurrió un error desconocido.'}</p>
            </body></html>
          `)
          server.close()
          resolve({ success: false, error: error || 'unknown_error' })
        }
      })

      server.listen(0, '127.0.0.1', () => {
        const port = server.address().port
        // Replace PORT placeholder in the auth URL
        const finalUrl = authUrl.replace('__PORT__', port)
        shell.openExternal(finalUrl)

        // Timeout after 5 minutes
        setTimeout(() => {
          server.close()
          resolve({ success: false, error: 'timeout' })
        }, 5 * 60 * 1000)
      })

      server.on('error', (err) => {
        reject(err)
      })
    })
  })

  // Get port for OAuth (returns a free port)
  ipcMain.handle('oauth:getFreePort', () => {
    return new Promise((resolve, reject) => {
      const srv = http.createServer()
      srv.listen(0, '127.0.0.1', () => {
        const port = srv.address().port
        srv.close(() => resolve(port))
      })
      srv.on('error', reject)
    })
  })
}
