import React from 'react'
import { NavLink, useLocation } from 'react-router-dom'

const nav = [
  { to: '/',                icon: '⬡',  label: 'Inicio'            },
  { to: '/products',        icon: '📦', label: 'Productos'          },
  { to: '/categories',      icon: '🗂',  label: 'Categorías'         },
  { to: '/homepage',        icon: '🏠', label: 'Homepage'           },
  { to: '/search-console',  icon: '🔍', label: 'Search Console'     },
  { to: '/business-profile',icon: '📍', label: 'Business Profile'   },
  { divider: true },
  { to: '/tasks',           icon: '✅', label: 'Cambios pendientes' },
  { to: '/backups',         icon: '💾', label: 'Respaldos'          },
  { to: '/settings',        icon: '⚙️', label: 'Configuración'      }
]

export default function Sidebar ({ open, onToggle }) {
  return (
    <aside className={`
      flex flex-col bg-slate-900 text-slate-100
      transition-all duration-200 shrink-0
      ${open ? 'w-56' : 'w-14'}
    `}>
      {/* Logo area — macOS traffic light space */}
      <div className="drag-region h-12 flex items-center px-4 border-b border-slate-800">
        {open ? (
          <div className="no-drag flex items-center justify-between w-full">
            <div>
              <p className="text-xs font-bold text-white tracking-wide">MATERIA</p>
              <p className="text-[10px] text-slate-400">SEO Assistant</p>
            </div>
            <button onClick={onToggle} className="text-slate-500 hover:text-slate-300 text-sm p-1">◀</button>
          </div>
        ) : (
          <button onClick={onToggle} className="no-drag text-slate-400 hover:text-white mx-auto text-base">▶</button>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto py-3 px-2">
        {nav.map((item, i) => {
          if (item.divider) {
            return <div key={i} className="my-2 border-t border-slate-800 mx-1" />
          }
          return (
            <NavLink key={item.to} to={item.to} end={item.to === '/'}
              className={({ isActive }) => `
                flex items-center gap-3 px-2 py-2 rounded-lg mb-0.5
                text-sm font-medium transition-colors
                ${isActive
                  ? 'bg-brand-600 text-white'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800'
                }
              `}>
              <span className="text-base w-5 text-center shrink-0">{item.icon}</span>
              {open && <span className="truncate">{item.label}</span>}
            </NavLink>
          )
        })}
      </nav>

      {/* Footer */}
      <div className="px-3 py-3 border-t border-slate-800">
        {open ? (
          <p className="text-[10px] text-slate-600 text-center">
            Materia SEO Assistant<br />Solo SEO orgánico · Sin pagos
          </p>
        ) : (
          <p className="text-[10px] text-slate-600 text-center">v1</p>
        )}
      </div>
    </aside>
  )
}
