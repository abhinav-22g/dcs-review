import React from 'react'

export type TaskStage = 'encrypting' | 'uploading' | 'registering' | 'downloading' | 'complete' | 'error'

type StatusItem = {
  name: string
  pct: number
  statusText?: string
  stage: TaskStage // Stage determines color
}

type Props = {
  items: StatusItem[]
  onDismiss: () => void
  theme: 'dark' | 'light'
}

/**
 * Get progress bar color based on stage
 */
function getBarColor(stage: TaskStage): string {
  switch (stage) {
    case 'encrypting':
      return 'bg-blue-500' // Initial Blue
    case 'uploading':
    case 'downloading':
      return 'bg-blue-400' // Uploading/Downloading Blue
    case 'registering':
      return 'bg-yellow-400' // On-Chain Yellow
    case 'complete':
      return 'bg-emerald-500' // Success Green
    case 'error':
      return 'bg-red-500' // Error Red
    default:
      return 'bg-slate-500'
  }
}

export function StatusOverlay({ items, onDismiss, theme }: Props) {
  const isDark = theme === 'dark'

  // Apple Vision Glass Style
  const glassClass = isDark
    ? 'apple-glass-dark text-white'
    : 'apple-glass-light text-slate-900'

  // NEW LOGIC: Only count valid running tasks (exclude errors and completed)
  const activeTasks = items.filter(i => i.stage !== 'complete' && i.stage !== 'error')
  const failedTasks = items.filter(i => i.stage === 'error')
  const isFinished = activeTasks.length === 0

  return (
    <div className={`
      fixed bottom-6 right-6 w-96 rounded-2xl overflow-hidden z-[100] 
      transition-all duration-500 ease-out transform translate-y-0
      backdrop-blur-xl border ${glassClass}
    `}>
      {/* Header */}
      <div className={`px-5 py-4 flex items-center justify-between border-b ${isDark ? 'border-white/10' : 'border-black/5'}`}>
        <div className="flex items-center gap-3">
          <div className="relative flex items-center justify-center w-5 h-5">
             {failedTasks.length > 0 && isFinished ? (
                <span className="text-red-500 font-bold text-lg">!</span>
             ) : isFinished ? (
                <span className="text-emerald-400 text-lg">✓</span>
             ) : (
                <svg className={`animate-spin w-5 h-5 ${isDark ? 'text-white' : 'text-slate-900'}`} viewBox="0 0 24 24" fill="none">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"></path>
                </svg>
             )}
          </div>
          <span className="text-sm font-bold tracking-wide">
            {activeTasks.length > 0 
              ? `Processing ${activeTasks.length} File${activeTasks.length > 1 ? 's' : ''}...`
              : (failedTasks.length > 0 ? 'Process Completed with Errors' : 'All Tasks Complete')
            }
          </span>
        </div>
        
        <button onClick={onDismiss} className={`p-1.5 rounded-full transition-colors ${isDark ? 'hover:bg-white/20' : 'hover:bg-black/10'}`}>
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
        </button>
      </div>

      {/* List */}
      <div className="max-h-80 overflow-y-auto p-2">
        {items.map((item, idx) => (
          <div key={idx} className={`p-3 rounded-xl transition-colors flex flex-col gap-2 ${isDark ? 'hover:bg-white/10' : 'hover:bg-black/5'}`}>
            <div className="flex items-center gap-3">
              <div className="flex-1 min-w-0">
                <div className="text-sm font-semibold truncate">{item.name}</div>
                {/* DYNAMIC STATUS TEXT */}
                <div className={`text-[10px] font-mono tracking-tight opacity-70 uppercase flex items-center gap-2`}>
                  {item.pct < 100 && item.stage !== 'error' && item.stage !== 'complete' && (
                    <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-pulse"/>
                  )}
                  {item.statusText || (item.pct < 100 && item.stage !== 'error' ? 'INITIALIZING...' : item.stage === 'error' ? 'FAILED' : 'DONE')}
                </div>
              </div>
              <div className="text-xs font-bold font-mono">{item.pct.toFixed(0)}%</div>
            </div>
            
            <div className={`h-1 w-full rounded-full overflow-hidden ${isDark ? 'bg-white/10' : 'bg-black/10'}`}>
              <div 
                className={`h-full transition-all duration-300 ${getBarColor(item.stage)}`}
                style={{ width: `${item.pct}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}