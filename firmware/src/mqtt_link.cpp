// Koneksi ke broker MQTT. Topik dan payload mengikuti
// src/services/mqtt/mqttContract.ts di web.
//
// Memakai klien MQTT bawaan ESP-IDF yang berjalan di task sendiri, supaya
// tombol tetap responsif saat broker atau internet bermasalah.
#include "mqtt_link.h"

#include <Arduino.h>
#include <ArduinoJson.h>
#include <WiFi.h>
#include <mqtt_client.h>
#include <sys/time.h>

#include "ca_certs.h"
#include "lamp.h"
#include "secrets.h"

namespace {

constexpr uint32_t HEARTBEAT_MS = 15000;  // web menganggap basi setelah 45 detik
constexpr time_t TIME_VALID_AFTER = 1700000000;

struct Command {
  LampState lamp;
  char id[64];
};

const String root = String("lumina/") + DEVICE_ID;
const String topicCommand = root + "/command";
const String topicState = root + "/state";
const String topicAvailability = root + "/availability";
const String topicStatus = root + "/status";
const String brokerUri = String("mqtts://") + MQTT_HOST + ":" + MQTT_PORT;

esp_mqtt_client_handle_t client = nullptr;
QueueHandle_t commandQueue = nullptr;
volatile bool connected = false;
volatile bool needAnnounce = false;
uint32_t lastHeartbeat = 0;

// Epoch milidetik, selalu naik: web mengabaikan timestamp yang tidak lebih baru.
uint64_t timestampMs() {
  static uint64_t last = 0;
  timeval tv;
  gettimeofday(&tv, nullptr);
  uint64_t now = uint64_t(tv.tv_sec) * 1000 + tv.tv_usec / 1000;
  if (now <= last) now = last + 1;
  last = now;
  return now;
}

void publish(const String &topic, const char *payload) {
  esp_mqtt_client_publish(client, topic.c_str(), payload, 0, 1, 1);
}

// Dipanggil dari task MQTT: hanya validasi, penerapan dilakukan di loop().
void queueCommand(const char *data, int length) {
  JsonDocument doc;
  if (deserializeJson(doc, data, length)) {
    Serial.println("Perintah MQTT ditolak: JSON rusak");
    return;
  }
  const char *type = doc["type"] | "";
  const char *id = doc["command_id"] | "";
  JsonVariantConst power = doc["data"]["power"];
  JsonVariantConst brightness = doc["data"]["brightness"];
  JsonVariantConst cct = doc["data"]["cct"];

  const bool valid = strcmp(type, "lighting_control") == 0 && id[0] != '\0' &&
                     strlen(id) < sizeof(Command::id) && power.is<bool>() &&
                     brightness.is<float>() && brightness.as<float>() >= 0 &&
                     brightness.as<float>() <= 100 && cct.is<float>() &&
                     cct.as<float>() >= CCT_MIN && cct.as<float>() <= CCT_MAX;
  if (!valid) {
    Serial.println("Perintah MQTT ditolak: isi tidak sesuai");
    return;
  }

  Command command = {};
  command.lamp.power = power.as<bool>();
  command.lamp.brightness = lroundf(brightness.as<float>());
  command.lamp.cct = lroundf(cct.as<float>());
  strlcpy(command.id, id, sizeof(command.id));
  xQueueOverwrite(commandQueue, &command);  // hanya perintah terbaru yang dipakai
}

void onMqttEvent(void *, esp_event_base_t, int32_t eventId, void *eventData) {
  auto *event = static_cast<esp_mqtt_event_handle_t>(eventData);
  switch (static_cast<esp_mqtt_event_id_t>(eventId)) {
    case MQTT_EVENT_CONNECTED:
      esp_mqtt_client_subscribe(event->client, topicCommand.c_str(), 1);
      connected = true;
      needAnnounce = true;
      Serial.println("MQTT tersambung");
      break;
    case MQTT_EVENT_DISCONNECTED:
      if (connected) Serial.println("MQTT terputus");
      connected = false;
      break;
    case MQTT_EVENT_DATA:
      // Perintah retained atau terpotong diabaikan.
      if (!event->retain && event->data_len == event->total_data_len) {
        queueCommand(event->data, event->data_len);
      }
      break;
    case MQTT_EVENT_ERROR:
      Serial.println("MQTT error: cek host, username, password, dan internet");
      break;
    default:
      break;
  }
}

void startClient() {
  esp_mqtt_client_config_t config = {};
  config.uri = brokerUri.c_str();
  config.username = MQTT_USERNAME;
  config.password = MQTT_PASSWORD;
  config.cert_pem = CA_CERTS;
  config.keepalive = 30;
  config.network_timeout_ms = 5000;
  config.lwt_topic = topicAvailability.c_str();
  config.lwt_msg = "offline";
  config.lwt_qos = 1;
  config.lwt_retain = 1;

  client = esp_mqtt_client_init(&config);
  if (!client) {
    Serial.println("MQTT gagal disiapkan");
    return;
  }
  esp_mqtt_client_register_event(
      client, static_cast<esp_mqtt_event_id_t>(ESP_EVENT_ANY_ID), onMqttEvent, nullptr);
  esp_mqtt_client_start(client);
  Serial.printf("Menghubungkan MQTT ke %s\n", brokerUri.c_str());
}

// Belum ada sensor, jadi telemetry dan spectrum tidak dikirim.
void publishSensorStatus() {
  JsonDocument doc;
  doc["device_id"] = DEVICE_ID;
  doc["timestamp"] = timestampMs();
  JsonObject sensors = doc["sensors"].to<JsonObject>();
  sensors["ina226"] = "offline";
  sensors["bh1750"] = "offline";
  sensors["as7341"] = "offline";
  char payload[192];
  serializeJson(doc, payload);
  publish(topicStatus, payload);
}

}  // namespace

void mqttBegin() {
  commandQueue = xQueueCreate(1, sizeof(Command));
  if (strlen(MQTT_HOST) == 0) Serial.println("MQTT dimatikan (MQTT_HOST kosong)");
}

void mqttLoop() {
  if (!client) {
    // Tunggu WiFi dan jam dari NTP sebelum menyambung.
    if (strlen(MQTT_HOST) > 0 && WiFi.status() == WL_CONNECTED &&
        time(nullptr) > TIME_VALID_AFTER) {
      startClient();
    }
    return;
  }
  if (!connected) return;

  if (needAnnounce) {
    needAnnounce = false;
    publish(topicAvailability, "online");
    publishSensorStatus();
    mqttPublishState();
    lastHeartbeat = millis();
  } else if (millis() - lastHeartbeat >= HEARTBEAT_MS) {
    publish(topicAvailability, "online");
    lastHeartbeat = millis();
  }

  Command command;
  if (xQueueReceive(commandQueue, &command, 0) == pdTRUE) {
    lampSet(command.lamp, command.id);
  }
}

void mqttPublishState(const char *commandId) {
  if (!client || !connected) return;
  const LampState &lamp = lampGet();
  float warm, cool;
  lampDutyPercent(warm, cool);

  JsonDocument doc;
  doc["device_id"] = DEVICE_ID;
  doc["timestamp"] = timestampMs();
  if (commandId) doc["command_id"] = commandId;
  doc["power"] = lamp.power;
  doc["brightness"] = lamp.brightness;
  doc["cct"] = lamp.cct;
  doc["ww_pwm"] = lroundf(warm);
  doc["cw_pwm"] = lroundf(cool);
  char payload[320];
  serializeJson(doc, payload);
  publish(topicState, payload);
}

bool mqttIsConnected() { return connected; }
