// src/routes/devices.ts
// Device inventory, assignment & status management API

import { Hono } from 'hono'
import { requireAuth } from '../middleware/auth'
import { likeParam, paginate, now } from '../lib/db'

type Bindings = { DB: D1Database }
type Variables = { user: any }

const devices = new Hono<{ Bindings: Bindings; Variables: Variables }>()
devices.use('*', requireAuth)

// GET /api/devices - list devices with filters
devices.get('/', async (c) => {
  try {
    const { search, status, device_type, client_id, unassigned, page, limit } = c.req.query() as Record<string, string>
    const pg = paginate(parseInt(page) || 1, parseInt(limit) || 25)

    let where = 'WHERE 1=1'
    const params: unknown[] = []

    if (search) {
      where += ' AND (d.device_id LIKE ? OR d.serial_number LIKE ? OR d.manufacturer LIKE ? OR d.model LIKE ?)'
      const s = likeParam(search)
      params.push(s, s, s, s)
    }
    if (status) { where += ' AND d.status = ?'; params.push(status) }
    if (device_type) { where += ' AND d.device_type = ?'; params.push(device_type) }
    if (client_id) { where += ' AND d.client_id = ?'; params.push(parseInt(client_id)) }
    if (unassigned === '1') { where += ' AND d.client_id IS NULL' }

    // Exclude decommissioned by default
    if (!status || status !== 'decommissioned') {
      where += " AND d.status != 'decommissioned'"
    }

    const countResult = await c.env.DB.prepare(
      `SELECT COUNT(*) as total FROM devices d ${where}`
    ).bind(...params).first<{ total: number }>()

    const rows = await c.env.DB.prepare(
      `SELECT d.id, d.device_id, d.serial_number, d.device_type, d.manufacturer, d.model,
              d.status, d.last_checkin_at, d.battery_level, d.signal_strength,
              d.connectivity_state, d.activation_date, d.firmware_version, d.notes, d.tags,
              d.client_id, c.full_name as client_name, c.status as client_status
       FROM devices d
       LEFT JOIN clients c ON d.client_id = c.id
       ${where}
       ORDER BY d.status ASC, d.device_type ASC, d.device_id ASC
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
    console.error('Devices list error:', err)
    return c.json({ error: 'Failed to fetch devices' }, 500)
  }
})

// GET /api/devices/:id - single device with history and recent alerts
devices.get('/:id', async (c) => {
  try {
    const id = parseInt(c.req.param('id'))

    const device = await c.env.DB.prepare(
      `SELECT d.*, c.full_name as client_name, c.phone_primary as client_phone, c.status as client_status
       FROM devices d LEFT JOIN clients c ON d.client_id = c.id WHERE d.id = ?`
    ).bind(id).first<any>()

    if (!device) return c.json({ error: 'Device not found' }, 404)

    // Assignment history
    const history = await c.env.DB.prepare(
      `SELECT da.assigned_at, da.unassigned_at, da.notes,
              c.id as client_id, c.full_name as client_name,
              u.name as assigned_by_name
       FROM device_assignments da
       LEFT JOIN clients c ON da.client_id = c.id
       LEFT JOIN users u ON da.assigned_by = u.id
       WHERE da.device_id = ?
       ORDER BY da.assigned_at DESC LIMIT 20`
    ).bind(id).all<any>()

    // Recent telemetry
    const telemetry = await c.env.DB.prepare(
      `SELECT recorded_at, battery_level, signal_strength, status, connectivity_state
       FROM device_telemetry WHERE device_id = ?
       ORDER BY recorded_at DESC LIMIT 24`
    ).bind(id).all<any>()

    // Recent alerts
    const alerts = await c.env.DB.prepare(
      `SELECT id, alert_type, severity, title, status, triggered_at
       FROM alerts WHERE device_id = ?
       ORDER BY triggered_at DESC LIMIT 10`
    ).bind(id).all<any>()

    return c.json({
      device,
      assignment_history: history.results || [],
      telemetry: telemetry.results || [],
      recent_alerts: alerts.results || []
    })
  } catch (err) {
    console.error('Device fetch error:', err)
    return c.json({ error: 'Failed to fetch device' }, 500)
  }
})

// POST /api/devices - create device
devices.post('/', async (c) => {
  try {
    const user = c.get('user')
    if (user.role === 'readonly') return c.json({ error: 'Forbidden' }, 403)

    const body = await c.req.json()
    const {
      device_id, serial_number, device_type, manufacturer, model,
      firmware_version, activation_date, notes, tags,
      manufacturer_api_id, integration_source
    } = body

    if (!device_id || !device_type) {
      return c.json({ error: 'device_id and device_type are required' }, 400)
    }

    const result = await c.env.DB.prepare(
      `INSERT INTO devices (device_id, serial_number, device_type, manufacturer, model,
        firmware_version, status, activation_date, notes, tags,
        manufacturer_api_id, integration_source, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 'unassigned', ?, ?, ?, ?, ?, ?, ?)`
    ).bind(
      device_id, serial_number || null, device_type, manufacturer || null, model || null,
      firmware_version || null, activation_date || null, notes || null, tags || null,
      manufacturer_api_id || null, integration_source || null, now(), now()
    ).run()

    await auditLog(c.env.DB, user.id, 'CREATE', 'device', result.meta.last_row_id!, null, body)
    return c.json({ success: true, id: result.meta.last_row_id }, 201)
  } catch (err: any) {
    if (err?.message?.includes('UNIQUE')) {
      return c.json({ error: 'Device ID already exists' }, 409)
    }
    console.error('Create device error:', err)
    return c.json({ error: 'Failed to create device' }, 500)
  }
})

// PUT /api/devices/:id - update device
devices.put('/:id', async (c) => {
  try {
    const user = c.get('user')
    if (user.role === 'readonly') return c.json({ error: 'Forbidden' }, 403)

    const id = parseInt(c.req.param('id'))
    const existing = await c.env.DB.prepare('SELECT * FROM devices WHERE id = ?').bind(id).first<any>()
    if (!existing) return c.json({ error: 'Device not found' }, 404)

    const body = await c.req.json()
    const {
      serial_number, device_type, manufacturer, model, firmware_version,
      activation_date, notes, tags, status
    } = body

    await c.env.DB.prepare(
      `UPDATE devices SET
        serial_number = COALESCE(?, serial_number),
        device_type = COALESCE(?, device_type),
        manufacturer = COALESCE(?, manufacturer),
        model = COALESCE(?, model),
        firmware_version = COALESCE(?, firmware_version),
        activation_date = COALESCE(?, activation_date),
        notes = COALESCE(?, notes),
        tags = COALESCE(?, tags),
        status = COALESCE(?, status),
        updated_at = ?
       WHERE id = ?`
    ).bind(
      serial_number || null, device_type || null, manufacturer || null, model || null,
      firmware_version || null, activation_date || null, notes || null, tags || null,
      status || null, now(), id
    ).run()

    await auditLog(c.env.DB, user.id, 'UPDATE', 'device', id, existing, body)
    return c.json({ success: true })
  } catch (err) {
    console.error('Update device error:', err)
    return c.json({ error: 'Failed to update device' }, 500)
  }
})

// POST /api/devices/:id/assign - assign device to client
devices.post('/:id/assign', async (c) => {
  try {
    const user = c.get('user')
    if (user.role === 'readonly') return c.json({ error: 'Forbidden' }, 403)

    const deviceDbId = parseInt(c.req.param('id'))
    const { client_id, notes } = await c.req.json()

    if (!client_id) return c.json({ error: 'client_id required' }, 400)

    const device = await c.env.DB.prepare('SELECT * FROM devices WHERE id = ?').bind(deviceDbId).first<any>()
    if (!device) return c.json({ error: 'Device not found' }, 404)

    const client = await c.env.DB.prepare('SELECT id, full_name FROM clients WHERE id = ?').bind(client_id).first<any>()
    if (!client) return c.json({ error: 'Client not found' }, 404)

    // Close previous assignment if exists
    if (device.client_id) {
      await c.env.DB.prepare(
        'UPDATE device_assignments SET unassigned_at = ? WHERE device_id = ? AND unassigned_at IS NULL'
      ).bind(now(), deviceDbId).run()
    }

    // Assign to new client
    await c.env.DB.prepare(
      'UPDATE devices SET client_id = ?, status = ?, updated_at = ? WHERE id = ?'
    ).bind(client_id, 'online', now(), deviceDbId).run()

    // Create assignment record
    await c.env.DB.prepare(
      'INSERT INTO device_assignments (device_id, client_id, assigned_at, assigned_by, notes) VALUES (?, ?, ?, ?, ?)'
    ).bind(deviceDbId, client_id, now(), user.id, notes || null).run()

    await auditLog(c.env.DB, user.id, 'ASSIGN', 'device', deviceDbId, 
      { client_id: device.client_id }, { client_id, client_name: client.full_name })

    return c.json({ success: true })
  } catch (err) {
    console.error('Assign device error:', err)
    return c.json({ error: 'Failed to assign device' }, 500)
  }
})

// POST /api/devices/:id/unassign - unassign device from client
devices.post('/:id/unassign', async (c) => {
  try {
    const user = c.get('user')
    if (user.role === 'readonly') return c.json({ error: 'Forbidden' }, 403)

    const deviceDbId = parseInt(c.req.param('id'))
    const device = await c.env.DB.prepare('SELECT * FROM devices WHERE id = ?').bind(deviceDbId).first<any>()
    if (!device) return c.json({ error: 'Device not found' }, 404)

    if (!device.client_id) return c.json({ error: 'Device is not assigned' }, 400)

    await c.env.DB.prepare(
      'UPDATE device_assignments SET unassigned_at = ? WHERE device_id = ? AND unassigned_at IS NULL'
    ).bind(now(), deviceDbId).run()

    await c.env.DB.prepare(
      "UPDATE devices SET client_id = NULL, status = 'unassigned', updated_at = ? WHERE id = ?"
    ).bind(now(), deviceDbId).run()

    await auditLog(c.env.DB, user.id, 'UNASSIGN', 'device', deviceDbId, { client_id: device.client_id }, {})
    return c.json({ success: true })
  } catch (err) {
    console.error('Unassign device error:', err)
    return c.json({ error: 'Failed to unassign device' }, 500)
  }
})

// POST /api/devices/webhook/:source - receive device telemetry/events (integration pattern)
devices.post('/webhook/:source', async (c) => {
  try {
    const source = c.req.param('source')
    const payload = await c.req.json()

    // Integration pattern: normalize vendor-specific payload
    // Each integration source has a normalizer
    const normalized = normalizePayload(source, payload)
    if (!normalized) return c.json({ error: 'Unrecognized payload' }, 400)

    // Find device by manufacturer API ID or device_id
    const device = await c.env.DB.prepare(
      'SELECT id, client_id FROM devices WHERE manufacturer_api_id = ? OR device_id = ? LIMIT 1'
    ).bind(normalized.deviceApiId, normalized.deviceApiId).first<any>()

    if (!device) {
      console.log(`Webhook: unknown device ${normalized.deviceApiId} from ${source}`)
      return c.json({ received: true, processed: false, reason: 'Device not found' })
    }

    // Update device telemetry
    await c.env.DB.prepare(
      `UPDATE devices SET status = ?, last_checkin_at = ?, battery_level = COALESCE(?, battery_level),
       signal_strength = COALESCE(?, signal_strength), connectivity_state = COALESCE(?, connectivity_state),
       raw_telemetry = ?, updated_at = ? WHERE id = ?`
    ).bind(
      normalized.status || 'online', now(),
      normalized.batteryLevel ?? null, normalized.signalStrength ?? null,
      normalized.connectivityState || null, JSON.stringify(payload), now(), device.id
    ).run()

    // Store telemetry snapshot
    await c.env.DB.prepare(
      `INSERT INTO device_telemetry (device_id, recorded_at, battery_level, signal_strength, status, raw_data)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).bind(device.id, now(), normalized.batteryLevel ?? null, normalized.signalStrength ?? null,
      normalized.status || 'online', JSON.stringify(payload)).run()

    // Create alert if event type warrants it
    if (normalized.alertType) {
      const severity = getAlertSeverity(normalized.alertType, normalized)
      await c.env.DB.prepare(
        `INSERT INTO alerts (device_id, client_id, alert_type, severity, title, description,
         status, triggered_at, external_event_id, integration_source, raw_payload)
         VALUES (?, ?, ?, ?, ?, ?, 'new', ?, ?, ?, ?)`
      ).bind(
        device.id, device.client_id, normalized.alertType, severity,
        getAlertTitle(normalized.alertType), normalized.description || null,
        now(), normalized.externalEventId || null, source, JSON.stringify(payload)
      ).run()
    }

    return c.json({ received: true, processed: true })
  } catch (err) {
    console.error('Webhook error:', err)
    return c.json({ error: 'Webhook processing failed' }, 500)
  }
})

