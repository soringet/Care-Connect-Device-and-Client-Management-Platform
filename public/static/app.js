// Care Connect Operations Dashboard - Frontend App v2
// public/static/app.js

// ============================================================
// STATE
// ============================================================
const state = {
  currentPage: 'dashboard',
  user: null,
  alertFilter: 'open',
  alertPage: 1,
  clientPage: 1,
  devicePage: 1,
  searchTimers: {},
  autoRefreshInterval: null,
  allUsers: [] // for assign-to dropdown
}

// ============================================================
// UTILS
// ============================================================
function $(id) { return document.getElementById(id) }

function toast(msg, type = 'success') {
  const t = $('toast'), inner = $('toast-inner'), icon = $('toast-icon'), msgEl = $('toast-msg')
  const colors = { success: 'bg-green-600', error: 'bg-red-600', info: 'bg-blue-600', warning: 'bg-amber-600' }
  const icons = { success: 'fa-check-circle', error: 'fa-exclamation-circle', info: 'fa-info-circle', warning: 'fa-exclamation-triangle' }
  inner.className = `px-4 py-3 rounded-xl shadow-xl text-sm font-medium text-white flex items-center gap-2 ${colors[type] || colors.success}`
  icon.className = `fas ${icons[type] || icons.success}`
  msgEl.textContent = msg
  t.classList.remove('hidden')
  setTimeout(() => t.classList.add('hidden'), 3500)
}

function openModal(id) {
  const el = document.getElementById(id)
  if (el) { el.classList.remove('hidden'); el.style.display = 'flex'; }
}
function closeModal(id) {
  const el = document.getElementById(id)
  if (el) { el.classList.add('hidden'); el.style.display = 'none'; }
}
// Make globally accessible from onclick attributes
window.closeModal = closeModal
window.openModal = openModal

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
    active: 'bg-green-100 text-green-700', on_hold: 'bg-amber-100 text-amber-700',
    cancelled: 'bg-gray-100 text-gray-600', new: 'bg-red-100 text-red-700',
    acknowledged: 'bg-amber-100 text-amber-700', in_progress: 'bg-blue-100 text-blue-700',
    resolved: 'bg-green-100 text-green-700', false_alarm: 'bg-gray-100 text-gray-600',
    online: 'bg-green-100 text-green-700', offline: 'bg-red-100 text-red-700',
    low_battery: 'bg-orange-100 text-orange-700', error: 'bg-purple-100 text-purple-700',
    unassigned: 'bg-gray-100 text-gray-600', decommissioned: 'bg-gray-100 text-gray-500'
  }
  const label = status.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())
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
  return `<span class="text-xs px-2 py-0.5 rounded-full font-medium ${config[risk] || ''}">${(risk || '').toUpperCase()}</span>`
}

function batteryIcon(level) {
  if (level === null || level === undefined) return '<span class="text-gray-400 text-xs">N/A</span>'
  const color = level < 15 ? 'text-red-500' : level < 25 ? 'text-orange-500' : 'text-green-600'
  const icon = level < 15 ? 'fa-battery-empty' : level < 40 ? 'fa-battery-quarter' : level < 70 ? 'fa-battery-half' : 'fa-battery-full'
  return `<span class="${color} text-xs"><i class="fas ${icon} mr-1"></i>${level}%</span>`
}

function batteryBar(level) {
  if (level === null || level === undefined) return '<span class="text-gray-400 text-xs">N/A</span>'
  const color = level < 15 ? 'bg-red-500' : level < 25 ? 'bg-orange-500' : 'bg-green-500'
  const textColor = level < 15 ? 'text-red-600' : level < 25 ? 'text-orange-600' : 'text-green-700'
  return `<div class="flex items-center gap-2">
    <div class="h-2 w-16 bg-gray-100 rounded-full overflow-hidden">
      <div class="h-full ${color} rounded-full" style="width:${level}%"></div>
    </div>
    <span class="text-xs font-medium ${textColor}">${level}%</span>
  </div>`
}

async function api(method, path, body) {
  try {
    const opts = { method, headers: { 'Content-Type': 'application/json' }, credentials: 'include' }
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
    if (type === 'clients') { state.clientPage = 1; loadClients() }
    if (type === 'devices') { state.devicePage = 1; loadDevices() }
    if (type === 'alerts') { state.alertPage = 1; loadAlerts() }
  }, 350)
}

function escHtml(str) {
  if (!str) return ''
  return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#039;')
}

function paginationHTML(pagination, onPageFn) {
  if (!pagination || pagination.pages <= 1) return ''
  const { page, pages, total } = pagination
  return `<div class="flex items-center justify-between px-4 py-3 bg-gray-50 border-t border-gray-100">
    <span class="text-xs text-gray-500">${total} total · Page ${page} of ${pages}</span>
    <div class="flex gap-1">
      <button onclick="${onPageFn}(${page - 1})" ${page <= 1 ? 'disabled' : ''}
        class="px-3 py-1 text-xs border border-gray-200 rounded-lg ${page <= 1 ? 'text-gray-300 cursor-not-allowed' : 'text-gray-600 hover:bg-gray-100'}">
        ← Prev
      </button>
      ${Array.from({length: Math.min(5, pages)}, (_, i) => {
        let p; if (pages <= 5) p = i + 1
        else if (page <= 3) p = i + 1
        else if (page >= pages - 2) p = pages - 4 + i
        else p = page - 2 + i
        return `<button onclick="${onPageFn}(${p})"
          class="px-3 py-1 text-xs rounded-lg border ${p === page ? 'bg-blue-800 text-white border-blue-800' : 'border-gray-200 text-gray-600 hover:bg-gray-100'}">${p}</button>`
      }).join('')}
      <button onclick="${onPageFn}(${page + 1})" ${page >= pages ? 'disabled' : ''}
        class="px-3 py-1 text-xs border border-gray-200 rounded-lg ${page >= pages ? 'text-gray-300 cursor-not-allowed' : 'text-gray-600 hover:bg-gray-100'}">
        Next →
      </button>
    </div>
  </div>`
}

// ============================================================
// NAVIGATION
// ============================================================
function navigate(page) {
  state.currentPage = page
  document.querySelectorAll('.nav-item').forEach(el => el.classList.toggle('active', el.dataset.page === page))
  document.querySelectorAll('.page').forEach(el => el.classList.toggle('active', el.id === `page-${page}`))
  const titles = { dashboard: 'Dashboard', alerts: 'Alerts', clients: 'Clients', devices: 'Devices', users: 'Users' }
  $('page-title').textContent = titles[page] || page
  $('page-subtitle').classList.add('hidden')
  if (page === 'dashboard') loadDashboard()
  if (page === 'alerts') { state.alertPage = 1; loadAlerts() }
  if (page === 'clients') { state.clientPage = 1; loadClients() }
  if (page === 'devices') { state.devicePage = 1; loadDevices() }
  if (page === 'users') loadUsers()
}

function refreshCurrentPage() { navigate(state.currentPage) }

