#!/usr/bin/env node
// Cek cepat situs yang sudah jalan lewat HTTP. Hanya membaca (GET). Tidak menggantikan mencoba tugas utama di browser.
// Pakai: node smoke.mjs <url> [--rute /halaman/dalam] [--cari "teks khas"] [--json]
const args = process.argv.slice(2);
const flag = (n) => { const i = args.indexOf(n); if (i < 0) return false; args.splice(i, 1); return true; };
const opt = (n) => { const i = args.indexOf(n); return i < 0 ? null : args.splice(i, 2)[1]; };
const asJson = flag('--json');
const route = opt('--rute');
const needle = opt('--cari');
if (!args[0]) { console.error('Pakai: node smoke.mjs <url> [--rute /halaman/dalam] [--cari "teks khas"]'); process.exit(2); }
const base = new URL(args[0].includes('://') ? args[0] : `https://${args[0]}`);
const local = /^(localhost|127\.|\[::1\])/.test(base.hostname);
const DAY = 86400;
const TIMEOUT = 15000;
const MAX_ASSETS = 40;

const found = [];
const ok = [];
const add = (level, kind, where, text) => found.push({ level, kind, where, text });
const get = async (u) => {
  const t = performance.now();
  const r = await fetch(u, { redirect: 'follow', signal: AbortSignal.timeout(TIMEOUT), headers: { 'user-agent': 'siap-rilis-smoke' } });
  const body = await r.text();
  return { status: r.status, url: r.url, h: r.headers, type: r.headers.get('content-type') ?? '', body, ms: Math.round(performance.now() - t) };
};
const isHtml = (r) => /text\/html/i.test(r.type) || /^\s*<!doctype html/i.test(r.body);
const maxAge = (r) => {
  const c = r.h.get('cache-control') ?? '';
  if (/no-store|no-cache/i.test(c)) return 0;
  return Number(c.match(/max-age=(\d+)/i)?.[1] ?? NaN);
};

const finish = () => {
  if (asJson) console.log(JSON.stringify(found, null, 1));
  else {
    for (const t of ok) console.log(`ok  ${t}`);
    for (const f of found) console.log(`${f.level} [${f.kind}] ${f.where}\n   ${f.text}`);
    const n = (l) => found.filter((f) => f.level === l).length;
    console.log(`\n${n('P0')} P0 · ${n('P1')} P1 · ${n('P2')} P2. Lanjutkan dengan mencoba satu tugas utama di browser.`);
  }
  process.exitCode = found.some((f) => f.level === 'P0') ? 1 : 0;
};

