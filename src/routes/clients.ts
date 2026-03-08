// src/routes/clients.ts
// Client (service user) management API

import { Hono } from 'hono'
import { requireAuth } from '../middleware/auth'
import { dbAll, dbFirst, dbRun, likeParam, paginate, now } from '../lib/db'

type Bindings = { DB: D1Database }
type Variables = { user: any }

const clients = new Hono<{ Bindings: Bindings; Variables: Variables }>()
clients.use('*', requireAuth)

// GET /api/clients - list with search/filter
clients.get('/', async (c) => {
  try {
    const { search, status, parish, risk_level, page, limit } = c.req.query() as Record<string, string>
    const pg = paginate(parseInt(page) || 1, parseInt(limit) || 25)

    let where = 'WHERE 1=1'
    const params: unknown[] = []

    if (search) {
      where += ' AND (c.full_name LIKE ? OR c.phone_primary LIKE ? OR c.postcode LIKE ? OR c.address_line1 LIKE ?)'
      const s = likeParam(search)
      params.push(s, s, s, s)
    }
    if (status) {
      where += ' AND c.status = ?'
      params.push(status)
    }
    if (parish) {
      where += ' AND c.parish = ?'
      params.push(parish)
    }
    if (risk_level) {
      where += ' AND c.risk_level = ?'
      params.push(risk_level)
    }

    const countResult = await c.env.DB.prepare(
      `SELECT COUNT(*) as total FROM clients c ${where}`
    ).bind(...params).first<{ total: number }>()

    const rows = await c.env.DB.prepare(
      `SELECT c.id, c.full_name, c.dob, c.phone_primary, c.address_line1, c.town, c.parish, c.postcode,
              c.status, c.risk_level, c.service_package, c.created_at,
              (SELECT COUNT(*) FROM devices d WHERE d.client_id = c.id AND d.status != 'decommissioned') as device_count,
              (SELECT COUNT(*) FROM alerts a WHERE a.client_id = c.id AND a.status IN ('new','acknowledged','in_progress')) as active_alerts
       FROM clients c ${where}
       ORDER BY c.full_name ASC
       LIMIT ? OFFSET ?`
    ).bind(...params, pg.limit, pg.offset).all<any>()

    return c.json({
      data: rows.results || [],
      pagination: {
        page: pg.page,
        limit: pg.limit,
        total: countResult?.total || 0,
        pages: Math.ceil((countResult?.total || 0) / pg.limit)
      }
    })
  } catch (err) {
    console.error('Clients list error:', err)
    return c.json({ error: 'Failed to fetch clients' }, 500)
  }
})

// GET /api/clients/:id - single client with devices and recent alerts
clients.get('/:id', async (c) => {
  try {
    const id = parseInt(c.req.param('id'))
    
    const client = await c.env.DB.prepare(
      'SELECT * FROM clients WHERE id = ?'
    ).bind(id).first<any>()

    if (!client) return c.json({ error: 'Client not found' }, 404)

    const devices = await c.env.DB.prepare(
      `SELECT id, device_id, serial_number, device_type, manufacturer, model, status,
              last_checkin_at, battery_level, signal_strength, connectivity_state, notes, tags, activation_date
       FROM devices WHERE client_id = ? AND status != 'decommissioned'
       ORDER BY device_type ASC`
    ).bind(id).all<any>()

    const recentAlerts = await c.env.DB.prepare(
      `SELECT a.id, a.alert_type, a.severity, a.title, a.status, a.triggered_at,
              d.device_id, d.device_type
       FROM alerts a
       LEFT JOIN devices d ON a.device_id = d.id
       WHERE a.client_id = ?
       ORDER BY a.triggered_at DESC LIMIT 10`
    ).bind(id).all<any>()

    return c.json({
      client,
      devices: devices.results || [],
      recent_alerts: recentAlerts.results || []
    })
  } catch (err) {
    console.error('Client fetch error:', err)
    return c.json({ error: 'Failed to fetch client' }, 500)
  }
})

