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
