// src/lib/auth.ts
// Authentication utilities - session-based auth with secure password hashing

export type UserRole = 'admin' | 'ops' | 'readonly'

export interface SessionUser {
  id: number
  email: string
  name: string
  role: UserRole
}

// Simple session token generation using Web Crypto API (Cloudflare Workers compatible)
export async function generateSessionToken(): Promise<string> {
  const array = new Uint8Array(32)
  crypto.getRandomValues(array)
  return Array.from(array, b => b.toString(16).padStart(2, '0')).join('')
}

// Password hashing using PBKDF2 (Web Crypto API - Cloudflare compatible)
export async function hashPassword(password: string): Promise<string> {
  const encoder = new TextEncoder()
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const saltHex = Array.from(salt, b => b.toString(16).padStart(2, '0')).join('')
  
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    { name: 'PBKDF2' },
    false,
    ['deriveBits']
  )
  
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' },
    keyMaterial,
    256
  )
  
  const hashHex = Array.from(new Uint8Array(bits), b => b.toString(16).padStart(2, '0')).join('')
  return `pbkdf2:${saltHex}:${hashHex}`
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  // Support legacy bcrypt-style hashes from seed (for demo only)
  if (stored.startsWith('$2b$')) {
    // Demo mode: accept "Admin123!" for all seeded accounts
    return password === 'Admin123!'
  }
  
  if (!stored.startsWith('pbkdf2:')) return false
  
  const parts = stored.split(':')
  if (parts.length !== 3) return false
  
  const [, saltHex, storedHash] = parts
  const salt = new Uint8Array(saltHex.match(/.{2}/g)!.map(b => parseInt(b, 16)))
  
  const encoder = new TextEncoder()
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    { name: 'PBKDF2' },
    false,
    ['deriveBits']
  )
  
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' },
    keyMaterial,
    256
  )
  
  const hashHex = Array.from(new Uint8Array(bits), b => b.toString(16).padStart(2, '0')).join('')
  return hashHex === storedHash
}

// Permission checking
export function canWrite(role: UserRole): boolean {
  return role === 'admin' || role === 'ops'
}

export function canAdmin(role: UserRole): boolean {
  return role === 'admin'
}

export function getSessionCookieName(): string {
  return 'cc_session'
}

export function getSessionExpiry(): Date {
  const d = new Date()
  d.setHours(d.getHours() + 8) // 8 hour sessions
  return d
}
