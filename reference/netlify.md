# Rilis ke Netlify

## Sebelum
- Baca `netlify.toml`: `command`, `publish`, versi Node, `[[redirects]]`, `[[headers]]`, folder functions.
- `publish` harus menunjuk folder yang berisi `index.html`. Angular modern menaruhnya di `dist/<app>/browser`, bukan `dist/<app>`.
- **Env**: bandingkan nama variabel yang dipakai kode dengan yang terpasang di situs, untuk konteks yang benar (production, deploy preview, branch).
  Variabel yang dibaca saat build baru berlaku setelah build ulang.
- SPA butuh fallback: `/*  /index.html  200`. Tanpa `force`, file yang memang ada tetap didahulukan.
- Pakai deploy preview untuk `smoke` sebelum production. Preview memakai env konteksnya sendiri, jadi hasilnya belum tentu sama persis.

## Rilis
Ikuti cara yang sudah dipakai repo: push ke branch production (deploy otomatis), `netlify deploy --prod`, atau konektor Netlify. Jangan mencampur
deploy manual dengan deploy otomatis; versi live jadi sulit dilacak ke commit.
Catat ID deploy yang live **sebelum** mulai.

## Rollback
Dashboard → **Deploys** → pilih deploy sukses sebelumnya → **Publish deploy**. Ini memasang deploy lama apa adanya, tanpa build ulang.
- Data di database, blob, dan layanan luar **tidak** ikut balik.
- Kunci dulu deploy-nya (lock / stop auto publishing) supaya push berikutnya tidak langsung menimpanya.
- Sesudah aman, `git revert` commit penyebabnya supaya repo dan situs kembali sama.

## Sumber
- https://docs.netlify.com/deploy/manage-deploys/manage-deploys-overview
- https://docs.netlify.com/site-deploys/overview
