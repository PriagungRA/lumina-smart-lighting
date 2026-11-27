#pragma once
#include <stdint.h>

constexpr uint16_t CCT_MIN = 2700;
constexpr uint16_t CCT_MAX = 6500;

struct LampState {
  bool power;
  uint8_t brightness;  // 0-100
  uint16_t cct;        // CCT_MIN - CCT_MAX
};

void lampBegin();
const LampState &lampGet();
// Terapkan ke LED lalu laporkan lewat MQTT. commandId diisi hanya kalau
// perubahan berasal dari perintah web (sebagai konfirmasi).
void lampSet(const LampState &next, const char *commandId = nullptr);
// Duty tiap kanal dalam persen.
void lampDutyPercent(float &warm, float &cool);
