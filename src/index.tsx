// src/index.tsx - Main application entry point

import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { serveStatic } from 'hono/cloudflare-workers'
import authRoutes from './routes/auth'
import clientRoutes from './routes/clients'
import deviceRoutes from './routes/devices'
import alertRoutes from './routes/alerts'
import dashboardRoutes from './routes/dashboard'
import userRoutes from './routes/users'
import { requireAuth } from './middleware/auth'

type Bindings = { DB: D1Database }
type Variables = { user: any }

const app = new Hono<{ Bindings: Bindings; Variables: Variables }>()

// Security headers
app.use('*', async (c, next) => {
  await next()
  c.header('X-Content-Type-Options', 'nosniff')
  c.header('X-Frame-Options', 'DENY')
  c.header('X-XSS-Protection', '1; mode=block')
  c.header('Referrer-Policy', 'strict-origin-when-cross-origin')
})

// CORS for API
app.use('/api/*', cors({
  origin: ['http://localhost:3000', 'http://localhost:8787'],
  credentials: true
}))

// Static assets
app.use('/static/*', serveStatic({ root: './' }))

// API Routes
app.route('/api/auth', authRoutes)
app.route('/api/clients', clientRoutes)
app.route('/api/devices', deviceRoutes)
app.route('/api/alerts', alertRoutes)
app.route('/api/dashboard', dashboardRoutes)
app.route('/api/users', userRoutes)

// Health check
app.get('/api/health', (c) => c.json({ status: 'ok', timestamp: new Date().toISOString() }))

// Login page
app.get('/login', (c) => {
  return c.html(getLoginHTML())
})

// Main app (all other routes go to SPA)
app.get('*', requireAuth, (c) => {
  return c.html(getAppHTML())
})

function getLoginHTML(): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Care Connect — Sign In</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@fortawesome/fontawesome-free@6.4.0/css/all.min.css">
  <style>
    .gradient-bg { background: linear-gradient(135deg, #0f4c81 0%, #1a7a4a 100%); }
  </style>
</head>
<body class="gradient-bg min-h-screen flex items-center justify-center p-4">
  <div class="w-full max-w-md">
    <div class="text-center mb-8">
      <div class="inline-flex items-center justify-center w-16 h-16 bg-white rounded-2xl shadow-lg mb-4">
        <i class="fas fa-heartbeat text-3xl text-blue-800"></i>
      </div>
      <h1 class="text-3xl font-bold text-white">Care Connect</h1>
      <p class="text-blue-200 mt-1">Operations Dashboard</p>
    </div>
    <div class="bg-white rounded-2xl shadow-2xl p-8">
      <h2 class="text-xl font-semibold text-gray-800 mb-6">Sign In</h2>
      <div id="error-msg" class="hidden bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg mb-4 text-sm"></div>
      <form id="login-form" class="space-y-4">
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Email Address</label>
          <div class="relative">
            <i class="fas fa-envelope absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm"></i>
            <input type="email" id="email" required
              class="w-full pl-10 pr-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
              placeholder="you@careconnect.com" value="admin@careconnect.com">
          </div>
        </div>
        <div>
          <label class="block text-sm font-medium text-gray-700 mb-1">Password</label>
          <div class="relative">
            <i class="fas fa-lock absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm"></i>
            <input type="password" id="password" required
              class="w-full pl-10 pr-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
              placeholder="••••••••" value="Admin123!">
          </div>
        </div>
        <button type="submit" id="login-btn"
          class="w-full bg-blue-800 hover:bg-blue-900 text-white font-semibold py-2.5 px-4 rounded-lg transition-colors flex items-center justify-center gap-2">
          <i class="fas fa-sign-in-alt"></i>
          Sign In
        </button>
      </form>
      <div class="mt-6 p-4 bg-blue-50 rounded-lg text-xs text-blue-700">
        <p class="font-semibold mb-1"><i class="fas fa-info-circle mr-1"></i>Demo Credentials</p>
        <p>Admin: admin@careconnect.com</p>
        <p>Ops: ops@careconnect.com | Readonly: viewer@careconnect.com</p>
        <p class="mt-1">Password: <strong>Admin123!</strong> (all accounts)</p>
      </div>
    </div>
  </div>
  <script>
    document.getElementById('login-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = document.getElementById('login-btn');
      const err = document.getElementById('error-msg');
      err.classList.add('hidden');
      btn.disabled = true;
      btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Signing in...';
      try {
        const res = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: document.getElementById('email').value,
            password: document.getElementById('password').value
          })
        });
        const data = await res.json();
        if (res.ok) {
          window.location.href = '/';
        } else {
          err.textContent = data.error || 'Login failed';
          err.classList.remove('hidden');
        }
      } catch(e) {
        err.textContent = 'Network error. Please try again.';
        err.classList.remove('hidden');
      } finally {
        btn.disabled = false;
        btn.innerHTML = '<i class="fas fa-sign-in-alt"></i> Sign In';
      }
    });
  </script>
