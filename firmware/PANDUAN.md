# Panduan Tahap 2: WiFi, Web Lokal, dan MQTT

Kerjakan berurutan. Pastikan tes tombol dan LED lewat USB sudah berhasil sebelum lanjut.

## 1. Isi pengaturan

Buka `firmware/include/secrets.h`, lalu isi:

| Isian | Keterangan |
| --- | --- |
| `WIFI_SSID`, `WIFI_PASSWORD` | WiFi **2,4 GHz**. WiFi yang minta login lewat halaman web tidak bisa dipakai; gunakan hotspot HP. |
| `AP_PASSWORD` | Ganti. Minimal 8 karakter. |
| `MQTT_*` | Kosongkan dulu sampai langkah 4. |
| `DEVICE_ID` | Biarkan `lumina-desk-01`, atau samakan dengan halaman Connection di web. |

`secrets.h` tidak ikut diupload ke GitHub. Jangan menaruh password di file lain.

## 2. Upload ke ESP

Pasang antena. Lepas kabel 5V dari LM2596 saat ESP tersambung USB.

Jalankan dari folder proyek:

```powershell
cd firmware
pio run -t upload
pio device monitor
```

## 3. Tes web lokal

- **Lewat hotspot ESP:** sambungkan HP ke WiFi `LUMINA`, buka `http://192.168.4.1`. Kalau HP bilang "tidak ada internet", tetap sambungkan. Kalau halaman tidak terbuka, matikan data seluler.
- **Lewat WiFi yang sama:** buka alamat IP yang muncul di Serial Monitor, atau `http://lumina.local` (tidak didukung semua HP).

Cek: tombol, slider, dan preset mengubah lampu. Tekan tombol fisik, tampilan di HP ikut berubah dalam beberapa detik.

Siapa pun yang berada di WiFi yang sama bisa membuka halaman ini.

## 4. Broker MQTT (EMQX Cloud Serverless)

HiveMQ Cloud Serverless tidak dipakai karena ditutup pada 31 Desember 2026. Nama menu bisa sedikit berbeda.

1. Daftar di <https://cloud.emqx.com>, buat project kalau diminta.
2. Klik **New Deployment**, pilih **Serverless**, set **spend limit 0** supaya hanya memakai kuota gratis. Pilih region terdekat.
3. Setelah deployment aktif, salin alamat host dari halaman Overview.
4. Di menu Access Control → Authentication, tambahkan username dan password.
5. Isi `MQTT_HOST` (tanpa `mqtts://` dan tanpa port), `MQTT_USERNAME`, `MQTT_PASSWORD`.
6. Upload ulang. Serial Monitor harus menampilkan `MQTT tersambung`.

Deployment dihentikan kalau tidak ada perangkat tersambung selama 30 hari. Aktifkan lagi dari console.

## 5. Web di GitHub Pages

Repo gratis harus **publik**. Pakai `git` atau GitHub Desktop. **Jangan drag-and-drop folder ke situs GitHub**, karena `secrets.h` dan folder `Docs` bisa ikut terupload.

1. Buat repo kosong di GitHub.
2. Di repo: Settings → Pages → Source: **GitHub Actions**.
3. Jalankan dari folder utama proyek (yang berisi `package.json`):

```powershell
git init -b main
git add .
git status
```

4. Periksa daftar dari `git status`: tidak boleh ada `secrets.h`, `Docs/`, atau `.env`.
5. Lanjutkan (ganti `USERNAME` dan `REPO`):

```powershell
git commit -m "LUMINA tahap 2"
git remote add origin https://github.com/USERNAME/REPO.git
git push -u origin main
```

6. Tunggu tab **Actions** selesai (centang hijau). Alamat web: `https://USERNAME.github.io/REPO/`.

## 6. Sambungkan dashboard

Di halaman **Connection**:

- Broker WebSocket URL: `wss://HOST-KAMU:8084/mqtt`
- Username dan password dari EMQX
- Device ID sama dengan `DEVICE_ID`
- Klik **Connect**

Hasil yang diharapkan: status di kanan atas menjadi **Lamp online** dan kontrol di halaman **Lamp** aktif. Setiap perintah yang diterima lampu menampilkan **Confirmed by lamp**.

Password tidak disimpan oleh web, jadi harus diisi ulang setiap halaman dimuat ulang. Browser HP bisa menawarkan untuk menyimpannya.

## Kalau bermasalah

| Gejala | Cek |
| --- | --- |
| WiFi tidak tersambung | Antena, nama dan password, WiFi 2,4 GHz |
| `MQTT error` | Host, username, password, internet |
| Web "Connection error" | URL diawali `wss://`, port `8084`, diakhiri `/mqtt` |
| "Waiting for lamp" atau "Lamp offline" | ESP menyala dan terhubung internet; Device ID di web dan firmware sama |
| "No reply from lamp" | ESP mati atau terputus; lihat Serial Monitor |
