# UkurLab 3D v2.4.0 — ruang praktik alat ukur

Simulator pendidikan untuk siswa SMK (TKR/TKRO, TP/TPm, TEI), dengan antarmuka bahasa Indonesia, Three.js, pembesaran skala, dan pembelajaran dari dasar sampai studi kasus kerja.

## Memasang update dari v2.3.0 (ZIP patch)

1. Ekstrak ZIP patch. Salin **isi di dalam folder UkurLab-3D** ke root repository GitHub yang sudah berisi v2.3.0.
2. Ganti file lama dengan nama sama, tambahkan file baru, dan pertahankan `vendor/`, folder aset serta file lain yang tidak ikut patch. Jangan hapus proyek lama.
3. Commit/push ke branch GitHub Pages yang sama. Tunggu deployment, lalu refresh halaman; gunakan Ctrl+F5 jika browser memuat cache lama.
4. Jika masih memakai versi lebih lama, terapkan update sebelumnya hingga v2.3.0 terlebih dahulu.
5. Tidak ada migrasi database, API key, npm install, atau build. Statistik lokal tetap tersimpan dengan kunci `ukurlab.stats.v2`.

## Penyempurnaan v2.4.0 — model jangka sorong berdasarkan referensi

- Profil jangka sorong analog stainless steel: rahang tetap dan gerak berprofil runcing, rahang dalam pendek melengkung dengan ujung kontak berlawanan, rumah geser beralur yang mengapit batang utama, bidang ukur, sekrup pengunci bertekstur, roda ibu jari dan sekrup penahan, serta batang kedalaman persegi panjang.
- Bidang pembacaan nonius di depan rahang bergerak; graduasi tidak tertutup rahang. Skala 3D dan pembesaran 2D menggunakan satu sumber koordinat dalam mikrometer bilangan bulat. Garis utama per 1 mm, angka tercetak per cm (1 = 10 mm). Nonius diberi angka 0–10 dalam sepersepuluh mm. Hitung indeks garis berimpit dikali resolusi, bukan angka cetaknya.
- Tiga nonius panjang: 0,1 mm = 10 interval dalam 19 mm, 0,05 mm = 20 interval dalam 39 mm, 0,02 mm = 50 interval dalam 49 mm. Batang utama memiliki graduasi tambahan hingga 200 mm agar nonius dapat terbaca pada bukaan maksimal 150 mm; kapasitas nominal tetap 0–150 mm.
- Model memakai dimensi edukasi generik dari referensi visual, bukan replika gambar teknik pabrikan atau alat terkalibrasi. Kontak rahang luar/dalam dan batang kedalaman dihitung dalam koordinat model asli.
- Tambahan pilihan benda pipa/bushing berlubang pada diameter luar. Benda potongan pada diameter dalam dan kedalaman memperlihatkan cara kerja permukaan sentuh. Render cadangan dan gambar menu diperbarui dari geometri.
- Perbaikan isolasi model dan tampilan fallback v2.3.0 tetap dipertahankan.

## Penyempurnaan v2.3.0 — stabilitas dan tampilan jangka sorong

- Pergantian alat dikelola melalui satu renderer dan satu layer khusus. Layer model, benda ukur, pointer dan piksel lama dibersihkan sebelum model baru dibuat. UI dan kamera mengikuti satu snapshot alat aktif.
- Kontrol khas jangka sorong hanya tampak ketika jangka sorong dipilih. Gambar fallback hanya menampilkan alat aktif dan mengabaikan penyelesaian pemuatan gambar lama; canvas dan gambar statis tidak pernah ditampilkan bersamaan. Konteks WebGL yang kembali aktif merender pilihan alat terakhir.
- HTML, CSS, modul aplikasi yang diperbarui, dan pratinjau jangka sorong menggunakan penanda versi untuk menghindari pencampuran modul versi sebelumnya.
- Geometri rahang luar dengan chamfer terukur, kontur rahang dalam lebih ramping, rumah nonius lebih jelas, garis skala berkontras tinggi. Koordinat bidang sentuh dan seluruh resolusi tetap sama.
- Mode Belajar memiliki penanda toska pada bagian ukur aktif (berubah hijau saat kontak). Penanda disembunyikan pada latihan. Fokus otomatis pada layar kecil, diameter dalam dan kedalaman; tombol Alat utuh/Tampak depan memulihkan tampilan lengkap.
- Area praktik jangka sorong diperluas dan tombol pemilihan metode lebih nyaman disentuh. Gambar cadangan dan thumbnail dirender ulang dari geometri yang diperbarui.