// ============================================================
// DASHBOARD
// ============================================================
async function loadDashboard() {
  const res = await api('GET', '/dashboard')
  if (!res?.ok) { $('dashboard-content').innerHTML = '<p class="text-red-500 text-center p-8">Failed to load dashboard</p>'; return }
  const d = res.data
  $('last-update').classList.remove('hidden')
  $('update-time').textContent = new Date().toLocaleTimeString('en-GB')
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
    <div class="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
      ${kpiCard('Active Alerts', d.alerts?.open_alerts || 0, 'fa-bell', d.alerts?.critical_open > 0 ? 'red' : d.alerts?.open_alerts > 0 ? 'orange' : 'green', d.alerts?.critical_open > 0 ? `${d.alerts.critical_open} critical` : 'All resolved', "navigate('alerts')")}
      ${kpiCard('Devices Offline', d.devices?.offline || 0, 'fa-wifi', d.devices?.offline > 0 ? 'red' : 'green', `of ${d.devices?.total_devices || 0} total`, "navigate('devices')")}
      ${kpiCard('Low Battery', d.devices?.low_battery || 0, 'fa-battery-quarter', d.devices?.low_battery > 0 ? 'orange' : 'green', 'devices need attention', "navigate('devices')")}
      ${kpiCard('Active Clients', d.clients?.active || 0, 'fa-users', 'blue', `${d.clients?.high_risk || 0} high risk`, "navigate('clients')")}
    </div>
    <div class="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
      <div class="card lg:col-span-2 p-5">
        <div class="flex items-center justify-between mb-4">
          <h3 class="font-semibold text-gray-800 flex items-center gap-2">
            <i class="fas fa-bell text-red-500"></i> Active Alerts
            ${d.alerts?.open_alerts > 0 ? `<span class="bg-red-500 text-white text-xs px-2 py-0.5 rounded-full">${d.alerts.open_alerts}</span>` : ''}
          </h3>
          <button onclick="navigate('alerts')" class="text-blue-600 text-xs hover:underline">View all →</button>
        </div>
        ${d.recent_alerts?.length ? `<div class="space-y-2">
          ${d.recent_alerts.map(a => `
            <div class="alert-row-${a.severity} border border-gray-100 rounded-lg p-3 cursor-pointer hover:bg-gray-50 transition-colors" onclick="openAlertDetail(${a.id})">
              <div class="flex items-start justify-between">
                <div class="flex-1 min-w-0">
                  <div class="flex items-center gap-2 flex-wrap">
                    <span class="text-sm">${alertTypeIcon(a.alert_type)}</span>
                    <span class="font-medium text-gray-800 text-sm">${escHtml(a.title)}</span>
                    ${severityBadge(a.severity)} ${statusBadge(a.status)}
                  </div>
                  <div class="text-xs text-gray-500 mt-0.5">
                    ${a.client_name ? `<span class="font-medium">${escHtml(a.client_name)}</span> · ` : ''}
                    ${a.device_type ? escHtml(a.device_type.replace('_',' ')) + ' · ' : ''}
                    ${formatDateTime(a.triggered_at)}
                  </div>
                </div>
              </div>
            </div>`).join('')}
        </div>` : `<div class="text-center py-8 text-gray-400"><i class="fas fa-check-circle text-3xl text-green-400 mb-2 block"></i><p class="text-sm">No active alerts</p></div>`}
      </div>
      <div class="space-y-4">
        <div class="card p-5">
          <h3 class="font-semibold text-gray-800 mb-3 flex items-center gap-2"><i class="fas fa-heartbeat text-blue-500"></i> System Health</h3>
          <div class="space-y-3">
            ${healthBar('Online Devices', d.devices?.online || 0, d.devices?.total_devices || 1, 'green')}
            ${healthBar('Active Clients', d.clients?.active || 0, d.clients?.total || 1, 'blue')}
            <div class="pt-2 space-y-1.5">
              ${deviceStatusRow('Online', d.devices?.online || 0, 'text-green-600')}
              ${deviceStatusRow('Offline', d.devices?.offline || 0, 'text-red-600')}
              ${deviceStatusRow('Low Battery', d.devices?.low_battery || 0, 'text-orange-600')}
              ${deviceStatusRow('Unassigned', d.devices?.unassigned || 0, 'text-gray-500')}
            </div>
          </div>
        </div>
        ${d.high_risk_clients?.length ? `
        <div class="card p-5">
          <h3 class="font-semibold text-gray-800 mb-3 flex items-center gap-2"><i class="fas fa-exclamation-triangle text-red-500"></i> High Risk Clients</h3>
          <div class="space-y-2">
            ${d.high_risk_clients.slice(0,5).map(c => `
              <div class="flex items-center justify-between py-1 cursor-pointer hover:bg-gray-50 rounded px-1" onclick="openClientDetail(${c.id})">
                <div><div class="text-sm font-medium text-gray-800">${escHtml(c.full_name)}</div><div class="text-xs text-gray-500">${escHtml(c.parish || '')}</div></div>
                <div class="flex gap-1">
                  ${c.open_alerts > 0 ? `<span class="bg-red-100 text-red-700 text-xs px-1.5 py-0.5 rounded">${c.open_alerts} alert${c.open_alerts !== 1 ? 's' : ''}</span>` : ''}
                  ${c.offline_devices > 0 ? `<span class="bg-gray-100 text-gray-600 text-xs px-1.5 py-0.5 rounded">${c.offline_devices} offline</span>` : ''}
                </div>
              </div>`).join('')}
          </div>
        </div>` : ''}
      </div>
    </div>
    ${d.low_battery_devices?.length || d.offline_devices?.length ? `
    <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
      ${d.offline_devices?.length ? `
      <div class="card p-5">
        <h3 class="font-semibold text-gray-800 mb-3 flex items-center gap-2"><i class="fas fa-wifi text-red-500"></i> Offline Devices <span class="bg-red-100 text-red-700 text-xs px-2 py-0.5 rounded-full">${d.offline_devices.length}</span></h3>
        <div class="space-y-2">
          ${d.offline_devices.map(dev => `
            <div class="flex items-center justify-between py-1.5 border-b border-gray-50 last:border-0 cursor-pointer hover:bg-gray-50 rounded px-1" onclick="openDeviceDetail(${dev.id})">
              <div class="flex items-center gap-2"><span class="pulse-dot offline"></span>
                <div><div class="text-sm font-medium text-gray-800">${escHtml(dev.device_id)}</div>
                <div class="text-xs text-gray-500">${escHtml(dev.device_type?.replace('_',' ') || '')} · ${escHtml(dev.client_name || 'Unassigned')}</div></div>
              </div>
              <div class="text-xs text-gray-400">${formatDateTime(dev.last_checkin_at)}</div>
            </div>`).join('')}
        </div>
      </div>` : '<div></div>'}
      ${d.low_battery_devices?.length ? `
      <div class="card p-5">
        <h3 class="font-semibold text-gray-800 mb-3 flex items-center gap-2"><i class="fas fa-battery-quarter text-orange-500"></i> Low Battery <span class="bg-orange-100 text-orange-700 text-xs px-2 py-0.5 rounded-full">${d.low_battery_devices.length}</span></h3>
        <div class="space-y-2">
          ${d.low_battery_devices.map(dev => `
            <div class="flex items-center justify-between py-1.5 border-b border-gray-50 last:border-0 cursor-pointer hover:bg-gray-50 rounded px-1" onclick="openDeviceDetail(${dev.id})">
              <div class="flex items-center gap-2"><span class="text-orange-500 text-sm"><i class="fas fa-battery-quarter"></i></span>
                <div><div class="text-sm font-medium text-gray-800">${escHtml(dev.device_id)}</div>
                <div class="text-xs text-gray-500">${escHtml(dev.device_type?.replace('_',' ') || '')} · ${escHtml(dev.client_name || 'Unassigned')}</div></div>
              </div>
              <div class="text-xs font-medium ${dev.battery_level < 15 ? 'text-red-600' : 'text-orange-600'}">${dev.battery_level}%</div>
            </div>`).join('')}
        </div>
      </div>` : ''}
    </div>` : ''}`
  $('dashboard-content').innerHTML = html
}

function kpiCard(label, value, icon, color, sub, onClickStr) {
  const colors = { red: 'bg-red-500', orange: 'bg-orange-500', green: 'bg-green-500', blue: 'bg-blue-600' }
  return `<div class="card p-5 cursor-pointer hover:shadow-md transition-shadow" onclick="${onClickStr}">
    <div class="w-10 h-10 ${colors[color] || colors.blue} rounded-xl flex items-center justify-center mb-3">
      <i class="fas ${icon} text-white text-lg"></i>
    </div>
    <div class="text-3xl font-bold text-gray-800 mb-0.5">${value}</div>
    <div class="text-sm font-medium text-gray-600">${label}</div>
    <div class="text-xs text-gray-400 mt-0.5">${sub}</div>
  </div>`
}
function healthBar(label, val, total, color) {
  const pct = total > 0 ? Math.round((val / total) * 100) : 0
  const colors = { green: 'bg-green-500', blue: 'bg-blue-500' }
  return `<div><div class="flex justify-between text-xs text-gray-600 mb-1"><span>${label}</span><span>${val}/${total} (${pct}%)</span></div>
    <div class="h-2 bg-gray-100 rounded-full overflow-hidden"><div class="h-full ${colors[color] || colors.blue} rounded-full" style="width:${pct}%"></div></div></div>`
}
function deviceStatusRow(label, count, colorClass) {
  return `<div class="flex items-center justify-between text-sm"><span class="text-gray-600">${label}</span><span class="font-semibold ${colorClass}">${count}</span></div>`
}

// ============================================================
// ALERTS
// ============================================================
async function filterAlerts(filter) {
  state.alertFilter = filter
  state.alertPage = 1
  document.querySelectorAll('.alert-filter-btn').forEach(btn => {
    const isActive = btn.dataset.filter === filter
    btn.className = `alert-filter-btn px-3 py-1.5 text-sm rounded-lg border font-medium transition-colors ${isActive ? 'bg-blue-800 text-white border-blue-800' : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'}`
  })
  await loadAlerts()
}

