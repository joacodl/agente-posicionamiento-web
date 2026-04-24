import React, { useState, useEffect } from 'react'
import { HashRouter as Router, Routes, Route, Navigate } from 'react-router-dom'
import Sidebar      from './components/Layout/Sidebar'
import TopBar       from './components/Layout/TopBar'
import Dashboard    from './components/Dashboard/Dashboard'
import Products     from './components/Products/Products'
import ProductDetail from './components/Products/ProductDetail'
import Categories   from './components/Categories/Categories'
import Homepage     from './components/Homepage/Homepage'
import SearchConsole from './components/SearchConsole/SearchConsole'
import BusinessProfile from './components/BusinessProfile/BusinessProfile'
import Tasks        from './components/Tasks/Tasks'
import Backups      from './components/Backups/Backups'
import Settings     from './components/Settings/Settings'
import FirstRunWizard from './components/Wizard/FirstRunWizard'

const api = window.electronAPI

export default function App () {
  const [setupComplete, setSetupComplete] = useState(null)
  const [sidebarOpen,   setSidebarOpen]   = useState(true)

  useEffect(() => {
    checkSetup()
  }, [])

  async function checkSetup () {
    try {
      const storeId = await api.settings.get('tiendanube_store_id')
      setSetupComplete(!!storeId)
    } catch {
      setSetupComplete(false)
    }
  }

  if (setupComplete === null) {
    return (
      <div className="flex items-center justify-center h-screen bg-slate-50">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-brand-600 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-slate-500 text-sm">Iniciando Materia SEO Assistant…</p>
        </div>
      </div>
    )
  }

  if (!setupComplete) {
    return <FirstRunWizard onComplete={() => setSetupComplete(true)} />
  }

  return (
    <Router>
      <div className="flex h-screen bg-slate-50 overflow-hidden">
        <Sidebar open={sidebarOpen} onToggle={() => setSidebarOpen(o => !o)} />
        <div className="flex flex-col flex-1 min-w-0">
          <TopBar onMenuToggle={() => setSidebarOpen(o => !o)} />
          <main className="flex-1 overflow-auto p-6">
            <Routes>
              <Route path="/"                  element={<Dashboard />} />
              <Route path="/products"          element={<Products />} />
              <Route path="/products/:id"      element={<ProductDetail />} />
              <Route path="/categories"        element={<Categories />} />
              <Route path="/homepage"          element={<Homepage />} />
              <Route path="/search-console"    element={<SearchConsole />} />
              <Route path="/business-profile"  element={<BusinessProfile />} />
              <Route path="/tasks"             element={<Tasks />} />
              <Route path="/backups"           element={<Backups />} />
              <Route path="/settings"          element={<Settings />} />
              <Route path="*"                  element={<Navigate to="/" replace />} />
            </Routes>
          </main>
        </div>
      </div>
    </Router>
  )
}
