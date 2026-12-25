# Validasi v1.0.0

- Seluruh pembacaan jangka sorong (0–150 mm) dan mikrometer (0–25 mm) diuji pada kelima resolusi. Keempat kelompok tes otomatis lulus.
- Pembuatan geometri Three.js untuk kelima konfigurasi berhasil diuji dengan Canvas yang dirender di Node; translasi rahang/spindle diperiksa.
- Diagram pembesaran skala untuk kelima konfigurasi berhasil dirender. Diagram 0,02 dan 0,001 mm ditinjau secara visual.
- Alur perubahan alat/resolusi, pengaturan halus, pengukuran benda, pergantian mode, pengecekan jawaban, soal berikutnya, reset, zoom skala dan panduan diuji menggunakan DOM tiruan (tanpa WebGL).
- Semua modul JavaScript lolos pemeriksaan sintaks; tautan file lokal dan ID kontrol diperiksa.
- Catatan: pengujian browser/WebGL aktual lintas perangkat belum dilakukan karena executable Chromium tidak tersedia di lingkungan pengembangan. Lakukan pengujian di Chrome/Edge desktop dan browser HP setelah GitHub Pages aktif.
