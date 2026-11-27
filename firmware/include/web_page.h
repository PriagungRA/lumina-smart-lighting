// Halaman kontrol lokal yang disajikan langsung oleh ESP (tanpa internet).
#pragma once
#include <pgmspace.h>

static const char WEB_PAGE[] PROGMEM = R"HTML(<!doctype html>
<html lang="id">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>LUMINA Lokal</title>
<style>
  body{margin:0;background:#101214;color:#e8e6e1;font:16px system-ui,sans-serif}
  main{max-width:420px;margin:0 auto;padding:24px 16px}
  h1{font-size:20px;letter-spacing:.2em;margin:0}
  p{color:#92979f;margin:4px 0 20px;font-size:14px}
  section{background:#171a1e;border:1px solid #30353c;border-radius:14px;padding:16px;margin-bottom:12px}
  button{width:100%;padding:14px;border-radius:10px;border:1px solid #30353c;background:#202429;color:inherit;font:inherit}
  button[aria-pressed=true]{background:#cfb577;border-color:#cfb577;color:#15120a;font-weight:600}
  label{display:flex;justify-content:space-between;margin-bottom:10px}
  input[type=range]{width:100%;accent-color:#cfb577}
  .presets{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
</style>
</head>
<body>
<main>
  <h1>LUMINA</h1>
  <p id="status">Menghubungkan...</p>
  <section><button id="power" aria-pressed="false">Lampu mati</button></section>
  <section>
    <label for="brightness">Kecerahan <b id="brightnessValue">-</b></label>
    <input id="brightness" type="range" min="0" max="100" step="1">
  </section>
  <section>
    <label for="cct">Suhu warna <b id="cctValue">-</b></label>
    <input id="cct" type="range" min="2700" max="6500" step="50">
  </section>
  <section class="presets">
    <button data-cct="2700">Warm</button>
    <button data-cct="4000">Natural</button>
    <button data-cct="6500">Cool</button>
  </section>
</main>
<script>
const $ = id => document.getElementById(id);
let lamp = null, pending = null, sending = false, editedAt = 0;

function show() {
  $('power').textContent = lamp.power ? 'Lampu menyala' : 'Lampu mati';
  $('power').setAttribute('aria-pressed', lamp.power);
  $('brightnessValue').textContent = lamp.brightness + '%';
  $('cctValue').textContent = lamp.cct + ' K';
  document.querySelectorAll('[data-cct]').forEach(b =>
    b.setAttribute('aria-pressed', lamp.power && lamp.cct === +b.dataset.cct));
}

function receive(data) {
  lamp = data;
  $('brightness').value = data.brightness;
  $('cct').value = data.cct;
  $('status').textContent = 'Tersambung ke ESP' + (data.mqtt ? ' · online' : ' · mode lokal');
  show();
}

function lost() { $('status').textContent = 'Tidak ada balasan dari ESP'; }

// Satu permintaan dalam satu waktu; geseran slider digabung ke permintaan berikutnya.
async function send(patch) {
  pending = Object.assign(pending || {}, patch);
  editedAt = Date.now();
  if (sending) return;
  sending = true;
  while (pending) {
    const body = new URLSearchParams(pending);
    pending = null;
    try {
      const response = await fetch('/api/state', { method: 'POST', body, signal: AbortSignal.timeout(4000) });
      if (!response.ok) throw new Error();
      const data = await response.json();
      if (!pending) receive(data);
    } catch { lost(); }
  }
  sending = false;
}

// Mengambil ulang state supaya perubahan dari tombol fisik ikut tampil.
async function poll() {
  const startedAt = Date.now();
  try {
    if (!sending) {
      const response = await fetch('/api/state', { signal: AbortSignal.timeout(4000) });
      const data = await response.json();
      if (!sending && editedAt < startedAt && Date.now() - editedAt > 800) receive(data);
    }
  } catch { lost(); }
  setTimeout(poll, 1500);
}

$('power').onclick = () => {
  if (!lamp) return;
  lamp.power = !lamp.power; show();
  send({ power: lamp.power ? 1 : 0 });
};
['brightness', 'cct'].forEach(key => $(key).oninput = event => {
  if (!lamp) return;
  lamp[key] = +event.target.value; show();
  send({ [key]: lamp[key] });
});
document.querySelectorAll('[data-cct]').forEach(button => button.onclick = () => {
  if (!lamp) return;
  lamp.power = true; lamp.cct = +button.dataset.cct;
  $('cct').value = lamp.cct; show();
  send({ power: 1, cct: lamp.cct });
});
poll();
</script>
</body>
</html>
)HTML";
