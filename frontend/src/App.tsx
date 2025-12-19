import React, { useEffect, useMemo, useState } from 'react'
import { ethers } from 'ethers'
import { Header } from './components/Header'
import { Sidebar } from './components/Sidebar'
import { UploadArea } from './components/UploadArea'
import { FileList } from './components/FileList'
// ✅ FIXED IMPORTS: Use curly braces
import { SharedWithMe } from './components/SharedWithMe' 
import { SharedByMe } from './components/SharedByMe'     
import { DetailsModal } from './components/DetailsModal'
import { GrantAccessModal } from './components/GrantAccessModal'
import { Toast } from './components/Toast'
import { useWallet } from './contexts/WalletContext'
import { MockStorage, type StorageAdapter } from './adapters.storage'
import type { StoredEntry } from './lib.db'
import { IntroPage } from './components/IntroPage'
import { StatusOverlay } from './components/StatusOverlay'

// --- BACKEND IMPORTS (Integration) ---
import { chunkedUploadFile } from './services/chunkedUpload'
import { chunkedDownloadFile } from './services/chunkedDownload'
import { encryptForRecipient } from './utils/encryption'
import CONTRACT_ABI from './contracts/TimeBoundFileRegistry.abi.json'
import { PersistentStorage } from './services/PersistentStorage'
import { syncDriveFromChain } from './services/ChainSync'
import type { TaskStage } from './components/StatusOverlay'

const CONTRACT_ADDRESS = import.meta.env.VITE_CONTRACT_ADDRESS || ''

type Tab = 'home' | 'drive' | 'shared-with-me' | 'shared-by-me' | 'starred' | 'trash'
type ToastType = 'info' | 'success' | 'error'
type ToastState = { id: number; message: string; type: ToastType }

// Task State with stage tracking for color coding
type TaskState = {
  name: string
  pct: number
  statusText: string
  stage: TaskStage
}

