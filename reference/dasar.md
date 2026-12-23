# Dasar keputusan

Dari mana aturan di skill ini berasal, seberapa kuat buktinya, dan di mana batasnya. Saat menjelaskan keputusan ke user, sebut tingkatnya:
"standar bilang", "riset menunjukkan", atau "ini pendapat saya".

| Tingkat | Artinya | Sikap |
|---|---|---|
| **A** | standar atau dokumentasi resmi alatnya | ikuti; menyimpang butuh alasan tertulis |
| **B** | riset atau pengujian pengguna yang diterbitkan | ikuti kalau konteksnya mirip |
| **C** | panduan ahli atau sistem desain besar | bawaan yang baik, boleh kalah oleh kebutuhan app |
| **D** | pendapat atau pengalaman, **tanpa sumber** | tawarkan sebagai pilihan, jangan disebut aturan |

Sumber bertanda ✓ dicek 2026-12-23 lewat hasil pencarian (kutipan atau ringkasan halamannya, bukan seluruh isi). Tanpa ✓ = dari versi sebelumnya atau pengetahuan umum, belum dibuka ulang.

## Aturan yang punya dasar

| Aturan | Sumber | Tingkat | Batas / yang membantah |
|---|---|---|---|
| Semua `VITE_*` itu publik | [Vite: env](https://vite.dev/guide/env-and-mode.html) ✓ | A | nilainya disalin ke bundle saat build |
| `.env.*.local` tidak di-commit | [Vite: env](https://vite.dev/guide/env-and-mode) ✓ | A |  |
| Pulihkan dulu, cari akar belakangan | [Google SRE bab 12](https://sre.google/sre-book/effective-troubleshooting/) ✓ | C |  |
| Rollback deploy Netlify | [Netlify docs](https://docs.netlify.com/deploy/manage-deploys/manage-deploys-overview) | A | data dan migrasi tidak ikut balik |
| Fallback SPA & header nginx | [try_files](https://nginx.org/en/docs/http/ngx_http_core_module.html#try_files) · [headers](https://nginx.org/en/docs/http/ngx_http_headers_module.html) | A |  |
| Build Angular untuk server | [angular.dev](https://angular.dev/tools/cli/deployment) | A |  |

## Tingkat D: belum punya sumber

- Tingkat P0/P1/P2 dan vonis tiga pilihan.
- "Sebagian besar rilis gagal karena hal di luar kode": pengalaman, bukan data.
- Tabel `gejala.md`.

## Menambah atau mengubah aturan
1. Cari sumbernya dulu, termasuk yang **membantah**. Buka halamannya, jangan mengandalkan ingatan atau ringkasan orang.
2. Tulis barisnya di sini: aturan, sumber, tingkat, batas. Tidak ketemu → tingkat D, dan katakan begitu.
3. Sumber saling bertentangan → tulis keduanya, pilih bersama user.
4. Aturan yang terbukti salah **dihapus atau dikoreksi**, lalu dicatat di *Koreksi*.
