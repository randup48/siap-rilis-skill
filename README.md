# siap-rilis

Cek kesiapan rilis web app sebelum dan sesudah deploy: Netlify atau server sendiri, termasuk yang tanpa internet.

Mode: `cek` · `rilis` · `smoke` · `rollback`

## Pasang

```bash
git clone https://github.com/randup48/siap-rilis-skill ~/.claude/skills/siap-rilis
```

Lalu di Claude Code: `/siap-rilis cek`.

## Alat

```bash
node scripts/pra-rilis.mjs <repo> --dist <folder>
node scripts/smoke.mjs <url>
```

Bagian dari satu keluarga: product-design → identitas-brand → spek-fitur → angular-rapi → copywriter-human → ui-polish → uji-alur → siap-rilis, dan bedah-bug kapan saja.

## Referensi & kredit

Skill ini berdiri di atas karya orang lain. Terima kasih untuk:

- **Vite**: [Env Variables and Modes](https://vite.dev/guide/env-and-mode.html)
- **Google SRE Book**: [Effective Troubleshooting](https://sre.google/sre-book/effective-troubleshooting/)
- **Netlify**: [Manage Deploys](https://docs.netlify.com/deploy/manage-deploys/manage-deploys-overview)
- **nginx**: [try_files](https://nginx.org/en/docs/http/ngx_http_core_module.html#try_files) · [Headers](https://nginx.org/en/docs/http/ngx_http_headers_module.html)
- **Angular**: [Deployment](https://angular.dev/tools/cli/deployment)

Bacaan, contoh, dan alat lain yang ikut membentuk isinya: [Netlify: Site Deploys](https://docs.netlify.com/site-deploys/overview).

Aturannya ditulis ulang dengan kata sendiri; kesalahan tafsir tanggung jawab skill ini. Hak cipta dan merek milik pemiliknya masing-masing, dan pencantuman
di sini bukan berarti mereka mendukung atau terkait dengan skill ini. Kekuatan bukti dan batas tiap aturan ada di [reference/dasar.md](reference/dasar.md).
