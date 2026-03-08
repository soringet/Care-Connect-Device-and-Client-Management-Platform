// src/routes/auth.ts
// Login / logout API routes

import { Hono } from 'hono'
import { verifyPassword, generateSessionToken, getSessionExpiry, getSessionCookieName } from '../lib/auth'
import { now } from '../lib/db'

type Bindings = { DB: D1Database }
type Variables = { user: any }

const auth = new Hono<{ Bindings: Bindings; Variables: Variables }>()

// POST /api/auth/login
auth.post('/login', async (c) => {
  try {
    const body = await c.req.json()
    const { email, password } = body

    if (!email || !password) {
      return c.json({ error: 'Email and password required' }, 400)
    }

    const user = await c.env.DB.prepare(
      'SELECT id, email, name, role, password_hash, is_active FROM users WHERE email = ? LIMIT 1'
    ).bind(email.toLowerCase().trim()).first<any>()

    if (!user || !user.is_active) {
      return c.json({ error: 'Invalid credentials' }, 401)
    }

    const valid = await verifyPassword(password, user.password_hash)
    if (!valid) {
      // Log failed attempt
      await c.env.DB.prepare(
        `INSERT INTO audit_logs (user_id, action, entity_type, entity_id, new_values, ip_address) VALUES (?, 'LOGIN_FAILED', 'user', ?, ?, ?)`
      ).bind(user.id, user.id, JSON.stringify({ email }), c.req.header('cf-connecting-ip') || '').run()
      return c.json({ error: 'Invalid credentials' }, 401)
    }

    // Create session
    const sessionId = await generateSessionToken()
    const expiresAt = getSessionExpiry()

    await c.env.DB.prepare(
      'INSERT INTO sessions (id, user_id, expires_at) VALUES (?, ?, ?)'
    ).bind(sessionId, user.id, expiresAt.toISOString().replace('T', ' ').slice(0, 19)).run()

    // Update last login
    await c.env.DB.prepare(
      'UPDATE users SET last_login_at = ? WHERE id = ?'
    ).bind(now(), user.id).run()

    // Audit log
    await c.env.DB.prepare(
      `INSERT INTO audit_logs (user_id, action, entity_type, entity_id, new_values, ip_address) VALUES (?, 'LOGIN', 'user', ?, ?, ?)`
    ).bind(user.id, user.id, JSON.stringify({ email: user.email }), c.req.header('cf-connecting-ip') || '').run()

    // Set secure cookie
    const cookieName = getSessionCookieName()
    const secure = c.req.url.startsWith('https') ? '; Secure' : ''
    c.header('Set-Cookie', `${cookieName}=${sessionId}; HttpOnly; Path=/; SameSite=Lax; Max-Age=28800${secure}`)

    return c.json({
      success: true,
      user: { id: user.id, email: user.email, name: user.name, role: user.role }
    })
  } catch (err) {
    console.error('Login error:', err)
    return c.json({ error: 'Login failed' }, 500)
  }
})

// POST /api/auth/logout
auth.post('/logout', async (c) => {
  const cookieName = getSessionCookieName()
  const sessionId = getCookieValue(c.req.header('cookie') || '', cookieName)
  
  if (sessionId) {
    try {
      await c.env.DB.prepare('DELETE FROM sessions WHERE id = ?').bind(sessionId).run()
    } catch (e) {
      // ignore
    }
  }
  
  c.header('Set-Cookie', `${cookieName}=; HttpOnly; Path=/; Max-Age=0`)
  return c.json({ success: true })
})

// GET /api/auth/me
auth.get('/me', async (c) => {
  const cookieName = getSessionCookieName()
  const sessionId = getCookieValue(c.req.header('cookie') || '', cookieName)
  
  if (!sessionId) return c.json({ user: null })
  
  const session = await c.env.DB.prepare(
    `SELECT u.id, u.email, u.name, u.role FROM sessions s JOIN users u ON s.user_id = u.id WHERE s.id = ? AND s.expires_at > datetime('now')`
  ).bind(sessionId).first<any>()

  return c.json({ user: session || null })
})

function getCookieValue(cookieHeader: string, name: string): string | null {
  if (!cookieHeader) return null
  const match = cookieHeader.match(new RegExp(`(?:^|; )${name}=([^;]*)`))
  return match ? decodeURIComponent(match[1]) : null
}

export default auth
