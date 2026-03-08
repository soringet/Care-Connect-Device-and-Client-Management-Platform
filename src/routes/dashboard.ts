// src/routes/dashboard.ts
// Operations Dashboard - summary statistics and overview data

import { Hono } from 'hono'
import { requireAuth } from '../middleware/auth'

type Bindings = { DB: D1Database }
type Variables = { user: any }

const dashboard = new Hono<{ Bindings: Bindings; Variables: Variables }>()
dashboard.use('*', requireAuth)

// GET /api/dashboard - main stats
dashboard.get('/', async (c) => {
  try {
    const db = c.env.DB

    const [
      alertStats, deviceStats, clientStats,
      recentAlerts, offlineDevices, lowBatteryDevices, highRiskClients
    ] = await Promise.all([
      // Alert stats
      db.prepare(`
        SELECT
          COUNT(CASE WHEN status = 'new' THEN 1 END) as new_alerts,
          COUNT(CASE WHEN status IN ('new','acknowledged','in_progress') THEN 1 END) as open_alerts,
          COUNT(CASE WHEN status IN ('new','acknowledged','in_progress') AND date(triggered_at) = date('now') THEN 1 END) as open_today,
          COUNT(CASE WHEN severity = 'critical' AND status IN ('new','acknowledged','in_progress') THEN 1 END) as critical_open,
          COUNT(CASE WHEN date(triggered_at) = date('now') THEN 1 END) as total_today
        FROM alerts
      `).first<any>(),

      // Device stats
      db.prepare(`
        SELECT
          COUNT(*) as total_devices,
          COUNT(CASE WHEN status = 'online' THEN 1 END) as online,
          COUNT(CASE WHEN status = 'offline' THEN 1 END) as offline,
          COUNT(CASE WHEN status = 'low_battery' OR battery_level < 20 THEN 1 END) as low_battery,
          COUNT(CASE WHEN status = 'unassigned' THEN 1 END) as unassigned,
          COUNT(CASE WHEN status = 'error' THEN 1 END) as error_state
        FROM devices WHERE status != 'decommissioned'
      `).first<any>(),

      // Client stats
      db.prepare(`
        SELECT
          COUNT(*) as total,
          COUNT(CASE WHEN status = 'active' THEN 1 END) as active,
          COUNT(CASE WHEN status = 'on_hold' THEN 1 END) as on_hold,
          COUNT(CASE WHEN status = 'cancelled' THEN 1 END) as cancelled,
          COUNT(CASE WHEN status = 'active' AND risk_level = 'high' THEN 1 END) as high_risk
        FROM clients
      `).first<any>(),

      // Recent critical/high alerts
      db.prepare(`
        SELECT a.id, a.alert_type, a.severity, a.title, a.status, a.triggered_at,
               c.full_name as client_name, d.device_type
        FROM alerts a
        LEFT JOIN clients c ON a.client_id = c.id
        LEFT JOIN devices d ON a.device_id = d.id
        WHERE a.status IN ('new','acknowledged','in_progress')
        ORDER BY
          CASE a.severity WHEN 'critical' THEN 1 WHEN 'high' THEN 2 WHEN 'medium' THEN 3 ELSE 4 END,
          a.triggered_at DESC
        LIMIT 8
      `).all<any>(),

      // Offline devices
      db.prepare(`
        SELECT d.id, d.device_id, d.device_type, d.manufacturer, d.last_checkin_at,
               c.id as client_id, c.full_name as client_name
        FROM devices d
        LEFT JOIN clients c ON d.client_id = c.id
        WHERE d.status = 'offline'
        ORDER BY d.last_checkin_at ASC NULLS FIRST
        LIMIT 10
      `).all<any>(),

      // Low battery devices
      db.prepare(`
        SELECT d.id, d.device_id, d.device_type, d.manufacturer, d.battery_level, d.last_checkin_at,
               c.id as client_id, c.full_name as client_name
        FROM devices d
        LEFT JOIN clients c ON d.client_id = c.id
        WHERE (d.status = 'low_battery' OR d.battery_level < 25) AND d.battery_level IS NOT NULL
          AND d.status != 'decommissioned'
        ORDER BY d.battery_level ASC
        LIMIT 10
      `).all<any>(),

      // High-risk clients with issues
      db.prepare(`
        SELECT c.id, c.full_name, c.parish, c.risk_level, c.phone_primary,
               COUNT(DISTINCT CASE WHEN a.status IN ('new','acknowledged','in_progress') THEN a.id END) as open_alerts,
               COUNT(DISTINCT CASE WHEN d.status = 'offline' THEN d.id END) as offline_devices
        FROM clients c
        LEFT JOIN alerts a ON a.client_id = c.id
        LEFT JOIN devices d ON d.client_id = c.id
        WHERE c.status = 'active' AND c.risk_level = 'high'
        GROUP BY c.id
        ORDER BY open_alerts DESC, offline_devices DESC
        LIMIT 8
      `).all<any>()
    ])

    return c.json({
      alerts: alertStats,
      devices: deviceStats,
      clients: clientStats,
      recent_alerts: recentAlerts.results || [],
      offline_devices: offlineDevices.results || [],
      low_battery_devices: lowBatteryDevices.results || [],
      high_risk_clients: highRiskClients.results || []
    })
  } catch (err) {
    console.error('Dashboard error:', err)
    return c.json({ error: 'Failed to load dashboard' }, 500)
  }
})

// GET /api/dashboard/activity - recent audit activity
dashboard.get('/activity', async (c) => {
  try {
    const rows = await c.env.DB.prepare(`
      SELECT al.id, al.action, al.entity_type, al.entity_id, al.created_at,
             u.name as user_name, u.role as user_role
      FROM audit_logs al
      LEFT JOIN users u ON al.user_id = u.id
      ORDER BY al.created_at DESC LIMIT 20
    `).all<any>()

    return c.json({ data: rows.results || [] })
  } catch (err) {
    return c.json({ error: 'Failed to load activity' }, 500)
  }
})

export default dashboard
