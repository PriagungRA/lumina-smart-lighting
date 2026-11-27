# LUMINA — Smart CCT Lighting

[![CI](https://github.com/PriagungRA/lumina-smart-lighting/actions/workflows/ci.yml/badge.svg)](https://github.com/PriagungRA/lumina-smart-lighting/actions/workflows/ci.yml)
[![Deploy](https://github.com/PriagungRA/lumina-smart-lighting/actions/workflows/deploy.yml/badge.svg)](https://github.com/PriagungRA/lumina-smart-lighting/actions/workflows/deploy.yml)
[![Release](https://img.shields.io/github/v/release/PriagungRA/lumina-smart-lighting)](https://github.com/PriagungRA/lumina-smart-lighting/releases/latest)

An ESP32 tunable-white lamp (warm + cool white) that you can control from three places: physical buttons, a page served by the ESP32 on the local network, and a web dashboard that works over the internet through MQTT.

**Live dashboard:** <https://priagungra.github.io/lumina-smart-lighting/>

<p>
  <img src=".github/images/lamp-warm.png" width="31%" alt="Lamp page with warm white light">
  <img src=".github/images/lamp-cool.png" width="31%" alt="Lamp page with cool white light">
  <img src=".github/images/connection.png" width="31%" alt="Connection page">
</p>

## Features

- Power, brightness (0–100%) and color temperature (2700–6500 K)
- Warm / Natural / Cool buttons that match the three physical buttons, plus five scenes
- The dashboard follows the real lamp state, including changes made with the buttons
- Every web command is confirmed by the lamp, or reported as unanswered after 5 seconds
- Controls stay locked until the lamp is online
- Local control page on the ESP32 that works without internet
- Designed for phones in portrait, also usable on desktop

## How it works

```mermaid
flowchart LR
  W["Web dashboard"] <-- "MQTT over WebSocket (TLS)" --> B["MQTT broker"]
  B <-- "MQTT over TLS" --> E["ESP32"]
  P["Phone on the same Wi-Fi"] -- "HTTP" --> E
  K["3 push buttons"] --> E
  E -- "2 x PWM" --> M["2 x MOSFET"] --> L["12 V CCT LED strip"]
```

## Hardware

| Part | Notes |
| --- | --- |
| ESP32 dev board (WROOM-32E / 32UE) | 32UE needs an external antenna |
| 12 V CCT LED strip | Common positive, separate warm and cool negatives |
| 12 V power supply (S-360-12) | Fit a fuse on the output; start at 7.5 A |
| 2 x LR7843 MOSFET module | One per white channel |
| LM2596 buck converter | Set to 5.0 V **before** connecting the ESP32 |
| 3 x push button | Between the GPIO and GND |

| From | To |
| --- | --- |
| PSU +V → fuse | LED +, VIN+ of both MOSFET modules, LM2596 IN+ |
| PSU −V | VIN− of both modules, LM2596 IN− |
| LED warm − | OUT− of module 1 |
| LED cool − | OUT− of module 2 |
| GPIO16 and GND | PWM and GND of module 1 (warm white) |
| GPIO17 and GND | PWM and GND of module 2 (cool white) |
| LM2596 5 V and GND | ESP32 VIN and GND |
| GPIO25 / GPIO26 / GPIO27 | Warm / Natural / Cool button → GND |

> **Safety:** the power supply has exposed mains terminals. Check its input voltage selector, connect protective earth and cover the terminals. Disconnect the 5 V feed from the LM2596 while the ESP32 is on USB.

## Getting started

### 1. Firmware

Requires [PlatformIO](https://platformio.org/).

```bash
cd firmware
cp include/secrets.example.h include/secrets.h   # then fill in Wi-Fi and MQTT
pio run -t upload
pio device monitor
```

`secrets.h` is ignored by git. A step-by-step guide in Indonesian is in [firmware/PANDUAN.md](firmware/PANDUAN.md).

The [latest release](https://github.com/PriagungRA/lumina-smart-lighting/releases/latest) also has a prebuilt **offline** image (no Wi-Fi or MQTT configured) for trying the buttons and the local page:

```bash
pip install esptool
python -m esptool --chip esp32 --port COM7 write-flash 0x0 lumina-firmware-offline.bin
```

Replace `COM7` with your port. It starts a hotspot named `LUMINA` with the password `ganti-password-ini`; open `http://192.168.4.1`. That password is public, so use your own build for anything permanent.

### 2. MQTT broker

Use any broker with TLS (port 8883), secure WebSocket (usually port 8084, path `/mqtt`) and username/password authentication. The firmware trusts the ISRG Root X1/X2 and DigiCert Global Root G2 certificates (`firmware/include/ca_certs.h`).

### 3. Web dashboard

| Option | How |
| --- | --- |
| Hosted | Open the [live dashboard](https://priagungra.github.io/lumina-smart-lighting/) |
| Docker | `docker run --rm -p 8080:80 ghcr.io/priagungra/lumina-smart-lighting:latest`, then open `http://localhost:8080` |
| Static files | Serve the contents of `lumina-web.zip` from the release with any web server |
| Development | `npm install`, then `npm run dev` |

On the **Connection** page enter the broker WebSocket URL (`wss://your-broker:8084/mqtt`), username, password and the device ID from `secrets.h`. The URL, device ID and lamp name are remembered in the browser; the page does not save the username or password.

## Local control

| How | Address |
| --- | --- |
| ESP32 hotspot `LUMINA` | `http://192.168.4.1` |
| Same Wi-Fi as the ESP32 | IP shown in the serial monitor, or `http://lumina.local` |

API: `GET /api/state` and `POST /api/state` with `power` (0/1), `brightness` and `cct`. The local page has no login, so anyone on that network can use it.

The serial monitor (115200 baud) also accepts a number from 0 to 100 to set the brightness.

## MQTT contract

Topics are `lumina/{deviceId}/...`.

| Topic | Direction | QoS / retain | Payload |
| --- | --- | --- | --- |
| `command` | Web → ESP32 | 1 / no | `{command_id, timestamp, type: "lighting_control", data: {power, brightness, cct}}` |
| `state` | ESP32 → Web | 1 / yes | `{device_id, timestamp, command_id?, power, brightness, cct, ww_pwm, cw_pwm}` |
| `availability` | ESP32 → Web | 1 / yes | `online` every 15 s; `offline` as last will |
| `status` | ESP32 → broker | 1 / yes | Sensor placeholders (`offline`); not used by the dashboard |

- `state` repeats the `command_id` of the command it answers.
- Timestamps are epoch milliseconds from NTP and always increase.
- The dashboard treats the lamp as offline after 45 s without a heartbeat.
- The ESP32 ignores retained commands.

## Lamp behaviour

- Starts switched off at 30% and 4000 K
- A button sets its color temperature and turns the lamp on; pressing the active button again turns it off
- PWM at 500 Hz, 10-bit: `cool = (cct − 2700) / 3800`, `warm duty = brightness × (1 − cool)`, `cool duty = brightness × cool`

## Development

Requires Node.js 20.19+ or 22.12+.

```bash
npm run dev      # local server
npm run lint
npm test
npm run build    # output in dist/
```

```text
src/
  pages/           Lamp and Connection pages
  services/mqtt/   MQTT client and payload validation
  stores/          Zustand store
  utils/           Color and connection status helpers
firmware/          PlatformIO project for the ESP32
```

Stack: React 19, TypeScript, Vite, React Router, Zustand, MQTT.js and Lucide. Firmware: Arduino on ESP32, the ESP-IDF MQTT client and ArduinoJson.

Pushing to `main` tests and deploys the dashboard to GitHub Pages. Pushing a `v*` tag builds a release and publishes the Docker image.

## Not included

There are no sensors yet, so the dashboard shows no power, light or spectrum readings. See [CHANGELOG.md](CHANGELOG.md) for what changed between versions.
