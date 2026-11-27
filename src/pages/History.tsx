import { useMemo, useState } from 'react'
import { Activity, Lightbulb, ShieldCheck, Sun, Zap } from 'lucide-react'
import { lazy, Suspense } from 'react'
import { Card, CardTitle, MetricCard, PageHeading } from '../components/ui'
import { useLuminaStore } from '../stores/useLuminaStore'
import { useModeHistory } from '../stores/useModeHistory'
const PowerChart = lazy(() => import('../components/Charts').then((module) => ({ default: module.PowerChart })))
const LuxChart = lazy(() => import('../components/Charts').then((module) => ({ default: module.LuxChart })))
const ControlChart = lazy(() => import('../components/Charts').then((module) => ({ default: module.ControlChart })))
const ChartLoading = () => <div className="chart-loading" role="status">Loading chart…</div>
type Range = '1h' | '24h' | '7d'
const rangeMs: Record<Range, number> = { '1h': 3_600_000, '24h': 86_400_000, '7d': 604_800_000 }
const csvCell = (value: string | number | boolean) => `"${String(value).replaceAll('"', '""')}"`

export default function History() {
  const history = useModeHistory()
  const activity = useLuminaStore((state) => state.activity)
  const now = history.at(-1)?.timestamp ?? 0
  const [range, setRange] = useState<Range>('1h')
  const points = useMemo(() => history.filter((point) => point.timestamp >= now - rangeMs[range]), [history, range, now])
  const latest = points.at(-1)
  const exportCsv = () => {
    const headings = ['timestamp_iso', 'is_on', 'brightness_percent', 'cct_kelvin', 'voltage_v', 'current_a', 'power_w', 'illuminance_lux']
    const rows = points.map((point) => [new Date(point.timestamp).toISOString(), point.isOn, point.brightness, point.cct, point.voltage, point.current, point.power, point.lux].map((value) => csvCell(value)).join(','))
    const blob = new Blob([[headings.join(','), ...rows].join('\r\n')], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a'); anchor.href = url; anchor.download = `lumina-history-${range}.csv`; anchor.click(); window.setTimeout(() => URL.revokeObjectURL(url), 0)
  }
  return <><PageHeading eyebrow="ANALYTICS" title="History & analytics" description="Review readings and activity saved in this browser." action={<button className="button button-subtle" onClick={exportCsv} disabled={points.length === 0}>Export CSV</button>}/><div className="history-toolbar"><div className="range-tabs" aria-label="History time range">{(['1h', '24h', '7d'] as Range[]).map((item) => <button key={item} className={range === item ? 'range-selected' : ''} aria-pressed={range === item} onClick={() => setRange(item)}>{item === '1h' ? '1 hour' : item === '24h' ? '24 hours' : '7 days'}</button>)}</div><span className="storage-chip"><ShieldCheck size={14}/> {history.length.toLocaleString()} local samples</span></div><div className="history-summary"><MetricCard icon={Zap} label="Latest power" value={latest ? latest.power.toFixed(1) : '—'} unit="W" tone="gold"/><MetricCard icon={Sun} label="Latest illuminance" value={latest ? latest.lux.toLocaleString() : '—'} unit="lux" tone="amber"/><MetricCard icon={Lightbulb} label="Latest brightness" value={latest ? String(latest.brightness) : '—'} unit="%" tone="blue"/><MetricCard icon={Activity} label="Latest CCT" value={latest ? latest.cct.toLocaleString() : '—'} unit="K" tone="green"/></div>{points.length === 0 ? <Card><div className="empty-note">No readings in this time range yet. Keep the dashboard open to collect local samples.</div></Card> : <div className="history-charts"><Card className="history-chart-card"><CardTitle icon={Zap} label="Power history" hint="Watts · time ordered"/><Suspense fallback={<ChartLoading/>}><PowerChart points={points}/></Suspense></Card><Card className="history-chart-card"><CardTitle icon={Sun} label="Illuminance history" hint="Lux · time ordered"/><Suspense fallback={<ChartLoading/>}><LuxChart points={points}/></Suspense></Card><Card className="history-chart-card"><CardTitle icon={Lightbulb} label="Brightness history" hint="Percent · time ordered"/><Suspense fallback={<ChartLoading/>}><ControlChart points={points} field="brightness"/></Suspense></Card><Card className="history-chart-card"><CardTitle icon={Activity} label="CCT history" hint="Kelvin · time ordered"/><Suspense fallback={<ChartLoading/>}><ControlChart points={points} field="cct"/></Suspense></Card></div>}<div className="section-heading history-heading"><div><h2>Activity log</h2><p>Control changes and device state updates.</p></div></div><Card className="activity-list">{activity.length === 0 ? <div className="empty-note">No activity recorded yet.</div> : activity.map((event) => <div className="activity-row" key={event.id}><div className="activity-symbol"><Activity size={15}/></div><div className="activity-copy"><b>{event.label}</b><span>{event.detail}</span></div><time dateTime={new Date(event.timestamp).toISOString()}>{new Date(event.timestamp).toLocaleString()}</time></div>)}</Card><p className="data-note"><ShieldCheck size={14}/>History is stored in this browser only, capped at 10,080 samples. 7-day view depends on how long data has been collected on this browser.</p></>
}
