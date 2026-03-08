// Care Connect Operations Dashboard - Frontend App
// public/static/app.js

// ============================================================
// STATE
// ============================================================
const state = {
  currentPage: 'dashboard',
  user: null,
  alertFilter: 'open',
  searchTimers: {},
  autoRefreshInterval: null
}

// ============================================================
// UTILS
// ============================================================
function $(id) { return document.getElementById(id) }

function toast(msg, type = 'success') {
  const t = $('toast')
  const inner = $('toast-inner')
  const icon = $('toast-icon')
  const msgEl = $('toast-msg')
  const colors = { success: 'bg-green-600', error: 'bg-red-600', info: 'bg-blue-600', warning: 'bg-amber-600' }
  const icons = { success: 'fa-check-circle', error: 'fa-exclamation-circle', info: 'fa-info-circle', warning: 'fa-exclamation-triangle' }
  inner.className = `px-4 py-3 rounded-xl shadow-xl text-sm font-medium text-white flex items-center gap-2 ${colors[type] || colors.success}`
  icon.className = `fas ${icons[type] || icons.success}`
  msgEl.textContent = msg
  t.classList.remove('hidden')
  setTimeout(() => t.classList.add('hidden'), 3500)
}

function openModal(id) { $(id).classList.remove('hidden') }
function closeModal(id) { $(id).classList.add('hidden') }

