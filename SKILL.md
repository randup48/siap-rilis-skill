---
name: siap-rilis
description: Cek kesiapan rilis web app sebelum dan sesudah deploy - build, env & secret, header, cache, fallback SPA, smoke test, catatan rilis, dan rencana rollback; untuk Netlify maupun server sendiri (nginx, RHEL, tanpa internet/air-gapped). Mode - cek, rilis, smoke, rollback. Pakai saat user bilang deploy, rilis, "naik prod", publish, push ke production, "udah aman belum", bikin paket untuk server tanpa internet, setelah deploy selesai, halaman putih/404 setelah deploy, versi lama masih muncul, atau perlu balik ke versi sebelumnya.
argument-hint: "[cek|rilis|smoke|rollback] [folder/url]"
---

# Siap Rilis

Tujuannya satu: **tidak ada kejutan setelah rilis**, dan kalau tetap ada, kembali ke versi lama dalam hitungan menit.
Sebagian besar rilis gagal karena hal di luar kode: env yang belum diisi, `index.html` tersimpan di cache, aset 404, atau server yang ternyata tidak
bisa mengunduh apa pun. Jadi yang dicek adalah hasil build dan lingkungannya, bukan cuma "build hijau".

## Langkah 0: Kenali tujuannya
1. **Ke mana?** `netlify.toml` / `.netlify` → [netlify.md](reference/netlify.md). nginx / Dockerfile / server sendiri →
   [server-sendiri.md](reference/server-sendiri.md). Tidak ketemu → tanya user.
2. **Server bisa akses internet?** Tidak → semua dependensi, font, dan image harus ikut di paket. Ini mengubah cara build, jadi pastikan sejak awal.
3. **Versi mana yang live sekarang?** Catat commit atau ID deploy-nya. Tanpa ini, rollback cuma tebakan.
4. **Ada yang tidak bisa dibalik?** Migrasi database, hapus data, ubah kontrak API. Rollback frontend tidak mengembalikan semua itu.

## Aturan tetap
1. **Deploy ke production hanya setelah user bilang ya untuk rilis ini.** "Cek dulu" bukan izin untuk deploy.
2. **Rollback ditulis sebelum rilis.** Perintahnya konkret dan versi tujuannya disebut.
3. **Yang diuji = yang dirilis.** Jangan build ulang di antara pengecekan dan rilis; satu paket, satu checksum.
4. **Secret tidak pernah dicetak.** Sebut nama variabel dan lokasinya, bukan nilainya. Secret yang sudah ter-commit dianggap bocor: ganti
   kuncinya, karena menghapus baris tidak menghapusnya dari riwayat git.
5. **Semua yang masuk bundle browser itu publik**, termasuk variabel berawalan `VITE_`, `NEXT_PUBLIC_`, atau `environment.ts`. Kunci API browser yang
   memang harus publik dibatasi di sisi penyedia (domain, kuota).
6. **Satu rilis, satu tujuan.** Perubahan yang tidak berhubungan dipisah supaya rollback tidak ikut membuang yang sudah benar.
7. **Laporkan apa adanya.** Yang tidak dicek ditulis "belum dicek", bukan dilewati.

## Mode

### cek: sebelum rilis (tidak men-deploy)
1. Jalankan lint, test, dan build produksi memakai perintah yang ada di `package.json`, dari instalasi bersih (`npm ci`) bila memungkinkan.
2. `node scripts/pra-rilis.mjs <repo> --dist <folder hasil build>`; tambah `--tanpa-internet` untuk server air-gapped.
3. Sajikan hasil build secara lokal, lalu jalankan mode `smoke` ke alamat lokal itu.
4. Baca `git log <versi live>..HEAD` dan cari yang berisiko: env baru, migrasi, perubahan API, dependensi mayor.
5. Ada perubahan tampilan → **ui-polish**. Ada alur utama yang berubah → **uji-alur**.
6. Laporan memakai templat di bawah. Vonisnya satu: **siap**, **siap dengan catatan**, atau **belum**.

