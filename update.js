// Update Storyloom from the command line: node update.js (or double-click update.bat, or update.command on a Mac).
// Same as the Update Storyloom button: only program files change; your settings, worlds and saves stay.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createUpdater } from './lib/updater.js';
import { MAC } from './lib/host.js';
import { asker, findToken, gitHubSignIn } from './lib/mac.js';

const here = path.dirname(fileURLToPath(import.meta.url));
let cfg = {}; try { cfg = JSON.parse(fs.readFileSync(process.env.STORYLOOM_CONFIG || path.join(here, 'config.json'), 'utf8')); } catch {}
const u = cfg.update || {};
const up = createUpdater(here, { repo: u.repo, branch: u.branch, token: u.token, url: u.url, api: u.api, method: u.method, ...(MAC ? { findToken } : {}) });
console.log(`\n  Storyloom v${up.version()}. Checking ${up.repo} for a newer version...\n`);
try {
  // On a Mac, a missing or expired GitHub sign-in is set up here, then the update carries on.
  const r = await up.apply().catch(async err => {
    if (!MAC || !err.signIn) throw err;
    console.log('  ' + (/no longer/.test(err.message) ? 'GitHub no longer accepts the saved sign-in, so it needs a new one.' : 'This Mac isn\'t signed in to GitHub for updates yet.'));
    const io = asker(), done = await gitHubSignIn(io, up.repo, { api: u.api }); io.close();
    if (!done) throw new Error('the GitHub sign-in was skipped.');
    console.log('');
    return up.apply();
  });
  if (!r.changed) console.log('  You already have the newest version.');
  else console.log(`  Updated from v${r.from} to v${r.to}.${r.changes ? '\n\n' + r.changes.split('\n').map(l => '  ' + l).join('\n') : ''}`);
  if (r.saved) console.log(`\n  ${r.first ? 'The old copies of program files that changed' : 'Program files you had changed'} were copied to ${r.saved}.`);
  if (r.npm) console.log('\n  ' + r.npm);
  console.log('\n  Your settings, worlds and saves were not touched. Start Storyloom again to use the new version.\n');
} catch (err) {
  console.error('  The update did not finish: ' + err.message + '\n  Nothing you made was changed.\n');
  process.exitCode = 1;
}
