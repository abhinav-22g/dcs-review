import React from 'react'
import type { StoredEntry } from '../lib.db'
import { FileIcon } from './FileIcons'

type DetailsModalProps = {
  entry: StoredEntry
  onClose: () => void
  onDownload: (entry: StoredEntry) => void
  onShare: (entry: StoredEntry) => void
  theme: 'dark' | 'light'
}

export function DetailsModal({ entry, onClose, onDownload, onShare, theme }: DetailsModalProps) {
  const isDark = theme === 'dark'

  const modalClass = isDark ? 'apple-glass-dark' : 'apple-glass-light'
  const textPrimary = isDark ? 'text-white' : 'text-slate-900'
  const textSecondary = isDark ? 'text-slate-400' : 'text-slate-500'

  const formatDate = (ts: number) => new Date(ts).toLocaleDateString(undefined, { 
    year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' 
  })

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div 
        className={`absolute inset-0 transition-opacity ${isDark ? 'bg-black/60 backdrop-blur-sm' : 'bg-black/10 backdrop-blur-sm'}`}
        onClick={onClose}
      />

      <div className={`relative w-full max-w-[500px] rounded-[32px] p-8 animate-float-up ${modalClass}`}>
        
        {/* Header */}
        <div className="flex items-start justify-between mb-8">
          <div className="min-w-0 pr-4">
             <h3 className={`text-2xl font-bold tracking-tight ${textPrimary} truncate`}>{entry.name}</h3>
             <p className={`text-xs mt-1.5 font-mono tracking-wide ${textSecondary}`}>UPLOADED: {formatDate(entry.createdAt).toUpperCase()}</p>
          </div>
          <button onClick={onClose} className={`p-2 rounded-full transition-colors ${isDark ? 'bg-white/10 hover:bg-white/20 text-white' : 'bg-black/5 hover:bg-black/10 text-slate-700'}`}>
            <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>

        {/* Hero */}
        <div className={`h-52 rounded-2xl mb-8 flex items-center justify-center relative overflow-hidden ${isDark ? 'bg-white/5 border border-white/10' : 'bg-white/60 border border-white'}`}>
          <div className="scale-150 relative z-10 drop-shadow-2xl">
             <FileIcon name={entry.name} mime={entry.mime} size="lg" />
          </div>
          <div className={`absolute inset-0 blur-3xl opacity-20 ${isDark ? 'bg-cyan-500/20' : 'bg-slate-400/20'}`} />
        </div>

        {/* Buttons */}
        <div className="flex gap-4 mb-10">
          <button onClick={() => onDownload(entry)} className={`flex-1 py-4 px-4 rounded-xl font-bold text-sm transition-all flex items-center justify-center gap-2.5 ${isDark ? 'border border-cyan-500/30 text-cyan-300 bg-cyan-500/5 hover:bg-cyan-500/10' : 'bg-white border border-slate-200 text-slate-800 hover:border-slate-300 shadow-sm'}`}>
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"/></svg>
            Decrypt & Download
          </button>
          <button onClick={() => onShare(entry)} className={`flex-1 py-4 px-4 rounded-xl font-bold text-sm transition-all flex items-center justify-center gap-2.5 ${isDark ? 'border border-purple-500/30 text-purple-300 bg-purple-500/5 hover:bg-purple-500/10' : 'bg-white border border-slate-200 text-slate-800 hover:border-slate-300 shadow-sm'}`}>
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z"/></svg>
            Grant Access / Share
          </button>
        </div>

        {/* Data Journey */}
        <div className="space-y-6">
           <h4 className={`text-[10px] font-black uppercase tracking-[0.2em] opacity-60 ${textSecondary}`}>SECURE STORAGE PATH</h4>
           <div className="relative space-y-6">
             <div className="absolute left-[19px] top-2 bottom-6 w-[2px] rounded-full z-0" style={{ background: 'linear-gradient(to bottom, #10b981, #06b6d4, #8b5cf6)' }} />
             
             <div className="flex items-center gap-5 relative z-10">
               <div className={`w-10 h-10 flex-shrink-0 rounded-full flex items-center justify-center border backdrop-blur-md ${isDark ? 'bg-[#13151A] border-emerald-500/50 text-emerald-400' : 'bg-white border-emerald-200 text-emerald-600 shadow-sm'}`}>
                 <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" /></svg>
               </div>
               <div><div className={`text-sm font-bold ${textPrimary}`}>AES-256 Encrypted</div><div className={`text-[11px] ${textSecondary}`}>Client-Side Verification</div></div>
             </div>

             <div className="flex items-center gap-5 relative z-10">
               <div className={`w-10 h-10 flex-shrink-0 rounded-full flex items-center justify-center border backdrop-blur-md ${isDark ? 'bg-[#13151A] border-cyan-500/50 text-cyan-400' : 'bg-white border-cyan-200 text-cyan-600 shadow-sm'}`}>
                 <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" /></svg>
               </div>
               <div><div className={`text-sm font-bold ${textPrimary}`}>Pinned to IPFS</div><div className={`text-[11px] ${textSecondary}`}>Distributed Network</div></div>
             </div>

             <div className="flex items-center gap-5 relative z-10">
               <div className={`w-10 h-10 flex-shrink-0 rounded-full flex items-center justify-center border backdrop-blur-md ${isDark ? 'bg-[#13151A] border-purple-500/50 text-purple-400' : 'bg-white border-purple-200 text-purple-600 shadow-sm'}`}>
                 <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 11c0 3.517-1.009 6.799-2.753 9.571m-3.44-2.04l.054-.09A13.916 13.916 0 008 11a4 4 0 118 0c0 1.017-.07 2.019-.203 3m-2.118 6.844A21.88 21.88 0 0015.171 17" /></svg>
               </div>
               <div className="flex-1 min-w-0">
                 <div className={`text-sm font-bold ${textPrimary}`}>CID Hash</div>
                 <div className={`text-[10px] font-mono opacity-70 truncate ${textSecondary}`}>{entry.metadataCid || 'QmZx...HPTY0'}</div>
               </div>
             </div>
           </div>
        </div>
      </div>
    </div>
  )
}