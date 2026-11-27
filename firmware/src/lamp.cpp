#include "lamp.h"

#include <Arduino.h>

#include "mqtt_link.h"

namespace {

constexpr uint8_t PIN_WW = 16;
constexpr uint8_t PIN_CW = 17;
constexpr uint8_t CH_WW = 0;
constexpr uint8_t CH_CW = 1;

// Modul LR7843 memakai optocoupler, jadi frekuensi PWM dibuat rendah.
constexpr uint32_t PWM_FREQ = 500;
constexpr uint8_t PWM_BITS = 10;
constexpr uint32_t PWM_MAX = (1 << PWM_BITS) - 1;

LampState lamp = {false, 30, 4000};  // brightness rendah untuk tes awal

void writePwm() {
  float warm, cool;
  lampDutyPercent(warm, cool);
  ledcWrite(CH_WW, lroundf(warm / 100.0f * PWM_MAX));
  ledcWrite(CH_CW, lroundf(cool / 100.0f * PWM_MAX));
  Serial.printf("Lampu %s | %u%% | %u K | WW %.0f%% CW %.0f%%\n",
                lamp.power ? "ON" : "OFF", lamp.brightness, lamp.cct, warm, cool);
}

}  // namespace

void lampBegin() {
  ledcSetup(CH_WW, PWM_FREQ, PWM_BITS);
  ledcSetup(CH_CW, PWM_FREQ, PWM_BITS);
  ledcAttachPin(PIN_WW, CH_WW);
  ledcAttachPin(PIN_CW, CH_CW);
  writePwm();
}

const LampState &lampGet() { return lamp; }

// Campuran sama dengan web (src/utils/lighting.ts). Total WW + CW tidak
// pernah melebihi brightness.
void lampDutyPercent(float &warm, float &cool) {
  const float mix = float(lamp.cct - CCT_MIN) / (CCT_MAX - CCT_MIN);
  const float level = lamp.power ? lamp.brightness : 0;
  warm = level * (1.0f - mix);
  cool = level * mix;
}

void lampSet(const LampState &next, const char *commandId) {
  lamp.power = next.power;
  lamp.brightness = constrain(next.brightness, 0, 100);
  lamp.cct = constrain(next.cct, CCT_MIN, CCT_MAX);
  writePwm();
  mqttPublishState(commandId);
}
