// Mac-only helpers: questions in Terminal, and the GitHub sign-in that updates use.
// The sign-in is a read-only GitHub token kept in the Mac's Keychain, never in config.json
// (which may sync between computers).
import readline from 'node:readline';
import { execFileSync, spawnSync } from 'node:child_process';
import { run } from './host.js';

const SERVICE = 'storyloom-github', ACCOUNT = 'storyloom';
export const findToken = () => run('security', ['find-generic-password', '-a', ACCOUNT, '-s', SERVICE, '-w']);
export const looksLikeToken = t => /^(github_pat_|gh[pousr]_)[A-Za-z0-9_]{20,}$/.test(t);
export function saveToken(t) {
  if (!looksLikeToken(t)) return false;
  // Sent through standard input, so the token never shows in the list of running programs.
  try { execFileSync('security', ['-i'], { input: `add-generic-password -U -a ${ACCOUNT} -s ${SERVICE} -w ${t}\n`, stdio: ['pipe', 'ignore', 'ignore'], timeout: 15000 }); } catch { return false; }
  return findToken() === t;
}
// 'ok', 'refused' (GitHub doesn't accept it, or it can't read this repository) or 'offline'.
export async function tryToken(t, repo, api = 'https://api.github.com') {
  try {
    const r = await fetch(`${api}/repos/${repo}/contents/package.json`, { headers: { accept: 'application/vnd.github.raw', 'user-agent': 'storyloom-updater', authorization: `Bearer ${t}` }, signal: AbortSignal.timeout(20000) });
    return r.ok ? 'ok' : [401, 403, 404].includes(r.status) ? 'refused' : 'offline';
  } catch { return 'offline'; }
}

// Can updates be downloaded without signing in? True while the repository is public.
export async function isPublic(repo, api = 'https://api.github.com') {
  try { return (await fetch(`${api}/repos/${repo}/contents/package.json`, { headers: { accept: 'application/vnd.github.raw', 'user-agent': 'storyloom-updater' }, signal: AbortSignal.timeout(20000) })).ok; } catch { return false; }
}

// Ask questions one line at a time. Lines typed ahead are kept, and a closed input gives the default.
export function asker() {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: false });
  const lines = [], waiting = []; let closed = false;
  rl.on('line', l => { const w = waiting.shift(); if (w) w(l); else lines.push(l); });
  rl.on('close', () => { closed = true; for (const w of waiting.splice(0)) w(null); });
  const line = () => lines.length ? Promise.resolve(lines.shift()) : closed ? Promise.resolve(null) : new Promise(ok => waiting.push(ok));
  return {
    async ask(q, d = '') { process.stdout.write(`  ${q}${d ? ` [${d}]` : ''}: `); const a = await line(); return String(a ?? '').trim() || d; },
    async yes(q, d = true) { process.stdout.write(`  ${q} (${d ? 'Y/n' : 'y/N'}) `); const a = String((await line()) ?? '').trim().toLowerCase(); return a ? a.startsWith('y') : d; },
    // What's typed or pasted doesn't show on the screen.
    async hidden(q) {
      const tty = process.stdin.isTTY; process.stdout.write(`  ${q}: `);
      const show = () => { if (tty) { spawnSync('stty', ['echo'], { stdio: 'inherit' }); process.stdout.write('\n'); } }, stop = () => { show(); process.exit(130); };
      if (tty) { process.once('SIGINT', stop); spawnSync('stty', ['-echo'], { stdio: 'inherit' }); }
      try { return String((await line()) ?? '').trim(); } finally { process.off('SIGINT', stop); show(); }
    },
    close() { rl.close(); }
  };
}

export const openUrl = u => { try { execFileSync('open', [u], { stdio: 'ignore', timeout: 10000 }); return true; } catch { return false; } };

// Walk through signing in to GitHub once. Returns true when updates can sign in.
export async function gitHubSignIn(io, repo, { api, say = console.log } = {}) {
  const owner = repo.split('/')[0], name = repo.split('/')[1];
  say(`  Updates come from ${repo}, which is private on GitHub, so this Mac needs a read-only key to it.`);
  say('  GitHub calls that key a token. It can only read that one repository, and it is kept in your Mac\'s Keychain.');
  say('  1. I open GitHub in your browser, on a page that is mostly filled in. Sign in there if it asks.');
  say(`  2. Under Repository access, choose "Only select repositories" and pick ${name}. Check that Contents says "Read-only".`);
  say('  3. Press Generate token, then copy the token GitHub shows you.');
  if (!await io.yes('Open that page now?')) return false;
  const url = 'https://github.com/settings/personal-access-tokens/new?' + new URLSearchParams({ name: 'Storyloom updates on my Mac', description: 'Lets Storyloom download new versions. Read-only.', target_name: owner, expires_in: '365', contents: 'read' });
  if (!openUrl(url)) say(`  I couldn't open the browser. Go to ${url}`);
  say('  macOS may warn you about pasting into Terminal. Paste it only into this window, and never into a chat or a website.');
  for (let i = 0; i < 3; i++) {
    const t = await io.hidden('Paste the token here (it stays hidden) and press Return, or just press Return to skip');
    if (!t) return false;
    if (!looksLikeToken(t)) { say('  !   That doesn\'t look like a GitHub token. It starts with github_pat_. Copy it again from GitHub.'); continue; }
    const r = await tryToken(t, repo, api);
    if (r === 'refused') { say(`  !   GitHub didn't accept that token for ${repo}. Check steps 2 and 3, then paste it again.`); continue; }
    if (!saveToken(t)) { say('  !   The Keychain didn\'t take it. Unlock your Mac\'s login keychain and try again later with update.command.'); return false; }
    say(r === 'ok' ? '  OK  Signed in. Update Storyloom will work from the app menu.' : '  OK  Saved. I couldn\'t reach GitHub to test it, so the first update will show whether it works.');
    return true;
  }
  return false;
}