// Normalize vendor-specific payloads to internal format
function normalizePayload(source: string, payload: any) {
  switch (source.toLowerCase()) {
    case 'tunstall':
      return {
        deviceApiId: payload.device_id || payload.deviceId,
        status: payload.online ? 'online' : 'offline',
        batteryLevel: payload.battery_percentage ?? null,
        signalStrength: payload.signal_level ?? null,
        connectivityState: payload.network_status || null,
        alertType: mapTunstallEvent(payload.event_type),
        description: payload.event_description || null,
        externalEventId: payload.event_id || null
      }
    case 'tynetec':
      return {
        deviceApiId: payload.serial || payload.device_serial,
        status: payload.status === 'ACTIVE' ? 'online' : 'offline',
        batteryLevel: payload.battery ?? null,
        signalStrength: null,
        connectivityState: payload.connection_type || null,
        alertType: mapTynetecEvent(payload.alarm_type),
        description: payload.alarm_description || null,
        externalEventId: payload.alarm_id || null
      }
    case 'sensio':
      return {
        deviceApiId: payload.sensorId || payload.sensor_id,
        status: payload.isOnline ? 'online' : 'offline',
        batteryLevel: payload.batteryLevel ?? null,
        signalStrength: payload.rssi ?? null,
        connectivityState: null,
        alertType: mapSensioEvent(payload.eventType),
        description: payload.eventDetails || null,
        externalEventId: payload.eventId || null
      }
    default:
      // Generic/unknown integration - best-effort mapping
      return {
        deviceApiId: payload.device_id || payload.deviceId || payload.serial,
        status: (payload.online || payload.status === 'online') ? 'online' : 'offline',
        batteryLevel: payload.battery_level ?? payload.battery ?? null,
        signalStrength: payload.signal_strength ?? payload.rssi ?? null,
        connectivityState: null,
        alertType: null,
        description: null,
        externalEventId: null
      }
  }
}

