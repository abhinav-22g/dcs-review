import React, { useEffect, useRef, useState } from 'react'

// --- 1. 3D FOLDER ICON COMPONENT (High Pop & Neon) ---
const Folder3D = ({ type }: { type: 'lock' | 'network' | 'chain' }) => {
  const gradient = type === 'lock' 
    ? 'from-cyan-400 to-blue-500' 
    : type === 'network' 
      ? 'from-indigo-400 to-purple-500' 
      : 'from-fuchsia-400 to-pink-500'

  const neonColor = type === 'lock' 
    ? 'rgba(34,211,238,0.6)' 
    : type === 'network' 
      ? 'rgba(129,140,248,0.6)' 
      : 'rgba(232,121,249,0.6)'

  const icon = type === 'lock' ? '🔒' : type === 'network' ? '🌐' : '🔗'

  return (
    <div className="relative w-24 h-24 mx-auto transform transition-transform duration-500 ease-out group-hover:scale-115 group-hover:-translate-y-4" style={{ perspective: '1000px' }}>
      {/* Back Plate */}
      <div className={`absolute bottom-0 w-full h-20 rounded-xl bg-gradient-to-br ${gradient} opacity-80 shadow-lg transform rotate-x-12 translate-z-[-10px]`} />
      
      {/* Content */}
      <div className="absolute bottom-2 left-2 w-20 h-20 bg-white rounded-lg opacity-90 shadow-inner flex items-center justify-center text-3xl transform group-hover:-translate-y-4 transition-transform duration-300">
        {icon}
      </div>

      {/* Front Plate */}
      <div className={`absolute bottom-[-5px] w-full h-16 rounded-xl bg-gradient-to-tr ${gradient} shadow-2xl opacity-95 transform rotate-x-[20deg] z-10 border-t border-white/20 group-hover:brightness-125 transition-all`} />
      
      {/* Neon Glow Bloom */}
      <div 
        className={`absolute inset-0 blur-3xl opacity-0 group-hover:opacity-70 transition-opacity duration-500 pointer-events-none`} 
        style={{ backgroundColor: neonColor, mixBlendMode: 'screen' }}
      />
    </div>
  )
}

