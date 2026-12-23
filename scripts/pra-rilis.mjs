#!/usr/bin/env node
// Cek repo dan hasil build sebelum rilis. Hasilnya kandidat: buka file-nya sebelum menyimpulkan. Nilai secret selalu disamarkan.
// Pakai: node pra-rilis.mjs <repo> [--dist <folder>] [--tanpa-internet] [--json]
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { basename, extname, join, relative, resolve } from 'node:path';

const args = process.argv.slice(2);
const flag = (n) => { const i = args.indexOf(n); if (i < 0) return false; args.splice(i, 1); return true; };
const opt = (n) => { const i = args.indexOf(n); return i < 0 ? null : args.splice(i, 2)[1]; };
const asJson = flag('--json');
const offline = flag('--tanpa-internet');
const distArg = opt('--dist');
const repo = resolve(args[0] ?? '.');
if (!existsSync(repo)) { console.error(`Folder tidak ada: ${repo}`); process.exit(2); }

const BIG_JS = 500 * 1024;
const MAX_READ = 5 * 1024 * 1024;
const SKIP_DIR = new Set(['node_modules', '.git', '.angular', '.next', '.nuxt', 'coverage', '.netlify', '.cache']);
const TEXT = new Set(['.js', '.mjs', '.cjs', '.ts', '.tsx', '.jsx', '.json', '.html', '.css', '.scss', '.vue', '.svelte', '.py', '.php', '.java', '.yml', '.yaml',
  '.toml', '.xml', '.properties', '.conf', '.sh', '.ps1', '.md', '.txt', '.map', '.pem', '.key', '']);

const found = [];
const add = (level, kind, where, text) => found.push({ level, kind, where, text });
const git = (...a) => {
  try { return execFileSync('git', ['-C', repo, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 64 * 1024 * 1024 }).trimEnd(); }
  catch { return null; }
};
const walk = (dir, out = []) => {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.isDirectory()) { if (!SKIP_DIR.has(e.name)) walk(join(dir, e.name), out); }
    else if (e.isFile()) out.push(join(dir, e.name));
  }
  return out;
};
const read = (f) => {
  const ext = extname(f).toLowerCase();
  if (!TEXT.has(ext) && !basename(f).startsWith('.env')) return null;
  if (statSync(f).size > MAX_READ) return null;
  return readFileSync(f, 'utf8');
};
const lineOf = (s, i) => s.slice(0, i).split('\n').length;
const mask = (s) => `${s.slice(0, 4)}…(${s.length} karakter)`;

