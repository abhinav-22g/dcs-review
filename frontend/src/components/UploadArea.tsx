import React, { useRef, useState } from 'react'

type Props = {
  onFiles: (files: FileList) => void
  theme: 'dark' | 'light'
}

export function UploadArea({ onFiles, theme }: Props) {
  const [isDragging, setIsDragging] = useState(false)
  const inputRef = useRef<HTMLInputElement | null>(null)
  const isDark = theme === 'dark'

  function handleFiles(files: FileList | null) {
    if (!files || files.length === 0) return
    onFiles(files)
    setIsDragging(false)
  }

  const borderClass = isDark 
    ? 'neon-dashed-border' 
    : `border-2 border-dashed ${isDragging ? 'border-cyan-500 bg-cyan-50' : 'border-slate-300 hover:border-slate-400 bg-white'}`

  return (
    <div
      className={`
        w-full aspect-video max-h-[400px] 
        ${borderClass}
        flex flex-col items-center justify-center 
        transition-all duration-300 cursor-pointer
        group relative rounded-3xl
        ${isDragging ? 'scale-[1.01]' : 'hover:scale-[1.005]'}
      `}
      onDragOver={e => { e.preventDefault(); setIsDragging(true) }}
      onDragLeave={e => { e.preventDefault(); setIsDragging(false) }}
      onDrop={e => { e.preventDefault(); handleFiles(e.dataTransfer.files) }}
      onClick={() => inputRef.current?.click()}
    >
      <input ref={inputRef} type="file" multiple className="hidden" onChange={e => handleFiles(e.target.files)} />
      
      <div className="relative mb-6 z-10">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" 
          className={`
            w-24 h-24 transition-all duration-300
            ${isDark 
               ? (isDragging ? 'text-cyan-300 scale-105' : 'text-slate-600 group-hover:text-slate-400') 
               : (isDragging ? 'text-cyan-600 scale-105' : 'text-slate-300 group-hover:text-slate-400')
            }
          `}
        >
          <path d="M17.5 19c2.485 0 4.5-2.015 4.5-4.5c0-2.328-1.76-4.258-4.013-4.478c-.085-3.324-2.825-6.022-6.195-6.022c-3.09 0-5.65 2.275-6.1 5.275c-2.91.4-5.192 2.905-5.192 5.95c0 3.195 2.657 5.775 5.925 5.775h11.075z" />
          <path d="M12 15l0 -6" stroke={isDark ? "url(#arrow-grad)" : "currentColor"} strokeWidth="2" strokeLinecap="round" />
          <path d="M9 12l3 -3l3 3" stroke={isDark ? "url(#arrow-grad)" : "currentColor"} strokeWidth="2" strokeLinecap="round" />
          
          {isDark && (
            <defs>
              <linearGradient id="arrow-grad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#22d3ee" /> 
                <stop offset="100%" stopColor="#c084fc" /> 
              </linearGradient>
            </defs>
          )}
        </svg>
      </div>

      <div className="text-center space-y-3 z-10">
        <h3 className={`text-2xl font-bold tracking-tight ${isDark ? 'text-slate-200' : 'text-slate-700'}`}>
          Drag files here to Encrypt & Pin
        </h3>
        <p className={`text-sm font-medium transition-opacity duration-300 ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>
          AES-256 Client-Side Encryption
        </p>
      </div>
    </div>
  )
}