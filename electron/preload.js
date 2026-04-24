'use strict'

const { contextBridge, ipcRenderer } = require('electron')

// Expose a safe, typed API to the renderer process via window.electronAPI
contextBridge.exposeInMainWorld('electronAPI', {

  // ── App ──────────────────────────────────────────────────────────────────
  app: {
    getPaths:    ()              => ipcRenderer.invoke('app:getPaths'),
    getVersion:  ()              => ipcRenderer.invoke('app:getVersion'),
    log:         (entry)        => ipcRenderer.invoke('app:log', entry)
  },

  // ── Shell ─────────────────────────────────────────────────────────────────
  shell: {
    openExternal: (url)         => ipcRenderer.invoke('shell:openExternal', url)
  },

  // ── Dialogs ───────────────────────────────────────────────────────────────
  dialog: {
    saveFile: (options)         => ipcRenderer.invoke('dialog:saveFile', options),
    openFile: (options)         => ipcRenderer.invoke('dialog:openFile', options)
  },

  // ── Export ────────────────────────────────────────────────────────────────
  export: {
    csv: (payload)              => ipcRenderer.invoke('export:csv', payload)
  },

  // ── OAuth ─────────────────────────────────────────────────────────────────
  oauth: {
    startFlow:   (params)       => ipcRenderer.invoke('oauth:startFlow', params),
    getFreePort: ()             => ipcRenderer.invoke('oauth:getFreePort')
  },

  // ── Settings ──────────────────────────────────────────────────────────────
  settings: {
    get:    (key)               => ipcRenderer.invoke('settings:get', key),
    set:    (key, value)        => ipcRenderer.invoke('settings:set', key, value),
    getAll: ()                  => ipcRenderer.invoke('settings:getAll'),
    delete: (key)               => ipcRenderer.invoke('settings:delete', key)
  },

  // ── Tiendanube ────────────────────────────────────────────────────────────
  tiendanube: {
    testConnection: (creds)     => ipcRenderer.invoke('tiendanube:testConnection', creds),
    syncProducts:   ()          => ipcRenderer.invoke('tiendanube:syncProducts'),
    syncCategories: ()          => ipcRenderer.invoke('tiendanube:syncCategories'),
    syncStore:      ()          => ipcRenderer.invoke('tiendanube:syncStore'),
    getProducts:    (opts)      => ipcRenderer.invoke('tiendanube:getProducts', opts),
    getProduct:     (id)        => ipcRenderer.invoke('tiendanube:getProduct', id),
    getCategories:  ()          => ipcRenderer.invoke('tiendanube:getCategories'),
    getStore:       ()          => ipcRenderer.invoke('tiendanube:getStore'),
    applyChange:    (change)    => ipcRenderer.invoke('tiendanube:applyChange', change),
    applyChanges:   (changes)   => ipcRenderer.invoke('tiendanube:applyChanges', changes)
  },

  // ── SEO Audit ─────────────────────────────────────────────────────────────
  seo: {
    runAudit:           ()          => ipcRenderer.invoke('seo:runAudit'),
    getAuditResults:    ()          => ipcRenderer.invoke('seo:getAuditResults'),
    getSuggestions:     (opts)      => ipcRenderer.invoke('seo:getSuggestions', opts),
    generateSuggestions:(ids)       => ipcRenderer.invoke('seo:generateSuggestions', ids),
    generateAISuggestions:(ids)     => ipcRenderer.invoke('seo:generateAISuggestions', ids),
    approveSuggestion:  (id)        => ipcRenderer.invoke('seo:approveSuggestion', id),
    rejectSuggestion:   (id)        => ipcRenderer.invoke('seo:rejectSuggestion', id),
    bulkApprove:        (ids)       => ipcRenderer.invoke('seo:bulkApprove', ids),
    getPendingChanges:  ()          => ipcRenderer.invoke('seo:getPendingChanges'),
    getChangeHistory:   ()          => ipcRenderer.invoke('seo:getChangeHistory'),
    getStats:           ()          => ipcRenderer.invoke('seo:getStats')
  },

  // ── Google Search Console ─────────────────────────────────────────────────
  gsc: {
    getAuthUrl:     ()          => ipcRenderer.invoke('gsc:getAuthUrl'),
    exchangeCode:   (params)    => ipcRenderer.invoke('gsc:exchangeCode', params),
    disconnect:     ()          => ipcRenderer.invoke('gsc:disconnect'),
    isConnected:    ()          => ipcRenderer.invoke('gsc:isConnected'),
    getSites:       ()          => ipcRenderer.invoke('gsc:getSites'),
    selectSite:     (url)       => ipcRenderer.invoke('gsc:selectSite', url),
    syncData:       ()          => ipcRenderer.invoke('gsc:syncData'),
    getQueries:     (opts)      => ipcRenderer.invoke('gsc:getQueries', opts),
    getIndexingStatus:()        => ipcRenderer.invoke('gsc:getIndexingStatus'),
    submitSitemap:  (url)       => ipcRenderer.invoke('gsc:submitSitemap', url),
    getSitemaps:    ()          => ipcRenderer.invoke('gsc:getSitemaps'),
    inspectUrl:     (url)       => ipcRenderer.invoke('gsc:inspectUrl', url),
    getOverview:    ()          => ipcRenderer.invoke('gsc:getOverview')
  },

  // ── Google Business Profile ───────────────────────────────────────────────
  gbp: {
    isConnected:        ()      => ipcRenderer.invoke('gbp:isConnected'),
    getAuthUrl:         ()      => ipcRenderer.invoke('gbp:getAuthUrl'),
    exchangeCode:       (p)     => ipcRenderer.invoke('gbp:exchangeCode', p),
    disconnect:         ()      => ipcRenderer.invoke('gbp:disconnect'),
    getBusinessInfo:    ()      => ipcRenderer.invoke('gbp:getBusinessInfo'),
    getChecklist:       ()      => ipcRenderer.invoke('gbp:getChecklist'),
    saveChecklistItem:  (item)  => ipcRenderer.invoke('gbp:saveChecklistItem', item)
  },

  // ── Backups ───────────────────────────────────────────────────────────────
  backups: {
    create:     (desc)          => ipcRenderer.invoke('backups:create', desc),
    list:       ()              => ipcRenderer.invoke('backups:list'),
    restore:    (id)            => ipcRenderer.invoke('backups:restore', id),
    delete:     (id)            => ipcRenderer.invoke('backups:delete', id),
    exportJson: (id)            => ipcRenderer.invoke('backups:exportJson', id)
  },

  // ── Logs ──────────────────────────────────────────────────────────────────
  logs: {
    get:    (opts)              => ipcRenderer.invoke('logs:get', opts),
    clear:  ()                  => ipcRenderer.invoke('logs:clear')
  }
})