export default function App({ initialTab }: { initialTab?: string } = {}) {
  // Initialize Theme State from localStorage or system preference
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    const saved = localStorage.getItem('dcs_theme')
    if (saved === 'dark' || saved === 'light') return saved
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  })
  
  // Loading guard to prevent race conditions
  const [isDataLoaded, setIsDataLoaded] = useState(false)
  
  // Wallet Context
  const { account, provider, signer, connect: connectWallet, isConnected, deriveEncryptionKeypair, decryptWithSignature } = useWallet()
  
  // Storage Adapter (Can be swapped for real backend later if needed)
  const [storage] = useState<StorageAdapter>(MockStorage)
  
  // Data State
  const [entries, setEntries] = useState<StoredEntry[]>([])
  const [starredIds, setStarredIds] = useState<string[]>([])
  const [trashedIds, setTrashedIds] = useState<string[]>([])
  
  // Selection & UI State
  const [selectedEntry, setSelectedEntry] = useState<StoredEntry | null>(null)
  
  // Task State (unified for uploads and downloads with stage tracking)
  const [tasks, setTasks] = useState<TaskState[]>([])
  
  // Search State
  const [searchQuery, setSearchQuery] = useState('')
  
  const [showStatusOverlay, setShowStatusOverlay] = useState(false)
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list')
  const [tab, setTab] = useState<Tab>(initialTab === 'shared' ? 'shared-with-me' : initialTab === 'drive' ? 'drive' : 'home')
  const [toast, setToast] = useState<ToastState | null>(null)
  
  // Modal State
  const [showGrantModal, setShowGrantModal] = useState(false)
  const [grantTargetFile, setGrantTargetFile] = useState<StoredEntry | null>(null)

  // --- HELPERS ---
  const showToast = (msg: string, type: ToastType) => {
    setToast({ id: Date.now(), message: msg, type })
    setTimeout(() => setToast(null), 3000)
  }

  // --- INITIALIZATION ---
  // Load persisted data on mount (with loading guard)
  useEffect(() => {
    const init = async () => {
      try {
        // 1. Load Files first
        const files = await PersistentStorage.loadAllFiles()
        setEntries(files.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)))
        
        // 2. Load Stars (only set if exists and has items)
        const stars = PersistentStorage.loadStarred()
        if (stars && stars.length > 0) {
          setStarredIds(stars)
        }
        
        // 3. Load Trashed
        const trash = PersistentStorage.loadTrashed()
        if (trash && trash.length > 0) {
          setTrashedIds(trash)
        }
        
        // Enable saving only after loading is complete
        setIsDataLoaded(true)
      } catch (error) {
        console.error('Failed to load persisted data:', error)
        setIsDataLoaded(true) // Still enable saving even if load fails
      }
    }
    init()
  }, []) // Run ONCE on mount

  // SYNC ON CONNECT - Restore files from blockchain when wallet connects
  useEffect(() => {
    if (isConnected && account && provider) {
      const runSync = async () => {
        try {
          // 1. Sync from Chain (Restores files on new devices/ports)
          const synced = await syncDriveFromChain(account, provider as any)
          
          // 2. Load Local (Merges with existing)
          const local = await PersistentStorage.loadAllFiles()
          
          // 3. Merge & Deduplicate (by ID/metadataCid)
          const combined = [...local, ...synced].filter((v, i, a) => 
            a.findIndex(t => (t.id === v.id || t.metadataCid === v.metadataCid)) === i
          )
          
          // Sort by creation date (newest first)
          const sorted = combined.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))
          
          setEntries(sorted)
          
          // Save synced files to local storage
          for (const entry of synced) {
            await PersistentStorage.saveFile(entry)
          }
        } catch (error) {
          console.error('Chain sync failed:', error)
        }
      }
      
      runSync()
    }
  }, [account, isConnected, provider])

  // Persist starred files when changed (only if data is loaded)
  useEffect(() => {
    if (isDataLoaded) {
      PersistentStorage.saveStarred(starredIds)
    }
  }, [starredIds, isDataLoaded])

  // Persist trashed files when changed (only if data is loaded)
  useEffect(() => {
    if (isDataLoaded) {
      PersistentStorage.saveTrashed(trashedIds)
    }
  }, [trashedIds, isDataLoaded])

  // Clear search when changing tabs
  useEffect(() => {
    setSearchQuery('')
    setSelectedEntry(null)
  }, [tab])
  
  // Handle tab change with search reset
  const handleTabChange = (newTab: Tab) => {
    setTab(newTab)
    setSearchQuery('') // Reset search on tab change
  }
  
  // Toggle theme with localStorage persistence
  const toggleTheme = () => {
    setTheme(curr => {
      const next = curr === 'dark' ? 'light' : 'dark'
      localStorage.setItem('dcs_theme', next)
      return next
    })
  }

  // --- FILTERING ---
  const visibleEntries = useMemo(() => {
    if (tab === 'trash') {
      let filtered = entries.filter(e => trashedIds.includes(e.id))
      // Apply search filter
      if (searchQuery) {
        filtered = filtered.filter(e => 
          e.name.toLowerCase().includes(searchQuery.toLowerCase())
        )
      }
      return filtered
    }
    
    // Normal views exclude trash
    let filtered = entries.filter(e => !trashedIds.includes(e.id))
    
    if (tab === 'starred') {
      filtered = filtered.filter(e => starredIds.includes(e.id))
    }
    
    // Apply search filter
    if (searchQuery) {
      filtered = filtered.filter(e => 
        e.name.toLowerCase().includes(searchQuery.toLowerCase())
      )
    }
    
    return filtered
  }, [entries, tab, starredIds, trashedIds, searchQuery])

  // --- CORE ACTIONS (WIRED TO BACKEND FILES) ---

  // 1. REGISTER ENCRYPTION KEY
  const handleRegisterKey = async () => {
    if (!signer || !account) {
      showToast('Please connect your wallet first', 'error')
      return
    }

    try {
      showToast('Signing to derive encryption key...', 'info')
      const { publicKeyBase64 } = await deriveEncryptionKeypair()
      
      if (!CONTRACT_ADDRESS) {
        throw new Error('Contract address not configured')
      }

      const contract = new ethers.Contract(CONTRACT_ADDRESS, CONTRACT_ABI, signer)
      showToast('Registering encryption key on-chain...', 'info')
      const tx = await contract.registerEncryptionKey(publicKeyBase64)
      await tx.wait(1)
      
      showToast('Encryption key registered successfully!', 'success')
    } catch (e: any) {
      console.error('Registration error:', e)
      showToast(`Registration Failed: ${e.message || 'Unknown error'}`, 'error')
    }
  }

  // 2. DOWNLOAD (Unified for owner and grantee with progress tracking)
  const handleDownload = async (target: StoredEntry | { metadataCid: string; owner: string; name: string; encryptedKeyForOwner?: string | null }) => {
    if (!account || !signer) {
      showToast('Please connect your wallet first', 'error')
      return
    }

    // Extract properties correctly from either StoredEntry or SharedFile object
    const metadataCid = target.metadataCid
    const fileName = 'name' in target ? target.name : (target as StoredEntry).name
    const owner = 'owner' in target ? target.owner : (target as StoredEntry).ownerAddr || account
    
    if (!metadataCid) {
      showToast('Error: No Metadata CID', 'error')
      return
    }

    // Add to status overlay - Start at 0%
    const taskName = `Downloading ${fileName}`
    setTasks(prev => [...prev, { 
      name: taskName, 
      pct: 0, 
      statusText: 'Starting...', 
      stage: 'encrypting' 
    }])
    setShowStatusOverlay(true)

    try {
      let rawAesKey = ""

      // Scenario A: I am the owner
      if (owner.toLowerCase() === account.toLowerCase()) {
        const encryptedKey = 'encryptedKeyForOwner' in target 
          ? target.encryptedKeyForOwner 
          : (target as StoredEntry).encryptedKeyForOwner

        if (!encryptedKey) {
          throw new Error("Decryption key not found. Please re-upload the file or check your drive.")
        }

        // Decrypt my own key using signature-based method
        const encryptedObj = typeof encryptedKey === 'string' ? JSON.parse(encryptedKey) : encryptedKey
        rawAesKey = await decryptWithSignature(encryptedObj, account)
      } 
      // Scenario B: Shared with me (grantee)
      else {
        if (!CONTRACT_ADDRESS) {
          throw new Error('Contract address not configured')
        }

        const contract = new ethers.Contract(CONTRACT_ADDRESS, CONTRACT_ABI, signer)
        
        // Fetch my access record
        const access = await contract.getAccess(owner, metadataCid, account)
        // access = [encryptedKeyForGrantee, start, end, revoked, exists]
        
        console.log('[Download Debug] Access record:', {
          owner,
          metadataCid,
          grantee: account,
          exists: access[4],
          revoked: access[3],
          start: access[1],
          end: access[2],
          rawAccess: access
        })
        
        if (!access[4] || access[3]) {
          const reason = !access[4] ? 'No access record found' : 'Access has been revoked'
          throw new Error(`${reason}. Please contact the file owner.`)
        }

        // Decode chain bytes to JSON string
        const jsonStr = new TextDecoder().decode(ethers.utils.arrayify(access[0]))
        
        // Decrypt the shared key
        const encryptedObj = JSON.parse(jsonStr)
        rawAesKey = await decryptWithSignature(encryptedObj, account)
      }

      if (!rawAesKey || rawAesKey.length === 0) {
        throw new Error('Failed to decrypt AES key')
      }

      // Execute chunked download with progress - Simple text
      await chunkedDownloadFile(metadataCid, rawAesKey, {
        onProgress: (pct) => {
          setTasks(prev => prev.map(t => 
            t.name === taskName 
              ? { 
                  ...t, 
                  pct: Math.min(95, pct), 
                  statusText: 'Downloading...', // Simple text, no chunk details
                  stage: 'downloading' 
                }
              : t
          ))
        }
      })

      // Complete
      setTasks(prev => prev.map(t => 
        t.name === taskName 
          ? { ...t, pct: 100, statusText: 'Decrypted & Saved', stage: 'complete' }
          : t
      ))

      showToast(`Download Complete: ${fileName}`, 'success')
      } catch (e: any) {
      console.error('Download error:', e)
      setTasks(prev => prev.map(t => 
        t.name === taskName 
          ? { ...t, pct: 0, statusText: `Failed: ${e.message}`, stage: 'error' }
          : t
      ))
      showToast(`Download Failed: ${e.message || 'Unknown error'}`, 'error')
    }
  }

  // 2. SHARE
  const handleShare = (entry: StoredEntry) => {
    setGrantTargetFile(entry)
    setShowGrantModal(true)
  }

  // 3. GRANT ACCESS (Real Contract Call)
  const handleGrantConfirm = async (data: { address: string; start: string; expiry: string }) => {
    if (!signer || !grantTargetFile || !account) {
      showToast('Please connect your wallet', 'error')
      return
    }

    if (!CONTRACT_ADDRESS) {
      showToast('Contract address not configured', 'error')
      return
    }

    if (!grantTargetFile.metadataCid || !grantTargetFile.encryptedKeyForOwner) {
      showToast('File metadata or encryption key missing', 'error')
      return
    }

    try {
      showToast('Preparing secure access...', 'info')
      const contract = new ethers.Contract(CONTRACT_ADDRESS, CONTRACT_ABI, signer)
      
      // 1. Check if recipient has registered their encryption key
      const granteePubKey = await contract.getEncryptionKey(data.address)
      if (!granteePubKey || granteePubKey.length === 0) {
          throw new Error(
          `Recipient at ${data.address.slice(0, 6)}...${data.address.slice(-4)} has not registered their encryption key yet. ` +
          'They must connect their wallet and register their public key first.'
        )
      }

      // 2. Decrypt my copy of the file key
      const encryptedObj = typeof grantTargetFile.encryptedKeyForOwner === 'string'
        ? JSON.parse(grantTargetFile.encryptedKeyForOwner)
        : grantTargetFile.encryptedKeyForOwner
      const rawAesKey = await decryptWithSignature(encryptedObj, account)

      if (!rawAesKey || rawAesKey.length === 0) {
        throw new Error('Failed to decrypt file key')
      }

      // 3. Encrypt file key for recipient
      const encryptedForGrantee = encryptForRecipient(granteePubKey, rawAesKey)
      const encBytes = new TextEncoder().encode(JSON.stringify(encryptedForGrantee))

      // 4. Convert timestamps
      const start = parseInt(data.start) || Math.floor(Date.now() / 1000)
      // For permanent access, use a far future timestamp (year 2100)
      const end = parseInt(data.expiry) || Math.floor(new Date('2100-01-01').getTime() / 1000)

      // 5. Send transaction
      showToast('Confirming transaction on blockchain...', 'info')
      const tx = await contract.grantAccess(
        data.address,
        grantTargetFile.metadataCid,
        encBytes,
        start,
        end
      )
      await tx.wait(1)

      // 6. Register sharing on backend (so SharedWithMe can fetch the correct CID)
      try {
        const serverUrl = 'http://localhost:3000'
        await fetch(`${serverUrl}/share`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            owner: account,
            grantee: data.address,
            metadataCid: grantTargetFile.metadataCid
          })
        })
      } catch (e) {
        console.error('Backend share registration failed (non-critical):', e)
      }

      setShowGrantModal(false)
      showToast(`Access granted to ${data.address.slice(0, 6)}...${data.address.slice(-4)}`, 'success')
    } catch (e: any) {
      console.error('Grant access error:', e)
      showToast(`Grant Failed: ${e.message || 'Unknown error'}`, 'error')
    }
  }

  // 4. STAR
  const handleToggleStar = (entry: StoredEntry) => {
    setStarredIds(prev => prev.includes(entry.id) ? prev.filter(id => id !== entry.id) : [...prev, entry.id])
  }

  // 5. DELETE / RESTORE
  const handleDelete = (entry: StoredEntry) => {
    if (tab === 'trash') {
      // Permanent Delete
      setEntries(prev => prev.filter(e => e.id !== entry.id))
      setTrashedIds(prev => prev.filter(id => id !== entry.id))
      showToast('Permanently deleted', 'error')
        } else {
      // Move to Trash
      setTrashedIds(prev => [...prev, entry.id])
      showToast('Moved to Trash', 'info')
    }
  }

  const handleRestore = (entry: StoredEntry) => {
    setTrashedIds(prev => prev.filter(id => id !== entry.id))
    showToast('File restored', 'success')
  }

  // --- UPLOAD LOGIC (INTEGRATED WITH STAGE TRACKING) ---
  async function onFiles(files: FileList) {
    if (!isConnected || !signer || !account) {
      showToast('Please connect your wallet first', 'error')
          return
        }
        
    const batch = Array.from(files)
    if (batch.length > 0) setShowStatusOverlay(true)

    for (const file of batch) {
      const taskName = file.name
      
      // Stage 1: Encrypting (Blue)
      setTasks(prev => [...prev, { 
        name: taskName, 
        pct: 0, 
        statusText: 'Encrypting (AES-256)...', 
        stage: 'encrypting' 
      }])

      try {
        // CALL THE REAL BACKEND SERVICE
        const result = await chunkedUploadFile(file, {
          signer: signer,
          ownerAddr: account,
          // Map progress to UI state with proper stages
          // SCALING TRICK: Map 0-100% of bytes to 0-90% of UI bar
          // This leaves 10% for the "Yellow" registration phase
          onProgress: (pct, bytes, total) => {
            // Stage 2: Uploading (Blue)
            if (pct < 5) {
              setTasks(prev => prev.map(t => 
                t.name === taskName 
                  ? { ...t, pct, statusText: 'Encrypting (AES-256)...', stage: 'encrypting' }
                  : t
              ))
            } else {
              // Scale upload progress to 0-90%
              const uiPct = Math.min(90, Math.floor(pct * 0.9))
              setTasks(prev => prev.map(t => 
                t.name === taskName 
                  ? { 
                      ...t, 
                      pct: uiPct, 
                      statusText: 'Pinning to IPFS...',
                      stage: 'uploading' 
                    }
                  : t
              ))
            }
          },
          // Enable auto-registration if contract address is set
          autoRegister: true 
        })

        // Stage 3: Registering (Yellow) - Explicitly set to 95%
        setTasks(prev => prev.map(t => 
          t.name === taskName 
            ? { ...t, pct: 95, statusText: 'Confirming on Chain...', stage: 'registering' }
            : t
        ))

        // Wait a bit for transaction to be included
        if (result.txReceipt) {
          await new Promise(resolve => setTimeout(resolve, 500))
        }

        // Stage 4: Complete (Green)
        setTasks(prev => prev.map(t => 
          t.name === taskName 
            ? { ...t, pct: 100, statusText: 'Done', stage: 'complete' }
            : t
        ))

        // Create entry and save to persistent storage
        const newEntry: StoredEntry = {
          id: result.metadataCid, // Use CID as ID
          name: file.name,
          size: file.size,
          mime: file.type,
          createdAt: Date.now(),
          metadataCid: result.metadataCid,
          ownerAddr: account,
          encryptedKeyForOwner: result.encryptedAesForOwner, // Captured from upload result
          onChainTx: result.txReceipt?.transactionHash || null
        }
        
        // Save to persistent storage
        await PersistentStorage.saveFile(newEntry)
        
        // Add to local state
        setEntries(prev => [newEntry, ...prev])
        showToast('Upload & Registration Complete', 'success')

      } catch (err: any) {
        console.error("Upload Error:", err)
        showToast(`Upload Failed: ${err.message}`, 'error')
        // Update task to error state
        setTasks(prev => prev.map(t => 
          t.name === taskName 
            ? { ...t, pct: 0, statusText: `Failed: ${err.message}`, stage: 'error' }
            : t
        ))
      }
    }
  }

  // --- RENDER ---
  if (!isConnected || !account) {
    return <IntroPage onConnect={connectWallet} isLoading={false} />
  }

  const isDark = theme === 'dark'

  return (
    <div className={`h-screen w-screen flex flex-col transition-colors duration-500 ${isDark ? 'circuit-bg text-slate-200' : 'light-holo-bg text-slate-800'}`}>
      
      {/* 1. HEADER */}
      <Header
        address={account}
        onConnect={connectWallet}
        onRegisterKey={handleRegisterKey}
        theme={theme}
        onToggleTheme={toggleTheme}
        onChangeTab={handleTabChange}
        onSearch={setSearchQuery}
        searchQuery={searchQuery}
      />

      <main className="flex-1 flex overflow-hidden pt-2 px-6 pb-6 gap-6">
        
        {/* 2. SIDEBAR */}
        <aside className={`w-64 flex-shrink-0 rounded-2xl overflow-hidden transition-all duration-300 ${isDark ? 'glass-panel-pro' : 'glass-panel-light'}`}>
        <Sidebar
          activeTab={tab}
            onChangeTab={(t) => handleTabChange(t as Tab)}
            storageUsedBytes={entries.reduce((a, b) => a + b.size, 0)}
          theme={theme}
        />
        </aside>

        {/* 3. MAIN CONTENT PANEL */}
        <section className={`flex-1 rounded-2xl flex flex-col min-w-0 relative overflow-hidden transition-all duration-300 ${isDark ? 'glass-panel-pro' : 'glass-panel-light'}`}>
          
          {/* Top Bar (Contextual) */}
          <div className={`h-16 border-b flex items-center justify-between px-6 ${isDark ? 'border-white/5' : 'border-slate-200/60'}`}>
            <h2 className={`text-lg font-semibold tracking-wide ${isDark ? 'text-white' : 'text-slate-800'}`}>
              {tab === 'home' && 'Upload Files'}
              {tab === 'drive' && 'My Drive'}
              {tab === 'shared-with-me' && 'Shared With Me'}
              {tab === 'shared-by-me' && 'Files Shared By Me'}
              {tab === 'starred' && 'Starred Files'}
              {tab === 'trash' && 'Trash'}
            </h2>
            
            {['drive', 'starred', 'trash'].includes(tab) && (
               <div className={`flex rounded-lg p-1 border ${isDark ? 'bg-black/40 border-white/5' : 'bg-slate-100/50 border-slate-200'}`}>
                 <button onClick={() => setViewMode('list')} className={`px-3 py-1 text-xs rounded-md transition-all ${viewMode === 'list' ? (isDark ? 'bg-white/10 text-white' : 'bg-white shadow-sm text-cyan-600') : 'opacity-60'}`}>List</button>
                 <button onClick={() => setViewMode('grid')} className={`px-3 py-1 text-xs rounded-md transition-all ${viewMode === 'grid' ? (isDark ? 'bg-white/10 text-white' : 'bg-white shadow-sm text-cyan-600') : 'opacity-60'}`}>Grid</button>
            </div>
          )}
          </div>

          <div className="flex-1 overflow-y-auto p-8">
            
            {/* A. HOME UPLOAD */}
            {tab === 'home' && (
              <div className="h-full flex flex-col items-center justify-center max-w-2xl mx-auto animate-float-up">
                 <UploadArea onFiles={onFiles} theme={theme} />
              </div>
            )}

            {/* B. FILE LISTS (Drive, Starred, Trash) */}
            {['drive', 'starred', 'trash'].includes(tab) && (
              visibleEntries.length > 0 ? (
          <FileList
            entries={visibleEntries}
                  selectedId={selectedEntry?.id || null}
                  starredIds={starredIds}
            viewMode={viewMode}
                  onSelect={setSelectedEntry} 
                  onDownload={handleDownload}
                  onShare={handleShare}
                  onDelete={handleDelete}
                  onRestore={handleRestore}
                  onToggleStar={handleToggleStar}
                  isTrash={tab === 'trash'}
            theme={theme}          
          />
              ) : (
                <div className="h-full flex flex-col items-center justify-center opacity-40">
                  <div className="text-4xl mb-4">{tab === 'trash' ? '🗑️' : '📂'}</div>
                  <p>{tab === 'trash' ? 'Trash is empty' : 'No files found'}</p>
                </div>
              )
            )}

            {/* C. SHARED VIEWS */}
            {tab === 'shared-with-me' && (
              <SharedWithMe 
                theme={theme} 
                onDownload={handleDownload}
                searchQuery={searchQuery}
              />
            )}
            {tab === 'shared-by-me' && (
              <SharedByMe 
                theme={theme} 
                onOpenGrantModal={() => { setGrantTargetFile(null); setShowGrantModal(true); }}
                searchQuery={searchQuery}
              />
            )}

          </div>
        </section>

        {/* DETAILS MODAL */}
        {selectedEntry && ['drive', 'starred'].includes(tab) && (
          <DetailsModal 
            entry={selectedEntry}
            onClose={() => setSelectedEntry(null)}
            onDownload={handleDownload}
            onShare={handleShare}
  theme={theme}
/>
        )}
      </main>

      {/* OVERLAYS */}
      {showGrantModal && (
        <GrantAccessModal 
          fileName={grantTargetFile?.name}
          onClose={() => setShowGrantModal(false)}
          onConfirm={handleGrantConfirm}
          theme={theme}
        />
      )}

      {showStatusOverlay && tasks.length > 0 && (
        <StatusOverlay
          items={tasks}
          onDismiss={() => {
            setShowStatusOverlay(false)
            // Clear completed tasks after a delay
            setTimeout(() => {
              setTasks(prev => prev.filter(t => t.stage !== 'complete' && t.stage !== 'error'))
            }, 2000)
          }}
          theme={theme}
        />
      )}

      {toast && <Toast message={toast.message} type={toast.type} />}
    </div>
  )
}
