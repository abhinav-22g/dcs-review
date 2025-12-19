import React from 'react'
import type { StoredEntry } from '../lib.db'
import { FileIcon } from './FileIcons'

type FileListProps = {
  entries: StoredEntry[]
  selectedId: string | null
  starredIds?: string[]
  viewMode: 'list' | 'grid'
  onSelect: (entry: StoredEntry) => void
  onDownload?: (entry: StoredEntry) => void
  onShare?: (entry: StoredEntry) => void
  onDelete?: (entry: StoredEntry) => void
  onRestore?: (entry: StoredEntry) => void // NEW
  onToggleStar?: (entry: StoredEntry) => void
  theme: 'dark' | 'light'
  isTrash?: boolean // NEW: Changes the UI mode
}

export function FileList({ entries, starredIds = [], viewMode, onSelect, onDownload, onShare, onDelete, onRestore, onToggleStar, theme, isTrash = false }: FileListProps) {
  const isDark = theme === 'dark'
  
  const formatDate = (ts: number) => new Date(ts).toLocaleDateString(undefined, { 
    month: 'short', day: 'numeric', year: 'numeric' 
  })

  function formatSize(bytes: number) {
    if (bytes === 0) return '0 B'
    const k = 1024
    const sizes = ['B', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i]
  }

  // --- GRID VIEW ---
  if (viewMode === 'grid') {
    return (
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-4">
        {entries.map(e => {
          const isStarred = starredIds.includes(e.id)
          return (
            <div
              key={e.id}
              onClick={() => onSelect(e)}
              className={`
                group relative p-6 rounded-3xl border transition-all duration-300 cursor-pointer flex flex-col items-center gap-4
                ${isDark ? 'bg-white/5 border-white/10 hover:bg-white/10' : 'bg-white border-slate-200 hover:shadow-lg'}
                ${isTrash ? 'opacity-80 hover:opacity-100' : ''}
              `}
            >
              {/* Star Button (Hidden in Trash) */}
              {!isTrash && (
                <button
                  onClick={(ev) => { ev.stopPropagation(); onToggleStar?.(e); }}
                  className={`
                    absolute top-3 right-3 p-1.5 rounded-full transition-all z-10
                    ${isStarred 
                      ? 'text-amber-400 bg-amber-400/10' 
                      : 'text-slate-400 opacity-0 group-hover:opacity-100 hover:bg-white/10 hover:text-amber-400'}
                  `}
                >
                  <svg className="w-4 h-4" fill={isStarred ? "currentColor" : "none"} viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />
                  </svg>
                </button>
              )}

              <div className="transition-transform duration-300 group-hover:scale-110">
                <FileIcon name={e.name} mime={e.mime} size="lg" className={isTrash ? 'grayscale opacity-70' : ''} />
              </div>

              <div className="text-center w-full">
                <div className={`font-bold text-sm truncate w-full ${isDark ? 'text-white' : 'text-slate-800'} ${isTrash ? 'line-through decoration-slate-500' : ''}`}>{e.name}</div>
                <div className={`text-[10px] mt-1 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                  {formatSize(e.size)} • {formatDate(e.createdAt)}
                </div>
              </div>

              {/* Status Badge */}
              {isTrash ? (
                <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-500/10 text-red-500 text-[10px] font-bold uppercase tracking-wider border border-red-500/20">
                  <span>Deleted</span>
                </div>
              ) : (
                <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-500 text-[10px] font-bold uppercase tracking-wider">
                  <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7"/></svg>
                  Pinned
                </div>
              )}
              
              {/* Grid Hover Actions for Trash */}
              {isTrash && (
                <div className="absolute inset-0 bg-black/60 backdrop-blur-sm rounded-3xl opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-3">
                   <button onClick={(ev) => { ev.stopPropagation(); onRestore?.(e); }} className="p-3 bg-white/10 hover:bg-white/20 rounded-full text-emerald-400" title="Restore">
                     <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/></svg>
                   </button>
                   <button onClick={(ev) => { ev.stopPropagation(); onDelete?.(e); }} className="p-3 bg-white/10 hover:bg-red-500/20 rounded-full text-red-500" title="Delete Permanently">
                     <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg>
                   </button>
                </div>
              )}
            </div>
          )
        })}
      </div>
    )
  }

  // --- LIST VIEW ---
  return (
    <div className="space-y-1">
      <div className={`grid grid-cols-12 px-4 py-3 text-[11px] font-bold uppercase tracking-widest ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
        <div className="col-span-5 pl-2">File Name</div>
        <div className="col-span-2">Size</div>
        <div className="col-span-3">Date</div>
        <div className="col-span-2 text-right pr-2">Actions</div>
      </div>

      {entries.map(e => {
        const isStarred = starredIds.includes(e.id)
        return (
          <div
            key={e.id}
            onClick={() => onSelect(e)}
            className={`
              grid grid-cols-12 items-center px-4 py-3 rounded-2xl border border-transparent cursor-pointer transition-all duration-200 group
              ${isDark ? 'hover:bg-white/5 text-slate-200' : 'hover:bg-white text-slate-700 hover:shadow-sm'}
              ${isTrash ? 'opacity-75 hover:opacity-100' : ''}
            `}
          >
            {/* Name & Icon */}
            <div className="col-span-5 flex items-center gap-4 min-w-0">
              <div className="shrink-0">
                 <FileIcon name={e.name} mime={e.mime} size="sm" className={isTrash ? 'grayscale' : ''} />
              </div>
              <div className="min-w-0 flex flex-col">
                 <div className="flex items-center gap-2">
                   <span className={`font-semibold text-sm truncate ${isDark ? 'text-white' : 'text-slate-900'} ${isTrash ? 'line-through decoration-slate-500' : ''}`}>{e.name}</span>
                   {isStarred && !isTrash && (
                     <svg className="w-3 h-3 text-amber-400 fill-amber-400" viewBox="0 0 24 24" stroke="none">
                       <path d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />
                     </svg>
                   )}
                 </div>
                 {/* Badge: Pinned vs Deleted */}
                 {isTrash ? (
                   <div className="flex items-center gap-1 mt-0.5 text-[10px] text-red-500 font-medium">
                     <span>Deleted</span>
                   </div>
                 ) : (
                   <div className="flex items-center gap-1 mt-0.5 text-[10px] text-emerald-500 font-medium">
                     <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7"/></svg>
                     <span>Pinned</span>
                   </div>
                 )}
              </div>
            </div>

            <div className="col-span-2 text-xs font-medium opacity-80">
              {formatSize(e.size)}
            </div>

            <div className="col-span-3 text-xs font-mono opacity-60">
               {formatDate(e.createdAt)}
            </div>

            {/* ACTIONS */}
            <div className="col-span-2 flex justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
              {isTrash ? (
                // --- TRASH ACTIONS: Restore & Delete Forever ---
                <>
                  <button 
                    onClick={(ev) => { ev.stopPropagation(); onRestore?.(e); }}
                    className={`p-2 rounded-lg transition-colors ${isDark ? 'hover:bg-emerald-500/20 text-emerald-400' : 'hover:bg-emerald-50 text-emerald-600'}`}
                    title="Restore"
                  >
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/></svg>
                  </button>
                  <button 
                    onClick={(ev) => { ev.stopPropagation(); onDelete?.(e); }}
                    className={`p-2 rounded-lg transition-colors ${isDark ? 'hover:bg-red-500/20 text-red-400' : 'hover:bg-red-50 text-red-600'}`}
                    title="Delete Permanently"
                  >
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 6l12 12" /></svg>
                  </button>
                </>
              ) : (
                // --- NORMAL ACTIONS ---
                <>
                  <button 
                    onClick={(ev) => { ev.stopPropagation(); onToggleStar?.(e); }}
                    className={`p-2 rounded-lg transition-colors ${isStarred ? 'text-amber-400' : (isDark ? 'hover:bg-amber-400/10 hover:text-amber-400 text-slate-500' : 'hover:bg-slate-100 hover:text-amber-500 text-slate-400')}`}
                  >
                    <svg className="w-4 h-4" fill={isStarred ? "currentColor" : "none"} viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" /></svg>
                  </button>
                  <button onClick={(ev) => { ev.stopPropagation(); onDownload?.(e); }} className={`p-2 rounded-lg ${isDark ? 'hover:bg-cyan-500/20 text-cyan-400' : 'hover:bg-cyan-50 text-cyan-600'}`}>
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"/></svg>
                  </button>
                  <button onClick={(ev) => { ev.stopPropagation(); onShare?.(e); }} className={`p-2 rounded-lg ${isDark ? 'hover:bg-purple-500/20 text-purple-400' : 'hover:bg-purple-50 text-purple-600'}`}>
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z"/></svg>
                  </button>
                  <button onClick={(ev) => { ev.stopPropagation(); onDelete?.(e); }} className={`p-2 rounded-lg ${isDark ? 'hover:bg-red-500/20 text-red-400' : 'hover:bg-red-50 text-red-600'}`}>
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                  </button>
                </>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}