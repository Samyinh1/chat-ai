import { useState } from 'react'
import { Outlet } from 'react-router-dom'
import Sidebar from '../components/Sidebar.jsx'
import { BotAvatar, MenuIcon } from '../components/Icons.jsx'

export default function AppLayout() {
  const [drawerOpen, setDrawerOpen] = useState(false)

  return (
    <div className="flex h-full bg-slate-100 text-slate-900 dark:bg-slate-950 dark:text-slate-100 md:gap-3 md:p-3">
      {/* Backdrop for mobile drawer */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-20 bg-slate-900/50 backdrop-blur-sm md:hidden"
          onClick={() => setDrawerOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-30 w-72 transform bg-white shadow-xl transition-transform dark:bg-slate-900 md:static md:translate-x-0 md:overflow-hidden md:rounded-2xl md:border md:border-slate-200 md:shadow-sm md:dark:border-slate-800 ${
          drawerOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <Sidebar onNavigate={() => setDrawerOpen(false)} />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden bg-white dark:bg-slate-900 md:rounded-2xl md:border md:border-slate-200 md:shadow-sm md:dark:border-slate-800">
        <header className="flex items-center gap-3 border-b border-slate-200 px-3 py-2.5 dark:border-slate-800 md:hidden">
          <button
            type="button"
            aria-label="Open sidebar"
            className="rounded-xl p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            onClick={() => setDrawerOpen(true)}
          >
            <MenuIcon size={20} />
          </button>
          <BotAvatar size={28} />
          <span className="font-semibold">Chat</span>
        </header>
        <main className="flex min-h-0 flex-1 flex-col">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
