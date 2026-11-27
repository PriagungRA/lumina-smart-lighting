import type { CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { BookOpen, Check, Coffee, Flame, Lightbulb, LoaderCircle, Moon, PlugZap, Power, Smartphone, Snowflake, Sun, SunMedium, Target, TriangleAlert } from 'lucide-react'
import { useLuminaStore } from '../stores/useLuminaStore'
import { useLinkState } from '../stores/useLinkState'
import { cctMix, colorButtons, colorName, lightColor, presets } from '../utils/lighting'
import type { CommandAcknowledgement } from '../types'

const colorIcons = [Flame, Sun, Snowflake]
const sceneIcons = [Moon, BookOpen, Coffee, Target, SunMedium]
const noticeIcons = { idle: PlugZap, wait: LoaderCircle, bad: TriangleAlert, ok: Check }
/** 40 garis kecil sepanjang busur 270 derajat (pathLength 100). */
const dialTicks = `${Array(40).fill('0.3 1.575').join(' ')} 0 100`

function commandMessage({ status, detail }: CommandAcknowledgement) {
  if (status === 'pending' || status === 'superseded') return { text: 'Sending to lamp…', tone: 'wait' }
  if (status === 'acknowledged') return { text: 'Confirmed by lamp', tone: 'ok' }
  if (status === 'timeout') return { text: 'No reply from lamp. Try again.', tone: 'bad' }
  if (status === 'error') return { text: detail ?? 'Command failed', tone: 'bad' }
  return { text: 'Ready', tone: 'ok' }
}

/** Cincin penunjuk brightness; bagian bawahnya terbuka untuk tombol daya. */
function DialRing({ value }: { value: number }) {
  return <svg className="dial-ring" viewBox="0 0 240 240" aria-hidden="true">
    <g transform="rotate(135 120 120)">
      <circle className="dial-ticks" cx="120" cy="120" r="90" pathLength="100" strokeDasharray={dialTicks}/>
      <circle className="dial-track" cx="120" cy="120" r="108" pathLength="100" strokeDasharray="75 100"/>
      {value > 0 && <circle className="dial-value" cx="120" cy="120" r="108" pathLength="100" style={{ strokeDasharray: `${value * 0.75} 100` }}/>}
    </g>
  </svg>
}

export default function Control() {
  const link = useLinkState()
  const lamp = useLuminaStore((state) => state.lamp)
  const setLamp = useLuminaStore((state) => state.setLamp)
  const deviceName = useLuminaStore((state) => state.deviceName)
  const acknowledgement = useLuminaStore((state) => state.commandAcknowledgement)
  const activity = useLuminaStore((state) => state.activity)
  const mix = cctMix(lamp.cct)
  const lit = link.ready && lamp.power
  const message = commandMessage(acknowledgement)
  const NoticeIcon = noticeIcons[link.tone]

  return <>
    <h1 className="visually-hidden">Lamp control</h1>
    {!link.ready && <div className={`notice tone-${link.tone}`}>
      <span className="notice-icon"><NoticeIcon size={22}/></span>
      <div><b>{link.label}</b><p>{link.hint}</p></div>
      {link.tone !== 'wait' && <Link to="/connection" className="button button-primary">{link.tone === 'idle' ? 'Connect' : 'Check connection'}</Link>}
    </div>}
    <div className="control-layout">
      <fieldset className="card lamp-card" disabled={!link.ready}>
        <div className={`lamp-stage ${lit ? 'is-lit' : ''}`}>
          <span className="lamp-name">{deviceName}</span>
          <div className="dial">
            <DialRing value={lit ? lamp.brightness : 0}/>
            <div className="lamp-summary">
              {!link.ready ? <><strong>—</strong><span>{link.label}</span></>
                : !lamp.power ? <><strong>Off</strong><span>Tap to turn on</span></>
                  : <><strong>{lamp.brightness}<small>%</small></strong><span>{colorName(lamp.cct)}</span><em>{lamp.cct.toLocaleString()} K</em></>}
            </div>
            <button className="power-button" onClick={() => setLamp({ power: !lamp.power })} aria-pressed={lamp.power} aria-label={`Turn light ${lamp.power ? 'off' : 'on'}`}><Power size={30} strokeWidth={2.4}/></button>
          </div>
        </div>

        <label className="slider">
          <span className="slider-head"><b>Brightness</b><strong>{lamp.brightness}%</strong></span>
          <span className="bright-wrap"><input className="range range-bright" type="range" min="0" max="100" value={lamp.brightness} onChange={(event) => setLamp({ brightness: +event.target.value })} aria-label="Brightness" aria-valuetext={`${lamp.brightness}%`} style={{ '--p': lamp.brightness / 100 } as CSSProperties}/><Sun size={20} className={lamp.brightness > 12 ? 'on-fill' : ''}/></span>
        </label>

        <label className="slider">
          <span className="slider-head"><b>Color temperature</b><strong>{lamp.cct.toLocaleString()} K</strong></span>
          <input className="range range-cct" type="range" min="2700" max="6500" step="50" value={lamp.cct} onChange={(event) => setLamp({ cct: +event.target.value })} aria-label="Color temperature" aria-valuetext={`${lamp.cct} Kelvin`}/>
        </label>

        <div className="color-buttons">{colorButtons.map((item, index) => { const Icon = colorIcons[index]; return <button key={item.name} className="choice color-choice" style={{ '--tile': lightColor(item.cct) } as CSSProperties} aria-pressed={lit && lamp.cct === item.cct} onClick={() => setLamp({ cct: item.cct, power: true })}><span className="orb"><Icon size={20}/></span><b>{item.name}</b><small>{item.cct} K</small></button> })}</div>

        <div className="mix">
          <div className="mix-bar" aria-hidden="true"><i style={{ width: `${mix.warm}%` }}/><i style={{ width: `${mix.cool}%` }}/></div>
          <p className="mix-line"><span>Warm white {mix.warm}%</span><span>Cool white {mix.cool}%</span></p>
        </div>
        {link.ready && <p className={`command-status tone-${message.tone}`} role="status"><i/>{message.text}</p>}
      </fieldset>

      <div className="side-column">
        <fieldset className="card" disabled={!link.ready}>
          <h2>Scenes</h2>
          <div className="scene-grid">{presets.map((preset, index) => {
            const Icon = sceneIcons[index]
            const selected = lit && lamp.cct === preset.cct && lamp.brightness === preset.brightness
            return <button key={preset.name} className="choice scene" style={{ '--tile': lightColor(preset.cct) } as CSSProperties} aria-pressed={selected} onClick={() => setLamp({ cct: preset.cct, brightness: preset.brightness, power: true })}>
              <span className="scene-icon"><Icon size={20}/></span>
              {selected && <Check size={16} className="scene-check"/>}
              <b>{preset.name}</b><small>{preset.brightness}% · {preset.cct} K</small>
            </button>
          })}</div>
        </fieldset>

        {activity.length > 0 && <section className="card">
          <h2>Recent changes</h2>
          <ul className="activity">{activity.map((event) => <li key={event.id}><span className="activity-icon">{event.label === 'Changed from web' ? <Smartphone size={17}/> : <Lightbulb size={17}/>}</span><div><b>{event.label}</b><span>{event.detail}</span></div><time dateTime={new Date(event.timestamp).toISOString()}>{new Date(event.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</time></li>)}</ul>
        </section>}
      </div>
    </div>
  </>
}
