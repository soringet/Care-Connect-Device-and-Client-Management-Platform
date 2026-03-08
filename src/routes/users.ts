// src/routes/users.ts
// User management API (Admin only for most operations)

import { Hono } from 'hono'
import { requireAuth } from '../middleware/auth'
import { hashPassword, canAdmin } from '../lib/auth'
import { now } from '../lib/db'

type Bindings = { DB: D1Database }
type Variables = { user: any }

const users = new Hono<{ Bindings: Bindings; Variables: Variables }>()
users.use('*', requireAuth)

// GET /api/users - list users (admin only)
users.get('/', async (c) => {
  try {
    const user = c.get('user')
    if (!canAdmin(user.role)) return c.json({ error: 'Forbidden' }, 403)

    const rows = await c.env.DB.prepare(
      `SELECT id, email, name, role, is_active, last_login_at, created_at FROM users ORDER BY name ASC`
    ).all<any>()

    return c.json({ data: rows.results || [] })
  } catch (err) {
    return c.json({ error: 'Failed to fetch users' }, 500)
  }
})

// POST /api/users - create user (admin only)
users.post('/', async (c) => {
  try {
    const currentUser = c.get('user')
    if (!canAdmin(currentUser.role)) return c.json({ error: 'Forbidden' }, 403)

    const { email, name, password, role = 'ops' } = await c.req.json()

    if (!email || !name || !password) {
      return c.json({ error: 'email, name, and password are required' }, 400)
    }

    if (password.length < 8) {
      return c.json({ error: 'Password must be at least 8 characters' }, 400)
    }

    const validRoles = ['admin', 'ops', 'readonly']
    if (!validRoles.includes(role)) {
      return c.json({ error: 'Invalid role' }, 400)
    }

    const hash = await hashPassword(password)
    const result = await c.env.DB.prepare(
      `INSERT INTO users (email, name, password_hash, role, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)`
    ).bind(email.toLowerCase().trim(), name, hash, role, now(), now()).run()

    await c.env.DB.prepare(
      `INSERT INTO audit_logs (user_id, action, entity_type, entity_id, new_values) VALUES (?, 'CREATE', 'user', ?, ?)`
    ).bind(currentUser.id, result.meta.last_row_id, JSON.stringify({ email, name, role })).run()

    return c.json({ success: true, id: result.meta.last_row_id }, 201)
  } catch (err: any) {
    if (err?.message?.includes('UNIQUE')) {
      return c.json({ error: 'Email already exists' }, 409)
    }
    return c.json({ error: 'Failed to create user' }, 500)
  }
})

// PUT /api/users/:id - update user
users.put('/:id', async (c) => {
  try {
    const currentUser = c.get('user')
    const id = parseInt(c.req.param('id'))

    // Users can update themselves; admins can update anyone
    if (!canAdmin(currentUser.role) && currentUser.id !== id) {
      return c.json({ error: 'Forbidden' }, 403)
    }

    const { name, role, is_active, password } = await c.req.json()

    // Only admins can change roles or deactivate
    if ((role || is_active !== undefined) && !canAdmin(currentUser.role)) {
      return c.json({ error: 'Forbidden: Only admins can change role or status' }, 403)
    }

    let passwordUpdate = ''
    let newHash: string | undefined

    if (password) {
      if (password.length < 8) return c.json({ error: 'Password must be at least 8 characters' }, 400)
      newHash = await hashPassword(password)
      passwordUpdate = ', password_hash = ?'
    }

    const params: unknown[] = []
    if (name) params.push(name)
    if (role) params.push(role)
    if (is_active !== undefined) params.push(is_active ? 1 : 0)
    if (newHash) params.push(newHash)
    params.push(now(), id)

    await c.env.DB.prepare(
      `UPDATE users SET
        name = COALESCE(?, name),
        role = COALESCE(?, role),
        is_active = COALESCE(?, is_active)
        ${passwordUpdate},
        updated_at = ?
       WHERE id = ?`
    ).bind(...params).run()

    return c.json({ success: true })
  } catch (err) {
    return c.json({ error: 'Failed to update user' }, 500)
  }
})

// GET /api/users/:id/audit - user's audit trail (admin only)
users.get('/:id/audit', async (c) => {
  try {
    const currentUser = c.get('user')
    if (!canAdmin(currentUser.role)) return c.json({ error: 'Forbidden' }, 403)

    const id = parseInt(c.req.param('id'))
    const rows = await c.env.DB.prepare(
      `SELECT id, action, entity_type, entity_id, created_at FROM audit_logs WHERE user_id = ? ORDER BY created_at DESC LIMIT 50`
    ).bind(id).all<any>()

    return c.json({ data: rows.results || [] })
  } catch (err) {
    return c.json({ error: 'Failed to fetch audit trail' }, 500)
  }
})

export default users