/** [nama, pola, tingkat]. Kunci Google (AIza) sering memang publik di browser, jadi P1: cek pembatasannya. */
const SECRETS = [
  ['kunci privat', /-----BEGIN (?:RSA |EC |OPENSSH |ENCRYPTED )?PRIVATE KEY-----\s*[A-Za-z0-9+/=]{20,}/g, 'P0'],
  ['kunci AWS', /\bAKIA[0-9A-Z]{16}\b/g, 'P0'],
  ['token GitHub', /\b(?:gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{50,})\b/g, 'P0'],
  ['kunci Anthropic', /\bsk-ant-[A-Za-z0-9_-]{20,}/g, 'P0'],
  ['kunci OpenAI', /\bsk-(?:proj-)?[A-Za-z0-9_-]{40,}/g, 'P0'],
  ['kunci Groq', /\bgsk_[A-Za-z0-9]{40,}\b/g, 'P0'],
  ['kunci live Stripe', /\b[sr]k_live_[A-Za-z0-9]{16,}\b/g, 'P0'],
  ['server key Midtrans', /\bMid-server-[A-Za-z0-9_-]{16,}/g, 'P0'],
  ['token bot Telegram', /\b\d{8,10}:AA[A-Za-z0-9_-]{33}\b/g, 'P0'],
  ['token Slack', /\bxox[abprs]-[A-Za-z0-9-]{20,}/g, 'P0'],
  ['URL database berisi password', /\b(?:postgres(?:ql)?|mysql|mongodb(?:\+srv)?|redis):\/\/[^\s:/@"'`$<{]+:[^\s@"'`$<{]{4,}@(?!localhost|127\.0\.0\.1)[^\s"'`]+/g, 'P0'],
  ['kunci Google API', /\bAIza[0-9A-Za-z_-]{35}\b/g, 'P1'],
];
const scanSecrets = (file, src, label) => {
  const seen = new Set();
  for (const [name, re, level] of SECRETS) {
    for (const m of src.matchAll(re)) {
      if (seen.has(m[0]) || /contoh|example|xxxx|your[_-]|dummy/i.test(m[0])) continue;
      seen.add(m[0]);
      add(level, 'secret', `${label}:${lineOf(src, m.index)}`, `${name} ${mask(m[0])}. ${level === 'P0' ? 'Ganti kuncinya, lalu pindahkan ke env server' : 'Boleh publik hanya kalau dibatasi domain & kuota di penyedianya'}`);
    }
  }
};

// 1. Git
const tracked = git('ls-files', '-z');
const isGit = tracked !== null;
if (!isGit) add('P1', 'git', repo, 'Bukan repo git: versi yang dirilis tidak bisa dilacak');
else {
  const dirty = git('status', '--porcelain');
  if (dirty) add('P1', 'git', 'working tree', `${dirty.split('\n').length} file berubah belum di-commit: yang dirilis tidak sama dengan commit`);
  const ahead = git('rev-list', '--count', '@{u}..HEAD');
  if (ahead && ahead !== '0') add('P2', 'git', 'branch', `${ahead} commit belum di-push`);
}
const distDir = distArg ? resolve(repo, distArg) : null;
const files = (isGit ? tracked.split('\0').filter(Boolean).map((f) => join(repo, f)).filter((f) => existsSync(f) && statSync(f).isFile()) : walk(repo))
  .filter((f) => !distDir || !f.startsWith(distDir));

// 2. File env, lockfile
const ENV_SAMPLE = /^\.env\.(example|sample|template|contoh)$/;
for (const f of files) {
  const b = basename(f);
  if (/^\.env(\..+)?$/.test(b) && !ENV_SAMPLE.test(b)) {
    const filled = readFileSync(f, 'utf8').split('\n').some((l) => /^\s*[A-Z0-9_]+\s*=\s*["']?[^\s"'#]/i.test(l));
    if (isGit && filled) add('P1', 'env', relative(repo, f), 'File .env ikut ter-commit. Pastikan tidak ada rahasia; kalau ada, ganti kuncinya dan keluarkan dari git');
  }
}
if (existsSync(join(repo, 'package.json'))) {
  const locks = ['package-lock.json', 'pnpm-lock.yaml', 'yarn.lock', 'bun.lock', 'bun.lockb', 'npm-shrinkwrap.json'].filter((l) => existsSync(join(repo, l)));
  if (!locks.length) add('P1', 'lockfile', 'package.json', 'Tidak ada lockfile: versi dependensi bisa beda di tiap build');
  if (locks.length > 1) add('P2', 'lockfile', locks.join(' + '), 'Lebih dari satu lockfile: tentukan satu package manager');
}

// 3. Secret & env yang dipakai kode
const used = new Map();
const BUILTIN = /^(NODE_ENV|CI|PORT|HOME|PATH|TZ|PWD|TMPDIR|TEMP|USER|USERPROFILE|APPDATA|LOCALAPPDATA|SHELL|DEV|PROD|MODE|SSR|BASE_URL|NETLIFY.*|VERCEL.*|npm_.*)$/;
for (const f of files) {
  const rel = relative(repo, f).replaceAll('\\', '/');
  if (/(^|\/)(package-lock\.json|pnpm-lock\.yaml|yarn\.lock|node_modules)/.test(rel)) continue;
  const src = read(f);
  if (src === null) continue;
  scanSecrets(f, src, rel);
  if (/\.(?:[cm]?[jt]sx?|vue|svelte)$/.test(f) && !/\.(test|spec)\./.test(f) && !/(^|\/)(dist|build|scripts|test|tests|e2e)\//.test(rel)) {
    for (const m of src.matchAll(/(?:process\.env|import\.meta\.env)(?:\.([A-Za-z_]\w*)|\[['"](\w+)['"]\])|Netlify\.env\.get\(\s*['"](\w+)['"]/g)) {
      const name = m[1] ?? m[2] ?? m[3];
      if (!BUILTIN.test(name) && !used.has(name)) used.set(name, `${rel}:${lineOf(src, m.index)}`);
    }
  }
}
const samples = files.filter((f) => ENV_SAMPLE.test(basename(f)));
const documented = new Set(samples.flatMap((f) => [...readFileSync(f, 'utf8').matchAll(/^\s*#?\s*([A-Za-z_]\w*)\s*=/gm)].map((m) => m[1])));
for (const [name, where] of used) {
  if (!documented.has(name)) add('P1', 'env', where, `${name} dipakai kode tapi tidak ada di .env.example. Pastikan terpasang di lingkungan tujuan`);
}

// 4. Hasil build
if (distDir) {
  if (!existsSync(distDir)) add('P0', 'build', distArg, 'Folder hasil build tidak ada');
  else {
    const out = walk(distDir);
    const rel = (f) => relative(distDir, f).replaceAll('\\', '/');
    if (!existsSync(join(distDir, 'index.html'))) {
      const near = out.find((f) => basename(f) === 'index.html');
      add('P0', 'build', distArg, `index.html tidak ada di akar folder ini${near ? `; adanya di ${rel(near)}, jadi folder yang dirilis kemungkinan salah` : ''}`);
    }
    const maps = out.filter((f) => /\.(js|css|mjs)\.map$/.test(f));
    if (maps.length) add('P1', 'build', rel(maps[0]), `${maps.length} source map ikut di hasil build: kode asli bisa dibaca siapa pun`);
    for (const f of out) {
      if (/^\.env/.test(basename(f))) add('P0', 'build', rel(f), 'File .env ikut di hasil build dan bisa diunduh');
      const src = f.endsWith('.map') ? null : read(f);
      if (src === null) continue;
      scanSecrets(f, src, `${distArg}/${rel(f)}`);
      const isJs = /\.m?js$/.test(f);
      if (isJs && statSync(f).size > BIG_JS) add('P2', 'build', rel(f), `${Math.round(statSync(f).size / 1024)} KB sebelum kompresi: cek apakah ada library yang bisa dimuat belakangan`);
      if (isJs || f.endsWith('.json')) {
        const m = src.match(/https?:\/\/(?:localhost|127\.0\.0\.1|0\.0\.0\.0):\d+[^\s"'`]*/);
        if (m) add('P1', 'build', rel(f), `Masih menunjuk ${m[0].slice(0, 60)}: kemungkinan env produksi belum terpakai`);
      }
      if (offline) {
        const pats = f.endsWith('.html') ? [/<(?:script|img|iframe|source)\b[^>]*\bsrc=["']((?:https?:)?\/\/[^"']+)/gi, /<link\b(?=[^>]*rel=["'](?:stylesheet|preload|modulepreload|icon|manifest))[^>]*\bhref=["']((?:https?:)?\/\/[^"']+)/gi, /@import\s+(?:url\()?["']?((?:https?:)?\/\/[^"')\s]+)/gi, /url\(\s*["']?((?:https?:)?\/\/[^"')\s]+)/gi]
          : f.endsWith('.css') ? [/@import\s+(?:url\()?["']?((?:https?:)?\/\/[^"')\s]+)/gi, /url\(\s*["']?((?:https?:)?\/\/[^"')\s]+)/gi]
          : isJs ? [/["'`](https?:\/\/(?:fonts\.(?:googleapis|gstatic)\.com|cdn\.jsdelivr\.net|unpkg\.com|cdnjs\.cloudflare\.com|esm\.sh)[^"'`\s]*)/gi] : [];
        const urls = new Set(pats.flatMap((p) => [...src.matchAll(p)].map((m) => m[1])));
        for (const u of urls) add('P0', 'tanpa-internet', rel(f), `Mengambil ${u.slice(0, 90)} dari luar: tidak akan termuat di server/jaringan tertutup`);
      }
    }
  }
}

const order = { P0: 0, P1: 1, P2: 2 };
found.sort((a, b) => order[a.level] - order[b.level] || a.kind.localeCompare(b.kind));
if (asJson) console.log(JSON.stringify(found, null, 1));
else {
  for (const f of found) console.log(`${f.level} [${f.kind}] ${f.where}\n   ${f.text}`);
  const n = (l) => found.filter((f) => f.level === l).length;
  console.log(`\n${n('P0')} P0 · ${n('P1')} P1 · ${n('P2')} P2 · ${files.length} file repo diperiksa${distDir ? '' : ' · hasil build BELUM diperiksa (tambahkan --dist)'}`);
}
process.exitCode = found.some((f) => f.level === 'P0') ? 1 : 0;