const main = async () => {
  let home;
  try { home = await get(base); }
  catch (e) { add('P0', 'koneksi', base.href, `Tidak bisa dihubungi: ${e.cause?.code ?? e.message}`); return; }
  if (home.status !== 200) { add('P0', 'status', base.href, `HTTP ${home.status}`); return; }
  if (!isHtml(home)) { add('P0', 'status', base.href, `Bukan HTML (${home.type || 'tanpa content-type'})`); return; }
  ok.push(`halaman utama 200 dalam ${home.ms} ms`);
  if (needle && !home.body.includes(needle)) add('P1', 'isi', base.href, `Teks "${needle}" tidak ada di HTML. Wajar untuk SPA yang dirender di browser; pastikan lewat browser`);
  if (!local && new URL(home.url).protocol !== 'https:') add('P1', 'https', home.url, 'Tidak dialihkan ke HTTPS');

  const age = maxAge(home);
  if (age > 300) add('P1', 'cache', 'index.html', `Disimpan ${age} detik: pengguna bisa tertahan di versi lama. Pakai "no-cache"`);
  else if (Number.isNaN(age)) add('P2', 'cache', 'index.html', 'Tanpa Cache-Control yang jelas: browser menebak sendiri lama simpannya');
  else ok.push('index.html selalu ditanyakan ulang');

  const docUrl = new URL(home.url);
  const baseHref = home.body.match(/<base\b[^>]*href=["']([^"']+)/i)?.[1];
  const from = baseHref ? new URL(baseHref, docUrl) : docUrl;
  const refs = new Set();
  for (const m of home.body.matchAll(/<script\b[^>]*\bsrc=["']([^"']+)|<link\b(?=[^>]*rel=["'](?:stylesheet|modulepreload|icon|manifest|apple-touch-icon))[^>]*\bhref=["']([^"']+)/gi)) {
    const u = m[1] ?? m[2];
    if (!u.startsWith('data:')) refs.add(new URL(u.replaceAll('&amp;', '&'), from).href);
  }
  const list = [...refs].slice(0, MAX_ASSETS);
  if (refs.size > MAX_ASSETS) add('P2', 'aset', base.href, `Hanya ${MAX_ASSETS} dari ${refs.size} aset yang dicek`);
  const res = await Promise.all(list.map(async (u) => { try { return [u, await get(u)]; } catch (e) { return [u, null, e]; } }));
  let good = 0;
  for (const [u, r, e] of res) {
    const own = new URL(u).origin === docUrl.origin;
    const code = /\.(m?js|css)(\?|$)/.test(u);
    if (!r) { add(code ? 'P0' : 'P1', 'aset', u, `Gagal dimuat: ${e.cause?.code ?? e.message}`); continue; }
    if (r.status >= 400) { add(code ? 'P0' : 'P1', 'aset', u, `HTTP ${r.status}`); continue; }
    if (/\.(m?js|css|svg|png|ico|json|webmanifest)(\?|$)/.test(u) && isHtml(r)) {
      add(code ? 'P0' : 'P1', 'aset', u, 'Server menjawab dengan HTML: file-nya tidak ada dan tertutup fallback SPA'); continue;
    }
    good++;
    const hashed = /[.-](?=[A-Za-z0-9_]*\d)[A-Za-z0-9_]{8,}\.(m?js|css)(\?|$)/.test(u);
    if (own && hashed && !(maxAge(r) >= 30 * DAY)) add('P2', 'cache', u, 'File ber-hash belum disimpan lama: pengunjung mengunduh ulang tanpa perlu');
    if (own && code && !local) {
      try { const m = await get(`${u.split('?')[0]}.map`); if (m.status === 200 && !isHtml(m) && m.body.includes('"mappings"')) add('P1', 'source map', `${u}.map`, 'Bisa diunduh publik'); } catch { /* tidak ada */ }
    }
  }
  if (list.length) ok.push(`${good} dari ${list.length} aset termuat dengan tipe yang benar`);

  const need = [['x-content-type-options', 'tambahkan "nosniff"'], ['referrer-policy', 'mis. "strict-origin-when-cross-origin"'], ['content-security-policy', 'mulai dari mode Report-Only']];
  if (docUrl.protocol === 'https:') need.push(['strict-transport-security', 'paksa HTTPS']);
  const missing = need.filter(([k]) => !home.h.get(k));
  if (missing.length && !local) add('P2', 'header', base.href, `Belum ada ${missing.map(([k, t]) => `${k} (${t})`).join(', ')}`);

  if (route) {
    const r = await get(new URL(route, docUrl)).catch(() => null);
    if (!r || r.status !== 200) add('P0', 'rute', route, `Dibuka langsung/refresh → ${r ? `HTTP ${r.status}` : 'gagal'}: fallback SPA belum benar`);
    else ok.push(`rute ${route} bisa dibuka langsung`);
  }
  const ghost = await get(new URL('/tidak-ada-siaprilis1.js', docUrl)).catch(() => null);
  if (ghost?.status === 200) add('P2', 'fallback', '/tidak-ada-siaprilis1.js', 'File JS yang tidak ada dijawab 200: error chunk hilang jadi membingungkan. Idealnya 404 untuk .js/.css');
  for (const p of ['/.env', '/.git/config']) {
    const r = await get(new URL(p, docUrl)).catch(() => null);
    if (r?.status === 200 && !isHtml(r) && /=|\[core\]/.test(r.body)) add('P0', 'bocor', p, 'File ini bisa dibaca publik. Tutup sekarang dan ganti semua rahasia di dalamnya');
  }
};
await main();
finish();
