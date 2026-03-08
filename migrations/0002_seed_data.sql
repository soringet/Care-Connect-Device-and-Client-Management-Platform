-- Seed data for development/demo
-- Migration: 0002_seed_data.sql

-- Default admin user (password: Admin123!)
-- In production, change this immediately
INSERT OR IGNORE INTO users (email, name, password_hash, role) VALUES 
  ('admin@careconnect.com', 'System Admin', '$2b$10$rQZ9uAVMnFRFpMBLqZ9gNOxQvmCDv1CThDOqXbH3mHl3nH5AyHvRu', 'admin'),
  ('ops@careconnect.com', 'Operations User', '$2b$10$rQZ9uAVMnFRFpMBLqZ9gNOxQvmCDv1CThDOqXbH3mHl3nH5AyHvRu', 'ops'),
  ('nurse@careconnect.com', 'Clinical Nurse', '$2b$10$rQZ9uAVMnFRFpMBLqZ9gNOxQvmCDv1CThDOqXbH3mHl3nH5AyHvRu', 'ops'),
  ('viewer@careconnect.com', 'Read Only User', '$2b$10$rQZ9uAVMnFRFpMBLqZ9gNOxQvmCDv1CThDOqXbH3mHl3nH5AyHvRu', 'readonly');

-- Sample clients
INSERT OR IGNORE INTO clients (full_name, dob, phone_primary, address_line1, town, parish, postcode, emergency_contact_name, emergency_contact_phone, emergency_contact_relationship, service_package, status, risk_level, clinical_notes) VALUES 
  ('Margaret Thompson', '1938-04-12', '07700 900001', '14 Rose Cottage Lane', 'St Helier', 'St Helier', 'JE2 3AB', 'David Thompson', '07700 900101', 'Son', 'Premium Response', 'active', 'high', 'History of falls. Diabetes Type 2. Mild cognitive decline noted.'),
  ('Albert Davies', '1942-11-03', '07700 900002', '7 Harbour View', 'St Aubin', 'St Brelade', 'JE3 8CD', 'Susan Davies', '07700 900102', 'Daughter', 'Standard Response', 'active', 'medium', 'Reduced mobility post hip replacement. Generally well.'),
  ('Dorothy Pearce', '1935-07-22', '07700 900003', '22 Orchard Close', 'St Martin', 'St Martin', 'JE3 6EF', 'James Pearce', '07700 900103', 'Husband', 'Premium Response', 'active', 'high', 'Heart condition. On blood thinners. Alert to any falls.'),
  ('George Wilson', '1948-01-30', '07700 900004', '5 The Elms', 'St Clement', 'St Clement', 'JE2 6GH', 'Carol Wilson', '07700 900104', 'Wife', 'Standard Response', 'active', 'low', 'Independent, good health. Uses pendant as precaution.'),
  ('Edith Carter', '1940-09-15', '07700 900005', '18 Meadow Way', 'Grouville', 'Grouville', 'JE3 9IJ', 'Mark Carter', '07700 900105', 'Son', 'Premium Response', 'on_hold', 'medium', 'Currently in respite care. Service on hold.'),
  ('Harold Bennett', '1933-05-08', '07700 900006', '3 Victoria Street', 'St Helier', 'St Helier', 'JE2 4KL', 'Anne Bennett', '07700 900106', 'Daughter', 'Standard Response', 'active', 'high', 'Frequent falls history. Lives alone. Priority client.'),
  ('Vera Morrison', '1945-12-20', '07700 900007', '9 Green Lane', 'St Lawrence', 'St Lawrence', 'JE3 1MN', 'Peter Morrison', '07700 900107', 'Son', 'Standard Response', 'active', 'low', 'Good mobility. Uses watch device. Tech-savvy.'),
  ('Stanley Hughes', '1937-03-18', '07700 900008', '31 La Route des Genets', 'St Ouen', 'St Ouen', 'JE3 2OP', 'Linda Hughes', '07700 900108', 'Daughter', 'Premium Response', 'active', 'medium', 'COPD. Oxygen at home. Sensor monitoring bedroom.');

