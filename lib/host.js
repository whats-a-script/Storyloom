// Which computer this is: its name for the per-computer settings in config.json, and the
// words the app uses for it ("PC" and setup.bat on Windows, "Mac" and setup.command on a Mac).
import os from 'node:os';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';

export const PLATFORM = process.env.STORYLOOM_PLATFORM || process.platform;   // the variable is only for tests
export const MAC = PLATFORM === 'darwin';

export const run = (cmd, args = [], opts = {}) => { try { return String(execFileSync(cmd, args, { encoding: 'utf8', timeout: 8000, stdio: ['ignore', 'pipe', 'ignore'], ...opts })).trim(); } catch { return ''; } };

export const W = MAC
  ? { pc: 'Mac', setup: 'setup.command', start: 'start.command', update: 'update.command', howUpdate: 'In Terminal, type bash and a space, drag update.command in from the Storyloom folder, and press Return', term: 'Terminal', sep: '/', gpu: 'your Mac\'s graphics', noGpu: 'Ollama isn\'t using this Mac\'s graphics' }
  : { pc: 'PC', setup: 'setup.bat', start: 'start.bat', update: 'update.bat', term: 'PowerShell', sep: '\\', gpu: 'your graphics card', noGpu: 'This PC has no graphics card the storyteller can use' };

// The name a computer's settings are filed under. A Mac's network name can change from one
// Wi-Fi to the next, so a Mac uses its own sharing name plus an id made from its hardware.
let me = null;
export function thisComputer() {
  if (me) return me;
  if (!MAC) return (me = { name: String(process.env.COMPUTERNAME || os.hostname() || 'this-pc').toUpperCase(), id: '' });
  const uuid = run('ioreg', ['-rd1', '-c', 'IOPlatformExpertDevice']).match(/"IOPlatformUUID"\s*=\s*"([^"]+)"/)?.[1] || '';
  const name = (run('scutil', ['--get', 'LocalHostName']) || os.hostname().split('.')[0] || 'this-mac').toUpperCase();
  return (me = { name, id: uuid ? crypto.createHash('sha1').update('storyloom:' + uuid).digest('hex').slice(0, 12) : '' });
}

// This computer's entry under "profiles", or undefined when it has none yet.
export function profileKey(cfg, c = thisComputer()) {
  const p = cfg?.profiles || {}, keys = Object.keys(p);
  return (c.id && keys.find(k => p[k]?.id === c.id)) || keys.find(k => k.toUpperCase() === c.name && (!c.id || !p[k]?.id));
}
// Where a new entry goes. Two Macs can share a name, so the second one gets its id added.
export function newProfileKey(cfg, c = thisComputer()) {
  const taken = Object.keys(cfg?.profiles || {}).some(k => k.toUpperCase() === c.name);
  return taken && c.id ? `${c.name}-${c.id.slice(0, 4).toUpperCase()}` : c.name;
}
