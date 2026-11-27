import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { HashRouter, NavLink, Route, Routes } from 'react-router-dom'
import { BarChart3, ChevronDown, CircleHelp, Gauge, LayoutDashboard, Lightbulb, Menu, MoreHorizontal, Radio, Settings as SettingsIcon, Sun, X } from 'lucide-react'
import { useLuminaStore } from './stores/useLuminaStore'
import { SimulationService } from './services/simulation/simulationService'
import { cn } from './utils/classnames'
import type { HistoryPoint, SensorStatus } from './types'
import { getExpiredDeviceAvailability, getExpiredSensorStatuses } from './services/mqtt/sensorFreshness'

const Overview = lazy(() => import('./pages/Overview'))
const Lighting = lazy(() => import('./pages/Lighting'))
const Monitoring = lazy(() => import('./pages/Monitoring'))
const Spectrum = lazy(() => import('./pages/Spectrum'))
const History = lazy(() => import('./pages/History'))
const Settings = lazy(() => import('./pages/Settings'))
const simulation = new SimulationService()
const navItems = [
  { to: '/', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/lighting', label: 'Lighting control', icon: Lightbulb },
  { to: '/monitoring', label: 'Monitoring', icon: Gauge },
  { to: '/spectrum', label: 'Spectrum analysis', icon: BarChart3 },
  { to: '/history', label: 'History & analytics', icon: Radio },
  { to: '/settings', label: 'Settings', icon: SettingsIcon },
]

function AppShell() {
  const [mobileOpen, setMobileOpen] = useState(false)
  const mode = useLuminaStore((state) => state.mode)
  const commandRevision = useLuminaStore((state) => state.commandRevision)
  const connection = useLuminaStore((state) => state.connection)
  const deviceId = useLuminaStore((state) => state.deviceId)
  const brokerUrl = useLuminaStore((state) => state.brokerUrl)
  const connectionRequest = useLuminaStore((state) => state.connectionRequest)
  const setLampFromDevice = useLuminaStore((state) => state.setLampFromDevice)
  const setTelemetry = useLuminaStore((state) => state.setTelemetry)
  const setSpectrum = useLuminaStore((state) => state.setSpectrum)
  const setSensorStatus = useLuminaStore((state) => state.setSensorStatus)
  const resetReadings = useLuminaStore((state) => state.resetReadings)
  const setDeviceAvailability = useLuminaStore((state) => state.setDeviceAvailability)
  const setCommandAcknowledgement = useLuminaStore((state) => state.setCommandAcknowledgement)
  const setProtocolError = useLuminaStore((state) => state.setProtocolError)
  const addHistory = useLuminaStore((state) => state.addHistory)
  const setConnection = useLuminaStore((state) => state.setConnection)
  const lastCommandRevision = useRef(commandRevision)

  useEffect(() => {
    if (mode === 'simulation') {
      window.luminaMqtt?.disconnect()
      window.luminaMqtt = undefined
      setConnection('disconnected')
      const now = Date.now()
      setDeviceAvailability('demo', now)
      setSensorStatus('ina226', 'demo', now); setSensorStatus('bh1750', 'demo', now); setSensorStatus('as7341', 'demo', now)
      const tick = () => {
        const state = useLuminaStore.getState()
        const sample = simulation.sample(state.lamp)
        setTelemetry(sample.telemetry); setSpectrum(sample.spectrum, sample.telemetry.timestamp)
      }
      const saveHistory = () => {
        const state = useLuminaStore.getState()
        const sample = simulation.sample(state.lamp)
        setTelemetry(sample.telemetry); setSpectrum(sample.spectrum, sample.telemetry.timestamp)
        addHistory(simulation.historyPoint(state.lamp, sample))
      }
      tick(); saveHistory()
      const liveTimer = window.setInterval(tick, 3000)
      const historyTimer = window.setInterval(saveHistory, 60_000)
      return () => { window.clearInterval(liveTimer); window.clearInterval(historyTimer) }
    }
    resetReadings()
    setDeviceAvailability('unknown')
    setSensorStatus('ina226', 'unknown'); setSensorStatus('bh1750', 'unknown'); setSensorStatus('as7341', 'unknown')
    if (!/^wss?:\/\//i.test(brokerUrl.trim()) || !/^[A-Za-z0-9_-]+$/.test(deviceId.trim())) { setConnection('error'); return }
    const controller = new AbortController()
    setConnection('connecting')
    import('./services/mqtt/mqttService').then(({ LuminaMqttService }) => {
      if (controller.signal.aborted) return
      const service = new LuminaMqttService()
      window.luminaMqtt = service
      const credentials = useLuminaStore.getState()
      service.connect({ url: brokerUrl.trim(), deviceId: deviceId.trim(), username: credentials.username, password: credentials.password }, {
        onStatus: setConnection,
        onState: setLampFromDevice,
        onTelemetry: (patch) => {
          setTelemetry(patch)
          setSensorStatus('ina226', 'connected', patch.timestamp); setSensorStatus('bh1750', 'connected', patch.timestamp)
          const state = useLuminaStore.getState()
          const timestamp = patch.timestamp
          const lamp = state.deviceState?.lamp ?? state.lamp
          const point: HistoryPoint = { ...patch, timestamp, brightness: lamp.brightness, cct: lamp.cct, isOn: lamp.power }
          addHistory(point)
        },
        onSpectrum: (data) => { setSpectrum(data.channels, data.timestamp); setSensorStatus('as7341', 'connected', data.timestamp) },
        onAvailability: (availability, timestamp) => setDeviceAvailability(availability, timestamp),
        onDeviceStatus: (data) => { if (data.deviceAvailability) setDeviceAvailability(data.deviceAvailability, data.timestamp); for (const [sensor, status] of Object.entries(data.sensors) as ['ina226'|'bh1750'|'as7341', SensorStatus][]) setSensorStatus(sensor, status, data.timestamp) },
        onSensorStatus: (sensor, status, timestamp) => setSensorStatus(sensor, status, timestamp),
        onCommandAcknowledgement: setCommandAcknowledgement,
        onProtocolError: setProtocolError,
      })
    }).catch(() => { if (!controller.signal.aborted) setConnection('error') })
    return () => {
      controller.abort()
      window.luminaMqtt?.disconnect()
      window.luminaMqtt = undefined
    }
  }, [mode, brokerUrl, deviceId, connectionRequest, setConnection, setTelemetry, setSpectrum, setSensorStatus, setDeviceAvailability, addHistory, setLampFromDevice, setCommandAcknowledgement, setProtocolError, resetReadings])

  useEffect(() => {
    if (mode !== 'hardware') return
    const refresh = () => {
      if (document.hidden) return
      const state = useLuminaStore.getState(); const now = Date.now()
      for (const [sensor, status] of Object.entries(getExpiredSensorStatuses(state.sensorStatuses, state.sensorLastSeen, now)) as ['ina226'|'bh1750'|'as7341', SensorStatus][]) if (status !== state.sensorStatuses[sensor]) setSensorStatus(sensor, status)
      const availability = getExpiredDeviceAvailability(state.deviceAvailability, state.deviceLastSeen, now)
      if (availability && availability !== state.deviceAvailability) setDeviceAvailability(availability)
    }
    refresh(); const timer = window.setInterval(refresh, 1000)
    document.addEventListener('visibilitychange', refresh)
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', refresh) }
  }, [mode, setSensorStatus, setDeviceAvailability])

  useEffect(() => {
    if (mode !== 'hardware') { lastCommandRevision.current = commandRevision; return }
    if (connection !== 'connected' || commandRevision === lastCommandRevision.current) return
    lastCommandRevision.current = commandRevision
    window.luminaMqtt?.publishCommand(deviceId, useLuminaStore.getState().lamp, { onCommandAcknowledgement: setCommandAcknowledgement })
  }, [mode, connection, deviceId, commandRevision, setCommandAcknowledgement])

  const connected = mode === 'simulation' || connection === 'connected'
  const connectionLabel = mode === 'simulation' ? 'Simulation mode' : connection === 'connected' ? 'Broker connected' : connection === 'connecting' ? 'Connecting' : connection === 'error' ? 'Connection error' : 'Disconnected'
  return <div className="app-frame">
    {mobileOpen && <button className="mobile-scrim" onClick={() => setMobileOpen(false)} aria-label="Close navigation"/>}
    <aside className={cn('sidebar', mobileOpen && 'sidebar-open')}>
      <div className="brand"><div className="brand-mark"><Sun size={20} strokeWidth={2.2}/></div><div><strong>LUMINA</strong><span>SMART LIGHTING</span></div><button className="icon-button sidebar-close" onClick={() => setMobileOpen(false)} aria-label="Close sidebar"><X size={18}/></button></div>
      <div className="workspace-pill"><div className="workspace-avatar">S</div><div><b>Studio workspace</b><span>Personal space</span></div><ChevronDown size={14}/></div>
      <div className="nav-caption">WORKSPACE</div>
      <nav className="main-nav" aria-label="Main navigation">{navItems.map(({ to, label, icon: Icon, end }) => <NavLink key={to} to={to} end={end} onClick={() => setMobileOpen(false)} className={({ isActive }) => cn('nav-link', isActive && 'active')}><Icon size={18}/><span>{label}</span>{label === 'Monitoring' && <i className="nav-live"/>}</NavLink>)}</nav>
      <div className="sidebar-bottom"><div className="sidebar-help"><div className="help-icon"><CircleHelp size={17}/></div><div><b>Need a hand?</b><span>Explore the quick guide</span></div><ChevronDown size={14}/></div><div className="user-profile"><div className="user-avatar">R</div><div className="user-copy"><b>Rizky</b><span>Project workspace</span></div><MoreHorizontal size={17}/></div></div>
    </aside>
    <div className="main-column"><header className="topbar"><div className="top-left"><button className="icon-button mobile-menu" onClick={() => setMobileOpen(true)} aria-label="Open navigation"><Menu size={19}/></button><span className="breadcrumb-muted">Workspace</span><span className="crumb-slash">/</span><strong>Lighting system</strong></div><div className="top-actions"><div className={cn('connection-pill', connected ? 'online' : connection === 'connecting' ? 'connecting' : 'offline')} title={mode === 'hardware' && connection === 'connected' ? 'Broker connection only; ESP32 presence is separate.' : undefined}><span className="status-dot"/>{connectionLabel}</div><button className="icon-button top-icon" aria-label="Help"><CircleHelp size={17}/></button><div className="top-avatar">R</div></div></header>
      {mode === 'simulation' && <div className="demo-ribbon"><span className="demo-dot"/><b>DEMO MODE</b><span>Values are generated locally and are not sensor measurements.</span><NavLink to="/settings">Settings <span>→</span></NavLink></div>}
      <main className="page-wrap"><Suspense fallback={<div className="page-loading" role="status">Loading page…</div>}><Routes><Route path="/" element={<Overview/>}/><Route path="/lighting" element={<Lighting/>}/><Route path="/monitoring" element={<Monitoring/>}/><Route path="/spectrum" element={<Spectrum/>}/><Route path="/history" element={<History/>}/><Route path="/settings" element={<Settings/>}/><Route path="*" element={<Overview/>}/></Routes></Suspense></main>
      <footer className="footer"><span>© 2026 LUMINA Smart Lighting</span><span><i/> {mode === 'simulation' ? 'Demo environment' : connectionLabel}</span><span>Prototype v0.2.0</span></footer>
    </div>
  </div>
}

declare global { interface Window { luminaMqtt?: import('./services/mqtt/mqttService').LuminaMqttService } }
export default function App() { return <HashRouter><AppShell/></HashRouter> }
