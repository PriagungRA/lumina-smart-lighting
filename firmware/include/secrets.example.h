// Salin file ini menjadi secrets.h lalu isi. secrets.h tidak ikut diupload.
#pragma once

// WiFi 2,4 GHz. Kosongkan SSID untuk memakai hotspot ESP saja.
#define WIFI_SSID ""
#define WIFI_PASSWORD ""

// Hotspot yang dipancarkan ESP. Password minimal 8 karakter.
#define AP_SSID "LUMINA"
#define AP_PASSWORD "ganti-password-ini"

// Broker MQTT (EMQX Cloud). Kosongkan MQTT_HOST untuk mematikan MQTT.
#define MQTT_HOST ""  // contoh: "abc123.ala.asia-southeast1.emqxsl.com"
#define MQTT_PORT 8883
#define MQTT_USERNAME ""
#define MQTT_PASSWORD ""

// Harus sama dengan Device ID di halaman Settings web.
#define DEVICE_ID "lumina-desk-01"
