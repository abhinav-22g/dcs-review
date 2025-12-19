import React from 'react'

// Updated Tab type with 'home' and 'shared-by-me'
type Tab = 'home' | 'drive' | 'shared-with-me' | 'shared-by-me' | 'starred' | 'trash'

type SidebarProps = {
  activeTab: Tab
  onChangeTab: (tab: Tab) => void
  storageUsedBytes: number
  storageLimitBytes?: number
  theme: 'dark' | 'light'
}

// --- Navigation Icon Components (RESTORED) ---
function HomeIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-5 h-5">
      <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
      <polyline points="9 22 9 12 15 12 15 22"/>
    </svg>
  )
}

function DriveIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-5 h-5">
      <path d="M22 12h-4l-3 9L9 3l-3 9H2"/>
    </svg>
  )
}

function UserPlusIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-5 h-5">
      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
      <circle cx="9" cy="7" r="4"/>
      <path d="M23 21v-2a4 4 0 0 0-3-3.87"/>
      <path d="M16 3.13a4 4 0 0 1 0 7.75"/>
    </svg>
  )
}

function Share2Icon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-5 h-5">
      <circle cx="18" cy="5" r="3"/>
      <circle cx="6" cy="12" r="3"/>
      <circle cx="18" cy="19" r="3"/>
      <line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/>
      <line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/>
    </svg>
  )
}

function StarIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-5 h-5">
      <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>
    </svg>
  )
}

function TrashIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-5 h-5">
      <polyline points="3 6 5 6 21 6"/>
      <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/>
    </svg>
  )
}


export function Sidebar({ activeTab, onChangeTab, storageUsedBytes, storageLimitBytes, theme }: SidebarProps) {
  const isDark = theme === 'dark'
  const limit = storageLimitBytes ?? 5 * 1024 ** 3
  const used = Math.min(storageUsedBytes, limit)
  const pct = limit > 0 ? Math.round((used / limit) * 100) : 0

  // Navigation Items Config
  const items: { label: string; sublabel?: string; icon: React.ReactNode; key: Tab; color: string }[] = [
    { label: 'Home / Upload', icon: <HomeIcon />, key: 'home', color: 'text-indigo-400' },
    { label: 'My Drive', icon: <DriveIcon />, key: 'drive', color: 'text-cyan-400' },
    // RESTORED and corrected items array
    { label: 'Files Shared With Me', sublabel: '(Grantee)', icon: <UserPlusIcon />, key: 'shared-with-me', color: 'text-purple-400' },
    { label: 'Files Shared By Me', sublabel: '(Owner)', icon: <Share2Icon />, key: 'shared-by-me', color: 'text-cyan-400' }, // NEW LINE
    { label: 'Starred Files', icon: <StarIcon />, key: 'starred', color: 'text-amber-400' },
    { label: 'Trash', icon: <TrashIcon />, key: 'trash', color: 'text-red-400' },
  ]

  return (
    <nav className={`h-full w-64 flex flex-col py-6 px-4 border-r ${isDark ? 'bg-slate-950 border-slate-900' : 'bg-slate-50 border-slate-200'}`}>
      
      {/* Navigation Links */}
      <div className="flex-1 space-y-1">
        {items.map((item) => {
          const isActive = activeTab === item.key
          return (
            <button
              key={item.key}
              onClick={() => onChangeTab(item.key)}
              className={`w-full flex items-center gap-3 px-3 py-3 rounded-xl text-sm font-medium transition-all duration-200
                ${isActive 
                  ? (isDark ? 'bg-slate-900 text-white shadow-lg shadow-black/20' : 'bg-white text-slate-900 shadow-sm') 
                  : (isDark ? 'text-slate-400 hover:bg-slate-900/50 hover:text-slate-200' : 'text-slate-600 hover:bg-white hover:text-slate-900')
                }`}
            >
              <span className={`flex-shrink-0 ${isActive ? item.color : 'opacity-70 group-hover:opacity-100'} transition-opacity`}>
                {item.icon}
              </span>
              <span>{item.label}</span>
            </button>
          )
        })}
      </div>

      {/* Storage Indicator */}
      <div className={`mt-6 p-4 rounded-2xl ${isDark ? 'bg-slate-900 border border-slate-800' : 'bg-white border border-slate-200'}`}>
        <div className="flex justify-between items-end mb-2">
          <span className={`text-xs font-semibold uppercase tracking-wider ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>Storage</span>
          <span className={`text-xs font-mono ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>{pct}%</span>
        </div>
        
        {/* Gradient Progress Bar */}
        <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
          <div 
            className="h-full bg-gradient-to-r from-cyan-500 to-blue-600 transition-all duration-500 ease-out"
            style={{ width: `${pct}%` }}
          />
        </div>
        
        <div className={`mt-2 text-[10px] ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>
          {formatBytes(used)} of {formatBytes(limit)} used
        </div>
      </div>
    </nav>
  )
}

function formatBytes(n: number) {
  if (!n) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(n) / Math.log(k));
  return `${parseFloat((n / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
}