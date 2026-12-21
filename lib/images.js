// Scene pictures from an image generator running on your own PC.
// Supports ComfyUI (desktop app or portable) and Automatic1111 / Forge.
// Pictures are optional: if no image server is running, turns still work.
import fs from 'node:fs';
import path from 'node:path';

export const MODES = ['off', 'key', 'every'];
const NEG = 'text, words, letters, watermark, signature, logo, blurry, lowres, deformed, extra fingers, extra limbs, bad anatomy, frame, border';
const sleep = ms => new Promise(r => setTimeout(r, ms));

export function picFile(n, at) { return `Turn ${String(n).padStart(3, '0')}-${Number(at || 0).toString(36)}.png`; }
export const picRe = /^Turn \d{3}-[a-z0-9]+\.png$/;

export function imagePrompt(world, picture, char) {
  const art = world.art || 'detailed digital painting, cinematic lighting, rich atmosphere';
  const scene = String(picture || '').replace(/\s+/g, ' ').trim().slice(0, 400) || `${world.title}, ${world.genre}`;
  return { prompt: `${scene}. ${world.genre} setting. ${art}. Wide shot, high detail, no text.`.slice(0, 900), negative: NEG };
}

export function createImages(cfg, aiCfg, log) {
  const c = { backend: 'none', url: '', mode: 'off', width: 1024, height: 576, steps: 24, cfg: 6.5, checkpoint: '', unloadOllama: false, timeoutSec: 240, ...(cfg || {}) };
  const url = () => String(c.url || (c.backend === 'a1111' ? 'http://127.0.0.1:7860' : 'http://127.0.0.1:8000')).replace(/\/+$/, '');
  const on = () => c.backend === 'comfyui' || c.backend === 'a1111';
  let lastErr = '';

  async function get(p, ms = 4000) {
    const ac = new AbortController(); const t = setTimeout(() => ac.abort(), ms);
    try { const r = await fetch(url() + p, { signal: ac.signal }); if (!r.ok) throw new Error(`${r.status}`); return r; } finally { clearTimeout(t); }
  }
  async function post(p, body, ms = 15000) {
    const ac = new AbortController(); const t = setTimeout(() => ac.abort(), ms);
    try {
      const r = await fetch(url() + p, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: ac.signal });
      if (!r.ok) { let m = ''; try { m = (await r.text()).slice(0, 300); } catch {} throw new Error(`the image server answered ${r.status} ${m}`); }
      return r;
    } finally { clearTimeout(t); }
  }

  async function health() {
    if (!on()) return { ok: false, note: 'pictures are not set up' };
    try {
      if (c.backend === 'comfyui') { await get('/system_stats'); const ck = await checkpoints(); return ck.length ? { ok: true, note: `ComfyUI at ${url()}, ${ck.length} model${ck.length > 1 ? 's' : ''}` } : { ok: false, note: `ComfyUI is running at ${url()} but has no image model yet` }; }
      await get('/sdapi/v1/options'); return { ok: true, note: `image server at ${url()}` };
    } catch { return { ok: false, note: `no image server is answering at ${url()}` }; }
  }
  async function checkpoints() {
    const r = await (await get('/object_info/CheckpointLoaderSimple')).json();
    const list = r?.CheckpointLoaderSimple?.input?.required?.ckpt_name?.[0];
    return Array.isArray(list) ? list : [];
  }
  async function unload() {
    if (!c.unloadOllama || (aiCfg?.backend || 'ollama') !== 'ollama') return;
    try { await fetch(String(aiCfg.ollamaUrl || 'http://127.0.0.1:11434').replace(/\/+$/, '') + '/api/generate', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ model: aiCfg.model, keep_alive: 0 }) }); }
    catch {}
  }

  async function comfy(prompt, negative, seed) {
    let ckpt = c.checkpoint;
    const all = await checkpoints();
    if (!all.length) throw new Error('ComfyUI has no image model yet. Download one in ComfyUI (for example SDXL base), then try again.');
    if (!ckpt || !all.includes(ckpt)) ckpt = all[0];
    const wf = {
      '4': { class_type: 'CheckpointLoaderSimple', inputs: { ckpt_name: ckpt } },
      '5': { class_type: 'EmptyLatentImage', inputs: { width: c.width, height: c.height, batch_size: 1 } },
      '6': { class_type: 'CLIPTextEncode', inputs: { text: prompt, clip: ['4', 1] } },
      '7': { class_type: 'CLIPTextEncode', inputs: { text: negative, clip: ['4', 1] } },
      '3': { class_type: 'KSampler', inputs: { seed, steps: c.steps, cfg: c.cfg, sampler_name: 'euler_ancestral', scheduler: 'normal', denoise: 1, model: ['4', 0], positive: ['6', 0], negative: ['7', 0], latent_image: ['5', 0] } },
      '8': { class_type: 'VAEDecode', inputs: { samples: ['3', 0], vae: ['4', 2] } },
      '9': { class_type: 'SaveImage', inputs: { filename_prefix: 'storyloom', images: ['8', 0] } }
    };
    const { prompt_id: id } = await (await post('/prompt', { prompt: wf, client_id: 'storyloom' })).json();
    if (!id) throw new Error('ComfyUI did not accept the picture request.');
    const end = Date.now() + c.timeoutSec * 1000;
    while (Date.now() < end) {
      await sleep(1500);
      let h; try { h = await (await get('/history/' + encodeURIComponent(id))).json(); } catch { continue; }
      const job = h?.[id]; if (!job) continue;
      if (job.status?.status_str === 'error') throw new Error('ComfyUI could not make the picture. Check the ComfyUI window for the reason.');
      const img = Object.values(job.outputs || {}).flatMap(o => o.images || [])[0];
      if (img) {
        const q = new URLSearchParams({ filename: img.filename, subfolder: img.subfolder || '', type: img.type || 'output' });
        return Buffer.from(await (await get('/view?' + q, 30000)).arrayBuffer());
      }
    }
    throw new Error('The picture took too long. It may still appear in ComfyUI.');
  }
  async function a1111(prompt, negative, seed) {
    const r = await (await post('/sdapi/v1/txt2img', { prompt, negative_prompt: negative, width: c.width, height: c.height, steps: c.steps, cfg_scale: c.cfg, seed, sampler_name: 'Euler a' }, c.timeoutSec * 1000)).json();
    const b64 = r?.images?.[0]; if (!b64) throw new Error('The image server sent no picture back.');
    return Buffer.from(b64.split(',').pop(), 'base64');
  }

  return {
    get mode() { return on() ? c.mode : 'off'; },
    set mode(m) { if (MODES.includes(m)) c.mode = m; },
    get enabled() { return on(); },
    get backend() { return c.backend; },
    get lastError() { return lastErr; },
    health,
    // Free the image model's graphics memory (before a long scan, for example).
    async free() {
      if (!on()) return false;
      try {
        if (c.backend === 'comfyui') await post('/free', { unload_models: true, free_memory: true }, 5000);
        else await post('/sdapi/v1/unload-checkpoint', {}, 5000);
        return true;
      } catch { return false; }
    },
    wants(turn, key) { const m = this.mode; return m === 'every' || (m === 'key' && (turn.n === 0 || key || turn.ended)); },
    async make(world, picture, outFile) {
      const { prompt, negative } = imagePrompt(world, picture);
      const seed = Math.floor(Math.random() * 2 ** 31);
      await unload();
      try {
        const buf = c.backend === 'comfyui' ? await comfy(prompt, negative, seed) : await a1111(prompt, negative, seed);
        if (!buf || buf.length < 100) throw new Error('The picture came back empty.');
        fs.mkdirSync(path.dirname(outFile), { recursive: true });
        const tmp = outFile + '.tmp'; fs.writeFileSync(tmp, buf); fs.renameSync(tmp, outFile);
        lastErr = ''; return { prompt };
      } catch (err) {
        const msg = err.name === 'AbortError' ? 'The image server did not answer in time.' : /fetch failed|ECONNREFUSED/i.test(err.message) ? `No image server is answering at ${url()}. Start ComfyUI (or your image app) and try again.` : err.message;
        lastErr = msg; log?.('Picture skipped: ' + msg); throw new Error(msg);
      }
    }
  };
}