## Penyempurnaan v2.2.0 — Jangka sorong

- Model vernier dibangun ulang: rahang luar tetap/gerak, dua rahang dalam kecil dengan ujung kontak berlawanan, batang utama dan nonius sejajar, sekrup pengunci, roda penggerak, dan batang kedalaman yang bergerak melalui alur belakang batang utama.
- Tiga tombol pengukuran langsung: **Diameter luar** (poros, balok, pelat), **Diameter dalam** (cincin, bushing, lubang silinder potongan), **Kedalaman** (alur, lubang buntu, kantung potongan).
- Pilih benda pada mode Belajar. Slider atau drag menggerakkan model. Rahang luar berhenti saat dijepit; rahang dalam dan batang kedalaman berhenti saat kontak dinding/dasar. Tombol kontak otomatis membantu pemula. Tombol Nolkan melepas benda dan menutup alat.
- Tombol **Fokus ukur** memperbesar area kontak; **Tampak depan** atau **Alat utuh** memulihkan tampilan keseluruhan. Ketiga bagian pengukur tetap bergerak serempak sesuai pembacaan.
- Latihan Dasar dan Terampil memakai dimensi benda acak; Mahir menguji koreksi nol dan toleransi. Semua tersedia di setiap metode dan resolusi. Hasil tidak dibocorkan oleh kontrol input saat latihan.
- Kapasitas nominal simulasi 0–150 mm, dengan pembatas gerak ideal sesuai benda. Ukuran spesimen latihan dibatasi agar sesuai geometri rahang/penampang. Benda potongan dipakai agar kontak mudah dilihat. Pengukuran dalam dan kedalaman di dunia nyata juga dipengaruhi bentuk benda, posisi alat, gaya, dan kondisi permukaan.
- Pratinjau WebGL cadangan serta thumbnail jangka sorong memakai render dari model yang diperbarui. Pratinjau statis bukan nilai hidup; diagram skala tetap dinamis.

## Penyempurnaan v2.1.0

- Identitas visual bertema jangka sorong dengan favicon ICO, PNG, dan Apple Touch Icon.
- Header ringkas, pilihan alat bergambar render model asli, menu samping berisi pengaturan, dan kontrol layar penuh.
- Layout mengikuti orientasi alat: alat memanjang memakai ruang horizontal, alat tegak menggunakan dua kolom pada desktop. Pada HP, panel tersusun vertikal.
- Ketuk angka hasil ukur dalam mode Belajar untuk memasukkan nilai tepat sesuai resolusi dan rentang (kecuali runout atau alat listrik). Pada mode Latihan, hasil mekanik tidak ditampilkan.
- Skala bisa diperbesar dan digeser. Gulir halaman tetap tersedia; Ctrl/Meta + gulir atau tombol +/− mengubah zoom 3D. Pada layar sentuh, geser horizontal dial saat mengatur plunger.
- Jika WebGL gagal, gambar statis alat ditampilkan dengan keterangan; pembacaan aktual tetap mengikuti diagram skala dan pengaturan. Render statis bukan pembacaan aktif.

Untuk menjalankan lokal setelah patch, gunakan `python3 -m http.server 8080` atau Live Server dari root, lalu buka `http://localhost:8080`. Browser memerlukan WebGL 2 untuk model 3D; diagram skala dan latihan tetap tersedia jika WebGL tidak didukung. Jangan buka dengan `file://`.

## Navigasi

- Menu hamburger: lima alat (termasuk AVO analog dan DMM), mode Belajar/Latihan, tingkat kompetensi, resolusi, benda/rangkaian, dan pengaturan.
- Ruang praktik: model besar, slider atau pengaturan halus, rotasi/zoom/tampak depan. Tombol Skala dapat menyembunyikan diagram pembesaran; tombol Layar penuh mendukung layar penuh browser dengan mode fokus cadangan.
- Dasar: panduan membaca skala dan perhitungan langkah demi langkah.
- Terampil: benda ukur dan soal pembacaan skala, pengaturan rangkaian virtual.
- Mahir: koreksi kesalahan nol, inspeksi toleransi, total indicator reading/runout poros, dan evaluasi kelistrikan dengan pemilihan fungsi, batas ukur, probe, topologi, catu, dan keputusan kondisi.