function formatDateTime(dt) {
  if (!dt) return '—'
  const d = new Date(dt)
  if (isNaN(d.getTime())) return dt
  const now = new Date()
  const diff = now - d
  if (diff < 60000) return 'Just now'
  if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`
  if (diff < 604800000) return `${Math.floor(diff / 86400000)}d ago`
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: '2-digit' })
}

function formatDate(dt) {
  if (!dt) return '—'
  const d = new Date(dt)
  if (isNaN(d.getTime())) return dt
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
}

function severityBadge(sev) {
  const labels = { critical: 'Critical', high: 'High', medium: 'Medium', low: 'Low', info: 'Info' }
  return `<span class="badge-${sev} text-xs px-2 py-0.5 rounded-full font-medium">${labels[sev] || sev}</span>`
}

function statusBadge(status) {
  const config = {
    active: 'bg-green-100 text-green-700',
    on_hold: 'bg-amber-100 text-amber-700',
    cancelled: 'bg-gray-100 text-gray-600',
    new: 'bg-red-100 text-red-700',
    acknowledged: 'bg-amber-100 text-amber-700',
    in_progress: 'bg-blue-100 text-blue-700',
    resolved: 'bg-green-100 text-green-700',
    false_alarm: 'bg-gray-100 text-gray-600',
    online: 'bg-green-100 text-green-700',
    offline: 'bg-red-100 text-red-700',
    low_battery: 'bg-orange-100 text-orange-700',
    error: 'bg-purple-100 text-purple-700',
    unassigned: 'bg-gray-100 text-gray-600'
  }
  const label = status.replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase())
  return `<span class="text-xs px-2 py-0.5 rounded-full font-medium ${config[status] || 'bg-gray-100 text-gray-600'}">${label}</span>`
}

function deviceTypeIcon(type) {
  const icons = {
    pendant: 'fa-circle-dot', watch: 'fa-clock', hub: 'fa-router',
    base_unit: 'fa-router', sensor_door: 'fa-door-open',
    sensor_motion: 'fa-walking', sensor_bed: 'fa-bed',
    sensor_fall: 'fa-person-falling', other: 'fa-microchip'
  }
  return `<i class="fas ${icons[type] || 'fa-microchip'} text-gray-500"></i>`
}

function alertTypeIcon(type) {
  const icons = {
    sos: '🆘', fall_detected: '⬇️', low_battery: '🔋',
    device_offline: '📵', sensor_door: '🚪', sensor_motion: '🚶',
    sensor_bed: '🛏️', tamper: '⚠️', check_in_missed: '⏰', other: '📢'
  }
  return icons[type] || '📢'
}

function riskBadge(risk) {
  const config = { high: 'bg-red-100 text-red-700', medium: 'bg-amber-100 text-amber-700', low: 'bg-green-100 text-green-700' }
  return `<span class="text-xs px-2 py-0.5 rounded-full font-medium ${config[risk] || ''}">${risk?.toUpperCase()}</span>`
}

function batteryIcon(level) {
  if (level === null || level === undefined) return '<span class="text-gray-400 text-xs">N/A</span>'
  const color = level < 15 ? 'text-red-500' : level < 25 ? 'text-orange-500' : 'text-green-600'
  const icon = level < 15 ? 'fa-battery-empty' : level < 40 ? 'fa-battery-quarter' : level < 70 ? 'fa-battery-half' : 'fa-battery-full'
  return `<span class="${color} text-xs"><i class="fas ${icon} mr-1"></i>${level}%</span>`
}

async function api(method, path, body) {
  try {
    const opts = {
      method,
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include'
    }
    if (body) opts.body = JSON.stringify(body)
    const res = await fetch(`/api${path}`, opts)
    if (res.status === 401) { window.location.href = '/login'; return null }
    return { ok: res.ok, status: res.status, data: await res.json() }
  } catch (e) {
    console.error('API error:', e)
    return { ok: false, data: { error: 'Network error' } }
  }
}

function debounceSearch(type) {
  clearTimeout(state.searchTimers[type])
  state.searchTimers[type] = setTimeout(() => {
    if (type === 'clients') loadClients()
    if (type === 'devices') loadDevices()
    if (type === 'alerts') loadAlerts()
  }, 350)
}

// ============================================================
// NAVIGATION
// ============================================================
function navigate(page) {
  state.currentPage = page
  // Update active nav
  document.querySelectorAll('.nav-item').forEach(el => {
    el.classList.toggle('active', el.dataset.page === page)
  })
  // Show/hide pages
  document.querySelectorAll('.page').forEach(el => {
    el.classList.toggle('active', el.id === `page-${page}`)
  })
  // Update page title
  const titles = { dashboard: 'Dashboard', alerts: 'Alerts', clients: 'Clients', devices: 'Devices', users: 'Users' }
  $('page-title').textContent = titles[page] || page
  $('page-subtitle').classList.add('hidden')

  // Load content
  if (page === 'dashboard') loadDashboard()
  if (page === 'alerts') loadAlerts()
  if (page === 'clients') loadClients()
  if (page === 'devices') loadDevices()
  if (page === 'users') loadUsers()
}

function refreshCurrentPage() {
  navigate(state.currentPage)
}

// ============================================================
// DASHBOARD
// ============================================================
async function loadDashboard() {
  const res = await api('GET', '/dashboard')
  if (!res?.ok) { $('dashboard-content').innerHTML = '<p class="text-red-500 text-center p-8">Failed to load dashboard</p>'; return }
  const d = res.data

  $('last-update').classList.remove('hidden')
  $('update-time').textContent = new Date().toLocaleTimeString('en-GB')

  // Update nav alert badge
  const openAlerts = d.alerts?.open_alerts || 0
  const navCount = $('nav-alert-count')
  if (openAlerts > 0) {
    navCount.textContent = openAlerts > 99 ? '99+' : openAlerts
    navCount.classList.remove('hidden')
    $('sidebar-alert-badge').classList.remove('hidden')
    $('sidebar-alert-count').textContent = openAlerts
  } else {
    navCount.classList.add('hidden')
    $('sidebar-alert-badge').classList.add('hidden')
  }

  const html = `
    <!-- KPI Cards -->
    <div class="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
      ${kpiCard('Active Alerts', d.alerts?.open_alerts || 0, 'fa-bell', d.alerts?.critical_open > 0 ? 'red' : d.alerts?.open_alerts > 0 ? 'orange' : 'green', d.alerts?.critical_open > 0 ? `${d.alerts.critical_open} critical` : 'All resolved', () => navigate('alerts'))}
      ${kpiCard('Devices Offline', d.devices?.offline || 0, 'fa-wifi', d.devices?.offline > 0 ? 'red' : 'green', `of ${d.devices?.total_devices || 0} total`, () => '')}
      ${kpiCard('Low Battery', d.devices?.low_battery || 0, 'fa-battery-quarter', d.devices?.low_battery > 0 ? 'orange' : 'green', 'devices need attention', () => '')}
      ${kpiCard('Active Clients', d.clients?.active || 0, 'fa-users', 'blue', `${d.clients?.high_risk || 0} high risk`, () => navigate('clients'))}
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
      <!-- Active Alerts Feed -->
      <div class="card lg:col-span-2 p-5">
        <div class="flex items-center justify-between mb-4">
          <h3 class="font-semibold text-gray-800 flex items-center gap-2">
            <i class="fas fa-bell text-red-500"></i> Active Alerts
            ${d.alerts?.open_alerts > 0 ? `<span class="bg-red-500 text-white text-xs px-2 py-0.5 rounded-full">${d.alerts.open_alerts}</span>` : ''}
          </h3>
          <button onclick="navigate('alerts')" class="text-blue-600 text-xs hover:underline">View all →</button>
        </div>
        ${d.recent_alerts?.length ? `
          <div class="space-y-2">
            ${d.recent_alerts.map(a => `
              <div class="alert-row-${a.severity} border border-gray-100 rounded-lg p-3 cursor-pointer hover:bg-gray-50 transition-colors"
                onclick="openAlertDetail(${a.id})">
                <div class="flex items-start justify-between">
                  <div class="flex-1 min-w-0">
                    <div class="flex items-center gap-2 flex-wrap">
                      <span class="text-sm">${alertTypeIcon(a.alert_type)}</span>
                      <span class="font-medium text-gray-800 text-sm">${escHtml(a.title)}</span>
                      ${severityBadge(a.severity)}
                      ${statusBadge(a.status)}
                    </div>
                    <div class="text-xs text-gray-500 mt-0.5">
                      ${a.client_name ? `<span class="font-medium">${escHtml(a.client_name)}</span> ·` : ''} 
                      ${a.device_type ? escHtml(a.device_type.replace('_', ' ')) + ' ·' : ''}
                      ${formatDateTime(a.triggered_at)}
                    </div>
                  </div>
                </div>
              </div>`).join('')}
          </div>
        ` : `<div class="text-center py-8 text-gray-400"><i class="fas fa-check-circle text-3xl text-green-400 mb-2 block"></i><p class="text-sm">No active alerts</p></div>`}
      </div>

      <!-- System Health -->
      <div class="space-y-4">
        <div class="card p-5">
          <h3 class="font-semibold text-gray-800 mb-3 flex items-center gap-2">
            <i class="fas fa-heartbeat text-blue-500"></i> System Health
          </h3>
          <div class="space-y-3">
            ${healthBar('Online Devices', d.devices?.online || 0, d.devices?.total_devices || 1, 'green')}
            ${healthBar('Active Clients', d.clients?.active || 0, d.clients?.total || 1, 'blue')}
            ${deviceStatusRow('Online', d.devices?.online || 0, 'text-green-600')}
            ${deviceStatusRow('Offline', d.devices?.offline || 0, 'text-red-600')}
            ${deviceStatusRow('Low Battery', d.devices?.low_battery || 0, 'text-orange-600')}
            ${deviceStatusRow('Unassigned', d.devices?.unassigned || 0, 'text-gray-500')}
          </div>
        </div>

        <!-- High Risk Clients -->
        ${d.high_risk_clients?.length ? `
        <div class="card p-5">
          <h3 class="font-semibold text-gray-800 mb-3 flex items-center gap-2">
            <i class="fas fa-exclamation-triangle text-red-500"></i> High Risk Clients
          </h3>
          <div class="space-y-2">
            ${d.high_risk_clients.slice(0, 5).map(c => `
              <div class="flex items-center justify-between py-1 cursor-pointer hover:bg-gray-50 rounded px-1"
                onclick="openClientDetail(${c.id})">
                <div>
                  <div class="text-sm font-medium text-gray-800">${escHtml(c.full_name)}</div>
                  <div class="text-xs text-gray-500">${escHtml(c.parish || '')}</div>
                </div>
                <div class="flex gap-1">
                  ${c.open_alerts > 0 ? `<span class="bg-red-100 text-red-700 text-xs px-1.5 py-0.5 rounded">${c.open_alerts} alert${c.open_alerts !== 1 ? 's' : ''}</span>` : ''}
                  ${c.offline_devices > 0 ? `<span class="bg-gray-100 text-gray-600 text-xs px-1.5 py-0.5 rounded">${c.offline_devices} offline</span>` : ''}
                </div>
              </div>`).join('')}
          </div>
        </div>` : ''}
      </div>
    </div>

    <!-- Low Battery & Offline devices -->
    ${d.low_battery_devices?.length || d.offline_devices?.length ? `
    <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
      ${d.offline_devices?.length ? `
      <div class="card p-5">
        <h3 class="font-semibold text-gray-800 mb-3 flex items-center gap-2">
          <i class="fas fa-wifi text-red-500"></i> Offline Devices
          <span class="bg-red-100 text-red-700 text-xs px-2 py-0.5 rounded-full">${d.offline_devices.length}</span>
        </h3>
        <div class="space-y-2">
          ${d.offline_devices.map(dev => `
            <div class="flex items-center justify-between py-1.5 border-b border-gray-50 last:border-0 cursor-pointer hover:bg-gray-50 rounded px-1"
              onclick="openDeviceDetail(${dev.id})">
              <div class="flex items-center gap-2">
                <span class="pulse-dot offline"></span>
                <div>
                  <div class="text-sm font-medium text-gray-800">${escHtml(dev.device_id)}</div>
                  <div class="text-xs text-gray-500">${escHtml(dev.device_type?.replace('_', ' ') || '')} · ${escHtml(dev.client_name || 'Unassigned')}</div>
                </div>
              </div>
              <div class="text-xs text-gray-400">${formatDateTime(dev.last_checkin_at)}</div>
            </div>`).join('')}
        </div>
      </div>` : '<div></div>'}

      ${d.low_battery_devices?.length ? `
      <div class="card p-5">
        <h3 class="font-semibold text-gray-800 mb-3 flex items-center gap-2">
          <i class="fas fa-battery-quarter text-orange-500"></i> Low Battery Devices
          <span class="bg-orange-100 text-orange-700 text-xs px-2 py-0.5 rounded-full">${d.low_battery_devices.length}</span>
        </h3>
        <div class="space-y-2">
          ${d.low_battery_devices.map(dev => `
            <div class="flex items-center justify-between py-1.5 border-b border-gray-50 last:border-0 cursor-pointer hover:bg-gray-50 rounded px-1"
              onclick="openDeviceDetail(${dev.id})">
              <div class="flex items-center gap-2">
                <span class="text-orange-500 text-sm"><i class="fas fa-battery-quarter"></i></span>
                <div>
                  <div class="text-sm font-medium text-gray-800">${escHtml(dev.device_id)}</div>
                  <div class="text-xs text-gray-500">${escHtml(dev.device_type?.replace('_', ' ') || '')} · ${escHtml(dev.client_name || 'Unassigned')}</div>
                </div>
              </div>
              <div class="text-xs font-medium ${dev.battery_level < 15 ? 'text-red-600' : 'text-orange-600'}">${dev.battery_level}%</div>
            </div>`).join('')}
        </div>
      </div>` : ''}
    </div>` : ''}
  `
  $('dashboard-content').innerHTML = html
}

function kpiCard(label, value, icon, color, sub, onClick) {
  const colors = {
    red: 'bg-red-500', orange: 'bg-orange-500', green: 'bg-green-500',
    blue: 'bg-blue-600', gray: 'bg-gray-400'
  }
  return `<div class="card p-5 cursor-pointer hover:shadow-md transition-shadow" onclick="(${onClick})()">
    <div class="flex items-center justify-between mb-3">
      <div class="w-10 h-10 ${colors[color] || colors.blue} rounded-xl flex items-center justify-center">
        <i class="fas ${icon} text-white text-lg"></i>
      </div>
    </div>
    <div class="text-3xl font-bold text-gray-800 mb-0.5">${value}</div>
    <div class="text-sm font-medium text-gray-600">${label}</div>
    <div class="text-xs text-gray-400 mt-0.5">${sub}</div>
  </div>`
}

function healthBar(label, val, total, color) {
  const pct = total > 0 ? Math.round((val / total) * 100) : 0
  const colors = { green: 'bg-green-500', blue: 'bg-blue-500', orange: 'bg-orange-500' }
  return `<div>
    <div class="flex justify-between text-xs text-gray-600 mb-1">
      <span>${label}</span><span>${val}/${total} (${pct}%)</span>
    </div>
    <div class="h-2 bg-gray-100 rounded-full overflow-hidden">
      <div class="h-full ${colors[color] || colors.blue} rounded-full transition-all" style="width:${pct}%"></div>
    </div>
  </div>`
}

function deviceStatusRow(label, count, colorClass) {
  return `<div class="flex items-center justify-between text-sm">
    <span class="text-gray-600">${label}</span>
    <span class="font-semibold ${colorClass}">${count}</span>
  </div>`
}

// ============================================================
// ALERTS
// ============================================================
let currentAlertFilter = 'open'

async function filterAlerts(filter) {
  currentAlertFilter = filter
  document.querySelectorAll('.alert-filter-btn').forEach(btn => {
    const isActive = btn.dataset.filter === filter
    btn.className = `alert-filter-btn px-3 py-1.5 text-sm rounded-lg border font-medium transition-colors ${
      isActive ? 'bg-blue-800 text-white border-blue-800' : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
    }`
  })
  await loadAlerts()
}

async function loadAlerts() {
  const params = new URLSearchParams()
  if (currentAlertFilter) params.set('status', currentAlertFilter)
  const severity = $('alert-severity-filter')?.value
  const type = $('alert-type-filter')?.value
  if (severity) params.set('severity', severity)
  if (type) params.set('alert_type', type)
  params.set('limit', '50')

  const res = await api('GET', `/alerts?${params}`)
  if (!res?.ok) { $('alerts-content').innerHTML = '<p class="text-red-500 p-8 text-center">Failed to load alerts</p>'; return }

  const { data, pagination } = res.data
  if (!data.length) {
    $('alerts-content').innerHTML = `<div class="card p-12 text-center text-gray-400">
      <i class="fas fa-check-circle text-4xl text-green-400 mb-3 block"></i>
      <p class="font-medium">No alerts found</p>
      <p class="text-sm mt-1">Try adjusting your filters</p>
    </div>`
    return
  }

  const html = `
    <div class="card overflow-hidden">
      <div class="px-4 py-3 bg-gray-50 border-b border-gray-100 flex items-center justify-between">
        <span class="text-sm text-gray-500">${pagination.total} alert${pagination.total !== 1 ? 's' : ''}</span>
      </div>
      <div class="divide-y divide-gray-50">
        ${data.map(a => `
          <div class="alert-row-${a.severity} hover:bg-gray-50 cursor-pointer transition-colors"
            onclick="openAlertDetail(${a.id})">
            <div class="p-4">
              <div class="flex items-start gap-3">
                <div class="text-xl mt-0.5 flex-shrink-0">${alertTypeIcon(a.alert_type)}</div>
                <div class="flex-1 min-w-0">
                  <div class="flex items-center gap-2 flex-wrap mb-1">
                    <span class="font-semibold text-gray-800 text-sm">${escHtml(a.title)}</span>
                    ${severityBadge(a.severity)}
                    ${statusBadge(a.status)}
                  </div>
                  <div class="flex items-center gap-3 text-xs text-gray-500 flex-wrap">
                    ${a.client_name ? `<span><i class="fas fa-user mr-1"></i>${escHtml(a.client_name)}${a.client_risk === 'high' ? ' <span class="text-red-500">⚠</span>' : ''}</span>` : ''}
                    ${a.device_type ? `<span><i class="fas fa-microchip mr-1"></i>${escHtml(a.device_type.replace('_',' '))}</span>` : ''}
                    <span><i class="far fa-clock mr-1"></i>${formatDateTime(a.triggered_at)}</span>
                    ${a.assigned_to_name ? `<span><i class="fas fa-user-check mr-1"></i>${escHtml(a.assigned_to_name)}</span>` : ''}
                  </div>
                </div>
                <div class="flex-shrink-0 flex gap-2">
                  ${a.status === 'new' ? `<button onclick="event.stopPropagation(); quickUpdateAlert(${a.id}, 'acknowledged')" class="text-xs bg-amber-100 text-amber-700 hover:bg-amber-200 px-2 py-1 rounded-lg transition-colors">Acknowledge</button>` : ''}
                  ${['new','acknowledged','in_progress'].includes(a.status) ? `<button onclick="event.stopPropagation(); openAlertDetail(${a.id})" class="text-xs bg-blue-100 text-blue-700 hover:bg-blue-200 px-2 py-1 rounded-lg transition-colors">Open →</button>` : ''}
                </div>
              </div>
            </div>
          </div>`).join('')}
      </div>
    </div>`
  $('alerts-content').innerHTML = html
}

async function quickUpdateAlert(id, status) {
  const res = await api('PATCH', `/alerts/${id}/status`, { status })
  if (res?.ok) {
    toast(`Alert ${status}`, 'success')
    loadAlerts()
    if (state.currentPage === 'dashboard') loadDashboard()
  } else {
    toast(res?.data?.error || 'Failed to update alert', 'error')
  }
}

async function openAlertDetail(id) {
  $('alert-detail-content').innerHTML = '<div class="p-8 text-center text-gray-400"><i class="fas fa-spinner fa-spin text-3xl"></i></div>'
  openModal('alert-detail-modal')
  const res = await api('GET', `/alerts/${id}`)
  if (!res?.ok) { $('alert-detail-content').innerHTML = '<div class="p-8 text-center text-red-500">Failed to load alert</div>'; return }
  const { alert: a, notes, client_history } = res.data

  const canWrite = state.user?.role !== 'readonly'

  $('alert-detail-content').innerHTML = `
    <div class="p-6">
      <div class="flex items-start justify-between mb-5">
        <div>
          <div class="flex items-center gap-2 mb-1 flex-wrap">
            <span class="text-xl">${alertTypeIcon(a.alert_type)}</span>
            <h3 class="text-lg font-semibold text-gray-800">${escHtml(a.title)}</h3>
            ${severityBadge(a.severity)}
          </div>
          <div class="text-sm text-gray-500">Alert #${a.id} · ${formatDateTime(a.triggered_at)}</div>
        </div>
        <div class="flex items-center gap-2">
          ${statusBadge(a.status)}
          <button onclick="closeModal('alert-detail-modal')" class="text-gray-400 hover:text-gray-600 ml-2"><i class="fas fa-times text-xl"></i></button>
        </div>
      </div>

      <div class="grid grid-cols-2 gap-4 mb-5">
        <!-- Client context -->
        <div class="bg-blue-50 rounded-xl p-4">
          <div class="text-xs font-semibold text-blue-700 uppercase tracking-wide mb-2">Client</div>
          ${a.client_name ? `
            <div class="font-semibold text-gray-800">${escHtml(a.client_name)}</div>
            ${a.address_line1 ? `<div class="text-xs text-gray-500 mt-0.5">${escHtml(a.address_line1)}, ${escHtml(a.parish || '')}</div>` : ''}
            ${a.client_phone ? `<div class="text-xs text-blue-700 mt-1"><i class="fas fa-phone mr-1"></i>${escHtml(a.client_phone)}</div>` : ''}
            <div class="mt-1">${riskBadge(a.client_risk)}</div>
            ${a.client_clinical_notes ? `<div class="text-xs text-gray-600 mt-2 bg-white rounded p-2">${escHtml(a.client_clinical_notes.substring(0, 100))}${a.client_clinical_notes.length > 100 ? '...' : ''}</div>` : ''}
          ` : '<div class="text-gray-400 text-sm">No client linked</div>'}
        </div>

        <!-- Device context -->
        <div class="bg-gray-50 rounded-xl p-4">
          <div class="text-xs font-semibold text-gray-600 uppercase tracking-wide mb-2">Device</div>
          ${a.device_ref ? `
            <div class="font-semibold text-gray-800">${escHtml(a.device_ref)}</div>
            <div class="text-xs text-gray-500">${escHtml(a.device_type?.replace('_',' ') || '')} · ${escHtml(a.manufacturer || '')}</div>
            ${a.device_status ? `<div class="mt-1">${statusBadge(a.device_status)}</div>` : ''}
            ${a.battery_level !== null ? `<div class="text-xs mt-1">${batteryIcon(a.battery_level)}</div>` : ''}
            ${a.last_checkin_at ? `<div class="text-xs text-gray-400 mt-1">Last seen: ${formatDateTime(a.last_checkin_at)}</div>` : ''}
          ` : '<div class="text-gray-400 text-sm">No device linked</div>'}
        </div>
      </div>

      ${a.description ? `<div class="bg-amber-50 border border-amber-100 rounded-xl p-3 mb-4 text-sm text-gray-700">${escHtml(a.description)}</div>` : ''}

      <!-- Status actions -->
      ${canWrite && ['new','acknowledged','in_progress'].includes(a.status) ? `
      <div class="bg-gray-50 rounded-xl p-4 mb-4">
        <div class="text-xs font-semibold text-gray-600 uppercase tracking-wide mb-3">Update Status</div>
        <div class="flex gap-2 flex-wrap mb-3">
          ${a.status === 'new' ? `<button onclick="updateAlertStatus(${a.id}, 'acknowledged')" class="text-sm bg-amber-100 text-amber-700 hover:bg-amber-200 px-3 py-1.5 rounded-lg">Acknowledge</button>` : ''}
          ${a.status !== 'in_progress' ? `<button onclick="updateAlertStatus(${a.id}, 'in_progress')" class="text-sm bg-blue-100 text-blue-700 hover:bg-blue-200 px-3 py-1.5 rounded-lg">In Progress</button>` : ''}
          <button onclick="updateAlertStatus(${a.id}, 'resolved')" class="text-sm bg-green-100 text-green-700 hover:bg-green-200 px-3 py-1.5 rounded-lg">Mark Resolved</button>
          <button onclick="updateAlertStatus(${a.id}, 'false_alarm')" class="text-sm bg-gray-100 text-gray-600 hover:bg-gray-200 px-3 py-1.5 rounded-lg">False Alarm</button>
        </div>
        <textarea id="alert-status-note" rows="2" placeholder="Add resolution note (optional)..."
          class="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 outline-none"></textarea>
      </div>` : ''}

      <!-- Activity feed -->
      <div class="mb-4">
        <div class="text-xs font-semibold text-gray-600 uppercase tracking-wide mb-3">Activity</div>
        <div class="space-y-2 max-h-48 overflow-y-auto">
          ${notes.length ? notes.map(n => `
            <div class="flex gap-3 text-sm">
              <div class="w-7 h-7 bg-blue-100 rounded-full flex items-center justify-center flex-shrink-0 text-xs font-bold text-blue-700">${(n.user_name || 'S')[0].toUpperCase()}</div>
              <div class="flex-1">
                <div class="flex items-center gap-2">
                  <span class="font-medium text-gray-700 text-xs">${escHtml(n.user_name || 'System')}</span>
                  <span class="text-gray-400 text-xs">${formatDateTime(n.created_at)}</span>
                </div>
                <p class="text-gray-600 text-sm mt-0.5">${escHtml(n.note)}</p>
              </div>
            </div>`).join('') : '<p class="text-gray-400 text-sm">No activity yet</p>'}
        </div>
      </div>

      <!-- Add note -->
      ${canWrite ? `
      <div>
        <textarea id="alert-new-note" rows="2" placeholder="Add a note..."
          class="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 outline-none mb-2"></textarea>
        <div class="flex justify-end gap-2">
          <button onclick="closeModal('alert-detail-modal')" class="text-sm text-gray-500 hover:text-gray-700 px-3 py-1.5">Close</button>
          <button onclick="addAlertNote(${a.id})" class="text-sm bg-blue-800 text-white hover:bg-blue-900 px-4 py-1.5 rounded-lg">Add Note</button>
        </div>
      </div>` : `<button onclick="closeModal('alert-detail-modal')" class="text-sm text-gray-500 hover:text-gray-700">Close</button>`}

      <!-- Client history -->
      ${client_history.length ? `
      <div class="mt-4 pt-4 border-t border-gray-100">
        <div class="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Recent Client History</div>
        <div class="space-y-1">
          ${client_history.map(h => `<div class="text-xs text-gray-500 flex items-center gap-2">
            <span>${alertTypeIcon(h.alert_type)}</span>
            <span>${escHtml(h.title)}</span>
            ${severityBadge(h.severity)}
            ${statusBadge(h.status)}
            <span class="text-gray-400">${formatDateTime(h.triggered_at)}</span>
          </div>`).join('')}
        </div>
      </div>` : ''}
    </div>`
}

async function updateAlertStatus(id, status) {
  const note = $('alert-status-note')?.value || ''
  const res = await api('PATCH', `/alerts/${id}/status`, { status, notes: note || undefined })
  if (res?.ok) {
    toast(`Alert updated: ${status.replace('_', ' ')}`, 'success')
    closeModal('alert-detail-modal')
    loadAlerts()
    if (state.currentPage === 'dashboard') loadDashboard()
  } else {
    toast(res?.data?.error || 'Failed to update', 'error')
  }
}

async function addAlertNote(id) {
  const note = $('alert-new-note')?.value?.trim()
  if (!note) { toast('Please enter a note', 'warning'); return }
  const res = await api('POST', `/alerts/${id}/notes`, { note })
  if (res?.ok) {
    toast('Note added', 'success')
    openAlertDetail(id) // Reload detail
  } else {
    toast(res?.data?.error || 'Failed to add note', 'error')
  }
}

// ============================================================
// CLIENTS
// ============================================================
async function loadClients() {
  const params = new URLSearchParams()
  const search = $('client-search')?.value
  const status = $('client-status-filter')?.value
  const risk = $('client-risk-filter')?.value
  if (search) params.set('search', search)
  if (status) params.set('status', status)
  if (risk) params.set('risk_level', risk)

  const res = await api('GET', `/clients?${params}`)
  if (!res?.ok) { $('clients-content').innerHTML = '<p class="text-red-500 p-8 text-center">Failed to load clients</p>'; return }

  const { data, pagination } = res.data
  if (!data.length) {
    $('clients-content').innerHTML = `<div class="card p-12 text-center text-gray-400">
      <i class="fas fa-users text-4xl mb-3 block"></i><p>No clients found</p>
    </div>`
    return
  }

  const html = `
    <div class="card overflow-hidden">
      <div class="px-4 py-3 bg-gray-50 border-b border-gray-100 text-sm text-gray-500">
        ${pagination.total} client${pagination.total !== 1 ? 's' : ''}
      </div>
      <div class="overflow-x-auto">
        <table class="w-full text-sm">
          <thead>
            <tr class="text-xs text-gray-500 uppercase tracking-wide">
              <th class="text-left px-4 py-3 font-semibold">Client</th>
              <th class="text-left px-4 py-3 font-semibold">Contact</th>
              <th class="text-left px-4 py-3 font-semibold">Location</th>
              <th class="text-left px-4 py-3 font-semibold">Package</th>
              <th class="text-left px-4 py-3 font-semibold">Status</th>
              <th class="text-left px-4 py-3 font-semibold">Devices</th>
              <th class="text-left px-4 py-3 font-semibold">Alerts</th>
              <th class="px-4 py-3"></th>
            </tr>
          </thead>
          <tbody class="divide-y divide-gray-50">
            ${data.map(c => `
              <tr class="hover:bg-gray-50 cursor-pointer transition-colors" onclick="openClientDetail(${c.id})">
                <td class="px-4 py-3">
                  <div class="flex items-center gap-2">
                    <div class="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center text-sm font-bold text-blue-700 flex-shrink-0">
                      ${c.full_name[0].toUpperCase()}
                    </div>
                    <div>
                      <div class="font-medium text-gray-800">${escHtml(c.full_name)}</div>
                      ${c.dob ? `<div class="text-xs text-gray-400">DOB: ${escHtml(c.dob)}</div>` : ''}
                    </div>
                  </div>
                </td>
                <td class="px-4 py-3 text-gray-600">${escHtml(c.phone_primary || '—')}</td>
                <td class="px-4 py-3">
                  <div class="text-gray-700">${escHtml(c.town || '')} ${c.parish ? `· ${escHtml(c.parish)}` : ''}</div>
                  <div class="text-xs text-gray-400">${escHtml(c.postcode || '')}</div>
                </td>
                <td class="px-4 py-3 text-gray-600 text-xs">${escHtml(c.service_package || '—')}</td>
                <td class="px-4 py-3">
                  <div class="flex items-center gap-1 flex-wrap">
                    ${statusBadge(c.status)}
                    ${riskBadge(c.risk_level)}
                  </div>
                </td>
                <td class="px-4 py-3">
                  <span class="text-gray-600">${c.device_count || 0}</span>
                </td>
                <td class="px-4 py-3">
                  ${c.active_alerts > 0
                    ? `<span class="bg-red-100 text-red-700 text-xs px-2 py-0.5 rounded-full font-medium">${c.active_alerts}</span>`
                    : '<span class="text-gray-400 text-xs">—</span>'}
                </td>
                <td class="px-4 py-3">
                  <button onclick="event.stopPropagation(); openClientDetail(${c.id})" class="text-blue-600 hover:text-blue-800 text-xs">View →</button>
                </td>
              </tr>`).join('')}
          </tbody>
        </table>
      </div>
    </div>`
  $('clients-content').innerHTML = html
}

async function openClientDetail(id) {
  $('client-detail-content').innerHTML = '<div class="p-8 text-center text-gray-400"><i class="fas fa-spinner fa-spin text-3xl"></i></div>'
  openModal('client-detail-modal')
  const res = await api('GET', `/clients/${id}`)
  if (!res?.ok) { $('client-detail-content').innerHTML = '<div class="p-8 text-center text-red-500">Failed to load client</div>'; return }
  const { client: c, devices, recent_alerts } = res.data

  $('client-detail-content').innerHTML = `
    <div class="p-6">
      <div class="flex items-start justify-between mb-5">
        <div class="flex items-center gap-3">
          <div class="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center text-xl font-bold text-blue-700">
            ${c.full_name[0].toUpperCase()}
          </div>
          <div>
            <h3 class="text-xl font-bold text-gray-800">${escHtml(c.full_name)}</h3>
            <div class="flex gap-2 mt-1 flex-wrap">
              ${statusBadge(c.status)}
              ${riskBadge(c.risk_level)}
              ${c.service_package ? `<span class="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full">${escHtml(c.service_package)}</span>` : ''}
            </div>
          </div>
        </div>
        <button onclick="closeModal('client-detail-modal')" class="text-gray-400 hover:text-gray-600"><i class="fas fa-times text-xl"></i></button>
      </div>

      <div class="grid grid-cols-2 gap-4 mb-5">
        <div>
          <div class="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Contact</div>
          ${c.phone_primary ? `<div class="text-sm text-gray-700"><i class="fas fa-phone text-gray-400 w-4 mr-1"></i>${escHtml(c.phone_primary)}</div>` : ''}
          ${c.phone_secondary ? `<div class="text-sm text-gray-700"><i class="fas fa-phone text-gray-400 w-4 mr-1"></i>${escHtml(c.phone_secondary)}</div>` : ''}
          ${c.email ? `<div class="text-sm text-gray-700"><i class="fas fa-envelope text-gray-400 w-4 mr-1"></i>${escHtml(c.email)}</div>` : ''}
          <div class="text-sm text-gray-700 mt-1"><i class="fas fa-map-marker-alt text-gray-400 w-4 mr-1"></i>${[c.address_line1, c.town, c.parish, c.postcode].filter(Boolean).map(s => escHtml(s)).join(', ')}</div>
          ${c.dob ? `<div class="text-sm text-gray-700 mt-1"><i class="fas fa-birthday-cake text-gray-400 w-4 mr-1"></i>DOB: ${escHtml(c.dob)}</div>` : ''}
        </div>
        <div>
          <div class="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Emergency Contact</div>
          ${c.emergency_contact_name ? `
            <div class="text-sm text-gray-700 font-medium">${escHtml(c.emergency_contact_name)}</div>
            <div class="text-xs text-gray-500">${escHtml(c.emergency_contact_relationship || '')}</div>
            ${c.emergency_contact_phone ? `<div class="text-sm text-blue-700 mt-1"><i class="fas fa-phone mr-1"></i>${escHtml(c.emergency_contact_phone)}</div>` : ''}
          ` : '<div class="text-gray-400 text-sm">Not provided</div>'}
        </div>
      </div>

      ${c.clinical_notes ? `
      <div class="bg-blue-50 rounded-xl p-3 mb-4">
        <div class="text-xs font-semibold text-blue-700 uppercase tracking-wide mb-1">Clinical Notes</div>
        <p class="text-sm text-gray-700">${escHtml(c.clinical_notes)}</p>
      </div>` : ''}

      <!-- Devices -->
      <div class="mb-4">
        <div class="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Devices (${devices.length})</div>
        ${devices.length ? `
        <div class="space-y-2">
          ${devices.map(d => `
            <div class="border border-gray-100 rounded-xl p-3 flex items-center justify-between cursor-pointer hover:bg-gray-50"
              onclick="closeModal('client-detail-modal'); openDeviceDetail(${d.id})">
              <div class="flex items-center gap-3">
                <div class="text-gray-500">${deviceTypeIcon(d.device_type)}</div>
                <div>
                  <div class="text-sm font-medium text-gray-800">${escHtml(d.device_id)}</div>
                  <div class="text-xs text-gray-500">${escHtml(d.manufacturer || '')} ${escHtml(d.model || '')} · ${escHtml(d.device_type?.replace('_', ' ') || '')}</div>
                </div>
              </div>
              <div class="flex items-center gap-2">
                ${d.battery_level !== null ? batteryIcon(d.battery_level) : ''}
                ${statusBadge(d.status)}
              </div>
            </div>`).join('')}
        </div>` : '<p class="text-gray-400 text-sm">No devices linked</p>'}
      </div>

      <!-- Recent alerts -->
      ${recent_alerts.length ? `
      <div>
        <div class="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Recent Alerts</div>
        <div class="space-y-1">
          ${recent_alerts.map(a => `
            <div class="flex items-center gap-2 text-xs py-1 cursor-pointer hover:bg-gray-50 rounded px-1"
              onclick="closeModal('client-detail-modal'); openAlertDetail(${a.id})">
              <span>${alertTypeIcon(a.alert_type)}</span>
              <span class="text-gray-700 flex-1">${escHtml(a.title)}</span>
              ${severityBadge(a.severity)}
              ${statusBadge(a.status)}
              <span class="text-gray-400">${formatDateTime(a.triggered_at)}</span>
            </div>`).join('')}
        </div>
      </div>` : ''}

      <div class="flex justify-end mt-5 pt-4 border-t border-gray-100">
        <button onclick="closeModal('client-detail-modal')" class="text-sm text-gray-500 hover:text-gray-700 px-3 py-1.5">Close</button>
      </div>
    </div>`
}

// ============================================================
// DEVICES
// ============================================================
async function loadDevices() {
  const params = new URLSearchParams()
  const search = $('device-search')?.value
  const status = $('device-status-filter')?.value
  const type = $('device-type-filter')?.value
  if (search) params.set('search', search)
  if (status) params.set('status', status)
  if (type) params.set('device_type', type)

  const res = await api('GET', `/devices?${params}`)
  if (!res?.ok) { $('devices-content').innerHTML = '<p class="text-red-500 p-8 text-center">Failed to load devices</p>'; return }

  const { data, pagination } = res.data
  if (!data.length) {
    $('devices-content').innerHTML = `<div class="card p-12 text-center text-gray-400">
      <i class="fas fa-microchip text-4xl mb-3 block"></i><p>No devices found</p>
    </div>`
    return
  }

  const html = `
    <div class="card overflow-hidden">
      <div class="px-4 py-3 bg-gray-50 border-b border-gray-100 text-sm text-gray-500">
        ${pagination.total} device${pagination.total !== 1 ? 's' : ''}
      </div>
      <div class="overflow-x-auto">
        <table class="w-full text-sm">
          <thead>
            <tr class="text-xs text-gray-500 uppercase tracking-wide">
              <th class="text-left px-4 py-3 font-semibold">Device</th>
              <th class="text-left px-4 py-3 font-semibold">Type</th>
              <th class="text-left px-4 py-3 font-semibold">Status</th>
              <th class="text-left px-4 py-3 font-semibold">Battery</th>
              <th class="text-left px-4 py-3 font-semibold">Last Seen</th>
              <th class="text-left px-4 py-3 font-semibold">Assigned To</th>
              <th class="px-4 py-3"></th>
            </tr>
          </thead>
          <tbody class="divide-y divide-gray-50">
            ${data.map(d => `
              <tr class="hover:bg-gray-50 cursor-pointer transition-colors" onclick="openDeviceDetail(${d.id})">
                <td class="px-4 py-3">
                  <div class="flex items-center gap-2">
                    <span class="pulse-dot ${d.status === 'online' ? 'online' : d.status === 'offline' ? 'offline' : 'unassigned'}"></span>
                    <div>
                      <div class="font-medium text-gray-800">${escHtml(d.device_id)}</div>
                      <div class="text-xs text-gray-400">${escHtml(d.manufacturer || '')} ${escHtml(d.model || '')}</div>
                    </div>
                  </div>
                </td>
                <td class="px-4 py-3">
                  <div class="flex items-center gap-1.5 text-gray-600">
                    ${deviceTypeIcon(d.device_type)}
                    <span class="capitalize text-xs">${(d.device_type || '').replace(/_/g, ' ')}</span>
                  </div>
                </td>
                <td class="px-4 py-3">${statusBadge(d.status)}</td>
                <td class="px-4 py-3">${batteryIcon(d.battery_level)}</td>
                <td class="px-4 py-3 text-xs text-gray-500">${formatDateTime(d.last_checkin_at)}</td>
                <td class="px-4 py-3">
                  ${d.client_name
                    ? `<button onclick="event.stopPropagation(); openClientDetail(${d.client_id})" class="text-blue-600 hover:underline text-xs">${escHtml(d.client_name)}</button>`
                    : '<span class="text-gray-400 text-xs">Unassigned</span>'}
                </td>
                <td class="px-4 py-3">
                  <button onclick="event.stopPropagation(); openDeviceDetail(${d.id})" class="text-blue-600 hover:text-blue-800 text-xs">Details →</button>
                </td>
              </tr>`).join('')}
          </tbody>
        </table>
      </div>
    </div>`
  $('devices-content').innerHTML = html
}

async function openDeviceDetail(id) {
  $('device-detail-content').innerHTML = '<div class="p-8 text-center text-gray-400"><i class="fas fa-spinner fa-spin text-3xl"></i></div>'
  openModal('device-detail-modal')
  const res = await api('GET', `/devices/${id}`)
  if (!res?.ok) { $('device-detail-content').innerHTML = '<div class="p-8 text-center text-red-500">Failed to load device</div>'; return }
  const { device: d, assignment_history, recent_alerts } = res.data
  const canWrite = state.user?.role !== 'readonly'

  $('device-detail-content').innerHTML = `
    <div class="p-6">
      <div class="flex items-start justify-between mb-5">
        <div>
          <div class="flex items-center gap-2 mb-1">
            ${deviceTypeIcon(d.device_type)}
            <h3 class="text-lg font-bold text-gray-800">${escHtml(d.device_id)}</h3>
          </div>
          <div class="text-sm text-gray-500">${escHtml(d.manufacturer || '')} ${escHtml(d.model || '')} · ${escHtml(d.device_type?.replace(/_/g,' ') || '')}</div>
        </div>
        <div class="flex items-center gap-2">
          ${statusBadge(d.status)}
          <button onclick="closeModal('device-detail-modal')" class="text-gray-400 hover:text-gray-600 ml-2"><i class="fas fa-times text-xl"></i></button>
        </div>
      </div>

      <div class="grid grid-cols-2 gap-4 mb-5">
        <div class="bg-gray-50 rounded-xl p-4">
          <div class="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Device Info</div>
          <div class="space-y-1.5 text-sm">
            <div class="flex justify-between"><span class="text-gray-500">Serial</span><span class="text-gray-800 font-medium">${escHtml(d.serial_number || '—')}</span></div>
            <div class="flex justify-between"><span class="text-gray-500">Manufacturer</span><span class="text-gray-800">${escHtml(d.manufacturer || '—')}</span></div>
            <div class="flex justify-between"><span class="text-gray-500">Firmware</span><span class="text-gray-800">${escHtml(d.firmware_version || '—')}</span></div>
            <div class="flex justify-between"><span class="text-gray-500">Activated</span><span class="text-gray-800">${escHtml(d.activation_date || '—')}</span></div>
          </div>
        </div>
        <div class="bg-blue-50 rounded-xl p-4">
          <div class="text-xs font-semibold text-blue-700 uppercase tracking-wide mb-2">Health</div>
          <div class="space-y-2">
            <div class="flex justify-between text-sm">
              <span class="text-gray-600">Battery</span>
              ${batteryIcon(d.battery_level)}
            </div>
            <div class="flex justify-between text-sm">
              <span class="text-gray-600">Signal</span>
              <span class="text-gray-800">${d.signal_strength !== null ? `${d.signal_strength}/5` : '—'}</span>
            </div>
            <div class="flex justify-between text-sm">
              <span class="text-gray-600">Last Check-in</span>
              <span class="text-gray-800 text-xs">${formatDateTime(d.last_checkin_at)}</span>
            </div>
            <div class="flex justify-between text-sm">
              <span class="text-gray-600">Connectivity</span>
              <span class="text-gray-800">${escHtml(d.connectivity_state || '—')}</span>
            </div>
          </div>
        </div>
      </div>

      <!-- Assigned client -->
      <div class="mb-4">
        <div class="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Assigned Client</div>
        ${d.client_name ? `
          <div class="border border-gray-100 rounded-xl p-3 flex items-center justify-between">
            <div>
              <div class="font-medium text-gray-800">${escHtml(d.client_name)}</div>
              <div class="text-xs text-gray-500">${escHtml(d.client_phone || '')}</div>
            </div>
            <div class="flex gap-2">
              <button onclick="closeModal('device-detail-modal'); openClientDetail(${d.client_id})" class="text-xs text-blue-600 hover:underline">View client</button>
              ${canWrite ? `<button onclick="unassignDevice(${d.id})" class="text-xs text-red-500 hover:text-red-700">Unassign</button>` : ''}
            </div>
          </div>
        ` : `
          <div class="border border-dashed border-gray-200 rounded-xl p-3 text-center">
            <p class="text-gray-400 text-sm mb-2">Not assigned to a client</p>
            ${canWrite ? `<button onclick="promptAssignDevice(${d.id})" class="text-xs bg-blue-800 text-white px-3 py-1.5 rounded-lg hover:bg-blue-900">Assign to Client</button>` : ''}
          </div>`}
      </div>

      ${d.notes ? `<div class="bg-gray-50 rounded-xl p-3 mb-4 text-sm text-gray-600">${escHtml(d.notes)}</div>` : ''}

      <!-- Recent alerts -->
      ${recent_alerts.length ? `
      <div class="mb-4">
        <div class="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Recent Alerts</div>
        <div class="space-y-1">
          ${recent_alerts.map(a => `
            <div class="flex items-center gap-2 text-xs py-1 cursor-pointer hover:bg-gray-50 rounded px-1"
              onclick="closeModal('device-detail-modal'); openAlertDetail(${a.id})">
              ${alertTypeIcon(a.alert_type)} <span class="text-gray-700 flex-1">${escHtml(a.title)}</span>
              ${severityBadge(a.severity)} ${statusBadge(a.status)}
              <span class="text-gray-400">${formatDateTime(a.triggered_at)}</span>
            </div>`).join('')}
        </div>
      </div>` : ''}

      <!-- Assignment history -->
      ${assignment_history.length > 1 ? `
      <div>
        <div class="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Assignment History</div>
        <div class="space-y-1 text-xs">
          ${assignment_history.map(h => `
            <div class="flex items-center gap-2 text-gray-500">
              <i class="fas fa-link text-gray-400"></i>
              <span>${escHtml(h.client_name || 'Unassigned')}</span>
              <span>${formatDate(h.assigned_at)}</span>
              ${h.unassigned_at ? `<span>→ ${formatDate(h.unassigned_at)}</span>` : '<span class="text-green-600 font-medium">Current</span>'}
            </div>`).join('')}
        </div>
      </div>` : ''}

      <div class="flex justify-end mt-5 pt-4 border-t border-gray-100">
        <button onclick="closeModal('device-detail-modal')" class="text-sm text-gray-500 hover:text-gray-700 px-3 py-1.5">Close</button>
      </div>
    </div>`
}

async function unassignDevice(id) {
  if (!confirm('Unassign this device from its current client?')) return
  const res = await api('POST', `/devices/${id}/unassign`, {})
  if (res?.ok) {
    toast('Device unassigned', 'success')
    closeModal('device-detail-modal')
    loadDevices()
  } else {
    toast(res?.data?.error || 'Failed to unassign', 'error')
  }
}

async function promptAssignDevice(deviceId) {
  const clientName = prompt('Enter client ID to assign device to:')
  if (!clientName) return
  const clientId = parseInt(clientName)
  if (isNaN(clientId)) { toast('Invalid client ID', 'error'); return }
  const res = await api('POST', `/devices/${deviceId}/assign`, { client_id: clientId })
  if (res?.ok) {
    toast('Device assigned successfully', 'success')
    openDeviceDetail(deviceId)
    loadDevices()
  } else {
    toast(res?.data?.error || 'Failed to assign', 'error')
  }
}

// ============================================================
// USERS
// ============================================================
async function loadUsers() {
  const res = await api('GET', '/users')
  if (!res?.ok) { $('users-content').innerHTML = '<p class="text-red-500 p-8 text-center">Failed to load users</p>'; return }
  const { data } = res.data

  const html = `
    <div class="card overflow-hidden">
      <div class="overflow-x-auto">
        <table class="w-full text-sm">
          <thead>
            <tr class="text-xs text-gray-500 uppercase tracking-wide bg-gray-50">
              <th class="text-left px-4 py-3 font-semibold">Name</th>
              <th class="text-left px-4 py-3 font-semibold">Email</th>
              <th class="text-left px-4 py-3 font-semibold">Role</th>
              <th class="text-left px-4 py-3 font-semibold">Status</th>
              <th class="text-left px-4 py-3 font-semibold">Last Login</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-gray-50">
            ${data.map(u => `
              <tr class="hover:bg-gray-50">
                <td class="px-4 py-3">
                  <div class="flex items-center gap-2">
                    <div class="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center text-xs font-bold text-blue-700">${u.name[0].toUpperCase()}</div>
                    <span class="font-medium text-gray-800">${escHtml(u.name)}</span>
                  </div>
                </td>
                <td class="px-4 py-3 text-gray-600">${escHtml(u.email)}</td>
                <td class="px-4 py-3">
                  <span class="text-xs px-2 py-0.5 rounded-full font-medium ${u.role === 'admin' ? 'bg-purple-100 text-purple-700' : u.role === 'ops' ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-gray-600'}">
                    ${u.role === 'ops' ? 'Operations' : u.role.charAt(0).toUpperCase() + u.role.slice(1)}
                  </span>
                </td>
                <td class="px-4 py-3">
                  <span class="text-xs px-2 py-0.5 rounded-full ${u.is_active ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}">${u.is_active ? 'Active' : 'Inactive'}</span>
                </td>
                <td class="px-4 py-3 text-xs text-gray-500">${formatDateTime(u.last_login_at)}</td>
              </tr>`).join('')}
          </tbody>
        </table>
      </div>
    </div>`
  $('users-content').innerHTML = html
}

// ============================================================
// FORMS
// ============================================================
document.addEventListener('DOMContentLoaded', () => {
  // Client form
  $('client-form')?.addEventListener('submit', async (e) => {
    e.preventDefault()
    const fd = new FormData(e.target)
    const body = Object.fromEntries(fd.entries())
    const res = await api('POST', '/clients', body)
    if (res?.ok) {
      toast('Client created successfully', 'success')
      closeModal('client-modal')
      e.target.reset()
      loadClients()
    } else {
      toast(res?.data?.error || 'Failed to create client', 'error')
    }
  })

  // Device form
  $('device-form')?.addEventListener('submit', async (e) => {
    e.preventDefault()
    const fd = new FormData(e.target)
    const body = Object.fromEntries(fd.entries())
    const res = await api('POST', '/devices', body)
    if (res?.ok) {
      toast('Device added successfully', 'success')
      closeModal('device-modal')
      e.target.reset()
      loadDevices()
    } else {
      toast(res?.data?.error || 'Failed to add device', 'error')
    }
  })

  // User form
  $('user-form')?.addEventListener('submit', async (e) => {
    e.preventDefault()
    const fd = new FormData(e.target)
    const body = Object.fromEntries(fd.entries())
    const res = await api('POST', '/users', body)
    if (res?.ok) {
      toast('User created successfully', 'success')
      closeModal('user-modal')
      e.target.reset()
      loadUsers()
    } else {
      toast(res?.data?.error || 'Failed to create user', 'error')
    }
  })

  // Close modals on overlay click
  document.querySelectorAll('.modal-overlay').forEach(overlay => {
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) closeModal(overlay.id)
    })
  })
})

// ============================================================
// AUTH
// ============================================================
async function logout() {
  await api('POST', '/auth/logout', {})
  window.location.href = '/login'
}

// ============================================================
// INIT
// ============================================================
async function init() {
  const res = await api('GET', '/auth/me')
  if (res?.ok && res.data.user) {
    state.user = res.data.user
    $('user-name').textContent = res.data.user.name
    $('user-role').textContent = res.data.user.role === 'ops' ? 'Operations' : res.data.user.role
    $('user-avatar').textContent = res.data.user.name[0].toUpperCase()

    // Show admin-only elements
    if (res.data.user.role === 'admin') {
      document.querySelectorAll('.admin-only').forEach(el => el.classList.remove('hidden'))
    }

    // Hide write-only elements for readonly users
    if (res.data.user.role === 'readonly') {
      document.querySelectorAll('.write-only').forEach(el => el.classList.add('hidden'))
    }
  }

  // Load initial page
  loadDashboard()

  // Auto-refresh alerts every 60 seconds
  state.autoRefreshInterval = setInterval(() => {
    if (state.currentPage === 'dashboard') loadDashboard()
    if (state.currentPage === 'alerts') loadAlerts()
  }, 60000)
}

// ============================================================
// HELPERS
// ============================================================
function escHtml(str) {
  if (!str) return ''
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;')
}

// Init on load
init()
