-- Care Connect Operations Dashboard - Initial Schema
-- Migration: 0001_initial_schema.sql

-- ============================================================
-- USERS & ROLES
-- ============================================================
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'ops' CHECK (role IN ('admin', 'ops', 'readonly')),
  is_active INTEGER NOT NULL DEFAULT 1,
  last_login_at DATETIME,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================
-- CLIENTS (Service Users)
-- ============================================================
CREATE TABLE IF NOT EXISTS clients (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  -- Personal Info
  full_name TEXT NOT NULL,
  dob TEXT,
  -- Contact Info
  phone_primary TEXT,
  phone_secondary TEXT,
  email TEXT,
  -- Address
  address_line1 TEXT,
  address_line2 TEXT,
  town TEXT,
  parish TEXT,
  postcode TEXT,
  -- Emergency Contact
  emergency_contact_name TEXT,
  emergency_contact_phone TEXT,
  emergency_contact_relationship TEXT,
  -- Service Info
  service_package TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'on_hold', 'cancelled')),
  risk_level TEXT DEFAULT 'medium' CHECK (risk_level IN ('low', 'medium', 'high')),
  -- Notes
  clinical_notes TEXT,
  ops_notes TEXT,
  -- Consent
  consent_data_sharing INTEGER DEFAULT 0,
  consent_monitoring INTEGER DEFAULT 0,
  -- Meta
  created_by INTEGER REFERENCES users(id),
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_clients_status ON clients(status);
CREATE INDEX IF NOT EXISTS idx_clients_parish ON clients(parish);
CREATE INDEX IF NOT EXISTS idx_clients_full_name ON clients(full_name);

-- ============================================================
-- DEVICES
-- ============================================================
CREATE TABLE IF NOT EXISTS devices (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  -- Identification
  device_id TEXT UNIQUE NOT NULL,
  serial_number TEXT,
  -- Classification
  device_type TEXT NOT NULL CHECK (device_type IN ('pendant', 'watch', 'hub', 'sensor_door', 'sensor_motion', 'sensor_bed', 'sensor_fall', 'base_unit', 'other')),
  manufacturer TEXT,
  model TEXT,
  firmware_version TEXT,
  -- Assignment
  client_id INTEGER REFERENCES clients(id) ON DELETE SET NULL,
  -- Status
  status TEXT NOT NULL DEFAULT 'unassigned' CHECK (status IN ('online', 'offline', 'low_battery', 'error', 'unassigned', 'decommissioned')),
  last_checkin_at DATETIME,
  battery_level INTEGER CHECK (battery_level BETWEEN 0 AND 100),
  signal_strength INTEGER,
  connectivity_state TEXT,
  -- Lifecycle
  activation_date TEXT,
  -- Integration
  manufacturer_api_id TEXT,
  integration_source TEXT,
  raw_telemetry TEXT, -- JSON blob for vendor-specific extras
  -- Notes
  notes TEXT,
  tags TEXT,
  -- Meta
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_devices_client_id ON devices(client_id);
CREATE INDEX IF NOT EXISTS idx_devices_status ON devices(status);
CREATE INDEX IF NOT EXISTS idx_devices_device_type ON devices(device_type);
CREATE INDEX IF NOT EXISTS idx_devices_device_id ON devices(device_id);

-- ============================================================
-- DEVICE ASSIGNMENT HISTORY
-- ============================================================
CREATE TABLE IF NOT EXISTS device_assignments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  device_id INTEGER NOT NULL REFERENCES devices(id),
  client_id INTEGER REFERENCES clients(id),
  assigned_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  unassigned_at DATETIME,
  assigned_by INTEGER REFERENCES users(id),
  notes TEXT
);

CREATE INDEX IF NOT EXISTS idx_device_assignments_device_id ON device_assignments(device_id);
CREATE INDEX IF NOT EXISTS idx_device_assignments_client_id ON device_assignments(client_id);

-- ============================================================
-- DEVICE TELEMETRY (Time-series snapshots)
-- ============================================================
CREATE TABLE IF NOT EXISTS device_telemetry (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  device_id INTEGER NOT NULL REFERENCES devices(id),
  recorded_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  battery_level INTEGER,
  signal_strength INTEGER,
  status TEXT,
  connectivity_state TEXT,
  raw_data TEXT -- JSON for vendor-specific fields
);

CREATE INDEX IF NOT EXISTS idx_telemetry_device_id ON device_telemetry(device_id);
CREATE INDEX IF NOT EXISTS idx_telemetry_recorded_at ON device_telemetry(recorded_at);

-- ============================================================
-- ALERTS / EVENTS
-- ============================================================
CREATE TABLE IF NOT EXISTS alerts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  -- Source
  device_id INTEGER REFERENCES devices(id),
  client_id INTEGER REFERENCES clients(id),
  -- Classification
  alert_type TEXT NOT NULL CHECK (alert_type IN ('sos', 'fall_detected', 'low_battery', 'device_offline', 'sensor_door', 'sensor_motion', 'sensor_bed', 'tamper', 'check_in_missed', 'other')),
  severity TEXT NOT NULL DEFAULT 'medium' CHECK (severity IN ('critical', 'high', 'medium', 'low', 'info')),
  -- Content
  title TEXT NOT NULL,
  description TEXT,
  -- Status workflow
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'acknowledged', 'in_progress', 'resolved', 'false_alarm')),
  assigned_to INTEGER REFERENCES users(id),
  -- Resolution
  resolved_at DATETIME,
  resolved_by INTEGER REFERENCES users(id),
  resolution_notes TEXT,
  -- Source tracking
  external_event_id TEXT,
  integration_source TEXT,
  raw_payload TEXT, -- Original webhook/API payload
  -- Timing
  triggered_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  acknowledged_at DATETIME,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_alerts_status ON alerts(status);
CREATE INDEX IF NOT EXISTS idx_alerts_client_id ON alerts(client_id);
CREATE INDEX IF NOT EXISTS idx_alerts_device_id ON alerts(device_id);
CREATE INDEX IF NOT EXISTS idx_alerts_severity ON alerts(severity);
CREATE INDEX IF NOT EXISTS idx_alerts_triggered_at ON alerts(triggered_at);
CREATE INDEX IF NOT EXISTS idx_alerts_alert_type ON alerts(alert_type);

-- ============================================================
-- ALERT NOTES / ACTIVITY LOG
-- ============================================================
CREATE TABLE IF NOT EXISTS alert_notes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  alert_id INTEGER NOT NULL REFERENCES alerts(id),
  user_id INTEGER REFERENCES users(id),
  note TEXT NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_alert_notes_alert_id ON alert_notes(alert_id);

-- ============================================================
-- AUDIT LOG
-- ============================================================
CREATE TABLE IF NOT EXISTS audit_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER REFERENCES users(id),
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id INTEGER,
  old_values TEXT, -- JSON
  new_values TEXT, -- JSON
  ip_address TEXT,
  user_agent TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_user_id ON audit_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_entity ON audit_logs(entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON audit_logs(created_at);

-- ============================================================
-- SESSIONS
-- ============================================================
CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  expires_at DATETIME NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON sessions(expires_at);
