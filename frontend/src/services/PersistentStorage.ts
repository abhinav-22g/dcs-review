/**
 * PersistentStorage - Bridge between IndexedDB and UI
 * 
 * This service provides persistence for file entries and starred files.
 * Files are stored in IndexedDB using idb-keyval, and starred IDs are stored in localStorage.
 */

import { get, set, values, del } from 'idb-keyval'
import type { StoredEntry } from '../lib.db'

const STARRED_KEY = 'dcs_starred_ids'

export const PersistentStorage = {
  /**
   * Save a file entry to IndexedDB
   * Uses the entry ID as the key
   */
  async saveFile(entry: StoredEntry): Promise<void> {
    // Use the same key format as lib.db.ts for consistency
    await set(`entry:${entry.id}`, entry)
  },

  /**
   * Load all file entries from IndexedDB
   * Uses the same key format as lib.db.ts ('entry:' prefix)
   */
  async loadAllFiles(): Promise<StoredEntry[]> {
    try {
      // Import listEntries from lib.db.ts which handles the key format correctly
      const { listEntries } = await import('../lib.db')
      const entries = await listEntries()
      
      // Filter for chunked files (must have metadataCid)
      return entries.filter(e => e.metadataCid && e.metadataCid.length > 0)
    } catch (error) {
      console.error('Failed to load files from IndexedDB:', error)
      return []
    }
  },

  /**
   * Remove a file entry from IndexedDB
   */
  async removeFile(id: string): Promise<void> {
    await del(`entry:${id}`)
  },

  /**
   * Save starred file IDs to localStorage
   */
  saveStarred(ids: string[]): void {
    try {
      localStorage.setItem(STARRED_KEY, JSON.stringify(ids))
    } catch (error) {
      console.error('Failed to save starred files:', error)
    }
  },

  /**
   * Load starred file IDs from localStorage
   */
  loadStarred(): string[] {
    try {
      const raw = localStorage.getItem(STARRED_KEY)
      return raw ? JSON.parse(raw) : []
    } catch (error) {
      console.error('Failed to load starred files:', error)
      return []
    }
  },

  /**
   * Save trashed file IDs to localStorage
   */
  saveTrashed(ids: string[]): void {
    try {
      localStorage.setItem('dcs_trashed_ids', JSON.stringify(ids))
    } catch (error) {
      console.error('Failed to save trashed files:', error)
    }
  },

  /**
   * Load trashed file IDs from localStorage
   */
  loadTrashed(): string[] {
    try {
      const raw = localStorage.getItem('dcs_trashed_ids')
      return raw ? JSON.parse(raw) : []
    } catch (error) {
      console.error('Failed to load trashed files:', error)
      return []
    }
  }
}

