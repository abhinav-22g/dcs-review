/**
 * ChainSync - Sync files from blockchain to local storage
 * 
 * This service queries FileUploaded events from the contract and creates
 * StoredEntry objects that can be merged with local IndexedDB storage.
 * This allows files to appear on new devices/ports when wallet is connected.
 */

import { ethers } from 'ethers'
import type { StoredEntry } from '../lib.db'
import CONTRACT_ABI from '../contracts/TimeBoundFileRegistry.abi.json'
import { fetchFromGatewayWithFallback } from './gatewayservices'
import { extractString } from '../utils/eventExtractor'

const CONTRACT_ADDRESS = import.meta.env.VITE_CONTRACT_ADDRESS || ''

/**
 * Sync files from blockchain for a given owner address
 * Returns array of StoredEntry objects that can be merged with local storage
 */
export async function syncDriveFromChain(
  ownerAddress: string,
  provider: ethers.providers.Web3Provider
): Promise<StoredEntry[]> {
  if (!CONTRACT_ADDRESS) {
    console.warn('Contract address not configured, skipping chain sync')
    return []
  }

  try {
    const contract = new ethers.Contract(CONTRACT_ADDRESS, CONTRACT_ABI, provider)
    
    // Query FileUploaded events for this owner
    const filter = contract.filters.FileUploaded(ownerAddress, null, null)
    const logs = await contract.queryFilter(filter)

    const entries: StoredEntry[] = []

    // Process each uploaded file
    for (const log of logs) {
      try {
        if (!log.args) continue

        // Event args: [owner, cid, cidHash, timestamp]
        // Use extractor to safely get CID from event wrappers
        const cid = extractString(log.args.cid || log.args[1])
        
        // CRITICAL: Ensure CID is a valid string
        if (!cid || typeof cid !== 'string' || cid.length < 10) {
          continue // Skip invalid CIDs
        }

        // Fetch file record from contract to get encrypted key
        const fileRecord = await contract.getFile(ownerAddress, cid)
        
        if (!fileRecord.existsOut || fileRecord.revokedOut) {
          // File doesn't exist or was revoked, skip it
          continue
        }

        // Decode encrypted key (it's stored as bytes on-chain)
        const encryptedKeyBytes = fileRecord.encryptedKeyOut
        const encryptedKeyStr = new TextDecoder().decode(ethers.utils.arrayify(encryptedKeyBytes))
        
        // Fetch metadata from IPFS to get filename and other details
        let name = cid.slice(0, 12) + '...' // Fallback name
        let size = 0
        let mime = 'application/octet-stream'
        let createdAt = fileRecord.timestampOut?.toNumber?.() || Date.now()

        try {
          const metaRes = await fetchFromGatewayWithFallback(cid, {
            acceptJson: true,
            timeoutMs: 3000,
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
            // Use metadata timestamp if available
            if (metadata.uploadedAt) {
              createdAt = metadata.uploadedAt * 1000 // Convert to milliseconds
            }
          }
        } catch (e) {
          // If metadata fetch fails, continue with defaults
          console.warn(`Failed to fetch metadata for ${cid}:`, e)
        }

        // Create StoredEntry
        const entry: StoredEntry = {
          id: cid,
          name,
          size,
          mime,
          createdAt,
          metadataCid: cid,
          ownerAddr: ownerAddress,
          encryptedKeyForOwner: encryptedKeyStr,
          onChainTx: log.transactionHash || null
        }

        entries.push(entry)
      } catch (e) {
        console.error('Error processing FileUploaded event:', e)
        // Continue with next event
      }
    }

    // Sort by creation date (newest first)
    entries.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))

    return entries
  } catch (error) {
    console.error('Chain sync failed:', error)
    return []
  }
}

