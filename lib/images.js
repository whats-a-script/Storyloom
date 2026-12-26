// Scene pictures from an image generator running on your own PC.
// Locally Uncensored (lib/lu.js) draws them. Automatic1111 / Forge works too, for people who already have it.
// Pictures are optional: if no image server is running, turns still work.
import fs from 'node:fs';
import path from 'node:path';
import { createLU, LU_URL } from './lu.js';

export const MODES = ['off', 'key', 'every'];
// How pictures look: each world's own art style, or a realistic photo. Left alone it's 'auto': photos with
// Locally Uncensored, the world's art style with Automatic1111 / Forge.
export const LOOKS = ['auto', 'world', 'photo'];
const NEG = 'text, words, letters, watermark, signature, logo, blurry, lowres, deformed, extra fingers, extra limbs, bad anatomy, frame, border';
const sleep = ms => new Promise(r => setTimeout(r, ms));

export function picFile(n, at) { return `Turn ${String(n).padStart(3, '0')}-${Number(at || 0).toString(36)}.png`; }
export const picRe = /^Turn \d{3}-[a-z0-9]+\.png$/;

// The scene comes first, since image models pay most attention to the start. A description the player
// wrote is used as written, with only the world's art style after it.
export function imagePrompt(world, picture, opts = {}) {
  const art = world.art || 'detailed digital painting, cinematic lighting, rich atmosphere';
  const scene = String(picture || '').replace(/\s+/g, ' ').trim().slice(0, opts.own ? 800 : 500) || `${world.title}, ${world.genre}`;
  return { prompt: opts.own ? `${scene.replace(/[.\s]+$/, '')}. ${art}. High detail, no text.`.slice(0, 1100) : `${scene.replace(/[.\s]+$/, '')}. ${world.genre} setting. ${art}. Cinematic composition, high detail, no text.`.slice(0, 1000), negative: NEG };
}

// The realistic photo look. The scene stays the main content. From the world's art style only the colors and mood are kept, not that it's a painting.
const MEDIUM = /paint|illustrat|water ?colou?r|\bink\b|\boils?\b|drawing|drawn|sketch|comic|cartoon|anime|manga|storybook|concept art|\bart\b|render|pixel|engraving|woodcut|pastel|photo|\d+ ?mm\b/i;
export function photoSettings(world, picture, opts = {}) {
  const scene = String(picture || '').replace(/\s+/g, ' ').trim().slice(0, opts.own ? 800 : 500).replace(/[.\s]+$/, '') || [world.title, world.genre].filter(Boolean).join(', ');
  const mood = String(world.art || '').split(/[,.;]/).map(s => s.trim()).filter(s => s && !MEDIUM.test(s));
  // "Cinematic photo of a lantern" reads well; "photo of In the hall, Mara..." doesn't.
  const subject = /^(an?|the|two|three|four|several) /i.test(scene) ? scene[0].toLowerCase() + scene.slice(1) : `a real moment: ${scene}`;
  return {
    photo_style: 'cinematic', subject,
    extra_details: [...(opts.own || !world.genre ? [] : [`${world.genre} setting`]), ...mood, 'true-to-life faces, skin and materials', 'no text'].join(', '),
    lighting_custom: 'natural light that fits the place, with realistic shadows',
    lens: '35mm', depth_of_field: 'moderate f/4'
  };
}
export function photoPrompt(s) {
  const up = t => t[0].toUpperCase() + t.slice(1), [dof, , stop] = s.depth_of_field.split(/( )/);
  return `${up(s.photo_style)} photo of ${s.subject}. ${up(s.extra_details)}. ${up(s.lighting_custom)}. ${s.lens} lens, ${dof} depth of field at ${stop}.`.replaceAll('..', '.').replaceAll('. .', '.');
}
const PHOTO_NEG = NEG + ', painting, illustration, drawing, cartoon, anime, 3d render';

// Automatic1111 and Forge use these.
const A1111_URLS = ['http://127.0.0.1:7860', 'http://127.0.0.1:7861'];
const NO_APP = 'No image app is connected. Pair Locally Uncensored in Storyloom\'s menu, under Scene pictures.';

