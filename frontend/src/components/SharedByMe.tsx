import React, { useEffect, useState, useCallback } from 'react'
import { ethers } from 'ethers'
import { FileIcon } from './FileIcons'
import { useWallet } from '../contexts/WalletContext'
import CONTRACT_ABI from '../contracts/TimeBoundFileRegistry.abi.json'
import { fetchFromGatewayWithFallback } from '../services/gatewayservices'
import { extractString, extractNumber } from '../utils/eventExtractor'

// Ensure this matches your env variable
const CONTRACT_ADDRESS = import.meta.env.VITE_CONTRACT_ADDRESS || ''

type AccessGrant = {
  cid: string
  fileName: string 
  grantee: string
  accessType: 'Permanent' | 'Time-Bound'
  status: 'active' | 'revoked' | 'mining'
  expiry: number
  blockTimestamp: number
}

type Props = {
  theme: 'dark' | 'light'
  onOpenGrantModal: () => void
  searchQuery: string // NEW PROP
}

export function SharedByMe({ theme, onOpenGrantModal, searchQuery }: Props) {
  const isDark = theme === 'dark'
  const { account, provider, signer } = useWallet()
  
  const [grants, setGrants] = useState<AccessGrant[]>([])
  const [loading, setLoading] = useState(false)

  // --- 1. FETCH REAL DATA FROM CHAIN ---
  const fetchGrants = useCallback(async () => {
    if (!account || !provider || !CONTRACT_ADDRESS) {
      setGrants([])
      return
    }

    setLoading(true)
    try {
      const contract = new ethers.Contract(CONTRACT_ADDRESS, CONTRACT_ABI, provider)
      
      // Filter: AccessGranted(owner=ME, grantee=ANY, cid=ANY)
      const filter = contract.filters.AccessGranted(account, null, null)
      const logs = await contract.queryFilter(filter)

      // Query FileUploaded events for the current owner to map cidHash -> actual CID
      const cidMap = new Map<string, string>()
      try {
        const fileFilter = contract.filters.FileUploaded(account, null, null)
        const fileEvents = await contract.queryFilter(fileFilter)
        
        for (const fileEvent of fileEvents) {
          const cidValue = extractString(fileEvent.args?.[1])
          const cidHash = fileEvent.args?.[2]
          if (cidValue && cidHash) {
            cidMap.set(cidHash, cidValue)
          }
        }
      } catch (e) {
        // Failed to fetch own files
      }

      // Fetch Revoked events to filter out active ones
      const revokeFilter = contract.filters.AccessRevoked(account, null, null)
      const revokeLogs = await contract.queryFilter(revokeFilter)
      
      const revokedKeys = new Set(revokeLogs.map((l: any) => {
        // Event args: [owner, grantee, cid, cidHash, timestamp]
        const grantee = l.args?.[1] || l.args?.grantee
        const cidHash = l.args?.[3] || ''
        const cid = cidMap.get(cidHash) || cidHash
        return `${String(grantee)}-${String(cid)}`
      }))

      // Process logs and fetch metadata from IPFS
      const items = await Promise.all(logs.map(async (log: any) => {
        try {
          // Use cidHash to get actual CID from map
          const cidHash = log.args?.[3] || ''
          const cid = cidMap.get(cidHash) || extractString(log.args?.cid || log.args?.[2])
          const grantee = extractString(log.args?.grantee || log.args?.[1])
          const end = extractNumber(log.args?.end || log.args?.[5])
          
          // CRITICAL FIX: Ensure CID is a valid string
          if (!cid || typeof cid !== 'string' || cid.length < 10) {
            return null // Skip invalid CIDs
          }
          
          if (!grantee || typeof grantee !== 'string') {
            return null
          }
          
          // Check if revoked
          if (revokedKeys.has(`${String(grantee)}-${cid}`)) {
            return null
          }

          // Fetch filename from IPFS metadata
          let fileName = `File (${cid.substring(0, 8)}...)`
          try {
            // Only try to fetch metadata if CID looks like a valid base58/32 format (not a hash)
            // Valid CIDs start with Qm or 12d3 (v0/v1), hashes are just hex digits
            if (cid.match(/^[Qm]|^12d3/)) {
              const res = await fetchFromGatewayWithFallback(cid, { 
                acceptJson: true, 
                timeoutMs: 2000,
                proxyUrl: import.meta.env.VITE_PROXY_URL || null
              })
              
              let metaText: string | undefined
              if (res.text) metaText = res.text
              else if (res.blob) metaText = await res.blob.text()
              else if (res.arrayBuffer) metaText = new TextDecoder().decode(res.arrayBuffer)
              
              if (metaText) {
                const meta = JSON.parse(metaText)
                fileName = meta.filename || meta.name || fileName
              }
            }
          } catch (e) {
            // If metadata fetch fails, use CID as filename (ignore fetch error)
            // Don't log to avoid console spam
          }
          
          return {
            cid: cid, // Already validated as string
            fileName: fileName,
            grantee: grantee, // Already validated as string
            accessType: end > 0 ? 'Time-Bound' : 'Permanent',
            status: 'active' as const,
            expiry: end,
            blockTimestamp: 0
          } as AccessGrant
        } catch (e) {
          console.error('Error parsing grant:', e)
          return null
        }
      }))

      // Remove duplicates and nulls
      const unique = items.filter((item): item is AccessGrant => item !== null).filter((v, i, a) => 
        a.findIndex(t => (t?.cid === v?.cid && t?.grantee === v?.grantee)) === i
      )

      setGrants(unique.reverse()) 

    } catch (err) {
      console.error("Failed to fetch grants:", err)
      setGrants([])
    } finally {
      setLoading(false)
    }
  }, [account, provider])

  useEffect(() => {
    fetchGrants()
  }, [fetchGrants])

  // --- 2. REVOKE ACTION ---
  const handleRevoke = async (grant: AccessGrant) => {
    if (!signer) return alert("Wallet not connected")
    
    try {
      // Optimistic UI update
      setGrants(prev => prev.map(g => 
        (g.cid === grant.cid && g.grantee === grant.grantee) ? { ...g, status: 'mining' } : g
      ))

      const contract = new ethers.Contract(CONTRACT_ADDRESS, CONTRACT_ABI, signer)
      const tx = await contract.revokeAccess(grant.grantee, grant.cid)
      await tx.wait()

      // Remove from list after success
      setGrants(prev => prev.filter(g => !(g.cid === grant.cid && g.grantee === grant.grantee)))
    } catch (err: any) {
      console.error("Revoke failed:", err)
      alert("Revoke failed: " + (err.reason || err.message))
      fetchGrants() // Revert UI
    }
  }

  // --- 3. APPLY SEARCH FILTER ---
  const visibleGrants = grants.filter(g => 
    g.fileName.toLowerCase().includes(searchQuery.toLowerCase()) || 
    g.grantee.toLowerCase().includes(searchQuery.toLowerCase())
  )

  const textPrimary = isDark ? 'text-white' : 'text-slate-900'
  const textSecondary = isDark ? 'text-slate-400' : 'text-slate-500'
  const rowHover = isDark ? 'hover:bg-white/5' : 'hover:bg-slate-50'

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className={`text-lg font-bold ${textPrimary}`}>Files I've Shared</h2>
        
        <button 
          onClick={onOpenGrantModal}
          className={`
          px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all
          ${isDark 
            ? 'bg-purple-500/10 text-purple-400 border border-purple-500/30 hover:bg-purple-500/20' 
            : 'bg-purple-50 text-purple-700 border border-purple-200 hover:bg-purple-100'}
        `}>
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4"/></svg>
          Grant New Access
        </button>
      </div>

      <div className="space-y-1">
        <div className={`grid grid-cols-12 px-4 py-2 text-[10px] font-bold uppercase tracking-widest ${textSecondary}`}>
          <div className="col-span-4">File / CID</div>
          <div className="col-span-3">Beneficiary</div>
          <div className="col-span-3">Access Type</div>
          <div className="col-span-2 text-right">Revoke</div>
        </div>

        {loading && <div className="py-8 text-center text-xs opacity-50 animate-pulse">Fetching blockchain events...</div>}

        {!loading && visibleGrants.length === 0 && (
          <div className="py-8 text-center text-xs opacity-40">
            {grants.length === 0 ? 'No active shares found.' : 'No matches found.'}
          </div>
        )}

        {!loading && visibleGrants.map((grant, idx) => (
          <div 
            key={`${grant.cid}-${idx}`}
            className={`grid grid-cols-12 items-center px-4 py-3 rounded-2xl border border-transparent transition-colors ${rowHover}`}
          >
            <div className="col-span-4 flex items-center gap-3 min-w-0">
              <FileIcon name={grant.fileName} mime="application/octet-stream" size="sm" />
              <div className="min-w-0">
                <div className={`text-sm font-semibold truncate ${textPrimary}`} title={grant.fileName}>
                  {grant.fileName.length > 30 ? grant.fileName.slice(0, 20) + '...' : grant.fileName}
                </div>
              </div>
            </div>

            <div className="col-span-3 flex items-center gap-2">
              <div className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold ${isDark ? 'bg-purple-500/20 text-purple-400' : 'bg-purple-100 text-purple-600'}`}>
                {grant.grantee[2]}
              </div>
              <span className={`text-xs font-mono opacity-80 ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                {grant.grantee.slice(0, 6)}...{grant.grantee.slice(-4)}
              </span>
            </div>

            <div className="col-span-3">
              <span className={`
                inline-flex items-center gap-1.5 px-2 py-1 rounded-md text-[10px] font-bold border
                ${grant.status === 'active' 
                  ? (isDark ? 'bg-blue-500/10 text-blue-400 border-blue-500/20' : 'bg-blue-50 text-blue-600 border-blue-200')
                  : (isDark ? 'bg-slate-800 text-slate-500 border-slate-700' : 'bg-slate-100 text-slate-400 border-slate-200')
                }
              `}>
                {grant.status === 'mining' ? 'Revoking...' : (grant.status === 'active' ? grant.accessType : 'Revoked')}
              </span>
            </div>

            <div className="col-span-2 flex justify-end">
              <button 
                onClick={() => handleRevoke(grant)}
                disabled={grant.status !== 'active'}
                className={`p-2 rounded-lg transition-colors ${grant.status === 'active' ? (isDark ? 'hover:bg-red-500/20 text-red-400' : 'hover:bg-red-50 text-red-600') : 'opacity-20 cursor-not-allowed'}`}
                title="Revoke Access"
              >
                {grant.status === 'mining' ? (
                  <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" className="opacity-25"/><path fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" className="opacity-75"/></svg>
                ) : (
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636"/></svg>
                )}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}