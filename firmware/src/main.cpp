// LUMINA: lampu CCT dengan tombol fisik, web lokal, dan MQTT.
// Board: ESP32-WROOM-32E / 32UE.
#include <Arduino.h>

#include "lamp.h"
#include "mqtt_link.h"
#include "network.h"

namespace {

constexpr uint32_t DEBOUNCE_MS = 40;

struct Button {
  uint8_t pin;
  const char *name;
  uint16_t cct;
  bool stable;
  bool lastRaw;
  uint32_t changedAt;
};

Button buttons[] = {
    {25, "Warm", 2700, HIGH, HIGH, 0},
    {26, "Natural", 4000, HIGH, HIGH, 0},
    {27, "Cool", 6500, HIGH, HIGH, 0},
};

void onButtonPressed(const Button &button) {
  Serial.printf("Tombol %s ditekan\n", button.name);
  LampState next = lampGet();
  if (next.power && next.cct == button.cct) {
    next.power = false;  // tombol yang sedang aktif ditekan lagi
  } else {
    next.power = true;
    next.cct = button.cct;
  }
  lampSet(next);
}

void buttonsBegin() {
  for (Button &button : buttons) pinMode(button.pin, INPUT_PULLUP);
  delay(10);
  for (Button &button : buttons) {
    button.stable = button.lastRaw = digitalRead(button.pin);
  }
}

void readButtons() {
  const uint32_t now = millis();
  for (Button &button : buttons) {
    const bool raw = digitalRead(button.pin);
    if (raw != button.lastRaw) {
      button.lastRaw = raw;
      button.changedAt = now;
    }
    if (now - button.changedAt >= DEBOUNCE_MS && raw != button.stable) {
      button.stable = raw;
      if (raw == LOW) onButtonPressed(button);
    }
  }
}

// Ketik angka 0-100 lalu Enter di Serial Monitor untuk mengubah brightness.
void readSerial() {
  static String line;
  while (Serial.available()) {
    const char c = Serial.read();
    if (isDigit(c) && line.length() < 3) {
      line += c;
    } else if ((c == '\n' || c == '\r') && line.length() > 0) {
      LampState next = lampGet();
      next.brightness = constrain(line.toInt(), 0, 100);
      line = "";
      lampSet(next);
    }
  }
}

}  // namespace

void setup() {
  Serial.begin(115200);
  Serial.println("\nLUMINA mulai");
  lampBegin();
  buttonsBegin();
  mqttBegin();
  networkBegin();
}

void loop() {
  readButtons();
  readSerial();
  networkLoop();
  mqttLoop();
}