export function createImages(cfg, aiCfg, log, onFound = () => {}, luOpts = {}) {
  const c = { backend: 'none', url: '', mode: 'off', look: 'auto', width: 1024, height: 576, steps: 24, cfg: 6.5, unloadOllama: false, timeoutSec: 300, ...(cfg || {}) };
  // Settings from an image app Storyloom no longer uses carry on with Locally Uncensored, once it's paired.
  if (!['lu', 'a1111', 'none'].includes(c.backend)) c.backend = 'lu';
  const isLU = () => c.backend === 'lu', isA1111 = () => c.backend === 'a1111', on = () => isLU() || isA1111();
  const lu = createLU(() => c.luUrl || LU_URL, { onEnd: () => log?.('Locally Uncensored ended the connection. Enter a new code in the menu, under Scene pictures.'), ...luOpts });
  const url = () => isLU() ? lu.url : String(c.url || A1111_URLS[0]).replace(/\/+$/, '');
  let lastErr = '';

  async function get(p, ms = 4000, base = url()) {
    const r = await fetch(base + p, { signal: AbortSignal.timeout(ms) }); if (!r.ok) throw new Error(`${r.status}`); return r;
  }
  // Is the image app there? With none set up, or Automatic1111 / Forge at another address, look at the usual ones.
  async function locate() {
    if (isLU()) return lu.answering();
    const probe = async b => { try { await get('/sdapi/v1/options', 2000, b); return true; } catch { return false; } };
    if (isA1111() && await probe(url())) return true;
    for (const b of A1111_URLS) {
      if (isA1111() && b === url()) continue;
      if (await probe(b)) {
        if (!on() && c.mode === 'off') c.mode = 'key';
        c.backend = 'a1111'; c.url = b; log?.(`Found the image app at ${b}. Using it.`); onFound({ backend: 'a1111', url: b, mode: c.mode }); return true;
      }
    }
    return false;
  }
  async function post(p, body, ms = 15000) {
    const r = await fetch(url() + p, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(ms) });
    if (!r.ok) { let m = ''; try { m = (await r.text()).slice(0, 300); } catch {} throw new Error(`the image server answered ${r.status} ${m}`); }
    return r;
  }
  const lookNow = () => c.look === 'photo' || (c.look !== 'world' && isLU()) ? 'photo' : 'world';

  async function health() { return { ...(await appHealth()), look: lookNow() }; }
  async function appHealth() {
    if (!on()) return { ok: false, note: 'pictures are not set up' };
    if (isLU()) {
      if (!(await lu.answering())) return { ok: false, note: `Locally Uncensored isn't answering at ${lu.url}` };
      const needsCode = () => ({ ok: false, note: lu.ended ? 'The connection to Locally Uncensored has ended, so it needs a new code' : 'Locally Uncensored needs a code' });
      if (!lu.paired) return needsCode();
      try { const all = await lu.models(5000), m = lu.pick(all, c.luModel); return { ok: true, note: `Locally Uncensored${m ? `, using ${m.name || m.id}` : ''}`, model: m?.id || '', luModels: all.map(x => ({ id: x.id, name: x.name || x.id })) }; }
      catch (err) { return err.needCode ? needsCode() : { ok: false, note: err.message.replace(/\.$/, '') }; }
    }
    try { await get('/sdapi/v1/options'); return { ok: true, note: `image server at ${url()}` }; } catch { return { ok: false, note: `no image server is answering at ${url()}` }; }
  }
  async function unload() {
    if (!c.unloadOllama || (aiCfg?.backend || 'ollama') !== 'ollama') return;
    try { await fetch(String(aiCfg.ollamaUrl || 'http://127.0.0.1:11434').replace(/\/+$/, '') + '/api/generate', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ model: aiCfg.model, keep_alive: 0 }) }); }
    catch {}
  }

  async function drawLU(prompt, negative, seed) {
    const r = await lu.draw({ prompt, negative, seed, model: c.luModel, width: c.width, height: c.height, timeoutSec: c.timeoutSec });
    c.lastModel = r.model; return r.image;
  }
  async function a1111(prompt, negative, seed) {
    const r = await (await post('/sdapi/v1/txt2img', { prompt, negative_prompt: negative, width: c.width, height: c.height, steps: c.steps, cfg_scale: c.cfg, seed, sampler_name: 'Euler a' }, c.timeoutSec * 1000)).json();
    const b64 = r?.images?.[0]; if (!b64) throw new Error('The image server sent no picture back.');
    return Buffer.from(b64.split(',').pop(), 'base64');
  }
  const notAnswering = () => isLU() ? `Locally Uncensored isn't answering at ${lu.url}. Open LU. Then open Remote in its sidebar, press Dispatch and pick LAN.`
    : isA1111() ? `No image app is answering at ${url()}. Start it and try again, or pair Locally Uncensored in Storyloom's menu, under Scene pictures.` : NO_APP;

  return {
    get mode() { return on() ? c.mode : 'off'; },
    set mode(m) { if (MODES.includes(m)) c.mode = m; },
    set look(l) { if (LOOKS.includes(l)) c.look = l; },
    get enabled() { return on(); },
    get backend() { return c.backend; },
    get lastError() { return lastErr; },
    get url() { return on() ? url() : ''; },
    get appName() { return isA1111() ? 'The image app' : 'Locally Uncensored'; },
    get luPaired() { return lu.paired; },
    get canLeaveLU() { return isLU() && c.before === 'a1111'; },
    set luModel(m) { c.luModel = m; c.lastModel = ''; },
    health, locate, notAnswering,
    // Pair with Locally Uncensored and draw with it from now on. Returns the settings to remember.
    async useLU(code) {
      await lu.pair(code);
      if (!isLU()) { c.before = c.backend; if (c.mode === 'off') c.mode = 'key'; }
      if (c.before !== 'a1111') c.url = '';
      c.backend = 'lu'; c.lastModel = ''; lastErr = '';
      return { backend: 'lu', before: c.before, mode: c.mode, url: c.url };
    },
    clearLU: () => lu.clear(),
    // Back to Automatic1111 / Forge, for people who used it before.
    async leaveLU() {
      if (this.canLeaveLU) { await lu.clear(); c.backend = 'a1111'; c.lastModel = ''; lastErr = ''; }
      return { backend: c.backend };
    },
    // Free the image model's graphics memory (before a long scan, for example). LU looks after its own.
    async free() {
      if (!isA1111()) return false;
      try { await post('/sdapi/v1/unload-checkpoint', {}, 5000); return true; } catch { return false; }
    },
    wants(turn, key) { const m = this.mode; return m === 'every' || (m === 'key' && (turn.n === 0 || key || turn.ended)); },
    // One test picture, for the Test pictures button.
    async test(outFile) {
      const t0 = Date.now(), r = { found: false, url: '', backend: c.backend, model: '', seconds: 0, ok: false, error: '' };
      try {
        r.found = await locate(); r.url = this.url; r.backend = c.backend;
        if (!r.found) throw new Error(notAnswering());
        await this.make({ title: 'A test', genre: 'fantasy', art: 'detailed digital painting, warm light' }, 'a lantern on a wooden table beside an open map, a window showing mountains at dusk', outFile);
        r.ok = true; r.model = c.lastModel || '';
      } catch (err) { r.error = err.message; }
      r.seconds = Math.round((Date.now() - t0) / 1000); r.mode = c.mode;
      return r;
    },
    async make(world, picture, outFile, opts = {}) {
      const seed = Math.floor(Math.random() * 2 ** 31);
      try {
        if (!(await locate())) throw new Error(notAnswering());
        const { prompt, negative } = lookNow() === 'photo' ? { prompt: photoPrompt(photoSettings(world, picture, opts)), negative: PHOTO_NEG } : imagePrompt(world, picture, opts);
        await unload();
        const buf = isLU() ? await drawLU(prompt, negative, seed) : await a1111(prompt, negative, seed);
        if (!buf || buf.length < 100) throw new Error('The picture came back empty.');
        fs.mkdirSync(path.dirname(outFile), { recursive: true });
        const tmp = outFile + '.tmp'; fs.writeFileSync(tmp, buf); fs.renameSync(tmp, outFile);
        lastErr = ''; return { prompt };
      } catch (err) {
        const msg = err.name === 'TimeoutError' ? 'The image server did not answer in time.' : /fetch failed|ECONNREFUSED/i.test(err.message) ? notAnswering() : err.message;
        lastErr = msg; log?.('Picture skipped: ' + msg); throw Object.assign(new Error(msg), { needCode: !!err.needCode });
      }
    }
  };
}
