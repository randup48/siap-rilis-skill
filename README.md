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

Sumber tiap aturan dan kekuatan buktinya ada di [reference/dasar.md](reference/dasar.md).
