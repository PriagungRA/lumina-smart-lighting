import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Cloud, Eye, EyeOff, Hash, Lightbulb, Link2, Lock, Smartphone, Tag, User } from 'lucide-react'
import { useLuminaStore } from '../stores/useLuminaStore'
import { useLinkState } from '../stores/useLinkState'

/** Keyboard HP tidak boleh mengubah huruf besar atau mengoreksi isian ini. */
const exact = { autoCapitalize: 'none', autoCorrect: 'off', spellCheck: false } as const

export default function Connection() {
  const link = useLinkState()
  const requested = useLuminaStore((state) => state.connectionRequest > 0)
  const connection = useLuminaStore((state) => state.connection)
  const brokerUrl = useLuminaStore((state) => state.brokerUrl)
  const username = useLuminaStore((state) => state.username)
  const password = useLuminaStore((state) => state.password)
  const deviceId = useLuminaStore((state) => state.deviceId)
  const deviceName = useLuminaStore((state) => state.deviceName)
  const protocolError = useLuminaStore((state) => state.protocolError)
  const setSetting = useLuminaStore((state) => state.setSetting)
  const connect = useLuminaStore((state) => state.connect)
  const disconnect = useLuminaStore((state) => state.disconnect)
  const [validationError, setValidationError] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const brokerReady = requested && connection === 'connected'

  const submit = (event: FormEvent) => {
    event.preventDefault()
    setValidationError('')
    let parsed: URL
    try { parsed = new URL(brokerUrl.trim()) } catch { setValidationError('Enter a valid broker WebSocket URL.'); return }
    if (parsed.protocol !== 'ws:' && parsed.protocol !== 'wss:') { setValidationError('The URL must use ws:// or wss://.'); return }
    if (!/^[A-Za-z0-9_-]+$/.test(deviceId.trim())) { setValidationError('Use letters, numbers, hyphens or underscores in the device ID.'); return }
    setSetting('brokerUrl', brokerUrl.trim())
    setSetting('deviceId', deviceId.trim())
    connect()
  }

  return <div className="narrow">
    <div className="page-title"><h1>Connection</h1><p>Link this page to your lamp.</p></div>

    <div className={`card route tone-${link.tone}`}>
      <div className="route-map" aria-hidden="true">
        <div className="route-node is-on"><span><Smartphone size={22}/></span><b>This device</b></div>
        <i className={`route-link ${brokerReady ? 'is-on' : requested && connection !== 'error' ? 'is-busy' : ''}`}/>
        <div className={`route-node ${brokerReady ? 'is-on' : ''}`}><span><Cloud size={22}/></span><b>Broker</b></div>
        <i className={`route-link ${link.ready ? 'is-on' : brokerReady ? 'is-busy' : ''}`}/>
        <div className={`route-node ${link.ready ? 'is-on' : ''}`}><span><Lightbulb size={22}/></span><b>Lamp</b></div>
      </div>
      <p className="feedback" role="status"><b>{link.label}.</b> {link.hint}</p>
      {link.ready && <Link to="/" className="button button-primary button-wide">Control the lamp →</Link>}
    </div>

    <form className="card form" onSubmit={submit} noValidate>
      <label className="field"><span>Broker WebSocket URL</span><span className="input-wrap"><Link2 size={18}/><input {...exact} inputMode="url" placeholder="wss://your-broker:8084/mqtt" value={brokerUrl} onChange={(event) => { setSetting('brokerUrl', event.target.value); setValidationError('') }} aria-invalid={Boolean(validationError)}/></span></label>
      <label className="field"><span>Username</span><span className="input-wrap"><User size={18}/><input {...exact} name="username" autoComplete="username" value={username} onChange={(event) => setSetting('username', event.target.value)}/></span></label>
      <label className="field"><span>Password</span><span className="input-wrap"><Lock size={18}/><input {...exact} type={showPassword ? 'text' : 'password'} name="password" autoComplete="current-password" value={password} onChange={(event) => setSetting('password', event.target.value)}/><button type="button" className="reveal" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? 'Hide password' : 'Show password'}>{showPassword ? <EyeOff size={18}/> : <Eye size={18}/>}</button></span><small>This page does not save the password. Your browser may offer to.</small></label>
      <div className="field-row">
        <label className="field"><span>Device ID</span><span className="input-wrap"><Hash size={18}/><input {...exact} value={deviceId} onChange={(event) => setSetting('deviceId', event.target.value)}/></span><small>Same as DEVICE_ID in the firmware.</small></label>
        <label className="field"><span>Lamp name</span><span className="input-wrap"><Tag size={18}/><input value={deviceName} onChange={(event) => setSetting('deviceName', event.target.value)}/></span></label>
      </div>

      {validationError && <p className="feedback tone-bad" role="alert">{validationError}</p>}
      {protocolError && <p className="feedback tone-bad" role="alert">Invalid MQTT message: {protocolError}</p>}

      <div className="form-actions">
        <button type="submit" className="button button-primary">{requested ? 'Reconnect' : 'Connect'}</button>
        {requested && <button type="button" className="button" onClick={disconnect}>Disconnect</button>}
      </div>
    </form>
  </div>
}