### rilis: jalankan setelah disetujui
`cek` → tampilkan laporan → minta persetujuan → deploy menurut file referensi → `smoke` ke alamat live → catat versi baru dan cara rollback.
Smoke gagal di alur utama → sarankan rollback dulu, cari sebabnya belakangan (skill **bedah-bug**).

### smoke: situs yang sudah jalan
`node scripts/smoke.mjs <url> [--rute /dalam/sekali] [--cari "teks khas halaman"]`
Script memeriksa jawaban server. Sesudahnya buka di browser dan kerjakan satu tugas utama sampai selesai, karena HTTP 200 bisa saja halaman putih.
Jangan membuat data palsu di production; pakai akun atau data uji yang user sebutkan.

### rollback: balik ke versi sebelumnya
1. Pastikan versi tujuan dan apakah ada perubahan data yang tidak ikut balik.
2. Minta persetujuan, jalankan langkah di file referensi, lalu `smoke`.
3. Tahan rilis otomatis sampai sebabnya jelas, supaya commit berikutnya tidak memasang versi rusak lagi.

## Templat laporan

```markdown
# Rilis <app> <versi> · <tanggal>
Vonis: siap | siap dengan catatan | belum
Tujuan: <lingkungan> · Live sekarang: <versi> · Akan jadi: <versi>

## Isi rilis
- <perubahan yang dirasakan pengguna>

## Hasil cek
| Bagian | Hasil | Bukti |
|---|---|---|
| Build & test | | |
| Env & secret | | |
| Hasil build | | |
| Cache & header | | |
| Alur utama | | |

## Harus beres dulu
- <P0, file:baris, cara memperbaiki>

## Rollback
<langkah persis> · Tidak ikut balik: <data/migrasi, atau "tidak ada">

## Belum dicek
- <apa dan kenapa>
```

## Alat
Node ≥ 18, tanpa dependensi. Temuan adalah **kandidat**; buka file-nya sebelum menyimpulkan.
- `scripts/pra-rilis.mjs <repo> [--dist <folder>] [--tanpa-internet] [--json]`: perubahan belum di-commit, lockfile, `.env` yang ter-commit, pola secret
  (nilainya disamarkan), env yang dipakai kode tapi tidak ada di `.env.example`, dan isi hasil build (source map, `localhost`, file besar, sumber luar).
- `scripts/smoke.mjs <url>`: status, aset, tipe file, cache, header keamanan, fallback SPA, source map yang terbuka.
- `scripts/selftest.mjs`: **wajib lulus setelah script diubah**.
- Kode keluar 1 kalau ada **P0**. Tingkat: **P0** jangan rilis · **P1** bereskan atau catat alasannya · **P2** rapikan nanti.

## Dasar keputusan
[dasar.md](reference/dasar.md) mencatat sumber tiap aturan, kekuatan buktinya (**A** standar · **B** riset · **C** panduan ahli · **D** pendapat), dan batasnya.
- Mengusulkan sesuatu yang mengubah hasil → sebut dasarnya dan tingkatnya. Tingkat D ditawarkan sebagai pilihan, tidak disebut aturan.
- Keputusan baru yang belum ada di sana → cari sumbernya dulu, termasuk yang membantah. Tidak ketemu → bilang terus terang bahwa itu pendapat.
- Jangan pernah mengarang sumber, angka, atau kutipan.

## Referensi
| File | Baca saat |
|---|---|
| [netlify.md](reference/netlify.md) | tujuan rilis Netlify |
| [server-sendiri.md](reference/server-sendiri.md) | nginx, RHEL, container, server tanpa internet |
| [gejala.md](reference/gejala.md) | ada yang aneh setelah deploy |

## Selesai berarti
Versi live diketahui, `smoke` bersih atau sisanya dijelaskan, satu tugas utama sudah dicoba di browser, dan langkah rollback tertulis.