## Alat dan prinsip pembacaan

| Alat | Rentang / resolusi | Model |
|---|---|---|
| Jangka sorong | 0–150 mm; 0,1 / 0,05 / 0,02 mm; luar/dalam/kedalaman | Utama + indeks nonius × resolusi |
| Mikrometer sekrup | 0–25 mm; 0,01 / 0,001 mm | Utama dalam interval 0,5 mm + putar 0,01 mm + nonius bila dipilih |
| Dial indikator | 0–10 mm / 0,01 mm; 0–5 mm / 0,005 mm; 0–1 mm / 0,001 mm | 100 garis per putaran; putaran utuh × 100 × resolusi + indeks × resolusi |
| AVO analog | Tegangan DC/AC, arus DC (mA), hambatan (Ω) | Skala linear 0–50; pecahan skala dikali batas ukur. Ω nonlinier: R = 20 × (1/f − 1) × faktor dalam model ideal ini. |
| DMM digital | DC/AC V, DC mA, Ω, kontinuitas | Model generik 1999 count; resolusi rentang / 2000, OL jika di luar rentang; ambang kontinuitas model 30 Ω |

AC adalah sinyal sinusoidal ideal dengan nilai RMS. Simulasi arus memakai rangkaian beban virtual 12 V dan hukum Ohm. Sumber tegangan virtual dibatasi maksimum 24 V dan arus latihan maksimum 180 mA. Ini bukan alat ukur nyata atau prosedur kerja pada listrik jaringan. Model memvalidasi terminal, fungsi, rangkaian seri/paralel, polaritas DC, overrange, dan memblokir pengukuran Ω/kontinuitas saat catu aktif. Kalibrasi nol Ω menggunakan prosedur virtual.

Pada ukuran mekanik, hitungan menggunakan satuan mikrometre integer. TIR dihitung sebagai maksimum dikurangi minimum dalam satu putaran poros. Toleransi dihitung inklusif terhadap kedua batas. Kesalahan nol diperlakukan sebagai offset bertanda dan ukuran terkoreksi = pembacaan − offset. Hasil latihan analog menerima toleransi pembacaan ± setengah garis skala linear; untuk Ω menggunakan ± setengah dari 50 divisi sudut ideal. Bentuk dial, AVO analog, dan DMM adalah model pendidikan generik; spesifikasi, ambang kontinuitas, kurva Ω dan akurasi alat riil berbeda menurut pabrikan.

## Batasan

- Pembacaan ideal, bukan sertifikasi kalibrasi atau pengganti praktik langsung. Gaya ratchet, IP/CAT, sekring fisik, beban meter, true-RMS non-sinusoidal, impedansi, arus AC, pengujian dioda/kapasitansi, dan simulasi K3 fisik tidak dimodelkan.
- Jangka sorong menggunakan bidang kontak ideal dan potongan melintang benda untuk memvisualisasikan diameter dalam/kedalaman. Posisi benda dan orientasinya sudah disejajarkan; pengukuran undakan, kemiringan, tekanan penjepitan, dan pengujian kalibrasi fisik belum dimodelkan.
- Diagram pembesaran nonius mikrometer dan rangkaian listrik adalah ilustrasi terhubung dengan hitungan. Model geometris bukan gambar kerja manufaktur.
- Pembuktian antarmuka pada browser nyata dan berbagai perangkat masih harus dilakukan setelah deploy; penghitungan, geometri dan logika kontrol telah diuji di lingkungan pengembangan.

## Referensi belajar

- Mitutoyo, Metric Standard Type Series 2 dial indicators: https://dev.pim.mitutoyo.com/products/small-tool-instruments-and-data-management/indicators/dial-indicators/metric-standard-type-series-2/
- Fluke, What is Continuity?: https://www.fluke.com/en-id/learn/blog/electrical/what-is-continuity
- Fluke, Guide to Digital Multimeter Safety: https://www.fluke.com/en/learn/blog/safety/multimeter-guide

## Tes

```sh
npm test
```

Tidak ada dependensi instalasi tambahan. Tes otomatis mencakup semua graduasi mekanik dalam delapan konfigurasi, batas ukur, kalibrasi, TIR, toleransi, kebenaran skala analog/digital, overrange, validasi konfigurasi kelistrikan, dan pembangkitan soal.
