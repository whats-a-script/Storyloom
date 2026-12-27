// Storyloom setup on a Mac. Run by setup.command once Node.js is there.
// Same steps as setup.ps1 on Windows, and it's safe to run again. Nothing is downloaded or
// changed without asking first.
//
// Optional: bash setup.command --model hermes3 --vault ~/Notes/MyVault --no-start
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { atomicWrite, readJSON, clone, sleep } from './util.js';
import { run, MAC, thisComputer, profileKey, newProfileKey } from './host.js';
import { asker, openUrl, findToken, tryToken, isPublic, gitHubSignIn } from './mac.js';

const here = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const STEPS = 8;
const step = (n, t) => console.log(`\n[${n}/${STEPS}] ${t}`);
const say = t => console.log('  ' + t), ok = t => console.log('  OK  ' + t), warn = t => console.log('  !   ' + t);

/* ---------- what this Mac is ---------- */
export function readMac() {
  const n = k => +run('sysctl', ['-n', k]) || 0;
  const apple = n('hw.optional.arm64') === 1;   // true even when Node.js itself is an Intel build
  return {
    apple, gb: Math.round(n('hw.memsize') / 2 ** 30) || Math.round(os.totalmem() / 2 ** 30), cores: n('hw.physicalcpu'),
    chip: run('sysctl', ['-n', 'machdep.cpu.brand_string']) || (apple ? 'Apple chip' : 'Intel processor'),
    macos: run('sw_vers', ['-productVersion'])
  };
}
// A Mac's memory is shared by the model, the image app, macOS and everything else that's open, so the
// model gets well under half of it. An Intel Mac runs models on the processor only.
export function fit(mac) {
  if (!mac.apple) return { model: 'hermes3:3b', numCtx: 6144, parallel: 1, small: true, cpu: true };
  if (mac.gb < 16) return { model: 'hermes3:3b', numCtx: 6144, parallel: 1, small: true };
  if (mac.gb < 24) return { model: 'hermes3', numCtx: 8192, parallel: 1 };
  if (mac.gb < 96) return { model: 'hermes3', numCtx: 8192, parallel: 2 };
  return { model: 'hermes3:70b', numCtx: 8192, parallel: 2 };
}
// What setup picked before Hermes 3. Someone still on one of these is offered the switch.
const OLD_PICKS = ['llama3.2:3b', 'llama3.1:8b', 'mistral-nemo', 'qwen2.5:14b', 'gemma2:27b'];
const SIZE = { 'llama3.2:1b': 1.3, 'qwen2.5:1.5b': 1, 'llama3.2:3b': 2, 'hermes3:3b': 2, 'hermes3': 4.7, 'hermes3:70b': 40, 'llama3.1:8b': 4.9, 'mistral-nemo': 7.1, 'qwen2.5:14b': 9, 'gemma2:27b': 16 };

/* ---------- settings ---------- */
// This Mac's own settings, saved under its name in config.json. The shared settings and other
// computers' settings stay exactly as they were: a Windows PC may use the same file.
export function mergeConfig(raw, me, mine) {
  const out = clone(raw), key = profileKey(out, me) || newProfileKey(out, me);
  out.profiles = out.profiles || {};
  out.profiles[key] = { ...(out.profiles[key] || {}), ...mine, ...(me.id ? { id: me.id } : {}) };
  if (!out.vaultPath || /YOUR-NAME/.test(out.vaultPath)) out.vaultPath = mine.vaultPath;
  out.ai = out.ai || {}; if (!out.ai.backend) out.ai.backend = 'ollama'; if (!out.ai.model) out.ai.model = mine.ai.model;
  return out;
}

