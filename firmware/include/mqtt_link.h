#pragma once

void mqttBegin();
void mqttLoop();
// Tidak melakukan apa-apa kalau broker belum tersambung.
void mqttPublishState(const char *commandId = nullptr);
bool mqttIsConnected();
