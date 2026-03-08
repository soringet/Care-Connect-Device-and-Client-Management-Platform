// src/routes/alerts.ts
// Alerts / Events management API

import { Hono } from 'hono'
import { requireAuth } from '../middleware/auth'
import { likeParam, paginate, now } from '../lib/db'

type Bindings = { DB: D1Database }
type Variables = { user: any }

const alerts = new Hono<{ Bindings: Bindings; Variables: Variables }>()
alerts.use('*', requireAuth)

// GET /api/alerts - list alerts with filters
alerts.get('/', async (c) => {
  try {
    const {
      status, severity, alert_type, client_id, device_id,
      search, date_from, date_to, page, limit
    } = c.req.query() as Record<string, string>

    const pg = paginate(parseInt(page) || 1, parseInt(limit) || 25)

    let where = 'WHERE 1=1'
    const params: unknown[] = []

    if (status) {
      if (status === 'open') {
        where += " AND a.status IN ('new','acknowledged','in_progress')"
      } else {
        where += ' AND a.status = ?'; params.push(status)
      }
    }
    if (severity) { where += ' AND a.severity = ?'; params.push(severity) }
    if (alert_type) { where += ' AND a.alert_type = ?'; params.push(alert_type) }
    if (client_id) { where += ' AND a.client_id = ?'; params.push(parseInt(client_id)) }
    if (device_id) { where += ' AND a.device_id = ?'; params.push(parseInt(device_id)) }
    if (search) {
      where += ' AND (a.title LIKE ? OR c.full_name LIKE ?)'
      const s = likeParam(search)
      params.push(s, s)
    }
    if (date_from) { where += ' AND a.triggered_at >= ?'; params.push(date_from) }
    if (date_to) { where += ' AND a.triggered_at <= ?'; params.push(date_to) }

    const countResult = await c.env.DB.prepare(
      `SELECT COUNT(*) as total FROM alerts a LEFT JOIN clients c ON a.client_id = c.id ${where}`
    ).bind(...params).first<{ total: number }>()

    const rows = await c.env.DB.prepare(
      `SELECT a.id, a.alert_type, a.severity, a.title, a.description, a.status,
              a.triggered_at, a.acknowledged_at, a.resolved_at, a.created_at,
              a.client_id, c.full_name as client_name, c.risk_level as client_risk,
              a.device_id, d.device_id as device_ref, d.device_type,
              a.assigned_to, u.name as assigned_to_name
       FROM alerts a
       LEFT JOIN clients c ON a.client_id = c.id
       LEFT JOIN devices d ON a.device_id = d.id
       LEFT JOIN users u ON a.assigned_to = u.id
       ${where}
       ORDER BY
         CASE a.severity WHEN 'critical' THEN 1 WHEN 'high' THEN 2 WHEN 'medium' THEN 3 WHEN 'low' THEN 4 ELSE 5 END ASC,
         a.triggered_at DESC
       LIMIT ? OFFSET ?`
    ).bind(...params, pg.limit, pg.offset).all<any>()

    return c.json({
      data: rows.results || [],
      pagination: {
        page: pg.page, limit: pg.limit,
        total: countResult?.total || 0,
        pages: Math.ceil((countResult?.total || 0) / pg.limit)
      }
    })
  } catch (err) {
    console.error('Alerts list error:', err)
    return c.json({ error: 'Failed to fetch alerts' }, 500)
  }
})

// GET /api/alerts/:id - single alert with full context
alerts.get('/:id', async (c) => {
  try {
    const id = parseInt(c.req.param('id'))

    const alert = await c.env.DB.prepare(
      `SELECT a.*,
              c.full_name as client_name, c.phone_primary as client_phone,
              c.address_line1, c.parish, c.risk_level as client_risk,
              c.clinical_notes as client_clinical_notes,
              d.device_id as device_ref, d.device_type, d.manufacturer, d.model,
              d.status as device_status, d.battery_level, d.last_checkin_at,
              u_assign.name as assigned_to_name,
              u_resolve.name as resolved_by_name
       FROM alerts a
       LEFT JOIN clients c ON a.client_id = c.id
       LEFT JOIN devices d ON a.device_id = d.id
       LEFT JOIN users u_assign ON a.assigned_to = u_assign.id
       LEFT JOIN users u_resolve ON a.resolved_by = u_resolve.id
       WHERE a.id = ?`
    ).bind(id).first<any>()

    if (!alert) return c.json({ error: 'Alert not found' }, 404)

    // Alert notes/activity
    const notes = await c.env.DB.prepare(
      `SELECT an.id, an.note, an.created_at, u.name as user_name, u.role as user_role
       FROM alert_notes an
       LEFT JOIN users u ON an.user_id = u.id
       WHERE an.alert_id = ? ORDER BY an.created_at ASC`
    ).bind(id).all<any>()

    // Recent alerts for same client
    let clientAlerts: any[] = []
    if (alert.client_id) {
      const r = await c.env.DB.prepare(
        `SELECT id, alert_type, severity, title, status, triggered_at
         FROM alerts WHERE client_id = ? AND id != ?
         ORDER BY triggered_at DESC LIMIT 5`
      ).bind(alert.client_id, id).all<any>()
      clientAlerts = r.results || []
    }

    return c.json({
      alert,
      notes: notes.results || [],
      client_history: clientAlerts
    })
  } catch (err) {
    console.error('Alert fetch error:', err)
    return c.json({ error: 'Failed to fetch alert' }, 500)
  }
})

