# UkurLab 3D v1.0.0

Laboratorium virtual berbasis web untuk belajar membaca jangka sorong dan mikrometer sekrup. Antarmuka bahasa Indonesia, ditujukan untuk siswa SMK.

## Jalankan / unggah ke GitHub Pages

1. Ekstrak ZIP. Buka folder `UkurLab-3D`.
2. Buat repository GitHub baru (misalnya `ukurlab-3d`). Upload **seluruh isi** folder tersebut sehingga `index.html` berada di root repository, bukan di dalam folder tambahan.
3. Pada repository, buka **Settings → Pages**, pilih **Deploy from a branch**, pilih `main` dan `/(root)`, klik Save.
4. Setelah proses deployment selesai, buka URL yang diberikan pada GitHub Pages (biasanya `https://USERNAME.github.io/ukurlab-3d/`).

Tidak memerlukan database, API key, npm install, build, atau layanan hosting tambahan. Three.js r180 disertakan lokal di `vendor/` beserta lisensi MIT. Semua path relatif, cocok untuk project Pages. Browser perlu mendukung WebGL 2 untuk model 3D. Jika tidak, diagram skala dan latihan tetap berfungsi.

Untuk uji lokal, gunakan Live Server atau jalankan dari direktori ini:
```sh
python3 -m http.server 8080
```
Buka `http://localhost:8080`. Jangan membuka file dengan `file://` karena browser dapat memblokir modul JavaScript.

## Fitur

- Jangka sorong metrik 0–150 mm: resolusi 0,1; 0,05; 0,02 mm (nonius 10, 20, 50 divisi).
- Mikrometer luar 0–25 mm: resolusi 0,01 mm (50 divisi/0,5 mm per putaran) dan 0,001 mm dengan nonius.
- Model tiga dimensi, gerakan rahang/spindle, putaran thimble, rotasi pandangan, zoom, pinch, dan tampak depan.
- Pembesaran skala yang mengikuti mekanisme, termasuk pandangan nonius mikrometer yang dibentangkan.
- Mode belajar, pilihan benda ukur, tombol resolusi dan slider, rumus serta garis berimpit.
- Mode latihan acak, pembacaan terkunci, jawaban disembunyikan sebelum diperiksa, umpan balik, dan statistik lokal di browser.
- Fullscreen API bila didukung; mode fokus bila tidak. Responsif, tidak ada login.

## Prinsip dan batasan pembelajaran

Perhitungan memakai bilangan bulat dalam mikrometre agar stabil terhadap kesalahan pecahan floating-point. Jangka sorong: utama + (indeks nonius × resolusi). Mikrometer: utama (kelipatan 0,5 mm) + putar (indeks × 0,01 mm) + nonius (indeks × 0,001 mm bila tersedia). Diagram mikrometer nonius menggunakan tampilan garis yang dibentangkan agar bisa dibaca.

Simulasi ini diasumsikan terkalibrasi tanpa kesalahan nol. Pengukuran luar dipraktikkan; rahang dalam jangka sorong dimodelkan tetapi pengukuran dalam, kedalaman, kalibrasi, gaya ratchet, dan galat ukur fisik belum disimulasikan. Bentuk 3D adalah model edukasi, bukan gambar kerja/manufaktur. Statistik tidak tersinkron antarperangkat.

## Tes otomatis

```sh
npm test
```
Tes mencakup seluruh nilai yang valid pada tiap resolusi/rentang, dekomposisi pembacaan, batas, input siswa, dan soal acak. Tidak memerlukan dependensi npm.