function mapTunstallEvent(eventType: string): string | null {
  const map: Record<string, string> = {
    'ALARM': 'sos', 'FALL': 'fall_detected', 'LOW_BATTERY': 'low_battery',
    'OFFLINE': 'device_offline', 'TAMPER': 'tamper'
  }
  return eventType ? (map[eventType.toUpperCase()] || 'other') : null
}

function mapTynetecEvent(alarmType: string): string | null {
  const map: Record<string, string> = {
    'PERSONAL_ALARM': 'sos', 'FALL_DETECTION': 'fall_detected',
    'BATTERY_LOW': 'low_battery', 'NO_MOVEMENT': 'check_in_missed'
  }
  return alarmType ? (map[alarmType.toUpperCase()] || 'other') : null
}

function mapSensioEvent(eventType: string): string | null {
  const map: Record<string, string> = {
    'DOOR_OPEN': 'sensor_door', 'MOTION': 'sensor_motion',
    'BED_EXIT': 'sensor_bed', 'LOW_BATTERY': 'low_battery',
    'OFFLINE': 'device_offline'
  }
  return eventType ? (map[eventType.toUpperCase()] || 'other') : null
}

function getAlertSeverity(alertType: string, data: any): string {
  if (alertType === 'sos' || alertType === 'fall_detected') return 'critical'
  if (alertType === 'device_offline') return 'high'
  if (alertType === 'low_battery') {
    if (data.batteryLevel !== null && data.batteryLevel < 15) return 'critical'
    return 'high'
  }
  if (alertType === 'tamper') return 'high'
  return 'medium'
}

function getAlertTitle(alertType: string): string {
  const titles: Record<string, string> = {
    'sos': 'SOS Emergency Alert',
    'fall_detected': 'Fall Detection Alert',
    'low_battery': 'Low Battery Warning',
    'device_offline': 'Device Offline',
    'sensor_door': 'Door Sensor Triggered',
    'sensor_motion': 'Motion Sensor Triggered',
    'sensor_bed': 'Bed Sensor Alert',
    'tamper': 'Device Tamper Alert',
    'check_in_missed': 'Missed Check-In',
    'other': 'Device Event'
  }
  return titles[alertType] || 'Device Alert'
}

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

export default devices
