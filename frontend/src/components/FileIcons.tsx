import React from 'react'

type FileIconProps = {
  name: string
  mime: string
  size?: 'sm' | 'md' | 'lg'
  className?: string
}

export function FileIcon({ name, size = 'lg', className = '' }: FileIconProps) {
  const ext = name.split('.').pop()?.toLowerCase() || ''
  
  const s = size === 'lg' ? 'w-20 h-20' : size === 'md' ? 'w-10 h-10' : 'w-5 h-5'
  const stroke = 1.5

  // --- 1. MUSIC (The Waveform) ---
  if (['mp3', 'flac', 'wav', 'aac'].includes(ext)) {
    return (
      <svg viewBox="0 0 48 48" fill="none" className={`${s} text-cyan-400 ${className}`}>
        {/* Exact waveform from image_60c386.png approximation */}
        <path d="M4 24H8" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
        <path d="M12 20V28" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
        <path d="M16 14V34" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
        <path d="M20 8V40" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
        <path d="M24 4V44" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
        <path d="M28 8V40" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
        <path d="M32 14V34" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
        <path d="M36 20V28" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
        <path d="M40 24H44" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
      </svg>
    )
  }

  // --- 2. PDF (Red Outline + Text) ---
  if (['pdf'].includes(ext)) {
    return (
      <svg viewBox="0 0 48 48" fill="none" className={`${s} ${className}`}>
        {/* Document Body */}
        <path d="M10 8C10 5.79086 11.7909 4 14 4H30L40 14V40C40 42.2091 38.2091 44 36 44H14C11.7909 44 10 42.2091 10 40V8Z" stroke="#ef4444" strokeWidth="2.5" />
        {/* Badge */}
        <rect x="6" y="22" width="36" height="12" rx="3" fill="#fff" stroke="#ef4444" strokeWidth="2" />
        <text x="24" y="30.5" textAnchor="middle" fill="#ef4444" fontSize="9" fontWeight="900" fontFamily="sans-serif" style={{ letterSpacing: '1px' }}>PDF</text>
      </svg>
    )
  }

  // --- 3. EXCEL (Green Outline + Text) ---
  if (['xls', 'xlsx', 'csv'].includes(ext)) {
    return (
      <svg viewBox="0 0 48 48" fill="none" className={`${s} ${className}`}>
        <path d="M10 8C10 5.79086 11.7909 4 14 4H30L40 14V40C40 42.2091 38.2091 44 36 44H14C11.7909 44 10 42.2091 10 40V8Z" stroke="#10b981" strokeWidth="2.5" />
        <rect x="6" y="22" width="36" height="12" rx="3" fill="#fff" stroke="#10b981" strokeWidth="2" />
        <text x="24" y="30.5" textAnchor="middle" fill="#10b981" fontSize="9" fontWeight="900" fontFamily="sans-serif" style={{ letterSpacing: '1px' }}>XLS</text>
      </svg>
    )
  }

  // --- 4. DOC (Blue Outline + Text) ---
  if (['doc', 'docx', 'txt'].includes(ext)) {
    return (
      <svg viewBox="0 0 48 48" fill="none" className={`${s} ${className}`}>
        <path d="M10 8C10 5.79086 11.7909 4 14 4H30L40 14V40C40 42.2091 38.2091 44 36 44H14C11.7909 44 10 42.2091 10 40V8Z" stroke="#3b82f6" strokeWidth="2.5" />
        <rect x="6" y="22" width="36" height="12" rx="3" fill="#3b82f6" stroke="#3b82f6" strokeWidth="2" />
        <text x="24" y="30.5" textAnchor="middle" fill="#fff" fontSize="9" fontWeight="900" fontFamily="sans-serif" style={{ letterSpacing: '1px' }}>DOC</text>
      </svg>
    )
  }

  // --- 5. ZIP (Black/White with Zipper) ---
  if (['zip', 'rar', '7z'].includes(ext)) {
    return (
      <svg viewBox="0 0 48 48" fill="none" className={`${s} ${className}`}>
        <path d="M10 8C10 5.79086 11.7909 4 14 4H30L40 14V40C40 42.2091 38.2091 44 36 44H14C11.7909 44 10 42.2091 10 40V8Z" stroke="currentColor" strokeWidth="2.5" />
        <path d="M24 4V18" stroke="currentColor" strokeWidth="2" strokeDasharray="3 3" />
        <rect x="21" y="18" width="6" height="8" rx="2" fill="currentColor" />
        <text x="24" y="38" textAnchor="middle" fill="currentColor" fontSize="11" fontWeight="900" fontFamily="sans-serif">ZIP</text>
      </svg>
    )
  }

  // --- 6. IMAGE (Standard) ---
  if (['jpg', 'jpeg', 'png', 'webp'].includes(ext)) {
    return (
      <svg viewBox="0 0 48 48" fill="none" className={`${s} text-purple-500 ${className}`}>
        <rect x="8" y="6" width="32" height="36" rx="4" stroke="currentColor" strokeWidth="2.5" />
        <circle cx="18" cy="16" r="4" fill="currentColor" />
        <path d="M8 32L16 24L22 30L28 22L40 34V38C40 40.2091 38.2091 42 36 42H12C9.79086 42 8 40.2091 8 38V32Z" fill="currentColor" fillOpacity="0.5" />
      </svg>
    )
  }

  // Default
  return (
    <svg viewBox="0 0 48 48" fill="none" className={`${s} text-slate-400 ${className}`}>
      <path d="M14 4H34V44H14V4Z" stroke="currentColor" strokeWidth="2" />
      <path d="M34 4L14 44" stroke="currentColor" strokeWidth="1" />
    </svg>
  )
}