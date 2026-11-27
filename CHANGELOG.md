# Changelog

## [1.0.1] - 2026-11-28

Same dashboard and firmware as 1.0.0. The release now contains only the files below; 1.0.0 also attached two Docker build logs by mistake.

### Downloads
| File | Contents |
| --- | --- |
| `lumina-web.zip` | Built dashboard for any static web server |
| `lumina-firmware-offline.bin` | ESP32 image, flash at `0x0`. No Wi-Fi or MQTT configured; hotspot `LUMINA`, password `ganti-password-ini` |
| `SHA256SUMS.txt` | Checksums of the files above |

Docker image: `ghcr.io/priagungra/lumina-smart-lighting:1.0.1`

## [1.0.0] - 2026-11-28

First release for the real lamp.

### Web dashboard
- Two pages: **Lamp** and **Connection**
- Brightness dial, brightness and color temperature sliders, Warm / Natural / Cool buttons and five scenes
- Colors and glow follow the lamp state
- Phone-portrait layout with a bottom navigation bar
- Controls stay locked until the lamp is online; a failed command returns the view to the confirmed state
- Removed the simulation mode and the sensor pages until sensors are part of the build

### Firmware
- Two PWM channels for a 12 V CCT strip and three physical buttons
- Local control page over the ESP32 hotspot or the same Wi-Fi
- MQTT over TLS with state confirmation, heartbeat and last will

### Downloads
| File | Contents |
| --- | --- |
| `lumina-web.zip` | Built dashboard for any static web server |
| `lumina-firmware-offline.bin` | ESP32 image, flash at `0x0`. No Wi-Fi or MQTT configured; hotspot `LUMINA`, password `ganti-password-ini` |
| `SHA256SUMS.txt` | Checksums of the files above |

Docker image: `ghcr.io/priagungra/lumina-smart-lighting:1.0.0`
