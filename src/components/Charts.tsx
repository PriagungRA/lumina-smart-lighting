import { useMemo } from 'react'
import { Area, AreaChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useModeHistory } from '../stores/useModeHistory'
import type { HistoryPoint, Spectrum } from '../types'

const tooltipStyle = { background: '#171a1e', border: '1px solid #30353c', borderRadius: 10, fontSize: 12 }
const formatTime = (timestamp: number) => new Date(timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })

export function PowerChart({ compact = false, points }: { compact?: boolean; points?: HistoryPoint[] }) {
  const storeHistory = useModeHistory()
  const history = points ?? storeHistory
  const data = useMemo(() => history.slice(compact ? -60 : -400).map((point) => ({ time: formatTime(point.timestamp), power: point.power, timestamp: point.timestamp })), [history, compact])
  return <div className={`chart-wrap ${compact ? 'chart-compact' : ''}`}><ResponsiveContainer width="100%" height="100%"><AreaChart data={data} margin={{ top: 8, right: 6, left: -20, bottom: 0 }}><defs><linearGradient id="powerFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#d0b67c" stopOpacity={0.24}/><stop offset="100%" stopColor="#d0b67c" stopOpacity={0}/></linearGradient></defs><CartesianGrid stroke="#252a30" vertical={false}/><XAxis dataKey="time" tickLine={false} axisLine={false} tick={{ fill: '#737983', fontSize: 10 }} minTickGap={28}/><YAxis tickLine={false} axisLine={false} tick={{ fill: '#737983', fontSize: 10 }} tickFormatter={(value) => `${value}W`}/><Tooltip contentStyle={tooltipStyle} labelStyle={{ color: '#a7abb1' }} formatter={(value) => [`${Number(value).toFixed(2)} W`, 'Power']}/><Area type="monotone" dataKey="power" stroke="#cfb577" strokeWidth={2} fill="url(#powerFill)" isAnimationActive={false}/></AreaChart></ResponsiveContainer>{data.length === 0 && <ChartEmpty/>}</div>
}

export function LuxChart({ points }: { points: HistoryPoint[] }) {
  const data = useMemo(() => points.map((point) => ({ time: formatTime(point.timestamp), lux: point.lux })), [points])
  return <div className="chart-wrap"><ResponsiveContainer width="100%" height="100%"><LineChart data={data} margin={{ top: 8, right: 6, left: -20, bottom: 0 }}><CartesianGrid stroke="#252a30" vertical={false}/><XAxis dataKey="time" tickLine={false} axisLine={false} tick={{ fill: '#737983', fontSize: 10 }} minTickGap={28}/><YAxis tickLine={false} axisLine={false} tick={{ fill: '#737983', fontSize: 10 }}/><Tooltip contentStyle={tooltipStyle}/><Line type="monotone" dataKey="lux" name="Illuminance" stroke="#d3b77d" strokeWidth={2} dot={false} isAnimationActive={false}/></LineChart></ResponsiveContainer>{data.length === 0 && <ChartEmpty/>}</div>
}

export function ControlChart({ points, field }: { points: HistoryPoint[]; field: 'brightness' | 'cct' }) {
  const data = useMemo(() => points.map((point) => ({ time: formatTime(point.timestamp), value: point[field] })), [points, field])
  const label = field === 'brightness' ? 'Brightness' : 'CCT'
  const suffix = field === 'brightness' ? '%' : ' K'
  return <div className="chart-wrap"><ResponsiveContainer width="100%" height="100%"><LineChart data={data} margin={{ top: 8, right: 6, left: -20, bottom: 0 }}><CartesianGrid stroke="#252a30" vertical={false}/><XAxis dataKey="time" tickLine={false} axisLine={false} tick={{ fill: '#737983', fontSize: 10 }} minTickGap={28}/><YAxis tickLine={false} axisLine={false} tick={{ fill: '#737983', fontSize: 10 }} tickFormatter={(value) => `${value}${suffix}`}/><Tooltip contentStyle={tooltipStyle} formatter={(value) => [`${value}${suffix}`, label]}/><Line type="monotone" dataKey="value" name={label} stroke="#c9b176" strokeWidth={2} dot={false} isAnimationActive={false}/></LineChart></ResponsiveContainer>{data.length === 0 && <ChartEmpty/>}</div>
}

export function SpectrumChart({ spectrum }: { spectrum: Spectrum }) {
  const data = Object.entries(spectrum).map(([name, value]) => ({ name: name.toUpperCase(), value }))
  return <div className="spectrum-chart"><ResponsiveContainer width="100%" height="100%"><AreaChart data={data} margin={{ top: 20, right: 12, left: -16, bottom: 4 }}><defs><linearGradient id="spectrumFill" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stopColor="#8d6dbe" stopOpacity={0.22}/><stop offset="34%" stopColor="#6c9b9a" stopOpacity={0.18}/><stop offset="68%" stopColor="#d2b875" stopOpacity={0.18}/><stop offset="100%" stopColor="#ba766e" stopOpacity={0.18}/></linearGradient></defs><CartesianGrid stroke="#252a30" vertical={false}/><XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ fill: '#92979f', fontSize: 11 }}/><YAxis tickLine={false} axisLine={false} tick={{ fill: '#737983', fontSize: 10 }}/><Tooltip contentStyle={tooltipStyle} formatter={(value) => [`${value} counts`, 'Raw channel value']}/><Area type="monotone" dataKey="value" stroke="#cbb47e" strokeWidth={2} fill="url(#spectrumFill)" isAnimationActive={false}/></AreaChart></ResponsiveContainer></div>
}
function ChartEmpty() { return <div className="chart-empty">Waiting for readings to build a chart.</div> }
