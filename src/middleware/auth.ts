// src/middleware/auth.ts
// Auth middleware - validates session and injects user into context

import { Context, Next } from 'hono'
import { getSessionCookieName, SessionUser } from '../lib/auth'

type Bindings = {
  DB: D1Database
}

type Variables = {
  user: SessionUser
}

export async function requireAuth(c: Context<{ Bindings: Bindings; Variables: Variables }>, next: Next) {
  const sessionId = getCookieValue(c.req.header('cookie') || '', getSessionCookieName())
  
  if (!sessionId) {
    return redirectToLogin(c)
  }

  try {
    const session = await c.env.DB.prepare(
      `SELECT s.id, s.user_id, s.expires_at, u.email, u.name, u.role, u.is_active
       FROM sessions s JOIN users u ON s.user_id = u.id
       WHERE s.id = ? AND s.expires_at > datetime('now')`
    ).bind(sessionId).first<any>()

    if (!session || !session.is_active) {
      return redirectToLogin(c)
    }

    c.set('user', {
      id: session.user_id,
      email: session.email,
      name: session.name,
      role: session.role as any
    })

    return next()
  } catch (err) {
    console.error('Auth middleware error:', err)
    return redirectToLogin(c)
  }
}

export async function requireAdmin(c: Context<{ Bindings: Bindings; Variables: Variables }>, next: Next) {
  await requireAuth(c, async () => {})
  const user = c.get('user')
  if (!user || user.role !== 'admin') {
    return c.json({ error: 'Forbidden: Admin access required' }, 403)
  }
  return next()
}

function redirectToLogin(c: Context): Response {
  const url = c.req.url
  const path = new URL(url).pathname
  if (path.startsWith('/api/')) {
    return c.json({ error: 'Unauthorized' }, 401) as any
  }
  return c.redirect('/login') as any
}

function getCookieValue(cookieHeader: string, name: string): string | null {
  if (!cookieHeader) return null
  const match = cookieHeader.match(new RegExp(`(?:^|; )${name}=([^;]*)`))
  return match ? decodeURIComponent(match[1]) : null
}
