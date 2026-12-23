# Rilis ke server sendiri (nginx, RHEL, tanpa internet)

Ganti `<app>`, `<versi>`, dan path sesuai server. Perintah yang butuh `sudo` di server produksi ditulis untuk dijalankan user, kecuali user
meminta lain.

## Kenali servernya dulu
Jalankan di server dan simpan hasilnya; jangan menganggap sama dengan mesin dev.
```bash
cat /etc/os-release; uname -m; nginx -v; getenforce; df -h /opt
sudo nginx -T | less        # konfigurasi yang benar-benar aktif
```
- **Arsitektur** beda (mis. Mac ARM → server x86_64) → image dan binary harus dibuat untuk arsitektur server (`--platform linux/amd64`).
- **Versi OS/glibc** beda → binary native bisa gagal jalan. File statis aman; modul native dan image dasar yang perlu diperhatikan.

## Paket untuk server tanpa internet
Build di mesin yang punya internet. Server hanya menerima hasil jadi, jadi jangan merencanakan `npm install` atau `dnf install` di sana.
1. Build, lalu `node scripts/pra-rilis.mjs . --dist <dist> --tanpa-internet`. Font, ikon, atau script dari CDN harus dipindah ke lokal.
2. Bungkus **isi** folder yang memuat `index.html`:
   ```bash
   tar -czf <app>-<versi>.tar.gz -C dist/<app>/browser .
   sha256sum <app>-<versi>.tar.gz > <app>-<versi>.tar.gz.sha256
   ```
   PowerShell: `tar` sama; checksum lewat `Get-FileHash <file> -Algorithm SHA256`.
3. Container: `podman save -o <app>-<versi>.tar <image>:<versi>` → pindahkan → `podman load -i …`. Image dasar ikut di dalamnya.
4. Di server: `sha256sum -c <file>.sha256` sebelum membuka paket. File yang rusak saat transfer lebih sering terjadi daripada dugaan.

## Pasang tanpa menimpa versi lama
Tiap versi punya folder sendiri, dan `current` menunjuk ke yang live. Rollback jadi tinggal memindahkan penunjuk.
```bash
APP=/opt/<app>; V=<versi>
readlink $APP/current                               # catat: ini tujuan rollback
sudo mkdir -p $APP/releases/$V
sudo tar -xzf <app>-$V.tar.gz -C $APP/releases/$V
ls $APP/releases/$V/index.html
sudo chmod -R a+rX $APP/releases/$V
sudo restorecon -Rv $APP                            # kalau SELinux Enforcing
sudo ln -sfn $APP/releases/$V $APP/current.baru
sudo mv -T $APP/current.baru $APP/current           # pindah sekali jalan
sudo nginx -t && sudo systemctl reload nginx
```
- **Rollback**: ulangi dua baris `ln` + `mv` dengan versi lama, lalu `nginx -t` dan reload.
- `$APP/current` masih folder biasa → perpindahan pertama perlu rencana sendiri: pindahkan folder itu ke `releases/<versi lama>` dulu. `mv -T` akan
  menolak menimpa folder yang berisi, dan itu perlindungan yang diinginkan.
- **SELinux**: 403 padahal izin file benar → cek konteksnya. Folder di luar `/usr/share/nginx` perlu aturan permanen sekali saja:
  `sudo semanage fcontext -a -t httpd_sys_content_t "/opt/<app>(/.*)?"` lalu `restorecon`. Jangan mematikan SELinux.
- nginx yang meneruskan ke backend dan ditolak SELinux: `sudo setsebool -P httpd_can_network_connect 1`, setelah disetujui pengelola server.

## nginx untuk SPA
```nginx
root /opt/<app>/current;
index index.html;

location / { try_files $uri $uri/ /index.html; }

# index.html selalu ditanyakan ulang, supaya rilis baru langsung terlihat
location = /index.html { add_header Cache-Control "no-cache"; }

# file ber-hash boleh disimpan lama; yang tidak ada harus 404, bukan index.html
location ~* \.(?:js|css|woff2)$ {
  try_files $uri =404;
  add_header Cache-Control "public, max-age=31536000, immutable";
}
```
- File yang namanya **tidak** ber-hash (`env.js`, `config.json`, `remoteEntry.js`/`remoteEntry.json`, `ngsw-worker.js`) jangan ikut aturan setahun; beri
  `location =` sendiri dengan `no-cache`. Untuk microfrontend ini penyebab umum host memuat remote versi lama.
- `add_header` di dalam `location` membuat `add_header` milik `server` tidak diwariskan. Header keamanan harus ditulis ulang di situ, atau pakai
  `include` yang sama di tiap `location`.
- App di sub-path: `--base-href` saat build harus sama dengan path di nginx.

## Sumber
- https://angular.dev/tools/cli/deployment
- https://nginx.org/en/docs/http/ngx_http_headers_module.html
- https://nginx.org/en/docs/http/ngx_http_core_module.html#try_files