</body>
</html>`
}

function getAppHTML(): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Care Connect Operations</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@fortawesome/fontawesome-free@6.4.0/css/all.min.css">
  <script src="https://cdn.jsdelivr.net/npm/chart.js@4.4.0/dist/chart.umd.min.js"></script>
  <style>
    :root { --sidebar-width: 240px; }
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; }
    #sidebar { width: var(--sidebar-width); min-width: var(--sidebar-width); }
    .nav-item { transition: all 0.15s; }
    .nav-item.active { background: rgba(255,255,255,0.15); border-left: 3px solid #60a5fa; }
    .nav-item:not(.active):hover { background: rgba(255,255,255,0.08); }
    .badge-critical { background: #fef2f2; color: #dc2626; border: 1px solid #fecaca; }
    .badge-high { background: #fff7ed; color: #ea580c; border: 1px solid #fed7aa; }
    .badge-medium { background: #fefce8; color: #ca8a04; border: 1px solid #fde68a; }
    .badge-low { background: #f0fdf4; color: #16a34a; border: 1px solid #bbf7d0; }
    .badge-info { background: #eff6ff; color: #2563eb; border: 1px solid #bfdbfe; }
    .status-online { color: #16a34a; }
    .status-offline { color: #dc2626; }
    .status-low_battery { color: #ea580c; }
    .status-error { color: #9333ea; }
    .status-unassigned { color: #6b7280; }
    .alert-row-critical { border-left: 4px solid #dc2626 !important; }
    .alert-row-high { border-left: 4px solid #ea580c !important; }
    .alert-row-medium { border-left: 4px solid #ca8a04 !important; }
    .alert-row-low { border-left: 4px solid #16a34a !important; }
    .card { background: white; border-radius: 12px; box-shadow: 0 1px 3px rgba(0,0,0,0.08), 0 1px 2px rgba(0,0,0,0.04); }
    .page { display: none; }
    .page.active { display: block; }
    #main-content { overflow-y: auto; height: 100vh; }
    .spinner { animation: spin 1s linear infinite; }
    @keyframes spin { to { transform: rotate(360deg); } }
    .pulse-dot { width: 8px; height: 8px; border-radius: 50%; display: inline-block; }
    .pulse-dot.online { background: #16a34a; box-shadow: 0 0 0 2px rgba(22,163,74,0.3); }
    .pulse-dot.offline { background: #dc2626; }
    .pulse-dot.unassigned { background: #9ca3af; }
    input, select, textarea { transition: border-color 0.15s; }
    .modal-overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.5); z-index: 50; display: flex; align-items: center; justify-content: center; padding: 1rem; }
    .modal-box { background: white; border-radius: 16px; max-height: 90vh; overflow-y: auto; width: 100%; max-width: 640px; }
    @media (max-width: 768px) {
      #sidebar { display: none; }
      #main-content { width: 100%; }
    }
  </style>
</head>
<body class="bg-gray-50 flex h-screen overflow-hidden">

  <!-- Sidebar -->
  <aside id="sidebar" class="bg-gray-900 text-white flex flex-col shadow-xl z-10">
    <!-- Logo -->
    <div class="p-5 border-b border-gray-700">
      <div class="flex items-center gap-3">
        <div class="w-9 h-9 bg-blue-500 rounded-lg flex items-center justify-center flex-shrink-0">
          <i class="fas fa-heartbeat text-white text-lg"></i>
        </div>
        <div>
          <div class="font-bold text-white text-sm leading-tight">Care Connect</div>
          <div class="text-gray-400 text-xs">Operations</div>
        </div>
      </div>
    </div>

    <!-- Alert badge -->
    <div id="sidebar-alert-badge" class="hidden mx-3 mt-3 bg-red-600 rounded-lg px-3 py-2 text-xs">
      <i class="fas fa-bell mr-1"></i>
      <span id="sidebar-alert-count">0</span> active alerts
    </div>

    <!-- Navigation -->
    <nav class="flex-1 py-3 px-2 space-y-0.5">
      <a href="#" onclick="navigate('dashboard')" class="nav-item active flex items-center gap-3 px-3 py-2.5 rounded-lg text-gray-300 hover:text-white text-sm cursor-pointer" data-page="dashboard">
        <i class="fas fa-th-large w-4 text-center"></i> <span>Dashboard</span>
      </a>
      <a href="#" onclick="navigate('alerts')" class="nav-item flex items-center gap-3 px-3 py-2.5 rounded-lg text-gray-300 hover:text-white text-sm cursor-pointer" data-page="alerts">
        <i class="fas fa-bell w-4 text-center"></i> <span>Alerts</span>
        <span id="nav-alert-count" class="hidden ml-auto bg-red-500 text-white text-xs px-1.5 py-0.5 rounded-full font-bold"></span>
      </a>
      <a href="#" onclick="navigate('clients')" class="nav-item flex items-center gap-3 px-3 py-2.5 rounded-lg text-gray-300 hover:text-white text-sm cursor-pointer" data-page="clients">
        <i class="fas fa-users w-4 text-center"></i> <span>Clients</span>
      </a>
      <a href="#" onclick="navigate('devices')" class="nav-item flex items-center gap-3 px-3 py-2.5 rounded-lg text-gray-300 hover:text-white text-sm cursor-pointer" data-page="devices">
        <i class="fas fa-microchip w-4 text-center"></i> <span>Devices</span>
      </a>
      <div class="border-t border-gray-700 my-2"></div>
      <a href="#" onclick="navigate('users')" class="nav-item flex items-center gap-3 px-3 py-2.5 rounded-lg text-gray-300 hover:text-white text-sm cursor-pointer admin-only hidden" data-page="users">
        <i class="fas fa-user-cog w-4 text-center"></i> <span>Users</span>
      </a>
    </nav>

    <!-- User info -->
    <div class="p-3 border-t border-gray-700">
      <div class="flex items-center gap-2 px-2 py-2 rounded-lg">
        <div class="w-8 h-8 bg-blue-600 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0" id="user-avatar">?</div>
        <div class="flex-1 min-w-0">
          <div class="text-white text-xs font-medium truncate" id="user-name">Loading...</div>
          <div class="text-gray-400 text-xs capitalize" id="user-role">-</div>
        </div>
        <button onclick="logout()" class="text-gray-400 hover:text-white text-xs" title="Sign out">
          <i class="fas fa-sign-out-alt"></i>
        </button>
      </div>
    </div>
  </aside>

  <!-- Main content -->
  <div id="main-content" class="flex-1 flex flex-col min-w-0">

    <!-- Top bar -->
    <header class="bg-white border-b border-gray-200 px-6 py-3 flex items-center justify-between flex-shrink-0 shadow-sm">
      <div class="flex items-center gap-3">
        <h2 id="page-title" class="font-semibold text-gray-800 text-lg">Dashboard</h2>
        <span id="page-subtitle" class="text-gray-400 text-sm hidden"></span>
      </div>
      <div class="flex items-center gap-3">
        <span id="last-update" class="text-gray-400 text-xs hidden">
          <i class="fas fa-sync-alt mr-1"></i>Updated <span id="update-time">-</span>
        </span>
        <button onclick="refreshCurrentPage()" class="text-gray-400 hover:text-gray-600 p-1.5 rounded-lg hover:bg-gray-100" title="Refresh">
          <i class="fas fa-sync-alt text-sm"></i>
        </button>
      </div>
    </header>

    <!-- Pages -->
    <div class="flex-1 overflow-y-auto">

      <!-- DASHBOARD PAGE -->
      <div id="page-dashboard" class="page active p-6">
        <div id="dashboard-content">
          <div class="flex items-center justify-center h-64 text-gray-400">
            <i class="fas fa-spinner fa-spin text-3xl"></i>
          </div>
        </div>
      </div>

      <!-- ALERTS PAGE -->
      <div id="page-alerts" class="page p-6">
        <div class="flex items-center justify-between mb-5">
          <div class="flex gap-2 flex-wrap">
            <button onclick="filterAlerts('open')" class="alert-filter-btn active px-3 py-1.5 text-sm rounded-lg border font-medium transition-colors" data-filter="open">Open</button>
            <button onclick="filterAlerts('new')" class="alert-filter-btn px-3 py-1.5 text-sm rounded-lg border font-medium transition-colors" data-filter="new">New</button>
            <button onclick="filterAlerts('in_progress')" class="alert-filter-btn px-3 py-1.5 text-sm rounded-lg border font-medium transition-colors" data-filter="in_progress">In Progress</button>
            <button onclick="filterAlerts('resolved')" class="alert-filter-btn px-3 py-1.5 text-sm rounded-lg border font-medium transition-colors" data-filter="resolved">Resolved</button>
            <button onclick="filterAlerts('')" class="alert-filter-btn px-3 py-1.5 text-sm rounded-lg border font-medium transition-colors" data-filter="">All</button>
          </div>
          <div class="flex gap-2">
            <select id="alert-severity-filter" onchange="loadAlerts()" class="text-sm border border-gray-200 rounded-lg px-3 py-1.5">
              <option value="">All Severities</option>
              <option value="critical">Critical</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
            <select id="alert-type-filter" onchange="loadAlerts()" class="text-sm border border-gray-200 rounded-lg px-3 py-1.5">
              <option value="">All Types</option>
              <option value="sos">SOS</option>
              <option value="fall_detected">Fall Detection</option>
              <option value="device_offline">Device Offline</option>
              <option value="low_battery">Low Battery</option>
              <option value="sensor_door">Door Sensor</option>
              <option value="sensor_motion">Motion Sensor</option>
              <option value="sensor_bed">Bed Sensor</option>
              <option value="check_in_missed">Missed Check-in</option>
            </select>
          </div>
        </div>
        <div id="alerts-content">
          <div class="flex items-center justify-center h-64 text-gray-400">
            <i class="fas fa-spinner fa-spin text-3xl"></i>
          </div>
        </div>
      </div>

      <!-- CLIENTS PAGE -->
      <div id="page-clients" class="page p-6">
        <div class="flex items-center justify-between mb-5">
          <div class="flex gap-2 flex-wrap">
            <div class="relative">
              <i class="fas fa-search absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm"></i>
              <input type="text" id="client-search" placeholder="Search clients..." oninput="debounceSearch('clients')"
                class="pl-9 pr-4 py-2 text-sm border border-gray-200 rounded-lg w-56 focus:ring-2 focus:ring-blue-500 outline-none">
            </div>
            <select id="client-status-filter" onchange="loadClients()" class="text-sm border border-gray-200 rounded-lg px-3 py-2">
              <option value="">All Status</option>
              <option value="active">Active</option>
              <option value="on_hold">On Hold</option>
              <option value="cancelled">Cancelled</option>
            </select>
            <select id="client-risk-filter" onchange="loadClients()" class="text-sm border border-gray-200 rounded-lg px-3 py-2">
              <option value="">All Risk Levels</option>
              <option value="high">High Risk</option>
              <option value="medium">Medium Risk</option>
              <option value="low">Low Risk</option>
            </select>
          </div>
          <button onclick="openModal('client-modal')" class="bg-blue-800 hover:bg-blue-900 text-white px-4 py-2 text-sm rounded-lg flex items-center gap-2 write-only">
            <i class="fas fa-plus"></i> Add Client
          </button>
        </div>
        <div id="clients-content">
          <div class="flex items-center justify-center h-64 text-gray-400">
            <i class="fas fa-spinner fa-spin text-3xl"></i>
          </div>
        </div>
      </div>

      <!-- DEVICES PAGE -->
      <div id="page-devices" class="page p-6">
        <div class="flex items-center justify-between mb-5">
          <div class="flex gap-2 flex-wrap">
            <div class="relative">
              <i class="fas fa-search absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 text-sm"></i>
              <input type="text" id="device-search" placeholder="Search devices..." oninput="debounceSearch('devices')"
                class="pl-9 pr-4 py-2 text-sm border border-gray-200 rounded-lg w-56 focus:ring-2 focus:ring-blue-500 outline-none">
            </div>
            <select id="device-status-filter" onchange="loadDevices()" class="text-sm border border-gray-200 rounded-lg px-3 py-2">
              <option value="">All Status</option>
              <option value="online">Online</option>
              <option value="offline">Offline</option>
              <option value="low_battery">Low Battery</option>
              <option value="error">Error</option>
              <option value="unassigned">Unassigned</option>
            </select>
            <select id="device-type-filter" onchange="loadDevices()" class="text-sm border border-gray-200 rounded-lg px-3 py-2">
              <option value="">All Types</option>
              <option value="pendant">Pendant</option>
              <option value="watch">Watch</option>
              <option value="hub">Hub/Base Unit</option>
              <option value="sensor_door">Door Sensor</option>
              <option value="sensor_motion">Motion Sensor</option>
              <option value="sensor_bed">Bed Sensor</option>
              <option value="sensor_fall">Fall Sensor</option>
            </select>
          </div>
          <button onclick="openModal('device-modal')" class="bg-blue-800 hover:bg-blue-900 text-white px-4 py-2 text-sm rounded-lg flex items-center gap-2 write-only">
            <i class="fas fa-plus"></i> Add Device
          </button>
        </div>
        <div id="devices-content">
          <div class="flex items-center justify-center h-64 text-gray-400">
            <i class="fas fa-spinner fa-spin text-3xl"></i>
          </div>
        </div>
      </div>

      <!-- USERS PAGE -->
      <div id="page-users" class="page p-6">
        <div class="flex items-center justify-between mb-5">
          <p class="text-gray-500 text-sm">Manage staff accounts and access roles.</p>
          <button onclick="openModal('user-modal')" class="bg-blue-800 hover:bg-blue-900 text-white px-4 py-2 text-sm rounded-lg flex items-center gap-2">
            <i class="fas fa-user-plus"></i> Add User
          </button>
        </div>
        <div id="users-content">
          <div class="flex items-center justify-center h-64 text-gray-400">
            <i class="fas fa-spinner fa-spin text-3xl"></i>
          </div>
        </div>
      </div>

    </div>
  </div>

  <!-- MODALS -->

  <!-- Alert Detail Modal -->
  <div id="alert-detail-modal" class="modal-overlay hidden">
    <div class="modal-box w-full max-w-2xl">
      <div id="alert-detail-content"></div>
    </div>
  </div>

  <!-- Client Detail Modal -->
  <div id="client-detail-modal" class="modal-overlay hidden">
    <div class="modal-box w-full max-w-2xl">
      <div id="client-detail-content"></div>
    </div>
  </div>

  <!-- Client Create/Edit Modal -->
  <div id="client-modal" class="modal-overlay hidden">
    <div class="modal-box">
      <div class="p-6">
        <div class="flex items-center justify-between mb-5">
          <h3 class="text-lg font-semibold text-gray-800">Add Client</h3>
          <button onclick="closeModal('client-modal')" class="text-gray-400 hover:text-gray-600"><i class="fas fa-times text-xl"></i></button>
        </div>
        <form id="client-form" class="space-y-4">
          <div class="grid grid-cols-2 gap-4">
            <div class="col-span-2">
              <label class="block text-sm font-medium text-gray-700 mb-1">Full Name *</label>
              <input type="text" name="full_name" required class="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none">
            </div>
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-1">Date of Birth</label>
              <input type="date" name="dob" class="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none">
            </div>
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-1">Status</label>
              <select name="status" class="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none">
                <option value="active">Active</option>
                <option value="on_hold">On Hold</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-1">Phone (Primary)</label>
              <input type="tel" name="phone_primary" class="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none">
            </div>
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-1">Risk Level</label>
              <select name="risk_level" class="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none">
                <option value="low">Low</option>
                <option value="medium" selected>Medium</option>
                <option value="high">High</option>
              </select>
            </div>
            <div class="col-span-2">
              <label class="block text-sm font-medium text-gray-700 mb-1">Address</label>
              <input type="text" name="address_line1" placeholder="Address line 1" class="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none mb-2">
              <div class="grid grid-cols-3 gap-2">
                <input type="text" name="town" placeholder="Town" class="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none">
                <input type="text" name="parish" placeholder="Parish" class="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none">
                <input type="text" name="postcode" placeholder="Postcode" class="border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none">
              </div>
            </div>
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-1">Emergency Contact Name</label>
              <input type="text" name="emergency_contact_name" class="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none">
            </div>
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-1">Emergency Contact Phone</label>
              <input type="tel" name="emergency_contact_phone" class="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none">
            </div>
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-1">Service Package</label>
              <input type="text" name="service_package" placeholder="e.g. Premium Response" class="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none">
            </div>
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-1">EC Relationship</label>
              <input type="text" name="emergency_contact_relationship" placeholder="e.g. Son, Daughter" class="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none">
            </div>
            <div class="col-span-2">
              <label class="block text-sm font-medium text-gray-700 mb-1">Clinical Notes</label>
              <textarea name="clinical_notes" rows="2" class="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none" placeholder="Relevant medical/clinical information..."></textarea>
            </div>
          </div>
          <div class="flex justify-end gap-3 pt-2">
            <button type="button" onclick="closeModal('client-modal')" class="px-4 py-2 text-sm border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50">Cancel</button>
            <button type="submit" class="px-4 py-2 text-sm bg-blue-800 text-white rounded-lg hover:bg-blue-900">Save Client</button>
          </div>
        </form>
      </div>
    </div>
  </div>

  <!-- Device Create Modal -->
  <div id="device-modal" class="modal-overlay hidden">
    <div class="modal-box">
      <div class="p-6">
        <div class="flex items-center justify-between mb-5">
          <h3 class="text-lg font-semibold text-gray-800">Add Device</h3>
          <button onclick="closeModal('device-modal')" class="text-gray-400 hover:text-gray-600"><i class="fas fa-times text-xl"></i></button>
        </div>
        <form id="device-form" class="space-y-4">
          <div class="grid grid-cols-2 gap-4">
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-1">Device ID *</label>
              <input type="text" name="device_id" required placeholder="e.g. DEV-013" class="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none">
            </div>
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-1">Device Type *</label>
              <select name="device_type" required class="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none">
                <option value="">Select type...</option>
                <option value="pendant">Pendant</option>
                <option value="watch">Watch</option>
                <option value="hub">Hub/Base Unit</option>
                <option value="sensor_door">Door Sensor</option>
                <option value="sensor_motion">Motion Sensor</option>
                <option value="sensor_bed">Bed Sensor</option>
                <option value="sensor_fall">Fall Sensor</option>
                <option value="base_unit">Base Unit</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-1">Serial Number</label>
              <input type="text" name="serial_number" class="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none">
            </div>
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-1">Manufacturer</label>
              <input type="text" name="manufacturer" placeholder="e.g. Tunstall, Tynetec" class="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none">
            </div>
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-1">Model</label>
              <input type="text" name="model" class="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none">
            </div>
            <div>
              <label class="block text-sm font-medium text-gray-700 mb-1">Activation Date</label>
              <input type="date" name="activation_date" class="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none">
            </div>
            <div class="col-span-2">
              <label class="block text-sm font-medium text-gray-700 mb-1">Notes</label>
              <textarea name="notes" rows="2" class="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none"></textarea>
            </div>
          </div>
          <div class="flex justify-end gap-3 pt-2">
            <button type="button" onclick="closeModal('device-modal')" class="px-4 py-2 text-sm border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50">Cancel</button>
            <button type="submit" class="px-4 py-2 text-sm bg-blue-800 text-white rounded-lg hover:bg-blue-900">Add Device</button>
          </div>
        </form>
      </div>
    </div>
  </div>

  <!-- Device Detail Modal -->
  <div id="device-detail-modal" class="modal-overlay hidden">
    <div class="modal-box w-full max-w-2xl">
      <div id="device-detail-content"></div>
    </div>
  </div>

  <!-- User Create Modal -->
  <div id="user-modal" class="modal-overlay hidden">
    <div class="modal-box">
      <div class="p-6">
        <div class="flex items-center justify-between mb-5">
          <h3 class="text-lg font-semibold text-gray-800">Add User</h3>
          <button onclick="closeModal('user-modal')" class="text-gray-400 hover:text-gray-600"><i class="fas fa-times text-xl"></i></button>
        </div>
        <form id="user-form" class="space-y-4">
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">Full Name *</label>
            <input type="text" name="name" required class="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none">
          </div>
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">Email Address *</label>
            <input type="email" name="email" required class="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none">
          </div>
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">Role *</label>
            <select name="role" required class="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none">
              <option value="ops">Operations / Clinical</option>
              <option value="readonly">Read Only</option>
              <option value="admin">Admin</option>
            </select>
          </div>
          <div>
            <label class="block text-sm font-medium text-gray-700 mb-1">Password *</label>
            <input type="password" name="password" required minlength="8" class="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none" placeholder="Min 8 characters">
          </div>
          <div class="flex justify-end gap-3 pt-2">
            <button type="button" onclick="closeModal('user-modal')" class="px-4 py-2 text-sm border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50">Cancel</button>
            <button type="submit" class="px-4 py-2 text-sm bg-blue-800 text-white rounded-lg hover:bg-blue-900">Create User</button>
          </div>
        </form>
      </div>
    </div>
  </div>

  <!-- Toast -->
  <div id="toast" class="fixed bottom-4 right-4 z-50 hidden">
    <div id="toast-inner" class="px-4 py-3 rounded-xl shadow-xl text-sm font-medium text-white flex items-center gap-2">
      <i id="toast-icon" class="fas fa-check-circle"></i>
      <span id="toast-msg"></span>
    </div>
  </div>

  <script src="/static/app.js"></script>
</body>
</html>`
}

export default app