// --- 2. DATA ETHER BACKGROUND (Balanced Animation) ---
function DataEtherBackground() {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let width = (canvas.width = window.innerWidth)
    let height = (canvas.height = window.innerHeight)

    // CHANGE: Balanced particle count (70 is the sweet spot)
    const particleCount = 70 
    const icons = ['⟠', '🔑', '📁'] 
    
    class Particle {
      x: number
      y: number
      z: number
      char: string
      type: 'icon' | 'address'
      speedX: number
      speedY: number
      opacity: number
      
      constructor() {
        this.x = Math.random() * width
        this.y = Math.random() * height
        this.z = Math.random() * 0.8 + 0.2
        
        if (Math.random() > 0.6) {
           this.type = 'icon'
           this.char = icons[Math.floor(Math.random() * icons.length)]
        } else {
           this.type = 'address'
           this.char = '0x' + Math.floor(Math.random()*16777215).toString(16).substring(0, 4) + '...'
        }

        // CHANGE: Balanced Speed (0.6 multiplier - smooth but active)
        this.speedX = (Math.random() - 0.5) * 0.6
        this.speedY = (Math.random() - 0.5) * 0.6
        this.opacity = Math.random() * 0.5 + 0.3
      }

      update() {
        this.x += this.speedX * this.z
        this.y += this.speedY * this.z

        if (this.x > width + 50) this.x = -50
        if (this.x < -50) this.x = width + 50
        if (this.y > height + 50) this.y = -50
        if (this.y < -50) this.y = height + 50
      }

      draw() {
        if (!ctx) return
        
        const size = this.type === 'icon' ? 24 * this.z : 14 * this.z
        ctx.font = `${this.type === 'icon' ? 'bold' : 'normal'} ${size}px monospace`
        
        const alpha = this.opacity * this.z * 0.8 
        ctx.fillStyle = `hsla(195, 50%, ${this.type === 'icon' ? '70%' : '55%'}, ${alpha})`
        
        ctx.shadowColor = `hsla(195, 50%, 70%, ${alpha * 0.5})`;
        ctx.shadowBlur = this.z * 5;

        ctx.fillText(this.char, this.x, this.y)
        ctx.shadowBlur = 0;
      }
    }

    const particles: Particle[] = []
    for (let i = 0; i < particleCount; i++) {
      particles.push(new Particle())
    }

    const animate = () => {
      ctx.clearRect(0, 0, width, height)
      
      ctx.lineWidth = 0.5
      ctx.strokeStyle = 'rgba(34, 211, 238, 0.08)' 
      
      for (let i = 0; i < particles.length; i++) {
        const p1 = particles[i]
        p1.update()
        p1.draw()

        for (let j = i + 1; j < particles.length; j++) {
           const p2 = particles[j]
           const dx = p1.x - p2.x
           const dy = p1.y - p2.y
           const distance = Math.sqrt(dx*dx + dy*dy)
           
           if (distance < 100 && Math.abs(p1.z - p2.z) < 0.2) {
             ctx.beginPath()
             ctx.moveTo(p1.x, p1.y)
             ctx.lineTo(p2.x, p2.y)
             ctx.stroke()
           }
        }
      }
      requestAnimationFrame(animate)
    }

    const animationId = requestAnimationFrame(animate)

    const handleResize = () => {
      width = canvas.width = window.innerWidth
      height = canvas.height = window.innerHeight
    }
    window.addEventListener('resize', handleResize)

    return () => {
      cancelAnimationFrame(animationId)
      window.removeEventListener('resize', handleResize)
    }
  }, [])

  return <canvas ref={canvasRef} className="absolute inset-0 z-0 pointer-events-none" />
}

// --- 3. MAIN COMPONENT ---
interface IntroPageProps {
  onConnect: () => void
  isLoading?: boolean
}

