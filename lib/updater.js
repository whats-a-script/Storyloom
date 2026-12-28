// Update Storyloom from its GitHub repository without running setup again.
// Only the program's own files change. config.json, the vault, node_modules and anything else that
// isn't part of the program stay as they are. Program files you edited by hand are copied to
// .storyloom-update-backup first.
//
// Two ways to fetch the new version:
// - git (preferred): the folder becomes a git checkout of the repo the first time. Signing in to GitHub
//   is handled by Git's own sign-in window (Git Credential Manager), so a private repo works.
// - a zip download from GitHub's API, for a PC without Git. A private repo needs `update.token`
//   (a read-only GitHub token) in config.json.
// On a Mac the zip download is the usual way: setup.command keeps a read-only GitHub token in the
// Mac's Keychain (opts.findToken reads it), so Git and Apple's developer tools aren't needed.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import os from 'node:os';
import { execFile } from 'node:child_process';
import { MAC, W, run } from './host.js';

const KEEP = /^(config\.json(\.bak)?|vault|voice|node_modules|\.git|\.storyloom-update-backup|\.storyloom-version\.json|\.storyloom-files\.json)(\/|$)/;

export function createUpdater(root, opts = {}) {
  const repo = String(opts.repo || 'whats-a-script/Storyloom').replace(/^https?:\/\/github\.com\//, '').replace(/\.git$/, '');
  const branch = opts.branch || (MAC ? 'mac' : 'main'), log = opts.log || (() => {});
  let token = opts.token || '';
  const signIn = async () => { if (!token && opts.findToken) token = await opts.findToken() || ''; };
  const url = opts.url || `https://github.com/${repo}.git`, api = opts.api || 'https://api.github.com';
  const pkg = dir => { try { return JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8')); } catch { return {}; } };
  const version = () => String(pkg(root).version || '0');
  // Is version a newer than version b? Never offer or install an older one.
  const newer = (a, b) => { const p = v => String(v || '0').split('.').map(n => parseInt(n, 10) || 0), x = p(a), y = p(b); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };

  function git(args, { interactive = false, timeout = 120000, cwd = root } = {}) {
    return new Promise((ok, no) => {
      const env = { ...process.env, GIT_TERMINAL_PROMPT: '0', ...(interactive ? {} : { GCM_INTERACTIVE: 'never' }) };
      const auth = token ? ['-c', `http.https://github.com/.extraheader=AUTHORIZATION: basic ${Buffer.from('x-access-token:' + token).toString('base64')}`] : [];
      execFile('git', [...auth, ...args], { cwd, env, timeout, maxBuffer: 20e6, windowsHide: !interactive }, (err, out, errOut) => {
        if (err) { err.message = (errOut || err.message || '').trim().split('\n').slice(-3).join(' '); return no(err); }
        ok(String(out).trim());
      });
    });
  }
  // On a Mac without Apple's developer tools, /usr/bin/git only opens an installer window, so it's
  // never called there. With a saved token the zip download needs no Git at all.
  const macSkipsGit = () => {
    if (token && !isCheckout()) return true;
    const where = run('which', ['git']);
    return !where || (where === '/usr/bin/git' && !run('xcode-select', ['-p']));
  };
  const needSignIn = why => Object.assign(new Error(why || `${repo} is private, and this Mac isn't signed in to it yet. ${W.howUpdate}: it walks you through signing in once.`), { signIn: true });
  const hasGit = async () => { if (opts.method === 'zip') return false; if (MAC && opts.method !== 'git' && macSkipsGit()) return false; try { await git(['--version'], { timeout: 10000 }); return true; } catch { return false; } };
  const isCheckout = () => fs.existsSync(path.join(root, '.git'));

  // GitHub's API, used when Git isn't installed.
  async function gh(p, accept = 'application/vnd.github+json') {
    const r = await fetch(`${api}/repos/${repo}${p}`, { headers: { accept, 'user-agent': 'storyloom-updater', ...(token ? { authorization: `Bearer ${token}` } : {}) }, signal: AbortSignal.timeout(120000) });
    if (MAC && r.status === 401) { token = opts.token || ''; throw needSignIn(`GitHub no longer accepts the saved sign-in (it may have expired). ${W.howUpdate} to add a new one.`); }
    if (MAC && r.status === 404 && !token) throw needSignIn();
    if (r.status === 404) throw new Error(token ? `GitHub can't find ${repo} with this token. Check that the token can read the repository.` : `GitHub can't find ${repo}. If the repository is private, install Git (winget install Git.Git) so Storyloom can sign in, or put a read-only GitHub token in config.json as update.token.`);
    if (!r.ok) throw new Error(`GitHub answered ${r.status}.`);
    return r;
  }

  // What changed between two versions, from CHANGELOG.md ("## v20" headings).
  function changes(text, from, to) {
    const n = v => parseFloat(String(v).replace(/^v/, '')) || 0;
    return String(text || '').split(/\n(?=## )/).filter(s => /^## v?[\d.]+/.test(s)).filter(s => { const v = n(s.match(/^## v?([\d.]+)/)[1]); return v > n(from) && v <= n(to); }).join('\n').trim();
  }

  async function check() {
    const cur = version(); await signIn();
    if (await hasGit()) {
      if (isCheckout()) {
        await git(['fetch', '--quiet', url, branch]).catch(macAuth);
        const behind = +(await git(['rev-list', '--count', 'HEAD..FETCH_HEAD']).catch(() => '1'));
        const remote = JSON.parse(await git(['show', 'FETCH_HEAD:package.json']).catch(() => '{}'));
        const log = await git(['show', 'FETCH_HEAD:CHANGELOG.md']).catch(() => '');
        return { current: cur, latest: String(remote.version || cur), available: behind > 0, via: 'git', changes: changes(log, cur, remote.version) };
      }
      // Not a checkout yet: compare versions in a scratch repository. This check never opens a sign-in window,
      // so a private repo may answer "can't check" until the first update signs in.
      const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'storyloom-check-'));
      try {
        const ref = (await git(['ls-remote', url, `refs/heads/${branch}`], { cwd: tmp }).catch(() => { throw MAC ? needSignIn() : new Error('Storyloom could not reach the repository without signing in. Press Update Storyloom to sign in to GitHub.'); })).split(/\s/)[0] || '';
        await git(['init', '--quiet', `--object-format=${ref.length === 64 ? 'sha256' : 'sha1'}`], { cwd: tmp });
        await git(['fetch', '--quiet', '--depth=1', url, branch], { cwd: tmp });
        const remote = JSON.parse(await git(['show', 'FETCH_HEAD:package.json'], { cwd: tmp }).catch(() => '{}'));
        return { current: cur, latest: String(remote.version || '?'), available: newer(remote.version, cur), via: 'git', changes: changes(await git(['show', 'FETCH_HEAD:CHANGELOG.md'], { cwd: tmp }).catch(() => ''), cur, remote.version) };
      } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
    }
    const remote = JSON.parse(await (await gh(`/contents/package.json?ref=${branch}`, 'application/vnd.github.raw')).text());
    const cl = await (await gh(`/contents/CHANGELOG.md?ref=${branch}`, 'application/vnd.github.raw')).text().catch(() => '');
    return { current: cur, latest: String(remote.version || '?'), available: newer(remote.version, cur), via: 'zip', changes: changes(cl, cur, remote.version) };
  }

  // Copy program files you changed by hand out of the way before they're replaced.
  function backup(files) {
    if (!files.length) return '';
    const dir = path.join(root, '.storyloom-update-backup', new Date().toISOString().replace(/[:.]/g, '-'));
    for (const f of files) { const src = path.join(root, f); if (!fs.existsSync(src) || !fs.statSync(src).isFile()) continue; const dst = path.join(dir, f); fs.mkdirSync(path.dirname(dst), { recursive: true }); fs.copyFileSync(src, dst); }
    return dir;
  }

  // A Mac has no GitHub sign-in window for Git, so a refused sign-in is explained instead.
  const macAuth = err => { throw MAC && /username|authentic|not found|terminal prompts|403/i.test(err.message) ? needSignIn() : err; };
  async function viaGit() {
    const first = !isCheckout();
    if (first) {
      // Match the repository's hash format (SHA-1 or SHA-256) so the first fetch works.
      const ref = (await git(['ls-remote', url, `refs/heads/${branch}`], { interactive: true, timeout: 600000 }).catch(macAuth)).split(/\s/)[0] || '';
      if (!ref) throw new Error(`The repository has no ${branch} branch.`);
      await git(['init', '--quiet', `--object-format=${ref.length === 64 ? 'sha256' : 'sha1'}`]);
    }
    await git(['fetch', '--quiet', url, branch], { interactive: true, timeout: 600000 }).catch(macAuth);
    // Files you edited by hand (compared with the version they came from, when that is known).
    let changed = [];
    if (!first) changed = (await git(['diff', '--name-only', 'HEAD']).catch(() => '')).split('\n').filter(Boolean);
    else changed = (await git(['diff', '--name-only', 'FETCH_HEAD']).catch(() => '')).split('\n').filter(f => f && fs.existsSync(path.join(root, f)));
    const saved = backup(changed.filter(f => !KEEP.test(f)));
    await git(['reset', '--hard', '--quiet', 'FETCH_HEAD']);
    return { saved, first };
  }

  async function viaZip() {
    const buf = Buffer.from(await (await gh(`/zipball/${branch}`)).arrayBuffer());
    const entries = unzip(buf), top = entries[0]?.name.split('/')[0] + '/';
    const files = entries.filter(e => !e.dir && e.name.startsWith(top)).map(e => ({ rel: e.name.slice(top.length), data: e.data })).filter(e => e.rel && !KEEP.test(e.rel) && !e.rel.split('/').includes('..'));
    if (!files.some(f => f.rel === 'server.js')) throw new Error('The download from GitHub did not look like Storyloom, so nothing was changed.');
    const theirs = (() => { try { return JSON.parse(files.find(f => f.rel === 'package.json').data).version; } catch { return ''; } })();
    if (newer(version(), theirs)) return { saved: '', first: false };   // the branch is behind this copy
    const old = (() => { try { return JSON.parse(fs.readFileSync(path.join(root, '.storyloom-files.json'), 'utf8')); } catch { return null; } })();
    const differs = f => { const p = path.join(root, f.rel); return fs.existsSync(p) && !fs.readFileSync(p).equals(f.data); };
    const saved = backup(old ? files.filter(f => old.files?.[f.rel] && differs(f) && hash(fs.readFileSync(path.join(root, f.rel))) !== old.files[f.rel]).map(f => f.rel) : files.filter(differs).map(f => f.rel));
    for (const f of files) { const p = path.join(root, f.rel); fs.mkdirSync(path.dirname(p), { recursive: true }); const tmp = p + '.updating'; fs.writeFileSync(tmp, f.data); if (MAC && /\.command$/.test(f.rel)) fs.chmodSync(tmp, 0o755); fs.renameSync(tmp, p); }
    // Program files that the new version no longer has are removed (only ones an earlier update put there).
    if (old?.files) for (const f of Object.keys(old.files)) if (!files.some(x => x.rel === f) && !KEEP.test(f)) try { fs.unlinkSync(path.join(root, f)); } catch {}
    fs.writeFileSync(path.join(root, '.storyloom-files.json'), JSON.stringify({ files: Object.fromEntries(files.map(f => [f.rel, hash(f.data)])) }));
    return { saved, first: !old };
  }

  async function apply() {
    await signIn();
    const before = version(), deps = JSON.stringify(pkg(root).dependencies || {});
    const r = (await hasGit()) ? await viaGit() : await viaZip();
    const after = version();
    let npm = '';
    if (JSON.stringify(pkg(root).dependencies || {}) !== deps) npm = await new Promise(ok => execFile(process.platform === 'win32' ? 'npm.cmd' : 'npm', ['install', '--omit=optional'], { cwd: root, timeout: 600000, shell: process.platform === 'win32' }, err => ok(err ? 'npm install failed: run it yourself in the Storyloom folder.' : 'Installed the new packages.')));
    let cl = ''; try { cl = changes(fs.readFileSync(path.join(root, 'CHANGELOG.md'), 'utf8'), before, after); } catch {}
    log(`Updated Storyloom from v${before} to v${after}.`);
    return { from: before, to: after, changed: before !== after, changes: cl, saved: r.saved ? path.relative(root, r.saved) : '', first: !!r.first, npm };
  }

  return { version, check, apply, changes, repo, branch };
}

const hash = b => { let h = 0x811c9dc5; for (const x of b) { h ^= x; h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(16) + ':' + b.length; };

// A small zip reader (stored and deflated entries), so updating needs no extra tools.
export function unzip(buf) {
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 70000); i--) if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error('The download from GitHub was not a zip file.');
  const count = buf.readUInt16LE(eocd + 10); let p = buf.readUInt32LE(eocd + 16); const out = [];
  for (let i = 0; i < count; i++) {
    if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error('The zip file from GitHub is damaged.');
    const method = buf.readUInt16LE(p + 10), csize = buf.readUInt32LE(p + 20), nlen = buf.readUInt16LE(p + 28), xlen = buf.readUInt16LE(p + 30), clen = buf.readUInt16LE(p + 32), off = buf.readUInt32LE(p + 42);
    const name = buf.toString('utf8', p + 46, p + 46 + nlen); p += 46 + nlen + xlen + clen;
    if (name.endsWith('/')) { out.push({ name, dir: true }); continue; }
    const start = off + 30 + buf.readUInt16LE(off + 26) + buf.readUInt16LE(off + 28), raw = buf.subarray(start, start + csize);
    out.push({ name, dir: false, data: method === 0 ? Buffer.from(raw) : method === 8 ? zlib.inflateRawSync(raw) : (() => { throw new Error('The zip file uses a format Storyloom can\'t read.'); })() });
  }
  return out;
}