function goToAlertPage(p) { state.alertPage = p; loadAlerts() }

async function loadAlerts() {
  const params = new URLSearchParams()
  if (state.alertFilter) params.set('status', state.alertFilter)
  const severity = $('alert-severity-filter')?.value
  const type = $('alert-type-filter')?.value
  const dateFrom = $('alert-date-from')?.value
  const dateTo = $('alert-date-to')?.value
  const search = $('alert-search')?.value
  if (severity) params.set('severity', severity)
  if (type) params.set('alert_type', type)
  if (dateFrom) params.set('date_from', dateFrom)
  if (dateTo) params.set('date_to', dateTo + ' 23:59:59')
  if (search) params.set('search', search)
  params.set('page', state.alertPage)
  params.set('limit', '20')

  const res = await api('GET', `/alerts?${params}`)
  if (!res?.ok) { $('alerts-content').innerHTML = '<p class="text-red-500 p-8 text-center">Failed to load alerts</p>'; return }
  const { data, pagination } = res.data

  if (!data.length) {
    $('alerts-content').innerHTML = `<div class="card p-12 text-center text-gray-400">
      <i class="fas fa-check-circle text-4xl text-green-400 mb-3 block"></i>
      <p class="font-medium">No alerts found</p><p class="text-sm mt-1">Try adjusting your filters</p>
    </div>`
    return
  }

  const html = `<div class="card overflow-hidden">
    <div class="px-4 py-3 bg-gray-50 border-b border-gray-100 flex items-center justify-between">
      <span class="text-sm text-gray-500">${pagination.total} alert${pagination.total !== 1 ? 's' : ''}</span>
    </div>
    <div class="divide-y divide-gray-50">
      ${data.map(a => `
        <div class="alert-row-${a.severity} hover:bg-gray-50 cursor-pointer transition-colors" onclick="openAlertDetail(${a.id})">
          <div class="p-4">
            <div class="flex items-start gap-3">
              <div class="text-xl mt-0.5 flex-shrink-0">${alertTypeIcon(a.alert_type)}</div>
              <div class="flex-1 min-w-0">
                <div class="flex items-center gap-2 flex-wrap mb-1">
                  <span class="font-semibold text-gray-800 text-sm">${escHtml(a.title)}</span>
                  ${severityBadge(a.severity)} ${statusBadge(a.status)}
                </div>
                <div class="flex items-center gap-3 text-xs text-gray-500 flex-wrap">
                  ${a.client_name ? `<span><i class="fas fa-user mr-1"></i>${escHtml(a.client_name)}${a.client_risk === 'high' ? ' <span class="text-red-500">⚠</span>' : ''}</span>` : ''}
                  ${a.device_type ? `<span><i class="fas fa-microchip mr-1"></i>${escHtml(a.device_type.replace('_',' '))}</span>` : ''}
                  <span><i class="far fa-clock mr-1"></i>${formatDateTime(a.triggered_at)}</span>
                  ${a.assigned_to_name ? `<span><i class="fas fa-user-check mr-1"></i>${escHtml(a.assigned_to_name)}</span>` : ''}
                </div>
              </div>
              <div class="flex-shrink-0 flex gap-2">
                ${a.status === 'new' ? `<button onclick="event.stopPropagation(); quickUpdateAlert(${a.id},'acknowledged')" class="text-xs bg-amber-100 text-amber-700 hover:bg-amber-200 px-2 py-1 rounded-lg transition-colors">Acknowledge</button>` : ''}
                ${['new','acknowledged','in_progress'].includes(a.status) ? `<button onclick="event.stopPropagation(); openAlertDetail(${a.id})" class="text-xs bg-blue-100 text-blue-700 hover:bg-blue-200 px-2 py-1 rounded-lg transition-colors">Open →</button>` : ''}
              </div>
            </div>
          </div>
        </div>`).join('')}
    </div>
    ${paginationHTML(pagination, 'goToAlertPage')}
  </div>`
  $('alerts-content').innerHTML = html
}

async function quickUpdateAlert(id, status) {
  const res = await api('PATCH', `/alerts/${id}/status`, { status })
  if (res?.ok) { toast(`Alert ${status}`, 'success'); loadAlerts(); if (state.currentPage === 'dashboard') loadDashboard() }
  else toast(res?.data?.error || 'Failed', 'error')
}

