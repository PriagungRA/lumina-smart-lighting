import { Activity, Radio, ShieldCheck, Sun, Zap } from 'lucide-react'
import { lazy, Suspense } from 'react'
import { Card, CardTitle, MetricCard, PageHeading } from '../components/ui'
import { fmtUptime } from '../utils/classnames'
import { useLuminaStore } from '../stores/useLuminaStore'
import { useModeHistory } from '../stores/useModeHistory'
const LuxChart = lazy(() => import('../components/Charts').then((module) => ({ default: module.LuxChart })))
const ChartLoading = () => <div className="chart-loading" role="status">Loading chart…</div>

export default function Monitoring() {
  const telemetry = useLuminaStore((state) => state.telemetry)
  const history = useModeHistory()
  const received = useLuminaStore((state) => state.telemetryReceived)
  const mode = useLuminaStore((state) => state.mode)
  const connection = useLuminaStore((state) => state.connection)
  const sensorStatuses = useLuminaStore((state) => state.sensorStatuses)
  const deviceAvailability = useLuminaStore((state) => state.deviceAvailability)
  const status = mode === 'simulation' ? 'demo' : connection
  const statusName = status === 'connected' ? 'CONNECTED' : status === 'error' ? 'ERROR' : status === 'connecting' ? 'CONNECTING' : status === 'demo' ? 'DEMO' : 'DISCONNECTED'
  const sensors = [['INA226', 'Power monitor', sensorStatuses.ina226], ['BH1750', 'Ambient light', sensorStatuses.bh1750], ['AS7341', 'Spectral sensor', sensorStatuses.as7341], ['ESP32', 'Device presence', deviceAvailability]] as const
  return <><PageHeading eyebrow="MONITORING" title="System monitoring" description="Keep an eye on performance, power and your room’s light levels." action={<span className={`live-label status-${status}`}><i/>{statusName}</span>}/><div className="metric-grid monitoring-metrics"><MetricCard icon={Radio} label="Voltage" value={received ? telemetry.voltage.toFixed(2) : '—'} unit="V" tone="blue"/><MetricCard icon={Activity} label="Current" value={received ? telemetry.current.toFixed(2) : '—'} unit="A" tone="green"/><MetricCard icon={Zap} label="Power" value={received ? telemetry.power.toFixed(2) : '—'} unit="W" tone="gold"/><MetricCard icon={Sun} label="Illuminance" value={received ? telemetry.lux.toLocaleString() : '—'} unit="lux" tone="amber"/></div><div className="monitor-grid"><Card><div className="chart-card-head"><CardTitle icon={Sun} label="Illuminance history" hint="Ambient light level over recent samples"/><span className="chart-legend"><i/> Lux</span></div><div className="chart-summary"><strong>{received ? telemetry.lux.toLocaleString() : '—'} <small>lux</small></strong><span className="summary-positive">{received ? `Updated ${new Date(telemetry.timestamp).toLocaleTimeString()}` : 'No readings yet'}</span></div><Suspense fallback={<ChartLoading/>}><LuxChart points={history.slice(-400)}/></Suspense></Card><Card><CardTitle icon={Radio} label="Sensor health" hint="Reported module and device status"/><div className="sensor-list">{sensors.map(([name, detail, sensorStatus], index) => { const label = sensorStatus === 'unknown' ? 'NOT REPORTED' : sensorStatus.toUpperCase(); return <div className="sensor-row" key={name}><div className={`sensor-icon sensor-${index}`}><Radio size={15}/></div><div><b>{name}</b><span>{detail}</span></div><span className={`sensor-state sensor-${sensorStatus}`}><i/>{label}</span></div> })}</div><div className="uptime-box"><span>DEVICE UPTIME</span><b>{mode === 'simulation' ? fmtUptime(telemetry.uptime) : telemetry.uptime ? fmtUptime(telemetry.uptime) : '—'}</b></div><div className="sensor-last-updated"><ShieldCheck size={13}/>Last updated {received ? new Date(telemetry.timestamp).toLocaleString() : '—'}</div></Card></div><p className="data-note"><ShieldCheck size={14}/>{mode === 'simulation' ? 'DEMO values are generated locally and are not sensor measurements.' : connection === 'connected' && received ? 'Readings are reported by the connected MQTT broker. Sensor connection indicators require firmware telemetry.' : 'Waiting for telemetry from the ESP32. No live sensor readings are shown.'}</p></>
}
