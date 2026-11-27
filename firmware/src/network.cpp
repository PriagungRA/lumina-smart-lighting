#include "network.h"

#include <Arduino.h>
#include <ArduinoJson.h>
#include <ESPmDNS.h>
#include <WebServer.h>
#include <WiFi.h>

#include "lamp.h"
#include "mqtt_link.h"
#include "secrets.h"
#include "web_page.h"

namespace {

// Mencoba terlalu sering membuat hotspot ikut tidak stabil.
constexpr uint32_t WIFI_RETRY_MS = 30000;

WebServer server(80);
uint32_t lastWifiAttempt = 0;
bool wifiWasConnected = false;

bool useStation() { return strlen(WIFI_SSID) > 0; }

void sendState() {
  const LampState &lamp = lampGet();
  JsonDocument doc;
  doc["power"] = lamp.power;
  doc["brightness"] = lamp.brightness;
  doc["cct"] = lamp.cct;
  doc["wifi"] = WiFi.status() == WL_CONNECTED;
  doc["mqtt"] = mqttIsConnected();
  String payload;
  serializeJson(doc, payload);
  server.sendHeader("Cache-Control", "no-store");
  server.send(200, "application/json", payload);
}

// Membaca argumen angka. false hanya kalau argumen ada tetapi tidak valid.
bool readNumber(const char *name, long minimum, long maximum, long &value) {
  if (!server.hasArg(name)) return true;
  const String text = server.arg(name);
  char *end = nullptr;
  const long parsed = strtol(text.c_str(), &end, 10);
  if (text.length() == 0 || *end != '\0' || parsed < minimum || parsed > maximum) return false;
  value = parsed;
  return true;
}

void handleSetState() {
  const LampState &lamp = lampGet();
  long power = lamp.power;
  long brightness = lamp.brightness;
  long cct = lamp.cct;
  if (!readNumber("power", 0, 1, power) || !readNumber("brightness", 0, 100, brightness) ||
      !readNumber("cct", CCT_MIN, CCT_MAX, cct)) {
    server.send(400, "text/plain", "Nilai tidak valid");
    return;
  }
  lampSet({power == 1, uint8_t(brightness), uint16_t(cct)});
  sendState();
}

}  // namespace

void networkBegin() {
  WiFi.persistent(false);
  WiFi.mode(useStation() ? WIFI_AP_STA : WIFI_AP);

  if (WiFi.softAP(AP_SSID, AP_PASSWORD)) {
    Serial.printf("Hotspot \"%s\" aktif, buka http://%s\n", AP_SSID,
                  WiFi.softAPIP().toString().c_str());
  } else {
    Serial.println("Hotspot gagal: AP_PASSWORD minimal 8 karakter");
  }

  if (useStation()) {
    WiFi.setAutoReconnect(false);
    WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
    lastWifiAttempt = millis();
    Serial.printf("Menghubungkan ke WiFi \"%s\"\n", WIFI_SSID);
  }

  configTime(0, 0, "pool.ntp.org", "time.google.com");

  if (MDNS.begin("lumina")) MDNS.addService("http", "tcp", 80);

  server.on("/", HTTP_GET, [] { server.send_P(200, "text/html", WEB_PAGE); });
  server.on("/api/state", HTTP_GET, sendState);
  server.on("/api/state", HTTP_POST, handleSetState);
  server.onNotFound([] { server.send(404, "text/plain", "Tidak ditemukan"); });
  server.begin();
}

void networkLoop() {
  server.handleClient();
  if (!useStation()) return;

  const bool isConnected = WiFi.status() == WL_CONNECTED;
  if (isConnected != wifiWasConnected) {
    wifiWasConnected = isConnected;
    if (isConnected) {
      Serial.printf("WiFi tersambung, buka http://%s atau http://lumina.local\n",
                    WiFi.localIP().toString().c_str());
    } else {
      Serial.println("WiFi terputus");
      lastWifiAttempt = millis();
    }
  }
  if (!isConnected && millis() - lastWifiAttempt >= WIFI_RETRY_MS) {
    lastWifiAttempt = millis();
    WiFi.disconnect();
    WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  }
}
