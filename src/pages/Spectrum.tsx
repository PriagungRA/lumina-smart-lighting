import { BarChart3, Radio } from 'lucide-react'
import { lazy, Suspense } from 'react'
import { Card, CardTitle, PageHeading } from '../components/ui'
import { cn } from '../utils/classnames'
import { useLuminaStore } from '../stores/useLuminaStore'
const SpectrumChart = lazy(() => import('../components/Charts').then((module) => ({ default: module.SpectrumChart })))

export default function Spectrum() {
  const spectrum = useLuminaStore((state) => state.spectrum)
  const mode = useLuminaStore((state) => state.mode)
  const connection = useLuminaStore((state) => state.connection)
  const timestamp = useLuminaStore((state) => state.spectrumTimestamp)
  const received = useLuminaStore((state) => state.spectrumReceived)
  const data = Object.entries(spectrum).map(([name, value]) => ({ name: name.toUpperCase(), value }))
  const maximum = Math.max(1, ...data.map((item) => item.value))
  return <><PageHeading eyebrow="SPECTRAL DATA" title="Spectrum analysis" description="Compare raw response across the eight reported AS7341 channels." action={<span className={cn('connection-pill', mode === 'simulation' ? 'connecting' : connection === 'connected' ? 'online' : 'offline')}><span className="status-dot"/>{mode === 'simulation' ? 'SIMULATION' : connection.toUpperCase()}</span>}/><Card className="spectrum-card"><div className="chart-card-head"><CardTitle icon={BarChart3} label="Spectral response" hint="AS7341 multi-channel sensor · raw channel values"/><span className="period-button">{received ? `Sample ${new Date(timestamp).toLocaleTimeString()}` : 'No sample yet'}</span></div>{received ? <Suspense fallback={<div className="spectrum-chart"><div className="chart-loading">Loading chart…</div></div>}><SpectrumChart spectrum={spectrum}/></Suspense> : <div className="spectrum-chart"><div className="chart-loading">Waiting for spectrum data.</div></div>}<div className="spectrum-channels">{data.map((item, index) => <div key={item.name} title={`${item.name}: ${received ? item.value : '—'} raw counts`}><i className={`spectrum-color spectrum-${index}`}/><span>{item.name}</span><b>{received ? item.value : '—'} <small>counts</small></b></div>)}</div><div className="channel-comparison" aria-label="Channel value comparison">{data.map((item, index) => <div key={item.name} title={`${item.name}: ${received ? item.value : '—'}`}><span>{item.name}</span><i className={`comparison-fill spectrum-${index}`} style={{ width: `${(item.value / maximum) * 100}%` }}/></div>)}</div></Card><div className="sensor-explainer"><div className="explainer-icon"><Radio size={18}/></div><div><b>About this measurement</b><p>{mode === 'simulation' ? 'These SIMULATION values are generated for interface preview; no AS7341 is connected.' : 'Values are raw relative sensor counts. They are not calibrated spectral irradiance or laboratory measurements.'}</p></div><span className="demo-tag">{mode === 'simulation' ? 'SIMULATION' : 'RAW COUNTS'}</span></div></>
}
