import React, { useState } from 'react'
import type { StoredEntry } from '../lib.db'
import { useWallet } from '../contexts/WalletContext'
import { Contract, utils } from 'ethers'
import CONTRACT_ABI from '../contracts/TimeBoundFileRegistry.abi.json'

const CONTRACT_ADDRESS = import.meta.env.VITE_CONTRACT_ADDRESS || ''

export function ShareModal({ entry, onClose }:{ entry: StoredEntry, onClose: ()=>void }){
  const { account, signer, decryptWithSignature, deriveEncryptionKeypair } = useWallet()
  const [granteeAddr, setGranteeAddr] = useState('')
  const [startTime, setStartTime] = useState('')
  const [endTime, setEndTime] = useState('')
  const [granting, setGranting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const url = makeShareUrl(entry)
  const isChunkedFile = !!(entry.metadataCid && entry.ownerAddr)

  async function handleGrantAccess() {
    if (!isChunkedFile) {
      alert('Grant access is only available for files stored on IPFS')
      return
    }

    if (!account || !signer) {
      alert('Please connect your wallet first')
      return
    }

    if (!CONTRACT_ADDRESS) {
      alert('Contract address not configured')
      return
    }

    if (!granteeAddr || !granteeAddr.match(/^0x[a-fA-F0-9]{40}$/)) {
      setError('Invalid Ethereum address')
      return
    }

    if (!startTime || !endTime) {
      setError('Please set start and end times')
      return
    }

    const start = Math.floor(new Date(startTime).getTime() / 1000)
    const end = Math.floor(new Date(endTime).getTime() / 1000)

    if (end <= start) {
      setError('End time must be after start time')
      return
    }

    if (end <= Date.now() / 1000) {
      setError('End time must be in the future')
      return
    }

    setGranting(true)
    setError(null)

    try {
      const contract = new Contract(CONTRACT_ADDRESS, CONTRACT_ABI, signer)

      // Step 1: Retrieve grantee's encryption public key from contract
      // The grantee must have previously registered their public key via registerEncryptionKey()
      const granteePublicKeyBase64 = await contract.getEncryptionKey(granteeAddr)
      
      if (!granteePublicKeyBase64 || granteePublicKeyBase64.length === 0) {
        throw new Error(
          `Grantee at ${granteeAddr} has not registered an encryption key yet. ` +
          'They must call registerEncryptionKey first. ' +
          'Make sure they connect their wallet and register their public key.'
        )
      }

      // Step 2: Get owner's file record and encrypted key from contract
      const fileRecord = await contract.getFile(entry.ownerAddr!, entry.metadataCid!)
      if (!fileRecord.existsOut) {
        throw new Error('File not found on contract')
      }
      if (fileRecord.revokedOut) {
        throw new Error('File has been revoked')
      }

      const encryptedKeyBytes = utils.arrayify(fileRecord.encryptedKeyOut)

      // Step 3: Decrypt owner's AES key using signature-based key derivation
      const aesKeyBase64 = await decryptWithSignature(encryptedKeyBytes, account)
      
      if (!aesKeyBase64 || aesKeyBase64.length === 0) {
        throw new Error('Failed to decrypt key: empty result')
      }

      // Step 4: Encrypt the AES key for the grantee using their public key
      const { encryptForRecipient } = await import('../utils/encryption')
      const encryptedForGrantee = encryptForRecipient(granteePublicKeyBase64, aesKeyBase64)
      
      // Defensive validation
      if (!encryptedForGrantee || typeof encryptedForGrantee !== 'object') {
        throw new Error('Failed to encrypt key for grantee: invalid encryption result')
      }
      
      const encryptedStr = JSON.stringify(encryptedForGrantee)
      if (!encryptedStr || typeof encryptedStr !== 'string' || !encryptedStr.length) {
        throw new Error('Failed to serialize encrypted key')
      }
      
      const encryptedBytes = new TextEncoder().encode(encryptedStr)

      // Step 5: Grant access on-chain with time bounds
      const tx = await contract.grantAccess(
        granteeAddr,
        entry.metadataCid!,
        encryptedBytes,
        start,
        end
      )

      await tx.wait(1)

      // Step 6: Register the shared file on backend for cross-device discovery
      try {
        const PROXY_URL = import.meta.env.VITE_PROXY_URL || 'http://localhost:3000'
        const shareResponse = await fetch(`${PROXY_URL}/share`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            owner: account,
            grantee: granteeAddr,
            metadataCid: entry.metadataCid,
            name: entry.name,
            fileName: entry.name,
            fileSize: entry.size || 0,
            mime: entry.mime || 'application/octet-stream'
          })
        })

        if (!shareResponse.ok) {
          console.warn('Failed to register shared file on backend:', await shareResponse.json())
          // Don't fail - on-chain registration succeeded, just backend registration failed
        } else {
          console.log('Shared file registered on backend')
        }
      } catch (err) {
        console.warn('Backend share registration error (non-fatal):', err)
      }

      setError(null)
      alert(`Access granted to ${granteeAddr} from ${new Date(start * 1000).toLocaleString()} to ${new Date(end * 1000).toLocaleString()}`)
      onClose()
    } catch (err: any) {
      console.error('Grant access failed:', err)
      setError(err.message || 'Failed to grant access')
    } finally {
      setGranting(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/60 grid place-items-center p-4 z-50">
      <div className="bg-slate-900 border border-slate-700 rounded-2xl p-4 w-full max-w-xl max-h-[90vh] overflow-y-auto">
        <div className="text-lg font-semibold mb-2">Share / Grant Access</div>
        
        {isChunkedFile ? (
          <div className="space-y-4">
            <div>
              <label className="block text-sm text-slate-300 mb-1">Grantee Address</label>
              <input
                type="text"
                value={granteeAddr}
                onChange={(e) => setGranteeAddr(e.target.value)}
                placeholder="0x..."
                className="w-full bg-slate-950 border border-slate-700 rounded-xl p-2 text-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm text-slate-300 mb-1">Start Time</label>
              <input
                type="datetime-local"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl p-2 text-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm text-slate-300 mb-1">End Time</label>
              <input
                type="datetime-local"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-xl p-2 text-slate-200 text-sm"
              />
            </div>
            {error && (
              <div className="text-red-400 text-sm">{error}</div>
            )}
            <div className="flex gap-2 justify-end">
              <button
                className="rounded-xl bg-slate-800 px-4 py-2 text-sm hover:bg-slate-700 disabled:opacity-50"
                onClick={onClose}
                disabled={granting}
              >
                Cancel
              </button>
              <button
                className="rounded-xl bg-indigo-500 px-4 py-2 text-sm hover:bg-indigo-400 disabled:opacity-50"
                onClick={handleGrantAccess}
                disabled={granting || !granteeAddr || !startTime || !endTime}
              >
                {granting ? 'Granting...' : 'Grant Access'}
              </button>
            </div>
          </div>
        ) : (
          <div>
            <p className="text-sm text-slate-400 mb-3">This link contains only the file ID. Access control and key management must be handled securely through the backend.</p>
            <textarea readOnly className="w-full h-28 bg-slate-950 border border-slate-700 rounded-xl p-2 text-slate-200 text-sm" value={url} />
            <div className="mt-3 flex gap-2 justify-end">
              <button className="rounded-xl bg-slate-800 px-3 py-1.5 text-sm hover:bg-slate-700" onClick={()=>navigator.clipboard.writeText(url)}>Copy</button>
              <button className="rounded-xl bg-indigo-500 px-3 py-1.5 text-sm hover:bg-indigo-400" onClick={onClose}>Close</button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

function makeShareUrl(e: StoredEntry){
  // Security: Keys and IVs are never included in share URLs
  // Only file ID is included - access control should be handled server-side
  const u = new URL(location.href)
  u.hash = `id=${encodeURIComponent(e.id)}`
  return u.toString()
}