async function openAlertDetail(id) {
  $('alert-detail-content').innerHTML = '<div class="p-8 text-center text-gray-400"><i class="fas fa-spinner fa-spin text-3xl"></i></div>'
  openModal('alert-detail-modal')
  const res = await api('GET', `/alerts/${id}`)
  if (!res?.ok) { $('alert-detail-content').innerHTML = '<div class="p-8 text-center text-red-500">Failed to load</div>'; return }
  const { alert: a, notes, client_history } = res.data
  const canWrite = state.user?.role !== 'readonly'
  const usersOptions = state.allUsers.map(u => `<option value="${u.id}" ${a.assigned_to === u.id ? 'selected' : ''}>${escHtml(u.name)} (${u.role})</option>`).join('')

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
          
        </div>
      </div>

      <div class="grid grid-cols-2 gap-4 mb-5">
        <div class="bg-blue-50 rounded-xl p-4">
          <div class="text-xs font-semibold text-blue-700 uppercase tracking-wide mb-2">Client</div>
          ${a.client_name ? `
            <div class="font-semibold text-gray-800">${escHtml(a.client_name)}</div>
            ${a.address_line1 ? `<div class="text-xs text-gray-500 mt-0.5">${escHtml(a.address_line1)}, ${escHtml(a.parish || '')}</div>` : ''}
            ${a.client_phone ? `<div class="text-xs text-blue-700 mt-1"><i class="fas fa-phone mr-1"></i><a href="tel:${escHtml(a.client_phone)}">${escHtml(a.client_phone)}</a></div>` : ''}
            <div class="mt-1">${riskBadge(a.client_risk)}</div>
            ${a.client_clinical_notes ? `<div class="text-xs text-gray-600 mt-2 bg-white rounded p-2">${escHtml(a.client_clinical_notes.substring(0,120))}${a.client_clinical_notes.length > 120 ? '...' : ''}</div>` : ''}
            <button onclick="closeModal('alert-detail-modal');openClientDetail(${a.client_id})" class="text-xs text-blue-600 hover:underline mt-2 block">View full profile →</button>
          ` : '<div class="text-gray-400 text-sm">No client linked</div>'}
        </div>
        <div class="bg-gray-50 rounded-xl p-4">
          <div class="text-xs font-semibold text-gray-600 uppercase tracking-wide mb-2">Device</div>
          ${a.device_ref ? `
            <div class="font-semibold text-gray-800">${escHtml(a.device_ref)}</div>
            <div class="text-xs text-gray-500">${escHtml(a.device_type?.replace('_',' ') || '')} · ${escHtml(a.manufacturer || '')}</div>
            ${a.device_status ? `<div class="mt-1">${statusBadge(a.device_status)}</div>` : ''}
            ${a.battery_level !== null && a.battery_level !== undefined ? `<div class="text-xs mt-1">${batteryIcon(a.battery_level)}</div>` : ''}
            ${a.last_checkin_at ? `<div class="text-xs text-gray-400 mt-1">Last seen: ${formatDateTime(a.last_checkin_at)}</div>` : ''}
            <button onclick="closeModal('alert-detail-modal');openDeviceDetail(${a.device_id})" class="text-xs text-blue-600 hover:underline mt-2 block">View device →</button>
          ` : '<div class="text-gray-400 text-sm">No device linked</div>'}
        </div>
      </div>

      ${a.description ? `<div class="bg-amber-50 border border-amber-100 rounded-xl p-3 mb-4 text-sm text-gray-700">${escHtml(a.description)}</div>` : ''}

      ${canWrite && ['new','acknowledged','in_progress'].includes(a.status) ? `
      <div class="bg-gray-50 rounded-xl p-4 mb-4">
        <div class="text-xs font-semibold text-gray-600 uppercase tracking-wide mb-3">Update Status</div>
        <div class="flex gap-2 flex-wrap mb-3">
          ${a.status === 'new' ? `<button onclick="updateAlertStatus(${a.id},'acknowledged')" class="text-sm bg-amber-100 text-amber-700 hover:bg-amber-200 px-3 py-1.5 rounded-lg">Acknowledge</button>` : ''}
          ${a.status !== 'in_progress' ? `<button onclick="updateAlertStatus(${a.id},'in_progress')" class="text-sm bg-blue-100 text-blue-700 hover:bg-blue-200 px-3 py-1.5 rounded-lg">In Progress</button>` : ''}
          <button onclick="updateAlertStatus(${a.id},'resolved')" class="text-sm bg-green-100 text-green-700 hover:bg-green-200 px-3 py-1.5 rounded-lg">Mark Resolved</button>
          <button onclick="updateAlertStatus(${a.id},'false_alarm')" class="text-sm bg-gray-100 text-gray-600 hover:bg-gray-200 px-3 py-1.5 rounded-lg">False Alarm</button>
        </div>
        <div class="grid grid-cols-2 gap-2 mb-2">
          <div>
            <label class="text-xs text-gray-600 mb-1 block">Assign to</label>
            <select id="alert-assign-to" class="w-full text-sm border border-gray-200 rounded-lg px-2 py-1.5 outline-none focus:ring-2 focus:ring-blue-500">
              <option value="">Unassigned</option>${usersOptions}
            </select>
          </div>
        </div>
        <textarea id="alert-status-note" rows="2" placeholder="Add resolution / action note (optional)..."
          class="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 outline-none"></textarea>
      </div>` : ''}

      <div class="mb-4">
        <div class="text-xs font-semibold text-gray-600 uppercase tracking-wide mb-3">Activity Log</div>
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

      ${canWrite ? `
      <div class="mb-4">
        <label class="text-xs text-gray-600 mb-1 block font-medium">Add Note</label>
        <textarea id="alert-new-note" rows="2" placeholder="Add a note..."
          class="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 outline-none mb-2"></textarea>
        <div class="flex justify-end gap-2">
          <button onclick="closeModal('alert-detail-modal')" class="text-sm text-gray-500 hover:text-gray-700 px-3 py-1.5">Close</button>
          <button onclick="addAlertNote(${a.id})" class="text-sm bg-blue-800 text-white hover:bg-blue-900 px-4 py-1.5 rounded-lg">Add Note</button>
        </div>
      </div>` : `<div class="flex justify-end"><button onclick="closeModal('alert-detail-modal')" class="text-sm text-gray-500">Close</button></div>`}

      ${client_history.length ? `
      <div class="pt-4 border-t border-gray-100">
        <div class="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Recent Client History</div>
        <div class="space-y-1">
          ${client_history.map(h => `
            <div class="flex items-center gap-2 text-xs cursor-pointer hover:bg-gray-50 rounded px-1 py-0.5" onclick="closeModal('alert-detail-modal');openAlertDetail(${h.id})">
              ${alertTypeIcon(h.alert_type)} <span class="text-gray-700 flex-1">${escHtml(h.title)}</span>
              ${severityBadge(h.severity)} ${statusBadge(h.status)}
              <span class="text-gray-400">${formatDateTime(h.triggered_at)}</span>
            </div>`).join('')}
        </div>
      </div>` : ''}
    </div>`
}

async function updateAlertStatus(id, status) {
  const note = $('alert-status-note')?.value || ''
  const assignedTo = $('alert-assign-to')?.value || null
  const res = await api('PATCH', `/alerts/${id}/status`, {
    status, notes: note || undefined,
    assigned_to: assignedTo ? parseInt(assignedTo) : undefined
  })
  if (res?.ok) {
    toast(`Alert: ${status.replace('_',' ')}`, 'success')
    closeModal('alert-detail-modal')
    loadAlerts()
    if (state.currentPage === 'dashboard') loadDashboard()
  } else {
    toast(res?.data?.error || 'Failed', 'error')
  }
}

async function addAlertNote(id) {
  const note = $('alert-new-note')?.value?.trim()
  if (!note) { toast('Please enter a note', 'warning'); return }
  const res = await api('POST', `/alerts/${id}/notes`, { note })
  if (res?.ok) { toast('Note added', 'success'); openAlertDetail(id) }
  else toast(res?.data?.error || 'Failed', 'error')
}

// Manual alert creation
function openCreateAlertModal() {
  openModal('create-alert-modal')
}

// ============================================================
// CLIENTS
// ============================================================
function goToClientPage(p) { state.clientPage = p; loadClients() }

async function loadClients() {
  const params = new URLSearchParams()
  const search = $('client-search')?.value
  const status = $('client-status-filter')?.value
  const risk = $('client-risk-filter')?.value
  if (search) params.set('search', search)
  if (status) params.set('status', status)
  if (risk) params.set('risk_level', risk)
  params.set('page', state.clientPage)
  params.set('limit', '20')

  const res = await api('GET', `/clients?${params}`)
  if (!res?.ok) { $('clients-content').innerHTML = '<p class="text-red-500 p-8 text-center">Failed to load</p>'; return }
  const { data, pagination } = res.data

  if (!data.length) {
    $('clients-content').innerHTML = `<div class="card p-12 text-center text-gray-400"><i class="fas fa-users text-4xl mb-3 block"></i><p>No clients found</p></div>`
    return
  }

  const html = `<div class="card overflow-hidden">
    <div class="px-4 py-3 bg-gray-50 border-b border-gray-100 text-sm text-gray-500">${pagination.total} client${pagination.total !== 1 ? 's' : ''}</div>
    <div class="overflow-x-auto">
      <table class="w-full text-sm">
        <thead><tr class="text-xs text-gray-500 uppercase tracking-wide">
          <th class="text-left px-4 py-3 font-semibold">Client</th>
          <th class="text-left px-4 py-3 font-semibold">Contact</th>
          <th class="text-left px-4 py-3 font-semibold">Location</th>
          <th class="text-left px-4 py-3 font-semibold">Package</th>
          <th class="text-left px-4 py-3 font-semibold">Status</th>
          <th class="text-left px-4 py-3 font-semibold">Devices</th>
          <th class="text-left px-4 py-3 font-semibold">Alerts</th>
          <th class="px-4 py-3"></th>
        </tr></thead>
        <tbody class="divide-y divide-gray-50">
          ${data.map(c => `
            <tr class="hover:bg-gray-50 transition-colors">
              <td class="px-4 py-3 cursor-pointer" onclick="openClientDetail(${c.id})">
                <div class="flex items-center gap-2">
                  <div class="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center text-sm font-bold text-blue-700 flex-shrink-0">${c.full_name[0].toUpperCase()}</div>
                  <div><div class="font-medium text-gray-800">${escHtml(c.full_name)}</div>
                  ${c.dob ? `<div class="text-xs text-gray-400">${escHtml(c.dob)}</div>` : ''}</div>
                </div>
              </td>
              <td class="px-4 py-3 text-gray-600">${escHtml(c.phone_primary || '—')}</td>
              <td class="px-4 py-3"><div class="text-gray-700">${escHtml(c.town || '')}${c.parish ? ` · ${escHtml(c.parish)}` : ''}</div><div class="text-xs text-gray-400">${escHtml(c.postcode || '')}</div></td>
              <td class="px-4 py-3 text-gray-600 text-xs">${escHtml(c.service_package || '—')}</td>
              <td class="px-4 py-3"><div class="flex gap-1 flex-wrap">${statusBadge(c.status)} ${riskBadge(c.risk_level)}</div></td>
              <td class="px-4 py-3 text-gray-600">${c.device_count || 0}</td>
              <td class="px-4 py-3">${c.active_alerts > 0 ? `<span class="bg-red-100 text-red-700 text-xs px-2 py-0.5 rounded-full font-medium">${c.active_alerts}</span>` : '<span class="text-gray-400 text-xs">—</span>'}</td>
              <td class="px-4 py-3">
                <div class="flex gap-2">
                  <button onclick="openClientDetail(${c.id})" class="text-blue-600 hover:text-blue-800 text-xs">View</button>
                  ${state.user?.role !== 'readonly' ? `<button onclick="openEditClient(${c.id})" class="text-gray-500 hover:text-gray-800 text-xs"><i class="fas fa-pencil"></i></button>` : ''}
                </div>
              </td>
            </tr>`).join('')}
        </tbody>
      </table>
    </div>
    ${paginationHTML(pagination, 'goToClientPage')}
  </div>`
  $('clients-content').innerHTML = html
}

async function openClientDetail(id) {
  $('client-detail-content').innerHTML = '<div class="p-8 text-center text-gray-400"><i class="fas fa-spinner fa-spin text-3xl"></i></div>'
  openModal('client-detail-modal')
  const res = await api('GET', `/clients/${id}`)
  if (!res?.ok) { $('client-detail-content').innerHTML = '<div class="p-8 text-center text-red-500">Failed to load</div>'; return }
  const { client: c, devices, recent_alerts } = res.data
  const canWrite = state.user?.role !== 'readonly'

  $('client-detail-content').innerHTML = `
    <div class="p-6">
      <div class="flex items-start justify-between mb-5">
        <div class="flex items-center gap-3">
          <div class="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center text-xl font-bold text-blue-700">${c.full_name[0].toUpperCase()}</div>
          <div>
            <h3 class="text-xl font-bold text-gray-800">${escHtml(c.full_name)}</h3>
            <div class="flex gap-2 mt-1 flex-wrap">${statusBadge(c.status)} ${riskBadge(c.risk_level)} ${c.service_package ? `<span class="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full">${escHtml(c.service_package)}</span>` : ''}</div>
          </div>
        </div>
        <div class="flex items-center gap-2">
          ${canWrite ? `<button onclick="closeModal('client-detail-modal');openEditClient(${c.id})" class="text-sm bg-gray-100 hover:bg-gray-200 text-gray-700 px-3 py-1.5 rounded-lg flex items-center gap-1"><i class="fas fa-pencil text-xs"></i> Edit</button>` : ''}
          
        </div>
      </div>
      <div class="grid grid-cols-2 gap-4 mb-5">
        <div>
          <div class="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Contact</div>
          ${c.phone_primary ? `<div class="text-sm text-gray-700 mb-1"><i class="fas fa-phone text-gray-400 w-4 mr-1"></i><a href="tel:${escHtml(c.phone_primary)}" class="text-blue-700 hover:underline">${escHtml(c.phone_primary)}</a></div>` : ''}
          ${c.phone_secondary ? `<div class="text-sm text-gray-700 mb-1"><i class="fas fa-phone text-gray-400 w-4 mr-1"></i>${escHtml(c.phone_secondary)}</div>` : ''}
          ${c.email ? `<div class="text-sm text-gray-700 mb-1"><i class="fas fa-envelope text-gray-400 w-4 mr-1"></i>${escHtml(c.email)}</div>` : ''}
          <div class="text-sm text-gray-700"><i class="fas fa-map-marker-alt text-gray-400 w-4 mr-1"></i>${[c.address_line1, c.address_line2, c.town, c.parish, c.postcode].filter(Boolean).map(s => escHtml(s)).join(', ')}</div>
          ${c.dob ? `<div class="text-sm text-gray-700 mt-1"><i class="fas fa-birthday-cake text-gray-400 w-4 mr-1"></i>DOB: ${escHtml(c.dob)}</div>` : ''}
        </div>
        <div>
          <div class="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Emergency Contact</div>
          ${c.emergency_contact_name ? `
            <div class="text-sm font-medium text-gray-800">${escHtml(c.emergency_contact_name)}</div>
            <div class="text-xs text-gray-500">${escHtml(c.emergency_contact_relationship || '')}</div>
            ${c.emergency_contact_phone ? `<div class="text-sm mt-1"><i class="fas fa-phone mr-1 text-gray-400"></i><a href="tel:${escHtml(c.emergency_contact_phone)}" class="text-blue-700 hover:underline">${escHtml(c.emergency_contact_phone)}</a></div>` : ''}
          ` : '<div class="text-gray-400 text-sm">Not provided</div>'}
        </div>
      </div>
      ${c.clinical_notes ? `<div class="bg-blue-50 rounded-xl p-3 mb-4"><div class="text-xs font-semibold text-blue-700 uppercase tracking-wide mb-1">Clinical Notes</div><p class="text-sm text-gray-700">${escHtml(c.clinical_notes)}</p></div>` : ''}
      ${c.ops_notes ? `<div class="bg-gray-50 rounded-xl p-3 mb-4"><div class="text-xs font-semibold text-gray-600 uppercase tracking-wide mb-1">Ops Notes</div><p class="text-sm text-gray-700">${escHtml(c.ops_notes)}</p></div>` : ''}
      <div class="mb-4">
        <div class="flex items-center justify-between mb-2">
          <div class="text-xs font-semibold text-gray-500 uppercase tracking-wide">Devices (${devices.length})</div>
          ${canWrite ? `<button onclick="closeModal('client-detail-modal');navigate('devices')" class="text-xs text-blue-600 hover:underline">Manage devices →</button>` : ''}
        </div>
        ${devices.length ? `<div class="space-y-2">
          ${devices.map(d => `
            <div class="border border-gray-100 rounded-xl p-3 flex items-center justify-between cursor-pointer hover:bg-gray-50" onclick="closeModal('client-detail-modal');openDeviceDetail(${d.id})">
              <div class="flex items-center gap-3">
                ${deviceTypeIcon(d.device_type)}
                <div><div class="text-sm font-medium text-gray-800">${escHtml(d.device_id)}</div>
                <div class="text-xs text-gray-500">${escHtml(d.manufacturer || '')} ${escHtml(d.model || '')} · ${escHtml(d.device_type?.replace('_',' ') || '')}</div></div>
              </div>
              <div class="flex items-center gap-2">
                ${d.battery_level !== null && d.battery_level !== undefined ? batteryIcon(d.battery_level) : ''}
                ${statusBadge(d.status)}
              </div>
            </div>`).join('')}
        </div>` : '<p class="text-gray-400 text-sm">No devices linked</p>'}
      </div>
      ${recent_alerts.length ? `
      <div>
        <div class="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Recent Alerts</div>
        <div class="space-y-1">
          ${recent_alerts.map(a => `
            <div class="flex items-center gap-2 text-xs py-1 cursor-pointer hover:bg-gray-50 rounded px-1" onclick="closeModal('client-detail-modal');openAlertDetail(${a.id})">
              ${alertTypeIcon(a.alert_type)} <span class="text-gray-700 flex-1">${escHtml(a.title)}</span>
              ${severityBadge(a.severity)} ${statusBadge(a.status)}
              <span class="text-gray-400">${formatDateTime(a.triggered_at)}</span>
            </div>`).join('')}
        </div>
      </div>` : ''}
      <div class="flex justify-end mt-5 pt-4 border-t border-gray-100">
        <button onclick="closeModal('client-detail-modal')" class="text-sm text-gray-500 hover:text-gray-700 px-3 py-1.5">Close</button>
      </div>
    </div>`
}

async function openEditClient(id) {
  const res = await api('GET', `/clients/${id}`)
  if (!res?.ok) { toast('Failed to load client', 'error'); return }
  const { client: c } = res.data
  // Populate the client form
  const form = $('client-form')
  form.dataset.editId = id
  $('client-modal-title').textContent = 'Edit Client'
  const fields = ['full_name','dob','phone_primary','phone_secondary','email',
    'address_line1','address_line2','town','parish','postcode',
    'emergency_contact_name','emergency_contact_phone','emergency_contact_relationship',
    'service_package','status','risk_level','clinical_notes','ops_notes']
  fields.forEach(f => { const el = form.querySelector(`[name="${f}"]`); if (el) el.value = c[f] || '' })
  openModal('client-modal')
}

// ============================================================
// DEVICES
// ============================================================
function goToDevicePage(p) { state.devicePage = p; loadDevices() }

async function loadDevices() {
  const params = new URLSearchParams()
  const search = $('device-search')?.value
  const status = $('device-status-filter')?.value
  const type = $('device-type-filter')?.value
  if (search) params.set('search', search)
  if (status) params.set('status', status)
  if (type) params.set('device_type', type)
  params.set('page', state.devicePage)
  params.set('limit', '20')

  const res = await api('GET', `/devices?${params}`)
  if (!res?.ok) { $('devices-content').innerHTML = '<p class="text-red-500 p-8 text-center">Failed to load</p>'; return }
  const { data, pagination } = res.data

  if (!data.length) {
    $('devices-content').innerHTML = `<div class="card p-12 text-center text-gray-400"><i class="fas fa-microchip text-4xl mb-3 block"></i><p>No devices found</p></div>`
    return
  }

  const html = `<div class="card overflow-hidden">
    <div class="px-4 py-3 bg-gray-50 border-b border-gray-100 text-sm text-gray-500">${pagination.total} device${pagination.total !== 1 ? 's' : ''}</div>
    <div class="overflow-x-auto">
      <table class="w-full text-sm">
        <thead><tr class="text-xs text-gray-500 uppercase tracking-wide">
          <th class="text-left px-4 py-3 font-semibold">Device</th>
          <th class="text-left px-4 py-3 font-semibold">Type</th>
          <th class="text-left px-4 py-3 font-semibold">Status</th>
          <th class="text-left px-4 py-3 font-semibold">Battery</th>
          <th class="text-left px-4 py-3 font-semibold">Last Seen</th>
          <th class="text-left px-4 py-3 font-semibold">Assigned To</th>
          <th class="px-4 py-3"></th>
        </tr></thead>
        <tbody class="divide-y divide-gray-50">
          ${data.map(d => `
            <tr class="hover:bg-gray-50 transition-colors">
              <td class="px-4 py-3 cursor-pointer" onclick="openDeviceDetail(${d.id})">
                <div class="flex items-center gap-2">
                  <span class="pulse-dot ${d.status === 'online' ? 'online' : d.status === 'offline' ? 'offline' : 'unassigned'}"></span>
                  <div><div class="font-medium text-gray-800">${escHtml(d.device_id)}</div>
                  <div class="text-xs text-gray-400">${escHtml(d.manufacturer || '')} ${escHtml(d.model || '')}</div></div>
                </div>
              </td>
              <td class="px-4 py-3"><div class="flex items-center gap-1.5 text-gray-600">${deviceTypeIcon(d.device_type)}<span class="capitalize text-xs">${(d.device_type || '').replace(/_/g,' ')}</span></div></td>
              <td class="px-4 py-3">${statusBadge(d.status)}</td>
              <td class="px-4 py-3">${batteryBar(d.battery_level)}</td>
              <td class="px-4 py-3 text-xs text-gray-500">${formatDateTime(d.last_checkin_at)}</td>
              <td class="px-4 py-3">${d.client_name ? `<button onclick="openClientDetail(${d.client_id})" class="text-blue-600 hover:underline text-xs">${escHtml(d.client_name)}</button>` : '<span class="text-gray-400 text-xs">Unassigned</span>'}</td>
              <td class="px-4 py-3">
                <div class="flex gap-2">
                  <button onclick="openDeviceDetail(${d.id})" class="text-blue-600 hover:text-blue-800 text-xs">View</button>
                  ${state.user?.role !== 'readonly' ? `<button onclick="openEditDevice(${d.id})" class="text-gray-500 hover:text-gray-800 text-xs"><i class="fas fa-pencil"></i></button>` : ''}
                </div>
              </td>
            </tr>`).join('')}
        </tbody>
      </table>
    </div>
    ${paginationHTML(pagination, 'goToDevicePage')}
  </div>`
  $('devices-content').innerHTML = html
}

async function openDeviceDetail(id) {
  $('device-detail-content').innerHTML = '<div class="p-8 text-center text-gray-400"><i class="fas fa-spinner fa-spin text-3xl"></i></div>'
  openModal('device-detail-modal')
  const res = await api('GET', `/devices/${id}`)
  if (!res?.ok) { $('device-detail-content').innerHTML = '<div class="p-8 text-center text-red-500">Failed to load</div>'; return }
  const { device: d, assignment_history, recent_alerts } = res.data
  const canWrite = state.user?.role !== 'readonly'

  // Build client options for assign dropdown
  const clientsRes = await api('GET', '/clients?status=active&limit=100')
  const clientOptions = (clientsRes?.data?.data || []).map(c =>
    `<option value="${c.id}">${escHtml(c.full_name)} (${escHtml(c.parish || '')})</option>`
  ).join('')

  $('device-detail-content').innerHTML = `
    <div class="p-6">
      <div class="flex items-start justify-between mb-5">
        <div>
          <div class="flex items-center gap-2 mb-1">${deviceTypeIcon(d.device_type)}<h3 class="text-lg font-bold text-gray-800">${escHtml(d.device_id)}</h3></div>
          <div class="text-sm text-gray-500">${escHtml(d.manufacturer || '')} ${escHtml(d.model || '')} · ${escHtml(d.device_type?.replace(/_/g,' ') || '')}</div>
        </div>
        <div class="flex items-center gap-2">
          ${statusBadge(d.status)}
          ${canWrite ? `<button onclick="closeModal('device-detail-modal');openEditDevice(${d.id})" class="text-sm bg-gray-100 hover:bg-gray-200 text-gray-700 px-3 py-1.5 rounded-lg flex items-center gap-1"><i class="fas fa-pencil text-xs"></i> Edit</button>` : ''}
          
        </div>
      </div>
      <div class="grid grid-cols-2 gap-4 mb-5">
        <div class="bg-gray-50 rounded-xl p-4">
          <div class="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Device Info</div>
          <div class="space-y-1.5 text-sm">
            <div class="flex justify-between"><span class="text-gray-500">Serial</span><span class="font-medium text-gray-800">${escHtml(d.serial_number || '—')}</span></div>
            <div class="flex justify-between"><span class="text-gray-500">Manufacturer</span><span>${escHtml(d.manufacturer || '—')}</span></div>
            <div class="flex justify-between"><span class="text-gray-500">Firmware</span><span>${escHtml(d.firmware_version || '—')}</span></div>
            <div class="flex justify-between"><span class="text-gray-500">Activated</span><span>${escHtml(d.activation_date || '—')}</span></div>
            ${d.integration_source ? `<div class="flex justify-between"><span class="text-gray-500">Integration</span><span class="capitalize">${escHtml(d.integration_source)}</span></div>` : ''}
          </div>
        </div>
        <div class="bg-blue-50 rounded-xl p-4">
          <div class="text-xs font-semibold text-blue-700 uppercase tracking-wide mb-2">Health</div>
          <div class="space-y-2.5">
            <div class="flex justify-between items-center text-sm"><span class="text-gray-600">Battery</span>${batteryBar(d.battery_level)}</div>
            <div class="flex justify-between text-sm"><span class="text-gray-600">Signal</span><span>${d.signal_strength !== null && d.signal_strength !== undefined ? `${d.signal_strength}/5` : '—'}</span></div>
            <div class="flex justify-between text-sm"><span class="text-gray-600">Last Check-in</span><span class="text-xs">${formatDateTime(d.last_checkin_at)}</span></div>
            <div class="flex justify-between text-sm"><span class="text-gray-600">Connectivity</span><span>${escHtml(d.connectivity_state || '—')}</span></div>
          </div>
        </div>
      </div>

      <div class="mb-4">
        <div class="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Assigned Client</div>
        ${d.client_name ? `
          <div class="border border-gray-100 rounded-xl p-3 flex items-center justify-between">
            <div>
              <div class="font-medium text-gray-800">${escHtml(d.client_name)}</div>
              <div class="text-xs text-gray-500">${escHtml(d.client_phone || '')}</div>
            </div>
            <div class="flex gap-2">
              <button onclick="closeModal('device-detail-modal');openClientDetail(${d.client_id})" class="text-xs text-blue-600 hover:underline">View client</button>
              ${canWrite ? `<button onclick="unassignDevice(${d.id})" class="text-xs text-red-500 hover:text-red-700">Unassign</button>` : ''}
            </div>
          </div>
        ` : canWrite ? `
          <div class="border border-dashed border-gray-200 rounded-xl p-4">
            <p class="text-gray-400 text-sm mb-3 text-center">Not assigned to any client</p>
            <div class="flex gap-2">
              <select id="assign-client-select" class="flex-1 text-sm border border-gray-200 rounded-lg px-3 py-2 outline-none focus:ring-2 focus:ring-blue-500">
                <option value="">Select client...</option>${clientOptions}
              </select>
              <button onclick="assignDeviceFromDetail(${d.id})" class="text-sm bg-blue-800 text-white px-4 py-2 rounded-lg hover:bg-blue-900 whitespace-nowrap">Assign</button>
            </div>
          </div>
        ` : '<p class="text-gray-400 text-sm">Not assigned</p>'}
      </div>

      ${d.notes ? `<div class="bg-gray-50 rounded-xl p-3 mb-4 text-sm text-gray-600">${escHtml(d.notes)}</div>` : ''}

      ${recent_alerts.length ? `
      <div class="mb-4">
        <div class="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Recent Alerts</div>
        <div class="space-y-1">
          ${recent_alerts.map(a => `
            <div class="flex items-center gap-2 text-xs py-1 cursor-pointer hover:bg-gray-50 rounded px-1" onclick="closeModal('device-detail-modal');openAlertDetail(${a.id})">
              ${alertTypeIcon(a.alert_type)} <span class="text-gray-700 flex-1">${escHtml(a.title)}</span>
              ${severityBadge(a.severity)} ${statusBadge(a.status)}
              <span class="text-gray-400">${formatDateTime(a.triggered_at)}</span>
            </div>`).join('')}
        </div>
      </div>` : ''}

      ${assignment_history.length > 1 ? `
      <div class="mb-4">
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

      <div class="flex justify-end pt-4 border-t border-gray-100">
        <button onclick="closeModal('device-detail-modal')" class="text-sm text-gray-500 hover:text-gray-700 px-3 py-1.5">Close</button>
      </div>
    </div>`
}

async function assignDeviceFromDetail(deviceId) {
  const select = $('assign-client-select')
  if (!select?.value) { toast('Please select a client', 'warning'); return }
  const res = await api('POST', `/devices/${deviceId}/assign`, { client_id: parseInt(select.value) })
  if (res?.ok) { toast('Device assigned', 'success'); openDeviceDetail(deviceId); loadDevices() }
  else toast(res?.data?.error || 'Failed to assign', 'error')
}

async function unassignDevice(id) {
  if (!confirm('Unassign this device from its current client?')) return
  const res = await api('POST', `/devices/${id}/unassign`, {})
  if (res?.ok) { toast('Device unassigned', 'success'); openDeviceDetail(id); loadDevices() }
  else toast(res?.data?.error || 'Failed', 'error')
}

async function openEditDevice(id) {
  const res = await api('GET', `/devices/${id}`)
  if (!res?.ok) { toast('Failed to load device', 'error'); return }
  const { device: d } = res.data
  const form = $('device-form')
  form.dataset.editId = id
  $('device-modal-title').textContent = 'Edit Device'
  const fields = ['device_id','serial_number','device_type','manufacturer','model','firmware_version','activation_date','notes','tags']
  fields.forEach(f => { const el = form.querySelector(`[name="${f}"]`); if (el) el.value = d[f] || '' })
  // device_id field readonly for editing
  const devIdField = form.querySelector('[name="device_id"]')
  if (devIdField) devIdField.readOnly = true
  openModal('device-modal')
}

// ============================================================
// USERS
// ============================================================
async function loadUsers() {
  const res = await api('GET', '/users')
  if (!res?.ok) { $('users-content').innerHTML = '<p class="text-red-500 p-8 text-center">Failed to load users</p>'; return }
  const { data } = res.data

  const html = `<div class="card overflow-hidden">
    <div class="overflow-x-auto">
      <table class="w-full text-sm">
        <thead><tr class="text-xs text-gray-500 uppercase tracking-wide bg-gray-50">
          <th class="text-left px-4 py-3 font-semibold">Name</th>
          <th class="text-left px-4 py-3 font-semibold">Email</th>
          <th class="text-left px-4 py-3 font-semibold">Role</th>
          <th class="text-left px-4 py-3 font-semibold">Status</th>
          <th class="text-left px-4 py-3 font-semibold">Last Login</th>
          <th class="px-4 py-3"></th>
        </tr></thead>
        <tbody class="divide-y divide-gray-50">
          ${data.map(u => `
            <tr class="hover:bg-gray-50">
              <td class="px-4 py-3"><div class="flex items-center gap-2">
                <div class="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center text-xs font-bold text-blue-700">${u.name[0].toUpperCase()}</div>
                <span class="font-medium text-gray-800">${escHtml(u.name)}</span>
              </div></td>
              <td class="px-4 py-3 text-gray-600">${escHtml(u.email)}</td>
              <td class="px-4 py-3"><span class="text-xs px-2 py-0.5 rounded-full font-medium ${u.role === 'admin' ? 'bg-purple-100 text-purple-700' : u.role === 'ops' ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-gray-600'}">${u.role === 'ops' ? 'Operations' : u.role.charAt(0).toUpperCase() + u.role.slice(1)}</span></td>
              <td class="px-4 py-3"><span class="text-xs px-2 py-0.5 rounded-full ${u.is_active ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}">${u.is_active ? 'Active' : 'Inactive'}</span></td>
              <td class="px-4 py-3 text-xs text-gray-500">${formatDateTime(u.last_login_at)}</td>
              <td class="px-4 py-3">
                <div class="flex gap-2">
                  <button onclick="openEditUser(${u.id},'${escHtml(u.name)}','${escHtml(u.email)}','${u.role}',${u.is_active})" class="text-xs text-blue-600 hover:underline">Edit</button>
                  ${u.id !== state.user?.id ? `<button onclick="toggleUserActive(${u.id},${u.is_active})" class="text-xs ${u.is_active ? 'text-red-500 hover:text-red-700' : 'text-green-600 hover:text-green-800'}">${u.is_active ? 'Deactivate' : 'Activate'}</button>` : ''}
                </div>
              </td>
            </tr>`).join('')}
        </tbody>
      </table>
    </div>
  </div>`
  $('users-content').innerHTML = html
}

function openEditUser(id, name, email, role, isActive) {
  const form = $('user-form')
  form.dataset.editId = id
  $('user-modal-title').textContent = 'Edit User'
  const nameEl = form.querySelector('[name="name"]'); if (nameEl) nameEl.value = name
  const emailEl = form.querySelector('[name="email"]'); if (emailEl) { emailEl.value = email; emailEl.readOnly = true }
  const roleEl = form.querySelector('[name="role"]'); if (roleEl) roleEl.value = role
  const pwEl = form.querySelector('[name="password"]'); if (pwEl) { pwEl.required = false; pwEl.placeholder = 'Leave blank to keep current' }
  openModal('user-modal')
}

async function toggleUserActive(userId, currentActive) {
  const action = currentActive ? 'deactivate' : 'activate'
  if (!confirm(`${action.charAt(0).toUpperCase() + action.slice(1)} this user?`)) return
  const res = await api('PUT', `/users/${userId}`, { is_active: !currentActive })
  if (res?.ok) { toast(`User ${action}d`, 'success'); loadUsers() }
  else toast(res?.data?.error || 'Failed', 'error')
}

// ============================================================
// FORMS
// ============================================================
document.addEventListener('DOMContentLoaded', () => {

  // Close any open modal with Escape key
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      document.querySelectorAll('.modal-overlay:not(.hidden)').forEach(m => {
        closeModal(m.id)
      })
    }
  })

  // Client form (create + edit)
  $('client-form')?.addEventListener('submit', async (e) => {
    e.preventDefault()
    const editId = e.target.dataset.editId
    const fd = new FormData(e.target)
    const body = Object.fromEntries(fd.entries())
    const isEdit = !!editId
    const res = isEdit
      ? await api('PUT', `/clients/${editId}`, body)
      : await api('POST', '/clients', body)
    if (res?.ok) {
      toast(isEdit ? 'Client updated' : 'Client created', 'success')
      closeModal('client-modal')
      e.target.reset()
      delete e.target.dataset.editId
      $('client-modal-title').textContent = 'Add Client'
      loadClients()
    } else {
      toast(res?.data?.error || 'Failed', 'error')
    }
  })

  // Device form (create + edit)
  $('device-form')?.addEventListener('submit', async (e) => {
    e.preventDefault()
    const editId = e.target.dataset.editId
    const fd = new FormData(e.target)
    const body = Object.fromEntries(fd.entries())
    const isEdit = !!editId
    const res = isEdit
      ? await api('PUT', `/devices/${editId}`, body)
      : await api('POST', '/devices', body)
    if (res?.ok) {
      toast(isEdit ? 'Device updated' : 'Device added', 'success')
      closeModal('device-modal')
      e.target.reset()
      delete e.target.dataset.editId
      $('device-modal-title').textContent = 'Add Device'
      const devIdField = $('device-form').querySelector('[name="device_id"]')
      if (devIdField) devIdField.readOnly = false
      loadDevices()
    } else {
      toast(res?.data?.error || 'Failed', 'error')
    }
  })

  // User form (create + edit)
  $('user-form')?.addEventListener('submit', async (e) => {
    e.preventDefault()
    const editId = e.target.dataset.editId
    const fd = new FormData(e.target)
    const body = Object.fromEntries(fd.entries())
    if (!body.password) delete body.password
    const isEdit = !!editId
    const res = isEdit
      ? await api('PUT', `/users/${editId}`, body)
      : await api('POST', '/users', body)
    if (res?.ok) {
      toast(isEdit ? 'User updated' : 'User created', 'success')
      closeModal('user-modal')
      e.target.reset()
      delete e.target.dataset.editId
      $('user-modal-title').textContent = 'Add User'
      const emailEl = e.target.querySelector('[name="email"]')
      if (emailEl) emailEl.readOnly = false
      const pwEl = e.target.querySelector('[name="password"]')
      if (pwEl) { pwEl.required = true; pwEl.placeholder = 'Min 8 characters' }
      loadUsers()
    } else {
      toast(res?.data?.error || 'Failed', 'error')
    }
  })

  // Create alert form
  $('create-alert-form')?.addEventListener('submit', async (e) => {
    e.preventDefault()
    const fd = new FormData(e.target)
    const body = Object.fromEntries(fd.entries())
    if (body.client_id) body.client_id = parseInt(body.client_id) || undefined
    if (body.device_id) body.device_id = parseInt(body.device_id) || undefined
    const res = await api('POST', '/alerts', body)
    if (res?.ok) {
      toast('Alert created', 'success')
      closeModal('create-alert-modal')
      e.target.reset()
      loadAlerts()
      if (state.currentPage === 'dashboard') loadDashboard()
    } else {
      toast(res?.data?.error || 'Failed', 'error')
    }
  })

  // Close modals on overlay click
  document.querySelectorAll('.modal-overlay').forEach(overlay => {
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) {
        closeModal(overlay.id)
        // Reset forms
        if (overlay.id === 'client-modal') {
          $('client-form').reset(); delete $('client-form').dataset.editId
          $('client-modal-title').textContent = 'Add Client'
        }
        if (overlay.id === 'device-modal') {
          $('device-form').reset(); delete $('device-form').dataset.editId
          $('device-modal-title').textContent = 'Add Device'
          const devIdField = $('device-form').querySelector('[name="device_id"]')
          if (devIdField) devIdField.readOnly = false
        }
      }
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
    if (res.data.user.role === 'admin') {
      document.querySelectorAll('.admin-only').forEach(el => el.classList.remove('hidden'))
    }
    if (res.data.user.role === 'readonly') {
      document.querySelectorAll('.write-only').forEach(el => el.classList.add('hidden'))
    }
    // Preload users list for assign dropdowns
    if (res.data.user.role !== 'readonly') {
      const usersRes = await api('GET', '/users')
      if (usersRes?.ok) state.allUsers = usersRes.data.data || []
    }
  }
  loadDashboard()
  state.autoRefreshInterval = setInterval(() => {
    if (state.currentPage === 'dashboard') loadDashboard()
    if (state.currentPage === 'alerts') loadAlerts()
  }, 60000)
}

init()

// ============================================================
// EXPOSE ALL FUNCTIONS GLOBALLY (for onclick= attributes)
// ============================================================
window.navigate = navigate
window.logout = logout
window.refreshCurrentPage = refreshCurrentPage
window.filterAlerts = filterAlerts
window.loadAlerts = loadAlerts
window.loadClients = loadClients
window.loadDevices = loadDevices
window.debounceSearch = debounceSearch
window.openCreateAlertModal = openCreateAlertModal
window.goToAlertPage = goToAlertPage
window.goToClientPage = goToClientPage
window.goToDevicePage = goToDevicePage
window.openEditUser = openEditUser
window.openAlertDetail = openAlertDetail
window.openClientDetail = openClientDetail
window.openDeviceDetail = openDeviceDetail
window.openEditClient = openEditClient
window.openEditDevice = openEditDevice
