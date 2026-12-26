# Validasi v2.0.0

10 kelompok tes otomatis lulus:
- Seluruh graduasi valid dari 3 resolusi jangka sorong, 2 mikrometer, dan 3 dial indikator.
- Batas kapasitas, format teks, jawaban, koreksi nol, toleransi, dan posisi runout.
- Skala analog linear dan nonlinear Ω; digital 1999 count, pembulatan, AC RMS, DC bertanda, arus dengan hukum Ohm, kontinuitas, serta OL.
- Validasi konfigurasi terminal, fungsi, seri/paralel, catu, polaritas DC, dan kalibrasi 0 Ω.
- 12.000 tugas multimeter acak diuji dan dapat diselesaikan dengan pengaturan yang direkomendasikan.

Konstruksi geometri Three.js berhasil pada semua 10 konfigurasi (8 mekanik, 2 meter). Diagram pembesaran dirender melalui Canvas; skala dial, analog Ω, dan layar DMM diperiksa visual.
Alur pemilihan alat, resolusi, kontak benda, menu hamburger, referensi nol, runout, perubahan mode, pemeriksaan jawaban, pergantian meter, kalibrasi Ω, blokir catu, kontinuitas, OL, validasi wiring, skala tampil/sembunyi, dan panduan lulus pengujian logika dengan DOM tiruan.

Seluruh ID kontrol dan sintaks modul diperiksa. Executable browser Chromium tidak tersedia di lingkungan pengembangan ini, sehingga rendering WebGL dan uji visual responsif lintas perangkat secara langsung belum dapat diklaim. Uji ulang di browser desktop dan HP setelah GitHub Pages aktif.

# Validasi v2.1.0

- Sepuluh kelompok tes otomatis perhitungan dan pembangkitan soal tetap lulus tanpa mengubah mesin pengukuran.
- Pengujian UI menggunakan DOM tiruan dan Canvas: pergantian lima alat, menu dan status buka/tutup, input langsung (nilai valid, ketelitian tidak sesuai, di luar kapasitas, di bawah ukuran benda), zoom/tampil/sembunyi skala, reset zoom saat pergantian alat, penyembunyian pembacaan pada latihan, kontrol runout, kalibrasi analog Ω, kontinuitas digital, fallback saat WebGL tidak tersedia.
- Logo dan favicon dibuat dari geometri vektor asli; thumbnail dan fallback menggunakan render geometri simulator. Fallback merupakan ilustrasi statis.
- Uji visual responsif dan WebGL langsung pada desktop/HP belum dilakukan karena executable Chromium lokal tidak tersedia.

# Validasi v2.2.0

- 14 kelompok tes otomatis lulus. Empat tes baru mencakup batas kontak untuk seluruh metode dan resolusi, 9.000 soal acak jangka sorong, koordinat geometri Three.js pada nol dan bukaan hingga kapasitas maksimum, serta geometri spesimen luar/dalam/kedalaman. Tes mengukur bidang sentuh aktual dari vertex/Box3 model, bukan hanya rumus.
- Pengujian alur UI dengan DOM tiruan dan Canvas mencakup pergantian metode, pilihan benda, pembatas gerak, input nilai presisi, kontak otomatis, nolkan, soal dan inspeksi tiap metode, pergantian alat, dan fallback.
- Empat render (tiga metode pada posisi kontak dan posisi nol) diekspor dari geometri Three.js asli dan diperiksa secara visual menggunakan Blender. Browser lokal dengan WebGL masih belum tersedia; uji interaksi drag dan layout responsif langsung pada perangkat nyata tetap perlu dilakukan setelah deploy.

# Validasi v2.3.0

- 20 kelompok tes lulus, termasuk seluruh tes perhitungan dan koordinat kontak sebelumnya.
- Regresi model: pergantian lima alat berulang (20 kali, ditambah pergantian metode jangka sorong) menggunakan geometri Three.js aktual, layer scene nyata, renderer penguji, dan satu canvas tiruan. Setiap frame yang berhasil memiliki tepat satu root alat aktif; root lama terlepas.
- Injeksi kegagalan render dan pembuatan spesimen, kehilangan/pemulihan konteks WebGL, serta perpindahan alat saat konteks hilang: tampilan lama tidak digunakan dan pemulihan mengikuti alat yang terakhir dipilih.
- Regresi UI dengan DOM tiruan: tombol khusus jangka sorong hanya aktif ketika sesuai, pemilihan pada Belajar/Latihan, batas kontak, dan penolakan kejadian load pratinjau yang terlambat.
- Empat render geometri baru diproduksi dengan Blender; bentuk tiga metode dan posisi nol diperiksa. Browser Chromium lokal tidak tersedia, jadi pengujian grafis/interaksi pada WebGL browser produksi masih perlu dilakukan setelah deployment.


# Validasi v2.4.0

- 23 kelompok tes otomatis lulus. Uji semua 12.003 posisi valid (termasuk nol dan 150 mm) pada 0,1/0,05/0,02 mm membuktikan kesesuaian matematis pembacaan dan perimpitan garis; jika nilai bulat, nol dan garis terakhir berimpit, sehingga nol dipakai sebagai indeks kanonik.
- Koordinat garis pada tekstur Canvas aktual, ukuran bidang 3D, pergerakan rumah nonius, sambungan skala dan titik kontak diuji langsung terhadap koordinat mikrometer. Raycast tampak depan memastikan garis tidak tertutup rahang/rumah geser pada titik nol, bukaan menengah dan 150 mm.
- Uji 9.000 soal acak, geometri benda pipa, dan seluruh regresi perpindahan lima alat tetap lulus.
- Empat pratinjau (tiga cara ukur dan rahang tertutup) dirender dari mesh dan tekstur aktual menggunakan Blender. Uji WebGL browser dan perangkat sentuh nyata belum dilakukan karena executable browser lokal tidak tersedia.
