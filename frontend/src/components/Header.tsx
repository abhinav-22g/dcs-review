import React from 'react'

type Tab = 'home' | 'drive' | 'shared-with-me' | 'shared-by-me' | 'starred' | 'trash'

type HeaderProps = {
  address: string | null
  onConnect: () => void
  onRegisterKey: () => void
  theme: 'dark' | 'light'
  onToggleTheme: () => void
  onChangeTab: (tab: Tab) => void
  onSearch?: (query: string) => void
  searchQuery?: string
}

// --- CUSTOM TOGGLE COMPONENT ---
// Replicates the specific pill design from reference image_621d03.png
function DayNightSwitch({ isDark }: { isDark: boolean }) {
  return (
    <div 
      className={`
        relative w-14 h-8 rounded-full transition-colors duration-500 ease-out flex items-center px-1
        ${isDark ? 'bg-[#0f172a] border border-slate-700' : 'bg-cyan-100 border border-cyan-200'}
      `}
    >
      {/* 1. STARS (Visible only in Dark Mode) - Positioned Left */}
      <div className={`absolute left-2 top-1/2 -translate-y-1/2 flex gap-1 transition-opacity duration-300 ${isDark ? 'opacity-100' : 'opacity-0'}`}>
        {/* Diamond Star 1 */}
        <svg width="6" height="6" viewBox="0 0 24 24" fill="white" className="animate-pulse">
          <path d="M12 0L14.5 9.5L24 12L14.5 14.5L12 24L9.5 14.5L0 12L9.5 9.5L12 0Z" />
        </svg>
        {/* Diamond Star 2 (Smaller) */}
        <svg width="4" height="4" viewBox="0 0 24 24" fill="white" className="mt-2 opacity-80">
          <path d="M12 0L14.5 9.5L24 12L14.5 14.5L12 24L9.5 14.5L0 12L9.5 9.5L12 0Z" />
        </svg>
      </div>

      {/* 2. CLOUDS (Visible only in Light Mode) - Positioned Right */}
      <div className={`absolute right-2 top-1/2 -translate-y-1/2 transition-opacity duration-300 ${!isDark ? 'opacity-100' : 'opacity-0'}`}>
         <svg width="12" height="8" viewBox="0 0 24 24" fill="white" className="text-white drop-shadow-sm">
           <path d="M17.5,19c-3.037,0-5.5-2.463-5.5-5.5c0-1.405,0.531-2.687,1.408-3.673C13.882,9.309,14.5,8.718,14.5,8 c0-2.209-1.791-4-4-4c-1.849,0-3.411,1.255-3.867,2.992C6.392,6.963,6.198,6.953,6,6.953C2.686,6.953,0,9.639,0,12.953 c0,3.314,2.686,6,6,6c0.669,0,1.314-0.113,1.916-0.312C8.61,18.847,9.261,19,9.953,19H17.5z"/>
         </svg>
      </div>

      {/* 3. THE SLIDER (Moon / Sun) */}
      <div 
        className={`
          absolute top-1 bottom-1 w-6 h-6 rounded-full shadow-md transform transition-transform duration-500 cubic-bezier(0.4, 0.0, 0.2, 1) flex items-center justify-center
          ${isDark 
            ? 'translate-x-[24px] bg-white' /* Moon Position (Right) + Color */
            : 'translate-x-[0px] bg-amber-400' /* Sun Position (Left) + Color */
          }
        `}
      >
        {isDark ? (
           /* Moon Icon (Crescent) - Black fill to look like the cutout in the image */
           <svg width="14" height="14" viewBox="0 0 24 24" fill="#0f172a">
             <path d="M12 3c.132 0 .263 0 .393 0a7.5 7.5 0 0 0 7.92 12.446a9 9 0 1 1 -8.313 -12.454z" />
           </svg>
        ) : (
           /* Sun Icon - Simple clean glow */
           <div className="w-full h-full rounded-full bg-amber-400 border-2 border-amber-300" />
        )}
      </div>
    </div>
  )
}

export function Header({ address, onConnect, onRegisterKey, theme, onToggleTheme, onChangeTab, onSearch, searchQuery }: HeaderProps) {
  const isDark = theme === 'dark'

  return (
    <header className={`h-16 px-6 flex items-center justify-between sticky top-0 z-40 transition-colors duration-300 ${isDark ? 'bg-transparent' : 'bg-white/50 backdrop-blur-sm border-b border-slate-200/50'}`}>
      
      {/* Brand */}
      <div className="flex items-center gap-3 cursor-pointer group" onClick={() => onChangeTab('home')}> 
        <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center text-white shadow-lg shadow-cyan-500/20 group-hover:scale-105 transition-transform">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="w-5 h-5"><path d="M17.5 19c2.485 0 4.5-2.015 4.5-4.5c0-2.328-1.76-4.258-4.013-4.478c-.085-3.324-2.825-6.022-6.195-6.022c-3.09 0-5.65 2.275-6.1 5.275c-2.91.4-5.192 2.905-5.192 5.95c0 3.195 2.657 5.775 5.925 5.775h11.075z"/></svg>
        </div>
        
        <div>
          <h1 className={`text-sm font-bold tracking-tight ${isDark ? 'text-white' : 'text-slate-800'}`}>
            Decentralized Cloud
          </h1>
          <p className={`text-[10px] font-medium tracking-wide uppercase ${isDark ? 'text-slate-500' : 'text-slate-500'}`}>
            Zero-Trust • Encrypted
          </p>
        </div>
      </div>

      {/* Controls */}
      <div className="flex items-center gap-4">
        
        {/* Search Bar */}
        <div className={`hidden md:flex items-center px-4 py-2 rounded-full border transition-all w-64 ${
          isDark 
            ? 'bg-black/20 border-white/10 text-slate-400 focus-within:bg-black/40 focus-within:border-cyan-500/50' 
            : 'bg-white border-slate-200 text-slate-500 focus-within:border-cyan-400 shadow-sm'
        }`}>
          <svg className="w-4 h-4 mr-3 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>
          <input 
            type="text" 
            placeholder="Search vault (Ctrl+K)" 
            value={searchQuery || ''}
            onChange={(e) => onSearch?.(e.target.value)}
            className="bg-transparent border-none outline-none text-xs w-full placeholder:text-slate-500" 
          />
        </div>

        <div className={`h-6 w-px mx-1 ${isDark ? 'bg-white/10' : 'bg-slate-200'}`} />

        {/* THEME TOGGLE (The New Pill) */}
        <button
          onClick={onToggleTheme}
          className="focus:outline-none"
          title="Toggle Day/Night Mode"
        >
          <DayNightSwitch isDark={isDark} />
        </button>

        {/* Wallet Badge */}
        <button
          onClick={onConnect}
          className={`flex items-center gap-2 px-4 py-2 rounded-full text-xs font-semibold transition-all shadow-lg ${
            address 
              ? (isDark 
                  ? 'bg-slate-900 border border-slate-700 text-slate-200 hover:border-slate-500' 
                  : 'bg-white border border-slate-200 text-slate-700 hover:border-slate-300')
              : 'bg-gradient-to-r from-cyan-600 to-blue-600 text-white shadow-cyan-500/20 hover:brightness-110'
          }`}
        >
          <span className="text-base">{address ? '🦊' : '🔗'}</span>
          <span>{address ? `${address.slice(0, 6)}...${address.slice(-4)}` : 'Connect Wallet'}</span>
        </button>
      </div>
    </header>
  )
}