// POST /api/clients - create client
clients.post('/', async (c) => {
  try {
    const user = c.get('user')
    if (user.role === 'readonly') return c.json({ error: 'Forbidden' }, 403)

    const body = await c.req.json()
    const {
      full_name, dob, phone_primary, phone_secondary, email,
      address_line1, address_line2, town, parish, postcode,
      emergency_contact_name, emergency_contact_phone, emergency_contact_relationship,
      service_package, status = 'active', risk_level = 'medium',
      clinical_notes, ops_notes, consent_data_sharing = 0, consent_monitoring = 0
    } = body

    if (!full_name) return c.json({ error: 'Full name is required' }, 400)

    const result = await c.env.DB.prepare(
      `INSERT INTO clients (
        full_name, dob, phone_primary, phone_secondary, email,
        address_line1, address_line2, town, parish, postcode,
        emergency_contact_name, emergency_contact_phone, emergency_contact_relationship,
        service_package, status, risk_level, clinical_notes, ops_notes,
        consent_data_sharing, consent_monitoring, created_by, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(
      full_name, dob || null, phone_primary || null, phone_secondary || null, email || null,
      address_line1 || null, address_line2 || null, town || null, parish || null, postcode || null,
      emergency_contact_name || null, emergency_contact_phone || null, emergency_contact_relationship || null,
      service_package || null, status, risk_level, clinical_notes || null, ops_notes || null,
      consent_data_sharing ? 1 : 0, consent_monitoring ? 1 : 0, user.id, now(), now()
    ).run()

    // Audit
    await auditLog(c.env.DB, user.id, 'CREATE', 'client', result.meta.last_row_id!, null, body)

    return c.json({ success: true, id: result.meta.last_row_id }, 201)
  } catch (err) {
    console.error('Create client error:', err)
    return c.json({ error: 'Failed to create client' }, 500)
  }
})

// PUT /api/clients/:id - update client
clients.put('/:id', async (c) => {
  try {
    const user = c.get('user')
    if (user.role === 'readonly') return c.json({ error: 'Forbidden' }, 403)

    const id = parseInt(c.req.param('id'))
    const existing = await c.env.DB.prepare('SELECT * FROM clients WHERE id = ?').bind(id).first<any>()
    if (!existing) return c.json({ error: 'Client not found' }, 404)

    const body = await c.req.json()
    const {
      full_name, dob, phone_primary, phone_secondary, email,
      address_line1, address_line2, town, parish, postcode,
      emergency_contact_name, emergency_contact_phone, emergency_contact_relationship,
      service_package, status, risk_level, clinical_notes, ops_notes,
      consent_data_sharing, consent_monitoring
    } = body

    await c.env.DB.prepare(
      `UPDATE clients SET
        full_name = COALESCE(?, full_name),
        dob = COALESCE(?, dob),
        phone_primary = COALESCE(?, phone_primary),
        phone_secondary = COALESCE(?, phone_secondary),
        email = COALESCE(?, email),
        address_line1 = COALESCE(?, address_line1),
        address_line2 = COALESCE(?, address_line2),
        town = COALESCE(?, town),
        parish = COALESCE(?, parish),
        postcode = COALESCE(?, postcode),
        emergency_contact_name = COALESCE(?, emergency_contact_name),
        emergency_contact_phone = COALESCE(?, emergency_contact_phone),
        emergency_contact_relationship = COALESCE(?, emergency_contact_relationship),
        service_package = COALESCE(?, service_package),
        status = COALESCE(?, status),
        risk_level = COALESCE(?, risk_level),
        clinical_notes = COALESCE(?, clinical_notes),
        ops_notes = COALESCE(?, ops_notes),
        consent_data_sharing = COALESCE(?, consent_data_sharing),
        consent_monitoring = COALESCE(?, consent_monitoring),
        updated_at = ?
       WHERE id = ?`
    ).bind(
      full_name || null, dob || null, phone_primary || null, phone_secondary || null, email || null,
      address_line1 || null, address_line2 || null, town || null, parish || null, postcode || null,
      emergency_contact_name || null, emergency_contact_phone || null, emergency_contact_relationship || null,
      service_package || null, status || null, risk_level || null, clinical_notes || null, ops_notes || null,
      consent_data_sharing !== undefined ? (consent_data_sharing ? 1 : 0) : null,
      consent_monitoring !== undefined ? (consent_monitoring ? 1 : 0) : null,
      now(), id
    ).run()

    await auditLog(c.env.DB, user.id, 'UPDATE', 'client', id, existing, body)

    return c.json({ success: true })
  } catch (err) {
    console.error('Update client error:', err)
    return c.json({ error: 'Failed to update client' }, 500)
  }
})

// DELETE /api/clients/:id - archive (soft delete)
clients.delete('/:id', async (c) => {
  try {
    const user = c.get('user')
    if (user.role !== 'admin') return c.json({ error: 'Forbidden' }, 403)

    const id = parseInt(c.req.param('id'))
    await c.env.DB.prepare('UPDATE clients SET status = ?, updated_at = ? WHERE id = ?')
      .bind('cancelled', now(), id).run()

    await auditLog(c.env.DB, user.id, 'ARCHIVE', 'client', id, null, { status: 'cancelled' })
    return c.json({ success: true })
  } catch (err) {
    return c.json({ error: 'Failed to archive client' }, 500)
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
  } catch (e) {
    console.error('Audit log error:', e)
  }
}

export default clients
