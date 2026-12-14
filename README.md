# Peta web FP SIG: Perubahan Tutupan Lahan Sleman 2018–2026

Versi rapi dari ekspor qgis2web (OpenLayers 10) milik Indira. Ukurannya sekitar **9 MB**; ekspor aslinya 346 MB.

## Isi

| Bagian | Isi |
|---|---|
| **Peta tematik** (pilih satu) | Perubahan 2018–2026 (3 kategori), Tutupan lahan 2018, Tutupan lahan 2026, Potensi perluasan permukiman, atau tidak ada. Ada pengatur transparansi. |
| **Kapanewon** | Batas saja, koroplet konversi ke permukiman (% luas kapanewon), atau koroplet kenaikan permukiman (poin persen). Kelas natural breaks (Jenks), 5 kelas, warna satu hue. |
| **Koridor tol** | Trase tol dan ring jarak 0–1, 1–2, 2–3 km. |
| **Peta dasar** | OpenStreetMap (standar) dan citra satelit Esri, keduanya tanpa API key. Server OSM mensyaratkan *Referer*, jadi tile OSM tampil saat dibuka dari GitHub Pages atau server lokal, tetapi tidak saat `index.html` dibuka langsung sebagai file; untuk itu pilih citra Esri. |
| **Popup** (klik peta) | Kelas raster di titik itu, statistik kapanewon (luas, % permukiman 2018/2026, kenaikan dalam poin persen, konversi ha dan %), dan ring tol. |
| **Tab Grafik** (Plotly) | Konversi per kapanewon (klik batang untuk zoom ke kapanewon itu), permukiman 2018 → 2026 per kapanewon, luas tutupan lahan, konversi menurut jarak dari tol, matriks transisi, dan luas per kelas potensi. |
| **Tab Tentang** | Sumber data, metode singkat, dan atribusi. |

## Cara publikasi ke GitHub Pages

Repo `WebGISsekar` bersifat private. GitHub Pages gratis hanya untuk repo publik, jadi buat repo terpisah.

1. **Buat repo baru:** di GitHub, buat repository **publik** bernama `fp-sig`.
2. **Unggah semua isi folder ini** ke root repo (`index.html`, `css/`, `js/`, `data/`, `layers/`, `resources/`, `fonts/`). Caranya: **Add file → Upload files**, seret semua file dan folder, lalu **Commit changes**.
3. **Aktifkan Pages:** buka **Settings → Pages**, pilih *Source*: **Deploy from a branch**, branch **main**, folder **/ (root)**, lalu **Save**.
4. **Buka petanya:** setelah 1–2 menit, peta bisa dibuka di `https://<username>.github.io/fp-sig/`. Isi tautan ini di `hasil/ISIAN.md` (baris *Tautan peta web*).

## Asal data

| Bagian | Asal |
|---|---|
| `layers/*.js` | Ekspor qgis2web apa adanya: kapanewon, buffer tol, trase tol. |
| `data/rasters.js` | LULC 2018, LULC 2026, perubahan dan potensi sebagai PNG berpalet (EPSG:3857). Dibuat dari lapisan poligon hasil ekspor yang dirasterisasi ulang ke grid aslinya (20 m; potensi 10 m). Gambar disimpan sebagai data URI supaya klik-identifikasi tetap jalan saat dibuka sebagai file. |
| `data/stats.js` | Statistik per kapanewon, per ring tol, matriks transisi, dan luas kelas potensi. Dihitung dari lapisan yang sama pada grid 20 m (1 piksel = 0,04 ha). |

Persentase di sini sama dengan atribut QGIS (misalnya Gamping 34,8% → 57,5%, konversi 25,0%), tetapi dengan satu desimal. **Luas kapanewon sudah dikoreksi:** atribut QGIS memakai 0,01 ha per piksel, padahal piksel LULC berukuran 20 m (0,04 ha).
