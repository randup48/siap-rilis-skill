# Gejala setelah deploy

Mulai dari tab Network dan Console, lalu cocokkan. Kolom kanan adalah cek yang membuktikan dugaan, bukan langsung perbaikannya.

| Gejala | Dugaan pertama | Buktikan dengan |
|---|---|---|
| Halaman putih, console: *Unexpected token '<'* atau *MIME type text/html* | file JS tidak ada, server menjawab dengan `index.html` | buka URL file JS-nya langsung; `smoke.mjs` |
| Refresh di halaman dalam → 404 | fallback SPA belum ada | `curl -I <url>/rute/dalam` |
| Sebagian orang masih melihat versi lama | `index.html` atau service worker tersimpan di cache | header `Cache-Control` di `/index.html`; tab Application → Service Workers |
| *Loading chunk failed* setelah rilis | tab lama meminta file ber-hash yang sudah dihapus | simpan aset versi sebelumnya beberapa waktu, muat ulang saat error itu muncul |
| Jalan di lokal, gagal di live | env kosong atau beda konteks, huruf besar/kecil nama file (Linux membedakan) | bandingkan nama env; `git ls-files` vs `import` |
| API ditolak CORS | origin production belum diizinkan, atau backend error sebelum sempat memberi header | lihat status aslinya lewat `curl -i -H "Origin: …"` |
| 403 di nginx | izin folder induk atau konteks SELinux | `namei -l <file>`; `ls -Z`; `sudo ausearch -m avc -ts recent` |
| 502/504 | backend mati, port salah, atau SELinux melarang koneksi | `curl` ke backend dari server itu; log error nginx |
| Font atau ikon hilang di jaringan kantor | diambil dari CDN | `pra-rilis.mjs --tanpa-internet` |
| Host MFE memuat remote lama | `remoteEntry` ikut di-cache setahun | header `Cache-Control` file remoteEntry |

Dugaan terbukti dan dampaknya ke tugas utama → rollback dulu, perbaiki dengan tenang. Lanjutkan pencarian akar masalah dengan skill **bedah-bug**.