/* ---------- Ollama ---------- */
const get = async (u, ms = 3000) => { try { const r = await fetch(u, { signal: AbortSignal.timeout(ms) }); return r.ok ? await r.json() : null; } catch { return null; } };
const sameModel = (a, b) => String(a).replace(/:latest$/, '') === String(b).replace(/:latest$/, '');
async function pull(url, name) {
  const r = await fetch(url + '/api/pull', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ model: name }) });
  if (!r.ok) throw new Error((await r.text()).slice(0, 200) || `Ollama answered ${r.status}`);
  const dec = new TextDecoder(); let buf = '', last = '', done = false;
  for await (const chunk of r.body) {
    buf += dec.decode(chunk, { stream: true }); let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const l = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (!l) continue;
      let d; try { d = JSON.parse(l); } catch { continue; }
      if (d.error) throw new Error(d.error);
      if (d.status === 'success') done = true;
      const t = d.total ? `${name}: ${Math.floor((d.completed || 0) / d.total * 100)}% of ${(d.total / 1e9).toFixed(1)} GB` : '';
      if (t && t !== last) { process.stdout.write(process.stdout.isTTY ? `\r  ${t}   ` : ''); last = t; }
    }
  }
  if (last && process.stdout.isTTY) process.stdout.write('\n');
  if (!done) throw new Error('the download stopped before it finished');
}

