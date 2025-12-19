import { ethers } from 'ethers';

/**
 * Safely extracts a string from various ethers.js event argument formats
 * Handles: Raw strings, Indexed wrappers, Arrays
 */
export function extractString(value: any): string | null {
  if (!value) return null;
  if (typeof value === 'string') return value;
  
  // Handle ethers.js "Indexed" wrapper
  if (value.hash && typeof value.hash === 'string') return value.hash;
  
  // Handle array wrapper (common in some contract versions)
  if (Array.isArray(value) && value.length > 0 && typeof value[0] === 'string') {
    return value[0];
  }
  
  return null;
}

/**
 * Safely extracts a number from various ethers.js event argument formats
 * Handles: Raw numbers, BigNumber objects, Hex strings
 */
export function extractNumber(value: any): number {
  if (value === undefined || value === null) return 0;
  
  if (typeof value === 'number') return value;
  
  // Handle BigNumber (ethers v5) or BigInt (ethers v6)
  if (value && typeof value.toNumber === 'function') {
    try {
      return value.toNumber();
    } catch (e) {
      // If number is too large for JS number, return 0 or handle accordingly
      return 0;
    }
  }
  
  if (typeof value === 'bigint') {
    return Number(value);
  }
  
  // Handle hex string
  if (typeof value === 'string' && value.startsWith('0x')) {
    return parseInt(value, 16);
  }

  return 0;
}