import { useEffect, useRef, type CSSProperties } from 'react'
import { HashRouter, Link, NavLink, Route, Routes } from 'react-router-dom'
import { Lightbulb, Sun, Wifi } from 'lucide-react'
import Control from './pages/Control'
import Connection from './pages/Connection'
import { useLuminaStore } from './stores/useLuminaStore'
import { useLinkState } from './stores/useLinkState'
import { lightColor } from './utils/lighting'
import { getExpiredDeviceAvailability } from './services/mqtt/deviceFreshness'
import type { LuminaMqttService } from './services/mqtt/mqttService'

const navItems = [
  { to: '/', label: 'Lamp', icon: Lightbulb },
  { to: '/connection', label: 'Connection', icon: Wifi },
]

function NavTabs({ className }: { className: string }) {
  return <nav className={className} aria-label="Main navigation">{navItems.map(({ to, label, icon: Icon }) => <NavLink key={to} to={to} end><Icon size={20}/><span>{label}</span></NavLink>)}</nav>
}

/** Menjaga sambungan MQTT tetap hidup walau pengguna berpindah halaman. */
function useMqttLink() {
  const connectionRequest = useLuminaStore((state) => state.connectionRequest)
  const commandRevision = useLuminaStore((state) => state.commandRevision)
  const link = useRef<{ service: LuminaMqttService; deviceId: string }>(undefined)
  const lastCommandRevision = useRef(commandRevision)

  useEffect(() => {
    if (connectionRequest === 0) return
    const { brokerUrl, deviceId, username, password, resetDevice, setConnection, setLampFromDevice, setDeviceAvailability, setCommandAcknowledgement, setProtocolError } = useLuminaStore.getState()
    const controller = new AbortController()
    resetDevice()
    setConnection('connecting')
    import('./services/mqtt/mqttService').then(({ LuminaMqttService }) => {
      if (controller.signal.aborted) return
      const service = new LuminaMqttService()
      link.current = { service, deviceId }
      service.connect({ url: brokerUrl, deviceId, username, password }, {
        onStatus: setConnection,
        onState: setLampFromDevice,
        onAvailability: setDeviceAvailability,
        onCommandAcknowledgement: setCommandAcknowledgement,
        onProtocolError: setProtocolError,
      })
    }).catch(() => { if (!controller.signal.aborted) setConnection('error') })
    return () => {
      controller.abort()
      link.current?.service.disconnect()
      link.current = undefined
    }
  }, [connectionRequest])

  useEffect(() => {
    if (commandRevision === lastCommandRevision.current) return
    lastCommandRevision.current = commandRevision
    const { lamp, setCommandAcknowledgement } = useLuminaStore.getState()
    link.current?.service.publishCommand(link.current.deviceId, lamp, { onCommandAcknowledgement: setCommandAcknowledgement })
  }, [commandRevision])

  useEffect(() => {
    if (connectionRequest === 0) return
    const refresh = () => {
      if (document.hidden) return
      const { deviceAvailability, deviceLastSeen, setDeviceAvailability } = useLuminaStore.getState()
      const expired = getExpiredDeviceAvailability(deviceAvailability, deviceLastSeen, Date.now())
      if (expired) setDeviceAvailability(expired)
    }
    const timer = window.setInterval(refresh, 1000)
    document.addEventListener('visibilitychange', refresh)
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', refresh) }
  }, [connectionRequest])
}

function AppShell() {
  useMqttLink()
  const link = useLinkState()
  const lamp = useLuminaStore((state) => state.lamp)
  // Seluruh tampilan ikut warna dan terang lampu.
  const ambience = { '--light': lightColor(lamp.cct), '--glow': link.ready && lamp.power ? 0.3 + lamp.brightness / 145 : 0.1 } as CSSProperties
  return <div className="app" style={ambience}>
    <header className="topbar">
      <div className="topbar-inner">
        <Link to="/" className="brand"><span className="brand-mark"><Sun size={20} strokeWidth={2.4}/></span><span><strong>LUMINA</strong><small>Smart lighting</small></span></Link>
        <NavTabs className="top-tabs"/>
        <Link to="/connection" className={`pill tone-${link.tone}`} role="status"><i/>{link.label}</Link>
      </div>
    </header>
    <main className="page"><Routes><Route path="/connection" element={<Connection/>}/><Route path="*" element={<Control/>}/></Routes></main>
    <NavTabs className="bottom-tabs"/>
  </div>
}

export default function App() { return <HashRouter><AppShell/></HashRouter> }