/* ---------- vaults ---------- */
function obsidianVaults() {
  const j = readJSON(path.join(os.homedir(), 'Library/Application Support/obsidian/obsidian.json'), null);
  return Object.values(j?.vaults || {}).map(v => v?.path).filter(p => p && fs.existsSync(p));
}
// A path as people type it or drag it into Terminal: quotes, ~ and "\ " for a space.
export function cleanPath(p) {
  p = String(p || '').trim().replace(/^(['"])(.*)\1$/, '$2');
  if (p === '~' || p.startsWith('~/')) p = path.join(os.homedir(), p.slice(1));
  if (!fs.existsSync(p) && /\\/.test(p)) p = p.replace(/\\(.)/g, '$1');
  return p ? path.resolve(p) : '';
}
function canWrite(dir) { const f = path.join(dir, `.storyloom-check-${process.pid}`); try { fs.writeFileSync(f, ''); fs.unlinkSync(f); return true; } catch { return false; } }

async function findPictures() {
  for (const p of [7860, 7861]) if (await get(`http://127.0.0.1:${p}/sdapi/v1/options`, 2000)) return { backend: 'a1111', url: `http://127.0.0.1:${p}` };
  return null;
}

async function main(args) {
  const arg = k => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] || '' : ''; };
  const io = asker(), mac = readMac(), plan = fit(mac), me = thisComputer();
  const cfgFile = path.join(here, 'config.json'), example = readJSON(path.join(here, 'config.example.json'), {});
  let raw = example;
  if (fs.existsSync(cfgFile)) {
    raw = readJSON(cfgFile, null);
    if (!raw) { fs.copyFileSync(cfgFile, cfgFile + '.bak'); warn('config.json couldn\'t be read, so it was copied to config.json.bak and a fresh one will be made.'); raw = example; }
  }
  const own = clone(raw.profiles?.[profileKey(raw, me)] || {}), first = !profileKey(raw, me);
  const useClaude = raw.ai?.backend === 'claude';

  step(1, 'Checking this Mac');
  ok(`Node.js ${process.version} is installed.`);
  ok(`${mac.chip}, ${mac.gb} GB of memory, macOS ${mac.macos || 'version unknown'}.`);
  if (mac.apple) say('Apple chips run the storyteller on the Mac\'s own graphics, which share its memory.');
  else say('Ollama can\'t use the graphics in an Intel Mac, so the storyteller runs on the processor. Small models keep the wait reasonable.');
  if (!first) say(`Using this Mac's own settings (${profileKey(raw, me)}). Other computers that share this folder keep theirs.`);

  step(2, 'Checking Ollama, which runs the storyteller');
  const ollama = String(raw.ai?.ollamaUrl || 'http://127.0.0.1:11434').replace(/\/+$/, '');
  let tags = await get(ollama + '/api/tags');
  while (!tags) {
    const app = ['/Applications/Ollama.app', path.join(os.homedir(), 'Applications/Ollama.app')].find(p => fs.existsSync(p));
    const major = parseInt(mac.macos, 10);
    if (app) { say('Opening the Ollama app. The first time, it may ask to move to Applications and to install its command line tool. Say yes to both.'); run('open', ['-a', 'Ollama']); }
    else {
      if (major && major < 14) throw new Error(`Ollama needs macOS 14 (Sonoma) or newer, and this Mac has ${mac.macos}. Update macOS in System Settings, General, Software Update, then run setup again.`);
      warn('Ollama isn\'t installed yet. It\'s a free app.');
      if (!await io.yes('Open the Ollama download page?')) throw new Error('Ollama is needed for the storyteller. Get it from https://ollama.com/download and run setup again.');
      openUrl('https://ollama.com/download/mac');
      say('Open the file you downloaded, drag Ollama into Applications, then open Ollama from there.');
      await io.ask('Press Return when Ollama is open');
    }
    for (let i = 0; i < (process.env.STORYLOOM_TEST_WAIT || 45) && !(tags = await get(ollama + '/api/tags')); i++) await sleep(1000);
    if (!tags && !await io.yes('Ollama isn\'t answering yet. Try again?', false)) throw new Error('Ollama didn\'t start. Open Ollama from your Applications folder, then run setup again.');
  }
  ok('Ollama is running.');
  const have = n => (tags?.models || []).some(m => sameModel(m.name, n));
  const fetchModel = async n => {
    if (have(n)) { ok(`${n} is already downloaded.`); return true; }
    const free = (() => { try { const s = fs.statfsSync(os.homedir()); return s.bavail * s.bsize / 1e9; } catch { return Infinity; } })();
    if (SIZE[n] && free < SIZE[n] + 5) { warn(`${n} needs about ${SIZE[n]} GB, and only ${Math.floor(free)} GB is free on this Mac. Free up some space first.`); return false; }
    say(`Downloading ${n}${SIZE[n] ? ` (about ${SIZE[n]} GB)` : ''}. This can take a while.`);
    try { await pull(ollama, n); } catch (err) { warn(`${n} didn't download: ${err.message}`); return false; }
    tags = await get(ollama + '/api/tags') || tags; ok(`${n} is ready.`); return true;
  };

  step(3, 'Choosing a storyteller model that fits this Mac');
  say('Storyloom uses Hermes 3. Guide by memory: 8 GB hermes3:3b, 16 GB or more hermes3 (8B), 96 GB or more hermes3:70b.');
  say('Bigger models write better stories but take longer per turn. Any model from ollama.com/library works.');
  let model = arg('model');
  if (!model) {
    const cur = own.ai?.model;
    const old = OLD_PICKS.includes(String(cur || '').replace(/:latest$/, ''));
    if (cur && cur !== plan.model) say(`This Mac uses ${cur} now. The suggestion for it is ${plan.model}.${old ? ` Type ${cur} to keep it.` : ''}`);
    model = await io.ask('Which model? Press Return to use the one shown', cur && !old ? cur : plan.model);
  }
  if (!/^[\w.:\/-]{1,80}$/.test(model)) throw new Error(`"${model}" isn't a model name. Names look like hermes3:3b.`);
  if (!await fetchModel(model)) throw new Error(`The storyteller model ${model} isn't ready. Check the name at ollama.com/library and your internet connection, then run setup again.`);
  const ai = { ...(own.ai || {}), model, numCtx: plan.numCtx, numGpu: null, numThread: plan.cpu && mac.cores ? mac.cores : null, scanParallel: plan.parallel, scanModel: own.ai?.scanModel || '', helperModel: own.ai?.helperModel || '' };
  if (plan.cpu) {
    for (const [k, n, why] of [['scanModel', 'qwen2.5:1.5b', 'It reads a story you scan much faster'], ['helperModel', 'llama3.2:1b', 'It does the quick rules check, so turns start sooner']])
      if (!ai[k] && (have(n) || await io.yes(`Also download ${n} (about ${SIZE[n]} GB)? ${why}.`)) && await fetchModel(n)) ai[k] = n;
  }
  say('Loading the storyteller once to see how it runs (up to a few minutes)...');
  try { await (await fetch(ollama + '/api/generate', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ model, prompt: 'Say OK.', stream: false, options: { num_predict: 2, num_ctx: plan.numCtx } }), signal: AbortSignal.timeout(300000) })).text(); } catch {}
  const loaded = (await get(ollama + '/api/ps'))?.models?.find(m => sameModel(m.name, model)), share = loaded?.size ? (loaded.size_vram || 0) / loaded.size : null;
  if (share == null) say('Couldn\'t check that. It\'s fine; Storyloom checks again while you play.');
  else if (share > 0.99) ok(`${model} runs fully on this Mac's graphics.`);
  else if (share < 0.1) mac.apple ? warn(`Ollama is running ${model} on the processor, which is slow. Restart Ollama, or pick a smaller model.`) : ok(`${model} runs on the processor, as expected on an Intel Mac.`);
  else warn(`Only ${Math.round(share * 100)}% of ${model} fits on this Mac's graphics, so turns will be slow. A smaller model such as ${plan.model === model ? (model === 'hermes3:70b' ? 'hermes3' : 'hermes3:3b') : plan.model} will be quicker.`);

  step(4, 'Choosing where your stories are kept');
  let vault = cleanPath(arg('vault'));
  if (!vault) {
    const inside = path.join(here, 'vault'), cur = own.vaultPath && fs.existsSync(own.vaultPath) ? own.vaultPath : '';
    const vaults = obsidianVaults(), list = [...new Set([cur, inside, ...vaults].filter(Boolean))];   // the folder in use, a plain one, then Obsidian vaults
    if (cur || vaults.length) {
      say('Your stories are saved as notes in a folder. A plain folder is all you need. If you use Obsidian, pick your vault to read and edit them there.');
      list.forEach((v, i) => say(`  ${i + 1}. ${v === inside ? 'A plain folder inside Storyloom' : v}${vaults.includes(v) ? '  (Obsidian vault)' : ''}${v === cur ? '  (current)' : ''}`));
      say(`  ${list.length + 1}. A different folder`);
      const n = parseInt(await io.ask('Pick a number', '1'), 10);
      vault = n >= 1 && n <= list.length ? list[n - 1] : cleanPath(await io.ask('Drag the folder into this window, or type its path, and press Return'));
    } else {
      say('Your stories are saved as notes in a folder inside Storyloom. You can also read and edit them in Obsidian, a free notes app from https://obsidian.md, but you don\'t need it.');
      vault = cleanPath(await io.ask('Press Return to use that folder, or drag a different one into this window', inside));
    }
  }
  if (!vault) throw new Error('No folder was chosen. Run setup again when you know which one to use.');
  if (!fs.existsSync(vault)) {
    if (vault !== path.join(here, 'vault') && !await io.yes(`The folder ${vault} doesn't exist yet. Create it?`)) throw new Error('No folder was chosen. Run setup again when you know which one to use.');
    fs.mkdirSync(vault, { recursive: true });
  }
  if (!canWrite(vault)) throw new Error(`Storyloom can't save in ${vault}. In System Settings, Privacy & Security, Files and Folders, turn on that folder for Terminal, then run setup again.`);
  const folder = raw.folder || 'Storyloom';
  ok(`Stories will go in ${path.join(vault, folder)}`);
  if (vault === path.join(here, 'vault')) say('To use Obsidian later, choose "Open folder as vault" and pick that folder to see your notes.');

  step(5, 'Scene pictures (optional)');
  // Drawing is slower on a Mac than on an NVIDIA card, so it gets more time. The storyteller makes
  // room in memory before each picture unless there's plenty.
  const images = { backend: 'none', url: '', mode: 'off', width: 1024, height: 576, ...(own.images || {}), timeoutSec: Math.max(600, own.images?.timeoutSec || 0), unloadOllama: own.images?.unloadOllama ?? mac.gb < 48 };
  if (!['lu', 'a1111', 'none'].includes(images.backend)) Object.assign(images, { backend: 'lu', url: '' });   // an image app Storyloom no longer uses
  const use = f => { Object.assign(images, f); if (images.mode === 'off') images.mode = 'key'; };
  const found = await findPictures();
  if (found) {
    ok(`Found an image app running at ${found.url}.`);
    if (await io.yes('Use it for Storyloom\'s scene pictures?')) { use(found); ok('Pictures are on for big moments. You can change that in the app menu.'); }
  } else if (images.backend === 'lu') ok('Pictures are set up to use Locally Uncensored. Pair it in Storyloom\'s menu, under Scene pictures, when you play.');
  else if (images.backend !== 'none') ok(`Pictures are set up to use ${images.url}. Open that app whenever you want pictures.`);
  else if (!mac.apple) say('Pictures stay off: Locally Uncensored\'s Mac app needs an Apple chip.');
  else if (mac.gb < 16) say(`Pictures stay off: with ${mac.gb} GB of memory there isn't room for the storyteller and an image model.`);
  else {
    say('Storyloom can draw the scene at big moments with Locally Uncensored, a free AI app that runs on your Mac.');
    say('A picture takes noticeably longer on a Mac laptop than on a PC with an NVIDIA card. You can turn pictures off in the app any time.');
    if (await io.yes('Set up scene pictures?', false)) {
      openUrl('https://locallyuncensored.com');
      say('1. Download the Mac version (it needs macOS 14 or newer), drag it into Applications and open it.');
      say('2. In its model manager, install an image model that it marks as fitting your Mac.');
      say('3. When you play, open Storyloom\'s menu. Scene pictures shows how to pair the two with a six-digit code.');
      use({ backend: 'lu' }); ok('Pictures are on for big moments, once the two are paired.');
    } else say('Skipped. Run setup again any time to add pictures.');
  }

  step(6, 'Saving your choices in config.json');
  const memory = { ...(own.memory || {}), notesInFocus: plan.small ? 8 : 12, recentTurnsWordForWord: plan.small ? 4 : 6 };
  raw = mergeConfig(fs.existsSync(cfgFile) ? readJSON(cfgFile, raw) : raw, me, { vaultPath: vault, ai, memory, images });
  atomicWrite(cfgFile, JSON.stringify(raw, null, 2));
  ok(`Saved for this Mac only (${profileKey(raw, me)}). Other computers that share this folder keep their own settings.`);
  if (useClaude) say('Your shared settings use Claude as the storyteller, and that stays. Set ai.backend to "ollama" in config.json to use the model above.');

  step(7, 'Desktop icon and updates');
  // The icon is a small file made on this Mac that starts start.command, wherever this folder is.
  const icon = path.join(os.homedir(), 'Desktop', 'Storyloom.command'), q = s => `'${s.replace(/'/g, `'\\''`)}'`;
  const body = `#!/bin/bash\n# Starts Storyloom. Made by Storyloom's setup.\nexec /bin/bash ${q(path.join(here, 'start.command'))}\n`;
  try {
    const old = fs.existsSync(icon) ? fs.readFileSync(icon, 'utf8') : null;
    if (old === body) ok('Storyloom is already on your desktop.');
    else if (old && !/Made by Storyloom's setup/.test(old)) say('There\'s another Storyloom.command on your desktop, so I left it alone.');
    else if (old || await io.yes('Put a Storyloom icon on your desktop? Double-click it to play.')) { fs.writeFileSync(icon, body); fs.chmodSync(icon, 0o755); ok('Storyloom is on your desktop.'); }
    else say('Skipped. You can start Storyloom with: bash start.command');
  } catch { warn('I couldn\'t write to your desktop. You can start Storyloom with start.command in this folder.'); }
  const up = raw.update || {}, repo = String(up.repo || 'whats-a-script/Storyloom'), had = up.token || findToken();
  const state = had ? await tryToken(had, repo, up.api) : '';
  if (state === 'ok' || state === 'offline') ok('Updates are signed in to GitHub.');
  else if (!had && await isPublic(repo)) ok('Update Storyloom is ready to use. It needs no sign-in.');
  else {
    if (state) warn('GitHub no longer accepts the saved sign-in for updates.');
    if (await io.yes('Sign in to GitHub now, so Update Storyloom works on this Mac?')) { if (!await gitHubSignIn(io, repo, { api: up.api })) say('Skipped. To sign in later, run this setup again or update.command.'); }
    else say('Skipped. To sign in later, run this setup again or update.command.');
  }

  step(8, 'Starting Storyloom');
  console.log('\nAll set.');
  console.log('  - Keep the Storyloom window open while you play. Close it to stop.');
  console.log('  - To play on your phone, open the phone link shown in that window on the same Wi-Fi.');
  console.log('    If macOS asks whether "node" may accept incoming connections, choose Allow.');
  console.log('  - Run setup.command again any time to change the model or where stories are kept.');
  let go = false;
  if (!args.includes('--no-start')) go = await io.yes('Start Storyloom now?');
  io.close();
  return go ? 10 : 0;
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (!MAC) { console.error('This setup is for a Mac. On Windows, double-click setup.bat.'); process.exit(1); }
  main(process.argv.slice(2)).then(c => process.exit(c), err => { console.error(`\nSetup stopped: ${err.message}\nFix that and run setup again. Steps that are already done will be skipped.`); process.exit(1); });
}
