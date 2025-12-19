import React, { useState, useEffect, useCallback } from 'react'
import { ethers } from 'ethers'
import { FileIcon } from './FileIcons'
import { useWallet } from '../contexts/WalletContext'
import CONTRACT_ABI from '../contracts/TimeBoundFileRegistry.abi.json'
import { fetchFromGatewayWithFallback } from '../services/gatewayservices'
import { extractString, extractNumber } from '../utils/eventExtractor'

// 1. Define the Type
type SharedFile = {
  id: string
  name: string
  owner: string
  size: number
  sharedDate: Date
  expiresAt: Date | null
  status: 'active' | 'expired' | 'revoked'
  mime: string
  metadataCid: string
}

export function SharedWithMe({ 
  theme,
  onDownload,
  searchQuery = '' 
}: { 
  theme: 'dark' | 'light',
  onDownload: (file: { 
    metadataCid: string; 
    owner: string; 
    name: string; 
    encryptedKeyForOwner?: string | null 
  }) => Promise<void>,
  searchQuery?: string 
}) {
  const { account, provider } = useWallet()
  const [loading, setLoading] = useState(true)
  const [sharedFiles, setSharedFiles] = useState<SharedFile[]>([])
  const [filter, setFilter] = useState<'all' | 'active' | 'expired' | 'revoked'>('all')
  const [error, setError] = useState<string | null>(null)

  const fetchSharedFiles = useCallback(async () => {
    if (!account || !provider) {
      setError('Wallet not connected')
      return
    }

    try {
      setLoading(true)
      setError(null)
      
      // Fetch shared files from backend
      const serverUrl = 'http://localhost:3000'
      const response = await fetch(`${serverUrl}/shared-with-me/${account}`)
      if (!response.ok) throw new Error('Failed to fetch shared files from backend')
      const data = await response.json()
      const sharedFromBackend = data.sharedFiles || []

      // Fetch AccessGranted events to get ownership and access details
      const contract = new ethers.Contract(
        import.meta.env.VITE_CONTRACT_ADDRESS || '',
        CONTRACT_ABI,
        provider
      )

      const filter = contract.filters.AccessGranted(null, account, null)
      const events = await contract.queryFilter(filter)

      // Build a map of (owner, metadataCid) -> event data
      const accessMap = new Map<string, any>()
      for (const event of events) {
        const owner = extractString(event.args?.[0])
        const cidHash = event.args?.[3] || ''
        const end = extractNumber(event.args?.[5])
        const timestamp = extractNumber(event.args?.[6])
        
        if (owner && cidHash) {
          // We'll match using backend data which has the actual metadataCid
          accessMap.set(`${owner.toLowerCase()}:${cidHash}`, { end, timestamp })
        }
      }

      // Get revoked accesses
      const revokeFilter = contract.filters.AccessRevoked(null, account, null)
      const revokeEvents = await contract.queryFilter(revokeFilter)
      const revokedSet = new Set(
        revokeEvents.map((e: any) => {
          const owner = extractString(e.args?.[0])
          const cidHash = e.args?.[3] || ''
          return `${owner?.toLowerCase()}:${cidHash}`
        })
      )

      const files: SharedFile[] = []
      const now = Math.floor(Date.now() / 1000)

      // Process files from backend (which have correct metadataCid)
      for (let idx = 0; idx < sharedFromBackend.length; idx++) {
        const backendFile = sharedFromBackend[idx]
        const owner = backendFile.owner
        const metadataCid = backendFile.metadataCid
        const timestamp = backendFile.timestamp ? Math.floor(backendFile.timestamp / 1000) : 0
        
        if (!owner || !metadataCid) continue

        // Fetch access details from contract by finding matching event
        let end = 0
        let isRevoked = false
        
        // Try to find the event data - we need to match by owner and metadataCid
        // Since we can't easily match hashes, we'll get the latest AccessGranted for this owner
        const ownerEvents = Array.from(events).filter((e: any) => {
          const eventOwner = extractString(e.args?.[0])
          return eventOwner?.toLowerCase() === owner.toLowerCase()
        }).sort((a: any, b: any) => {
          const aTs = extractNumber(a.args?.[6]) || 0
          const bTs = extractNumber(b.args?.[6]) || 0
          return bTs - aTs // Most recent first
        })

        if (ownerEvents.length > 0) {
          const latestEvent = ownerEvents[0]
          end = extractNumber(latestEvent.args?.[5]) || 0
          const cidHash = latestEvent.args?.[3] || ''
          isRevoked = revokedSet.has(`${owner.toLowerCase()}:${cidHash}`)
        }

        let name = `File ${metadataCid.slice(0, 8)}...`
        let size = 0
        let mime = 'application/octet-stream'

        // Fetch metadata
        try {
          if (metadataCid.match(/^[Qm]|^12d3/)) {
            const metaRes = await fetchFromGatewayWithFallback(metadataCid, { 
              acceptJson: true, 
              timeoutMs: 5000,
              proxyUrl: import.meta.env.VITE_PROXY_URL || null
            })
            
            let metaText: string | undefined
            if (metaRes.text) metaText = metaRes.text
            else if (metaRes.blob) metaText = await metaRes.blob.text()
            else if (metaRes.arrayBuffer) metaText = new TextDecoder().decode(metaRes.arrayBuffer)

            if (metaText) {
              const metadata = JSON.parse(metaText)
              name = metadata.filename || metadata.name || name
              size = metadata.fileSize || metadata.size || size
              mime = metadata.mimeType || metadata.mime || mime
            }
          }
        } catch (e) {
          // Metadata fetch failed, use defaults
        }

        const uniqueId = `${owner.toLowerCase()}-${metadataCid}-${idx}`
        const status = isRevoked ? 'revoked' : (end > 0 && end < now ? 'expired' : 'active')

        files.push({
          id: uniqueId,
          name,
          owner: owner,
          size,
          sharedDate: new Date(timestamp * 1000),
          expiresAt: end > 0 ? new Date(end * 1000) : null,
          status,
          mime,
          metadataCid
        })
      }

      setSharedFiles(files)
    } catch (err) {
      console.error('Failed to fetch shared files:', err)
      setError('Failed to load shared files. Please try again.')
    } finally {
      setLoading(false)
    }
  }, [account, provider])

  useEffect(() => {
    fetchSharedFiles()
  }, [fetchSharedFiles])

  const filteredFiles = sharedFiles.filter(file => {
    if (filter !== 'all' && file.status !== filter) return false
    if (searchQuery) {
      const query = searchQuery.toLowerCase()
      return file.name.toLowerCase().includes(query) || 
             file.owner.toLowerCase().includes(query)
    }
    return true
  })

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 B'
    const k = 1024
    const sizes = ['B', 'KB', 'MB', 'GB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
  }

  const formatDate = (date: Date) => {
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    })
  }

  const handleDownload = async (file: SharedFile) => {
    try {
      await onDownload({
        metadataCid: file.metadataCid,
        owner: file.owner,
        name: file.name
      })
    } catch (err) {
      console.error('Download failed:', err)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold dark:text-white">Shared with Me</h2>
        <div className="flex space-x-2">
          {['all', 'active', 'expired', 'revoked'].map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f as any)}
              className={`px-4 py-2 rounded-lg capitalize ${
                filter === f
                  ? 'bg-blue-600 text-white'
                  : 'bg-gray-100 dark:bg-gray-700 dark:text-gray-200'
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-12">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
        </div>
      ) : error ? (
        <div className="text-red-500 text-center py-8">
          {error}
          <button onClick={fetchSharedFiles} className="ml-4 px-4 py-2 bg-blue-600 text-white rounded-lg">Retry</button>
        </div>
      ) : filteredFiles.length === 0 ? (
        <div className="text-center py-12 text-gray-500">No shared files found</div>
      ) : (
        <div className="overflow-x-auto bg-white dark:bg-gray-900 rounded-lg shadow">
          <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
            <thead className="bg-gray-50 dark:bg-gray-800">
              <tr>
                {['Name', 'Owner', 'Shared On', 'Expires', 'Status', 'Actions'].map((h) => (
                  <th key={h} className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
              {filteredFiles.map((file) => (
                <tr key={file.id} className="hover:bg-gray-50 dark:hover:bg-gray-800">
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <FileIcon 
                        name={file.name}
                        mime={file.mime || 'application/octet-stream'} 
                        size="sm"
                        className="flex-shrink-0"
                      />
                      <div className="text-sm font-medium dark:text-white">{file.name}</div>
                    </div>
                  </td>
                  <td className="px-6 py-4 text-sm dark:text-gray-300">{file.owner.slice(0, 6)}...{file.owner.slice(-4)}</td>
                  <td className="px-6 py-4 text-sm dark:text-gray-300">{formatDate(file.sharedDate)}</td>
                  <td className="px-6 py-4 text-sm dark:text-gray-300">{file.expiresAt ? formatDate(file.expiresAt) : 'Never'}</td>
                  <td className="px-6 py-4">
                    <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full 
                      ${file.status === 'active' ? 'bg-green-100 text-green-800' : 
                        file.status === 'expired' ? 'bg-yellow-100 text-yellow-800' : 
                        'bg-red-100 text-red-800'}`}>
                      {file.status}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <button
                      onClick={() => handleDownload(file)}
                      disabled={file.status !== 'active'}
                      className={`text-sm font-medium ${file.status === 'active' ? 'text-blue-600 hover:text-blue-900' : 'text-gray-400 cursor-not-allowed'}`}
                    >
                      Download
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}