-- Sample devices
INSERT OR IGNORE INTO devices (device_id, serial_number, device_type, manufacturer, model, client_id, status, last_checkin_at, battery_level, signal_strength, activation_date, notes) VALUES 
  ('DEV-001', 'TN-SN-10021', 'pendant', 'Tunstall', 'Lifeline Vi', 1, 'online', datetime('now', '-5 minutes'), 87, 4, '2024-01-15', 'Primary pendant for Margaret'),
  ('DEV-002', 'TN-SN-10022', 'hub', 'Tunstall', 'Lifeline Hub', 1, 'online', datetime('now', '-3 minutes'), NULL, 5, '2024-01-15', 'Base unit at Margaret home'),
  ('DEV-003', 'TK-WA-20301', 'watch', 'Tynetec', 'Geo-Watch Pro', 2, 'online', datetime('now', '-12 minutes'), 72, 3, '2024-02-10', 'Smart watch for Albert'),
  ('DEV-004', 'TN-SN-10045', 'pendant', 'Tunstall', 'Lifeline Vi', 3, 'online', datetime('now', '-8 minutes'), 34, 4, '2023-11-20', 'LOW BATTERY - Dorothy pendant'),
  ('DEV-005', 'TN-SN-10046', 'hub', 'Tunstall', 'Lifeline Hub', 3, 'online', datetime('now', '-6 minutes'), NULL, 5, '2023-11-20', 'Dorothy base unit'),
  ('DEV-006', 'SD-SM-30112', 'sensor_motion', 'Sensio', 'PIR Motion+', 3, 'online', datetime('now', '-45 minutes'), 91, 3, '2024-03-01', 'Hallway motion sensor'),
  ('DEV-007', 'TK-PE-40021', 'pendant', 'Tynetec', 'Pendant Plus', 4, 'offline', datetime('now', '-3 hours'), 55, NULL, '2024-01-05', 'OFFLINE - George pendant'),
  ('DEV-008', 'SD-BD-30205', 'sensor_bed', 'Sensio', 'Bed Sensor Pro', 6, 'online', datetime('now', '-2 minutes'), 78, 4, '2024-02-28', 'Harold bed occupancy sensor'),
  ('DEV-009', 'TK-WA-20345', 'watch', 'Tynetec', 'Geo-Watch Pro', 7, 'online', datetime('now', '-20 minutes'), 91, 5, '2024-03-15', 'Vera smart watch'),
  ('DEV-010', 'SD-DR-30309', 'sensor_door', 'Sensio', 'Door Sensor', 8, 'online', datetime('now', '-15 minutes'), 65, 3, '2024-04-01', 'Stanley front door sensor'),
  ('DEV-011', 'TN-SN-10099', 'pendant', 'Tunstall', 'Lifeline Vi', 6, 'online', datetime('now', '-4 minutes'), 23, 4, '2023-09-10', 'Harold pendant - critical battery'),
  ('DEV-012', 'TN-HB-50011', 'hub', 'Tunstall', 'Lifeline Hub', NULL, 'unassigned', NULL, NULL, NULL, NULL, 'Spare hub - not yet assigned');

-- Device assignment history
INSERT OR IGNORE INTO device_assignments (device_id, client_id, assigned_at, assigned_by) VALUES 
  (1, 1, '2024-01-15', 1),
  (2, 1, '2024-01-15', 1),
  (3, 2, '2024-02-10', 1),
  (4, 3, '2023-11-20', 1),
  (5, 3, '2023-11-20', 1),
  (6, 3, '2024-03-01', 1),
  (7, 4, '2024-01-05', 1),
  (8, 6, '2024-02-28', 1),
  (9, 7, '2024-03-15', 1),
  (10, 8, '2024-04-01', 1),
  (11, 6, '2023-09-10', 1);

