import React, { useState } from 'react'
import { ethers } from 'ethers'

type GrantAccessModalProps = {
  fileName?: string
  onClose: () => void
  onConfirm: (data: { address: string; start: string; expiry: string }) => void
  theme: 'dark' | 'light'
}

export function GrantAccessModal({ fileName, onClose, onConfirm, theme }: GrantAccessModalProps) {
  const isDark = theme === 'dark'
  
  const [address, setAddress] = useState('')
  const [duration, setDuration] = useState('permanent') 
  const [expiryDate, setExpiryDate] = useState('')

  const glassClass = isDark ? 'apple-glass-dark' : 'apple-glass-light'
  const inputClass = isDark 
    ? 'bg-black/20 border-white/10 text-white placeholder-white/30 focus:border-cyan-500/50' 
    : 'bg-white/50 border-slate-200 text-slate-800 placeholder-slate-400 focus:border-cyan-500'

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const now = Math.floor(Date.now() / 1000)
    let endTimestamp = '0' 

    if (duration === 'custom' && expiryDate) {
      endTimestamp = Math.floor(new Date(expiryDate).getTime() / 1000).toString()
    }

    onConfirm({
      address,
      start: now.toString(),
      expiry: endTimestamp
    })
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <div 
        className={`absolute inset-0 transition-opacity ${isDark ? 'bg-black/60 backdrop-blur-sm' : 'bg-black/10 backdrop-blur-sm'}`}
        onClick={onClose}
      />

      <div className={`relative w-full max-w-md rounded-[32px] p-8 animate-float-up ${glassClass}`}>
        <div className="flex items-center justify-between mb-8">
          <div>
            <h3 className={`text-xl font-bold tracking-tight ${isDark ? 'text-white' : 'text-slate-900'}`}>Grant Access</h3>
            {fileName && <p className={`text-xs mt-1 font-mono ${isDark ? 'text-cyan-400' : 'text-cyan-600'}`}>{fileName}</p>}
          </div>
          <button onClick={onClose} className={`p-2 rounded-full ${isDark ? 'hover:bg-white/10' : 'hover:bg-black/5'}`}>
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="space-y-2">
            <label className={`text-xs font-bold uppercase tracking-wider ml-1 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Recipient Wallet</label>
            <div className="relative">
              <input 
                type="text" 
                placeholder="0x..." 
                value={address}
                onChange={e => setAddress(e.target.value)}
                className={`w-full px-4 py-3.5 rounded-xl border outline-none font-mono text-sm transition-all ${inputClass}`}
                required
              />
              <div className="absolute right-3 top-3.5 text-emerald-500">
                {ethers.utils.isAddress(address) && (
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                )}
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <label className={`text-xs font-bold uppercase tracking-wider ml-1 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Access Duration</label>
            <div className="grid grid-cols-2 gap-3">
              <button type="button" onClick={() => setDuration('permanent')} className={`py-3 rounded-xl text-sm font-bold border transition-all ${duration === 'permanent' ? 'bg-cyan-500 text-white border-cyan-500' : (isDark ? 'border-white/10 hover:bg-white/5' : 'border-slate-200 hover:bg-slate-50')}`}>Permanent</button>
              <button type="button" onClick={() => setDuration('custom')} className={`py-3 rounded-xl text-sm font-bold border transition-all ${duration === 'custom' ? 'bg-cyan-500 text-white border-cyan-500' : (isDark ? 'border-white/10 hover:bg-white/5' : 'border-slate-200 hover:bg-slate-50')}`}>Time-Bound</button>
            </div>
          </div>

          {duration === 'custom' && (
            <div className="space-y-2 animate-float-up">
              <label className={`text-xs font-bold uppercase tracking-wider ml-1 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Expires On</label>
              <input type="datetime-local" value={expiryDate} onChange={e => setExpiryDate(e.target.value)} className={`w-full px-4 py-3 rounded-xl border outline-none text-sm transition-all ${inputClass}`} required />
            </div>
          )}

          <button type="submit" className={`w-full py-4 rounded-xl font-bold text-sm transition-all flex items-center justify-center gap-2 mt-2 ${isDark ? 'bg-gradient-to-r from-cyan-600 to-blue-600 text-white shadow-lg shadow-cyan-500/20 hover:shadow-cyan-500/40 hover:scale-[1.02]' : 'bg-slate-900 text-white hover:bg-slate-800 shadow-lg hover:scale-[1.02]'}`}>
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" /></svg>
            Encrypt Key & Grant Access
          </button>
        </form>
      </div>
    </div>
  )
}