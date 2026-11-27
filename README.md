# LUMINA — IoT Smart CCT Lighting

LUMINA is a responsive web dashboard prototype for tunable-white lighting. It provides local lighting controls, demo telemetry, monitoring, raw spectrum visualization, browser-local history, and an MQTT-over-WebSocket integration for a future ESP32.

## Architecture

The React pages use reusable UI and a Zustand store. `SimulationService` produces explicitly labeled demo values. In Hardware Mode, `LuminaMqttService` connects through a browser WebSocket endpoint and treats broker connection, ESP32 availability, sensor status, and command acknowledgement as separate states. The ESP32 firmware remains the source of physical state.

```text
Pages and reusable UI ? Zustand store ? SimulationService
                                  +-- LuminaMqttService ? WebSocket broker ? ESP32
```

React Router pages and chart/MQTT code are split into on-demand chunks. Stack: React 19, TypeScript, Vite, React Router, Zustand, MQTT.js, Recharts, and Lucide.

## Install and run

Requires Node.js 20.19+ or 22.12+ and npm.

```bash
npm install
npm run dev
npm run lint
npm test
npm run build
```

## Simulation Mode

Simulation Mode is the default and requires no device or broker. The configurable default model assumes a 24V supply and 24W maximum LED output; those values are software assumptions, not confirmed hardware specifications. Brightness scales modeled power and lux, CCT influences simulated channel distribution, and OFF produces zero output. All generated samples are DEMO/SIMULATION data, never sensor readings. History is written in the browser and retained up to 10,080 points; repeated samples and out-of-order timestamps are rejected. Device name, ID, and broker URL are saved locally. MQTT username/password remain in memory only.

## MQTT contract

Hardware Mode accepts `ws://` or `wss://` broker endpoints (not raw `mqtt://` TCP endpoints). The browser uses a clean session and reconnects every three seconds. Commands are throttled, QoS 1, non-retained. A command remains pending until `/state` echoes its `command_id`; a publish callback means broker acceptance only, not physical execution. Missing device acknowledgement times out. Incoming messages are validated and older timestamped state/telemetry/spectrum/status messages are ignored.

| Topic | Direction | QoS / retain | Contract |
| --- | --- | --- | --- |
| `lumina/{deviceId}/command` | Web ? ESP32 | 1 / no | `{command_id,timestamp,type:"lighting_control",data:{power,brightness,cct}}` |
| `lumina/{deviceId}/state` | ESP32 ? Web | 1 / recommended retained | `{device_id,timestamp,command_id?,power,brightness,cct,ww_pwm?,cw_pwm?}` |
| `lumina/{deviceId}/telemetry` | ESP32 ? Web | 0 / no | `{device_id,timestamp,voltage,current,power,lux,uptime}` |
| `lumina/{deviceId}/spectrum` | ESP32 ? Web | 0 / no | `{device_id,timestamp,channels:{violet,blue,cyan,green,yellow,orange,red,nir}}` |
| `lumina/{deviceId}/availability` | ESP32 ? Web | 1 / yes (LWT) | `online`/`offline` text or timestamped JSON |
| `lumina/{deviceId}/status` | ESP32 ? Web | 1 / optional retained | `{device_id,timestamp,availability?,sensors:{ina226,bh1750,as7341}}` |

Timestamps accept epoch seconds, epoch milliseconds, or ISO-8601. Spectrum channels must be integer counts in the 0–65535 range. Availability and module health are separate; connected sensor status becomes stale after configurable frontend defaults (INA226/BH1750 20s, AS7341 30s, device 45s). Firmware should publish its own sensor status timestamps at an appropriate cadence and configure broker LWT for device availability.

Use TLS, broker authentication, and topic ACLs for real hardware. Never put private credentials in `VITE_` variables or public demo brokers.

## Hardware boundary and limitations

This repository contains web software only. No firmware, wiring, sensor calibration, MQTT broker, or physical device is included. The topic schema is an integration contract that must be implemented by ESP32 firmware. The frontend has not been tested against a real broker or hardware. AS7341 values are raw relative counts, not calibrated irradiance or a laboratory spectrum. LocalStorage is browser/origin-specific, limited, and not a durable database.