// POST /api/alerts - manually create alert
alerts.post('/', async (c) => {
  try {
    const user = c.get('user')
    if (user.role === 'readonly') return c.json({ error: 'Forbidden' }, 403)

    const body = await c.req.json()
    const {
      device_id, client_id, alert_type, severity = 'medium',
      title, description
    } = body

    if (!alert_type || !title) return c.json({ error: 'alert_type and title required' }, 400)

    const result = await c.env.DB.prepare(
      `INSERT INTO alerts (device_id, client_id, alert_type, severity, title, description,
       status, triggered_at, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 'new', ?, ?, ?)`
    ).bind(
      device_id || null, client_id || null, alert_type, severity,
      title, description || null, now(), now(), now()
    ).run()

    return c.json({ success: true, id: result.meta.last_row_id }, 201)
  } catch (err) {
    console.error('Create alert error:', err)
    return c.json({ error: 'Failed to create alert' }, 500)
  }
})

// PATCH /api/alerts/:id/status - update alert status
alerts.patch('/:id/status', async (c) => {
  try {
    const user = c.get('user')
    if (user.role === 'readonly') return c.json({ error: 'Forbidden' }, 403)

    const id = parseInt(c.req.param('id'))
    const { status, notes, assigned_to } = await c.req.json()

    if (!status) return c.json({ error: 'Status required' }, 400)

    const validStatuses = ['new', 'acknowledged', 'in_progress', 'resolved', 'false_alarm']
    if (!validStatuses.includes(status)) {
      return c.json({ error: 'Invalid status' }, 400)
    }

    const alert = await c.env.DB.prepare('SELECT * FROM alerts WHERE id = ?').bind(id).first<any>()
    if (!alert) return c.json({ error: 'Alert not found' }, 404)

    const isResolving = ['resolved', 'false_alarm'].includes(status)
    const isAcknowledging = status === 'acknowledged'

    await c.env.DB.prepare(
      `UPDATE alerts SET
        status = ?,
        acknowledged_at = CASE WHEN ? = 1 AND acknowledged_at IS NULL THEN ? ELSE acknowledged_at END,
        resolved_at = CASE WHEN ? = 1 THEN ? ELSE resolved_at END,
        resolved_by = CASE WHEN ? = 1 THEN ? ELSE resolved_by END,
        resolution_notes = CASE WHEN ? IS NOT NULL THEN ? ELSE resolution_notes END,
        assigned_to = COALESCE(?, assigned_to),
        updated_at = ?
       WHERE id = ?`
    ).bind(
      status,
      isAcknowledging ? 1 : 0, now(),
      isResolving ? 1 : 0, now(),
      isResolving ? 1 : 0, user.id,
      notes ? 1 : 0, notes || null,
      assigned_to || null,
      now(), id
    ).run()

    // Add note if provided
    if (notes) {
      await c.env.DB.prepare(
        'INSERT INTO alert_notes (alert_id, user_id, note) VALUES (?, ?, ?)'
      ).bind(id, user.id, notes).run()
    }

    // Auto-add status change note
    await c.env.DB.prepare(
      'INSERT INTO alert_notes (alert_id, user_id, note) VALUES (?, ?, ?)'
    ).bind(id, user.id, `Status changed to: ${status.replace('_', ' ').toUpperCase()}`).run()

    await auditLog(c.env.DB, user.id, 'STATUS_CHANGE', 'alert', id,
      { status: alert.status }, { status, notes })

    return c.json({ success: true })
  } catch (err) {
    console.error('Update alert status error:', err)
    return c.json({ error: 'Failed to update alert' }, 500)
  }
})

// POST /api/alerts/:id/notes - add a note to an alert
alerts.post('/:id/notes', async (c) => {
  try {
    const user = c.get('user')
    if (user.role === 'readonly') return c.json({ error: 'Forbidden' }, 403)

    const id = parseInt(c.req.param('id'))
    const { note } = await c.req.json()

    if (!note || !note.trim()) return c.json({ error: 'Note content required' }, 400)

    const alert = await c.env.DB.prepare('SELECT id FROM alerts WHERE id = ?').bind(id).first<any>()
    if (!alert) return c.json({ error: 'Alert not found' }, 404)

    const result = await c.env.DB.prepare(
      'INSERT INTO alert_notes (alert_id, user_id, note) VALUES (?, ?, ?)'
    ).bind(id, user.id, note.trim()).run()

    return c.json({ success: true, id: result.meta.last_row_id })
  } catch (err) {
    console.error('Add note error:', err)
    return c.json({ error: 'Failed to add note' }, 500)
  }
})

async function auditLog(db: any, userId: number, action: string, entity: string, entityId: number, oldVals: any, newVals: any) {
  try {
    await db.prepare(
      `INSERT INTO audit_logs (user_id, action, entity_type, entity_id, old_values, new_values) VALUES (?, ?, ?, ?, ?, ?)`
    ).bind(userId, action, entity, entityId,
      oldVals ? JSON.stringify(oldVals) : null,
      newVals ? JSON.stringify(newVals) : null
    ).run()
  } catch (e) {}
}

export default alerts
