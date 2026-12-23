#!/usr/bin/env node
// Uji mandiri: repo & situs yang sengaja salah harus tertangkap, yang benar harus bersih. Semua dibuat di folder sementara.
// Contoh secret dirakit saat jalan supaya file ini sendiri tidak terbaca sebagai kebocoran.
import { execFile, execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const here = dirname(fileURLToPath(import.meta.url));
const tmp = mkdtempSync(join(tmpdir(), 'siap-rilis-'));
const put = (dir, files) => { for (const [p, s] of Object.entries(files)) { const f = join(dir, p); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, s); } };
const run = async (script, ...a) => {
  try { return JSON.parse((await promisify(execFile)(process.execPath, [join(here, script), ...a, '--json'])).stdout); }
  catch (e) { return JSON.parse(e.stdout); }
};
let fail = 0;
const expect = (label, got, want) => {
  const miss = want.filter(([l, k, t]) => !got.some((f) => f.level === l && f.kind === k && `${f.where} ${f.text}`.includes(t)));
  if (miss.length || (!want.length && got.length)) { fail++; console.log(`GAGAL ${label}`, miss.length ? miss : got); }
  else console.log(`ok    ${label}: ${want.length ? `${want.length} kesalahan tertangkap` : 'bersih'}`);
};
const commit = (d) => { for (const a of [['init', '-q'], ['add', '-Af'], ['-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', 'commit', '-qm', 'x']]) execFileSync('git', ['-C', d, ...a]); };

try {
  const token = `gh${'p_'}${'a1B2'.repeat(9)}`;
  const bad = join(tmp, 'salah');
  put(bad, {
    'package.json': '{}', '.env': 'DB_PASS=rahasia\n', 'src/a.ts': `const t = '${token}';\nconst u = process.env.URL_API;\n`,
    'dist/index.html': '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=X"><script src="main.js"></script>',
    'dist/main.js': 'fetch("http://localhost:8080/api")', 'dist/main.js.map': '{"mappings":""}',
  });
  commit(bad); writeFileSync(join(bad, 'baru.txt'), 'x');
  const got = await run('pra-rilis.mjs', bad, '--dist', 'dist', '--tanpa-internet');
  expect('repo salah', got, [['P1', 'git', 'belum di-commit'], ['P1', 'lockfile', 'Tidak ada lockfile'], ['P1', 'env', '.env ikut'], ['P0', 'secret', 'token GitHub'],
    ['P1', 'env', 'URL_API'], ['P1', 'build', 'source map'], ['P1', 'build', 'localhost:8080'], ['P0', 'tanpa-internet', 'fonts.googleapis.com']]);
  if (JSON.stringify(got).includes(token)) { fail++; console.log('GAGAL nilai secret tercetak utuh'); }

  const good = join(tmp, 'benar');
  put(good, {
    'package.json': '{}', 'package-lock.json': '{}', '.env.example': 'URL_API=\n', 'src/a.ts': 'const u = process.env.URL_API;\n',
    'dist/index.html': '<a href="https://contoh.id">tautan biasa boleh</a><script src="main.js"></script>', 'dist/main.js': 'console.log(1)',
  });
  commit(good);
  expect('repo benar', await run('pra-rilis.mjs', good, '--dist', 'dist', '--tanpa-internet'), []);

  const serve = (h) => new Promise((r) => { const s = createServer(h).listen(0, '127.0.0.1', () => r([s, `http://127.0.0.1:${s.address().port}/`])); });
  const html = '<!doctype html><script src="/main-ABCD1234.js"></script>';
  const [s1, u1] = await serve((q, r) => {
    if (q.url === '/.env') { r.writeHead(200, { 'content-type': 'text/plain' }); return r.end('A=b'); }
    if (q.url === '/dalam') { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'content-type': 'text/html', 'cache-control': 'max-age=86400' }); r.end(html);
  });
  expect('situs salah', await run('smoke.mjs', u1, '--rute', '/dalam'), [['P1', 'cache', 'index.html'], ['P0', 'aset', 'fallback SPA'], ['P0', 'rute', '404'], ['P2', 'fallback', '200'], ['P0', 'bocor', '/.env']]);
  s1.close();
  const [s2, u2] = await serve((q, r) => {
    if (q.url === '/main-ABCD1234.js') { r.writeHead(200, { 'content-type': 'text/javascript', 'cache-control': 'public, max-age=31536000, immutable' }); return r.end('1'); }
    if (/\.(js|env)$|\.git/.test(q.url)) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'content-type': 'text/html', 'cache-control': 'no-cache' }); r.end(html);
  });
  expect('situs benar', await run('smoke.mjs', u2, '--rute', '/dalam'), []);
  s2.close();
} finally { rmSync(tmp, { recursive: true, force: true }); }
console.log(fail ? `\n${fail} uji gagal.` : '\nSemua uji lulus.');
process.exitCode = fail ? 1 : 0;