export function IntroPage({ onConnect, isLoading }: IntroPageProps) {
  const [cryptoReady, setCryptoReady] = useState(false)
  const [walletReady, setWalletReady] = useState(false)

  useEffect(() => {
    setCryptoReady(!!window.crypto && !!window.crypto.subtle)
    setWalletReady(typeof window !== 'undefined' && (!!window.ethereum || (window as any).web3))
  }, [])

  return (
    <div className="min-h-screen w-screen bg-black text-slate-200 flex flex-col relative overflow-x-hidden overflow-y-auto font-sans selection:bg-cyan-500/30">
      
      <DataEtherBackground />
      
      {/* --- HEADER --- */}
      <header className="relative z-10 px-4 sm:px-8 py-6 sm:py-8 w-full flex items-center justify-between flex-shrink-0">
        <div className="flex items-center gap-3 sm:gap-5 min-w-0">
          {/* Logo Icon */}
          <div className="w-10 sm:w-14 h-10 sm:h-14 bg-slate-950 border border-slate-800 rounded-2xl flex-shrink-0 flex items-center justify-center shadow-2xl shadow-black/50">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-6 sm:w-8 h-6 sm:h-8 text-cyan-400 drop-shadow-[0_0_10px_rgba(34,211,238,0.5)]">
              <path d="M17.5 19c2.485 0 4.5-2.015 4.5-4.5c0-2.328-1.76-4.258-4.013-4.478c-.085-3.324-2.825-6.022-6.195-6.022c-3.09 0-5.65 2.275-6.1 5.275c-2.91.4-5.192 2.905-5.192 5.95c0 3.195 2.657 5.775 5.925 5.775h11.075z" />
              <path d="M12 15l0 -6" /><path d="M9 12l3 -3l3 3" />
            </svg>
          </div>
          
          {/* LOGO TEXT */}
          <div className="flex flex-col min-w-0">
            <h1 className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-black tracking-[0.15em] sm:tracking-[0.2em] text-white leading-none drop-shadow-md">
              DECENTRALIZED
            </h1>
            <span className="text-xs sm:text-sm font-bold tracking-[0.4em] sm:tracking-[0.55em] text-cyan-500/70 uppercase mt-1 sm:mt-2 drop-shadow-[0_0_5px_rgba(6,182,212,0.3)]">
              Cloud System
            </span>
          </div>
        </div>
      </header>

      {/* --- MAIN --- */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-4 sm:px-6 py-6 sm:py-8 overflow-y-auto w-full">
        
        {/* Hero Text */}
        <div className="text-center mb-8 sm:mb-10 md:mb-12 animate-float-up w-full">
          <h2 className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-black text-white tracking-tight drop-shadow-2xl mb-3 sm:mb-4">
            Your Data.<br/>
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-300 to-blue-500 drop-shadow-[0_0_15px_rgba(34,211,238,0.3)]">
              Sovereign. Encrypted.
            </span>
          </h2>
        </div>

        {/* --- THE TRIO CARDS --- */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4 md:gap-5 w-full px-0 sm:px-2 mb-8 sm:mb-10 md:mb-12 max-w-5xl">
          
          {/* Card 1 */}
          <div className="group bg-[#0a0a0a] border border-slate-800 p-4 sm:p-5 md:p-6 rounded-xl sm:rounded-2xl relative transition-all duration-500 ease-[cubic-bezier(0.175,0.885,0.32,1.275)] hover:scale-105 hover:-translate-y-2 hover:border-cyan-400/80 hover:shadow-[0_0_50px_-10px_rgba(34,211,238,0.6)]">
            <Folder3D type="lock" />
            <div className="mt-4 sm:mt-5 text-center">
              <h3 className="text-base sm:text-lg md:text-xl font-bold text-white mb-1 sm:mb-2 group-hover:text-cyan-300 transition-colors drop-shadow-[0_0_8px_rgba(34,211,238,0.3)]">Zero-Knowledge</h3>
              <p className="text-xs sm:text-sm text-slate-400 leading-snug font-medium">
                Client-side AES-256 encryption. Your keys never leave your browser.
              </p>
            </div>
          </div>

          {/* Card 2 */}
          <div className="group bg-[#0a0a0a] border border-slate-800 p-4 sm:p-5 md:p-6 rounded-xl sm:rounded-2xl relative transition-all duration-500 ease-[cubic-bezier(0.175,0.885,0.32,1.275)] hover:scale-105 hover:-translate-y-2 hover:border-indigo-400/80 hover:shadow-[0_0_50px_-10px_rgba(129,140,248,0.6)]">
            <Folder3D type="network" />
            <div className="mt-4 sm:mt-5 text-center">
              <h3 className="text-base sm:text-lg md:text-xl font-bold text-white mb-1 sm:mb-2 group-hover:text-indigo-300 transition-colors drop-shadow-[0_0_8px_rgba(129,140,248,0.3)]">Uncensorable</h3>
              <p className="text-xs sm:text-sm text-slate-400 leading-snug font-medium">
                Pinned to the global IPFS grid. Immune to single-point failures.
              </p>
            </div>
          </div>

          {/* Card 3 */}
          <div className="group bg-[#0a0a0a] border border-slate-800 p-4 sm:p-5 md:p-6 rounded-xl sm:rounded-2xl relative transition-all duration-500 ease-[cubic-bezier(0.175,0.885,0.32,1.275)] hover:scale-105 hover:-translate-y-2 hover:border-fuchsia-400/80 hover:shadow-[0_0_50px_-10px_rgba(232,121,249,0.6)]">
            <Folder3D type="chain" />
            <div className="mt-4 sm:mt-5 text-center">
              <h3 className="text-base sm:text-lg md:text-xl font-bold text-white mb-1 sm:mb-2 group-hover:text-fuchsia-300 transition-colors drop-shadow-[0_0_8px_rgba(232,121,249,0.3)]">Immutable</h3>
              <p className="text-xs sm:text-sm text-slate-400 leading-snug font-medium">
                Access rights minted on-chain. Cryptographic proof of ownership.
              </p>
            </div>
          </div>

        </div>

        {/* --- CTA & STATUS --- */}
        <div className="flex flex-col items-center gap-4 sm:gap-5 md:gap-6 w-full max-w-2xl animate-float-up px-4 sm:px-0" style={{ animationDelay: '0.2s' }}>
          
          <button
            onClick={onConnect}
            disabled={isLoading}
            className="
              relative px-6 sm:px-10 py-3 sm:py-4 
              rounded-full font-bold text-sm sm:text-base md:text-lg tracking-wide 
              bg-black/60 backdrop-blur-md 
              border border-cyan-500/30 text-cyan-50
              shadow-[0_0_25px_-5px_rgba(6,182,212,0.2)]
              transition-all duration-500 ease-out
              hover:bg-cyan-950/30 
              hover:border-cyan-400/80 
              hover:shadow-[0_0_45px_-5px_rgba(34,211,238,0.5)] hover:scale-105 hover:-translate-y-1
              disabled:opacity-50 disabled:cursor-not-allowed
              overflow-hidden group
            "
          >
            <div className="absolute inset-0 bg-gradient-to-r from-transparent via-cyan-400/20 to-transparent translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-1000" />
            <span className="relative z-10 drop-shadow-[0_0_5px_rgba(34,211,238,0.5)]">
              {isLoading ? 'INITIALIZING...' : 'CONNECT WALLET'}
            </span>
          </button>

          {/* VISIBLE STATUS INDICATORS */}
          <div className="bg-black/60 backdrop-blur-md border border-slate-800 px-3 sm:px-5 md:px-6 py-3 sm:py-3 rounded-lg sm:rounded-xl flex flex-col md:flex-row items-center gap-3 sm:gap-4 shadow-2xl shadow-black/50 w-full md:w-auto text-center md:text-left">
            
            <div className="flex items-center gap-2 justify-center md:justify-start">
              <div className={`flex-shrink-0 flex items-center justify-center w-4 h-4 sm:w-5 sm:h-5 rounded-full ${cryptoReady ? 'bg-emerald-500/20 text-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.3)]' : 'bg-red-500/20 text-red-400'}`}>
                {cryptoReady ? '✓' : '✕'}
              </div>
              <span className="text-xs sm:text-sm font-semibold text-white whitespace-nowrap">
                Crypto: <span className={cryptoReady ? 'text-emerald-400 drop-shadow-[0_0_5px_rgba(52,211,153,0.5)]' : 'text-red-400'}>{cryptoReady ? 'OK' : 'N/A'}</span>
              </span>
            </div>

            <div className="hidden md:block w-px h-4 bg-slate-800" />

            <div className="flex items-center gap-2 justify-center md:justify-start">
              <div className={`flex-shrink-0 flex items-center justify-center w-4 h-4 sm:w-5 sm:h-5 rounded-full ${walletReady ? 'bg-emerald-500/20 text-emerald-400 shadow-[0_0_10px_rgba(52,211,153,0.3)]' : 'bg-red-500/20 text-red-400'}`}>
                {walletReady ? '✓' : '✕'}
              </div>
              <span className="text-xs sm:text-sm font-semibold text-white whitespace-nowrap">
                Web3: <span className={walletReady ? 'text-emerald-400 drop-shadow-[0_0_5px_rgba(52,211,153,0.5)]' : 'text-red-400'}>{walletReady ? 'Ready' : 'N/A'}</span>
              </span>
            </div>

          </div>

        </div>

      </main>

      <footer className="relative z-10 py-3 sm:py-4 text-center border-t border-slate-900/50 bg-black/80 backdrop-blur-sm flex-shrink-0">
        <p className="text-xs text-slate-500 font-mono tracking-widest uppercase">
          Protocol V1.0 • Encrypted • Non-Custodial
        </p>
      </footer>
    </div>
  )
}