-- Sample alerts (mix of statuses)
INSERT OR IGNORE INTO alerts (device_id, client_id, alert_type, severity, title, description, status, triggered_at, acknowledged_at) VALUES 
  (1, 1, 'sos', 'critical', 'SOS Button Pressed', 'Margaret Thompson has pressed her emergency button', 'new', datetime('now', '-8 minutes'), NULL),
  (4, 3, 'low_battery', 'high', 'Low Battery Warning', 'Dorothy Pearce pendant battery at 34% - replacement required soon', 'acknowledged', datetime('now', '-2 hours'), datetime('now', '-1 hour')),
  (7, 4, 'device_offline', 'high', 'Device Offline', 'George Wilson pendant has not checked in for 3 hours', 'in_progress', datetime('now', '-3 hours'), datetime('now', '-2 hours')),
  (11, 6, 'low_battery', 'critical', 'Critical Battery Level', 'Harold Bennett pendant battery at 23% - urgent replacement needed', 'new', datetime('now', '-30 minutes'), NULL),
  (8, 6, 'sensor_bed', 'medium', 'Extended Bed Absence', 'Harold Bennett has not returned to bed after 6 hours', 'new', datetime('now', '-45 minutes'), NULL),
  (3, 2, 'check_in_missed', 'medium', 'Missed Check-In', 'Albert Davies watch missed scheduled check-in', 'resolved', datetime('now', '-5 hours'), datetime('now', '-4 hours')),
  (6, 3, 'sensor_motion', 'low', 'No Motion Detected', 'No motion detected in hallway for 4 hours (daytime)', 'acknowledged', datetime('now', '-90 minutes'), datetime('now', '-60 minutes')),
  (NULL, NULL, 'device_offline', 'medium', 'Hub Connectivity Issue', 'Intermittent connectivity reported on network', 'resolved', datetime('now', '-1 day'), datetime('now', '-23 hours')),
  (1, 1, 'sos', 'critical', 'SOS Button Pressed', 'Previous SOS event - resolved by on-call nurse', 'resolved', datetime('now', '-2 days'), datetime('now', '-2 days', '+5 minutes')),
  (11, 6, 'fall_detected', 'critical', 'Fall Detection Alert', 'Harold Bennett - fall detected by pendant accelerometer', 'resolved', datetime('now', '-3 days'), datetime('now', '-3 days', '+3 minutes'));

-- Update resolved alerts
UPDATE alerts SET resolved_at = datetime('now', '-4 hours'), resolved_by = 2, resolution_notes = 'Contacted client - false alarm, accidentally pressed button', status = 'resolved' WHERE id = 6;
UPDATE alerts SET resolved_at = datetime('now', '-22 hours'), resolved_by = 1, resolution_notes = 'Network issue resolved - all devices back online' WHERE id = 8;
UPDATE alerts SET resolved_at = datetime('now', '-2 days', '+20 minutes'), resolved_by = 3, resolution_notes = 'Nurse attended. Client safe. No injury. Family notified.', status = 'resolved' WHERE id = 9;
UPDATE alerts SET resolved_at = datetime('now', '-3 days', '+25 minutes'), resolved_by = 3, resolution_notes = 'Attended. Client fell getting up. Minor bruising. GP notified. Family informed.', status = 'resolved' WHERE id = 10;

-- Alert notes
INSERT OR IGNORE INTO alert_notes (alert_id, user_id, note) VALUES 
  (2, 2, 'Called client - aware of low battery. Scheduled replacement for next visit on Wednesday.'),
  (3, 3, 'Contacted client by phone - device found in drawer. Client reminded to wear pendant.'),
  (7, 2, 'Monitored for 30 min - pattern consistent, investigating motion sensor sensitivity.'),
  (9, 3, 'Attended within 12 minutes. Client was reaching for item on shelf. Advised on fall prevention.'),
  (10, 3, 'Attended. Client on floor in bedroom. Called ambulance as precaution. No fractures confirmed by hospital. Support plan updated.');

-- Audit log entries
INSERT OR IGNORE INTO audit_logs (user_id, action, entity_type, entity_id, new_values) VALUES 
  (1, 'CREATE', 'client', 1, '{"full_name":"Margaret Thompson","status":"active"}'),
  (1, 'CREATE', 'device', 1, '{"device_id":"DEV-001","device_type":"pendant"}'),
  (2, 'UPDATE', 'alert', 2, '{"status":"acknowledged"}'),
  (3, 'UPDATE', 'alert', 9, '{"status":"resolved","resolution_notes":"Nurse attended..."}'),
  (1, 'LOGIN', 'user', 1, '{"email":"admin@careconnect.com"}');
