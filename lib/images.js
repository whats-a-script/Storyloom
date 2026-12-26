// Scene pictures from an image generator running on your own PC.
// Supports ComfyUI (desktop app or portable), Automatic1111 / Forge, and Locally Uncensored (lib/lu.js).
// Pictures are optional: if no image server is running, turns still work.
import fs from 'node:fs';
import path from 'node:path';
import { createLU, LU_URL } from './lu.js';
import { MAC, W as WORDS } from './host.js';

export const MODES = ['off', 'key', 'every'];
// How pictures look: each world's own art style, or a realistic photo. Left alone it's 'auto': photos
// with Locally Uncensored or when ComfyUI has the Photoreal Prompt Builder pack, otherwise the world's art style.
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

// The realistic photo look, as the settings of the Photoreal Prompt Builder's main node. The scene stays the
// main content. From the world's art style only the colors and mood are kept, not that it's a painting.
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
// The same words the node writes from those settings, for when ComfyUI doesn't have it.
export function photoPrompt(s) {
  const up = t => t[0].toUpperCase() + t.slice(1), [dof, , stop] = s.depth_of_field.split(/( )/);
  return `${up(s.photo_style)} photo of ${s.subject}. ${up(s.extra_details)}. ${up(s.lighting_custom)}. ${s.lens} lens, ${dof} depth of field at ${stop}.`.replaceAll('..', '.').replaceAll('. .', '.');
}
const PHOTO_NEG = NEG + ', painting, illustration, drawing, cartoon, anime, 3d render';
// With its adult add-on turned on, the pack puts this line about clothing in every prompt, whatever the scene.
// It has no place in a story's pictures, so it's taken out again.
const PACK_LINE = 'Nipples fully concealed by clothing, fabric, hands, or hair, breasts fully covered by outfit, underwear or lingerie covering intimate areas. ';

// The usual addresses: ComfyUI's desktop app uses 8000, the portable version 8188;
// Automatic1111 and Forge use 7860.
const COMFY_PORTS = [8000, 8188, 8001, 8002], A1111_PORTS = [7860, 7861];

// Pick the image model: the one named in config.json if ComfyUI has it, otherwise an SDXL
// model, never a refiner, inpainting model or VAE when anything else is there.
export function pickCheckpoint(all, want) {
  const base = n => String(n).split(/[\\/]/).pop().toLowerCase();
  if (want) { const w = base(want).replace(/\.(safetensors|ckpt)$/, ''); const hit = all.find(n => base(n) === base(want) || base(n).replace(/\.(safetensors|ckpt)$/, '') === w); if (hit) return hit; }
  const usable = all.filter(n => !/refiner|inpaint|vae|lora|upscale|controlnet/i.test(base(n)));
  return usable.find(n => /(^|[^a-z])(sdxl|xl)([^a-z]|$)|juggernaut|pony|illustrious|realvis/i.test(base(n))) || usable[0] || all[0] || '';
}

const OR_LU = 'Or draw with Locally Uncensored: pair it in Storyloom\'s menu, under Scene pictures.';

export function createImages(cfg, aiCfg, log, onFound = () => {}, luPollMs) {
  const c = { backend: 'none', url: '', mode: 'off', look: 'auto', width: 1024, height: 576, steps: 24, cfg: 6.5, checkpoint: '', unloadOllama: false, timeoutSec: 300, ...(cfg || {}) };
  const url = () => String(c.url || (c.backend === 'a1111' ? 'http://127.0.0.1:7860' : 'http://127.0.0.1:8000')).replace(/\/+$/, '');
  const isLU = () => c.backend === 'lu', on = () => c.backend === 'comfyui' || c.backend === 'a1111' || isLU();
  const lu = createLU(() => c.luUrl || LU_URL, luPollMs);
  let lastErr = '';

  async function get(p, ms = 4000, base = url()) {
    const ac = new AbortController(); const t = setTimeout(() => ac.abort(), ms);
    try { const r = await fetch(base + p, { signal: ac.signal }); if (!r.ok) throw new Error(`${r.status}`); return r; } finally { clearTimeout(t); }
  }
  // If the image app isn't at the saved address, look for it at the usual ones and use
  // the one that answers (the desktop app and the portable version use different ports).
  async function locate() {
    if (isLU()) return lu.answering();
    const probe = async (b, kind) => { try { await get(kind === 'comfyui' ? '/system_stats' : '/sdapi/v1/options', 2000, b); return true; } catch { return false; } };
    if (on() && await probe(url(), c.backend)) return true;
    const tries = [...COMFY_PORTS.map(p => ['comfyui', `http://127.0.0.1:${p}`]), ...A1111_PORTS.map(p => ['a1111', `http://127.0.0.1:${p}`])].filter(([k]) => !on() || k === c.backend || c.backend === 'none');
    for (const [kind, b] of tries) {
      if (b === url() && kind === c.backend) continue;
      if (await probe(b, kind)) { const was = url(), wasOn = on(); c.backend = kind; if (!wasOn && c.mode === 'off') c.mode = 'key'; c.url = b; log?.(`Found ${kind === 'comfyui' ? 'ComfyUI' : 'the image app'} at ${b}${on() && was !== b ? ` (not at ${was})` : ''}. Using it.`); onFound({ backend: kind, url: b, mode: c.mode }); return true; }
    }
    return false;
  }
  async function post(p, body, ms = 15000) {
    const ac = new AbortController(); const t = setTimeout(() => ac.abort(), ms);
    try {
      const r = await fetch(url() + p, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: ac.signal });
      if (!r.ok) { let m = ''; try { m = (await r.text()).slice(0, 300); } catch {} throw new Error(`the image server answered ${r.status} ${m}`); }
      return r;
    } finally { clearTimeout(t); }
  }

  // The Photoreal Prompt Builder, if ComfyUI has it with the settings Storyloom uses.
  async function promptBuilder() {
    if (c.backend !== 'comfyui') return false;
    const [[styles, info], [, replace]] = await Promise.all([options('KPPBPromptBuilder', 'photo_style'), options('StringReplace', 'string')]);
    const has = (f, v) => (info.required?.[f]?.[0] || []).includes?.(v);
    return styles.includes('cinematic') && has('lens', '35mm') && has('depth_of_field', 'moderate f/4') && !!replace.required?.find;
  }
  const lookOf = pack => c.look === 'photo' || (c.look !== 'world' && (pack || isLU())) ? 'photo' : 'world';

  async function health() {
    const h = await modelHealth(), pack = h.ok && await promptBuilder(), look = lookOf(pack);
    return { ...h, look, note: h.note + (h.ok && look === 'photo' && pack ? ' and the Prompt Builder' : '') };
  }
  async function modelHealth() {
    if (!on()) return { ok: false, note: 'pictures are not set up' };
    if (isLU()) {
      if (!(await lu.answering())) return { ok: false, note: `Locally Uncensored isn't answering at ${lu.url}` };
      if (!lu.paired) return { ok: false, note: 'Locally Uncensored needs a new code' };
      try { const all = await lu.models(5000), m = lu.pick(all, c.luModel); return { ok: true, note: `Locally Uncensored${m ? `, using ${m.name || m.id}` : ''}`, model: m?.id || '', luModels: all.map(x => ({ id: x.id, name: x.name || x.id })) }; }
      catch (err) { return { ok: false, note: err.message.replace(/\.$/, '') }; }
    }
    try {
      if (c.backend === 'comfyui') {
        await get('/system_stats'); const ck = await checkpoints();
        if (ck.length) return { ok: true, note: `ComfyUI at ${url()}, using ${pickCheckpoint(ck, c.checkpoint)}`, model: pickCheckpoint(ck, c.checkpoint) };
        const z = await zImage(await unetModels());
        if (z) return z.missing.length ? { ok: false, note: `ComfyUI has Z-Image Turbo but still needs ${z.missing.join(' and ')}` } : { ok: true, note: `ComfyUI at ${url()}, using Z-Image Turbo`, model: fileOf(z.model) };
        return { ok: false, note: `ComfyUI is running at ${url()} but has no image model in its checkpoints folder yet` };
      }
      await get('/sdapi/v1/options'); return { ok: true, note: `image server at ${url()}` };
    } catch { return { ok: false, note: `no image server is answering at ${url()}` }; }
  }
  async function checkpoints() {
    const r = await (await get('/object_info/CheckpointLoaderSimple', 8000)).json();
    const list = r?.CheckpointLoaderSimple?.input?.required?.ckpt_name?.[0];
    return Array.isArray(list) ? list : [];
  }
  // What one of ComfyUI's loader nodes can load: [list, node info].
  async function options(node, field) {
    try { const r = await (await get('/object_info/' + node, 8000)).json(); const info = r?.[node]?.input || {}; const l = info.required?.[field]?.[0]; return [Array.isArray(l) ? l : [], info]; } catch { return [[], {}]; }
  }
  const unetModels = async () => (await options('UNETLoader', 'unet_name'))[0];
  const fileOf = n => String(n).split(/[\\/]/).pop();
  // Z-Image Turbo is a diffusion model with a separate text encoder (Qwen 3 4B) and VAE (ae).
  // These are the files ComfyUI's own Z-Image Turbo template uses.
  async function zImage(unet) {
    const model = unet.find(n => /z[-_ ]?image/i.test(fileOf(n)) && /turbo/i.test(fileOf(n))) || unet.find(n => /z[-_ ]?image/i.test(fileOf(n)));
    if (!model) return null;
    const [encs, clipInfo] = await options('CLIPLoader', 'clip_name'), [vaes] = await options('VAELoader', 'vae_name');
    const enc = encs.find(n => /qwen[-_ ]?3[-_ ]?4b/i.test(fileOf(n))) || encs.find(n => /qwen.?3/i.test(fileOf(n)));
    const vae = vaes.find(n => /^ae\.(safetensors|sft)$/i.test(fileOf(n))) || vaes.find(n => /flux.*(ae|vae)|z[-_ ]?image.*vae/i.test(fileOf(n)));
    const missing = [];
    if (!enc) missing.push(`the text encoder qwen_3_4b.safetensors, in ComfyUI${WORDS.sep}models${WORDS.sep}text_encoders`);
    if (!vae) missing.push(`the VAE ae.safetensors, in ComfyUI${WORDS.sep}models${WORDS.sep}vae`);
    return { model, enc, vae, missing, clipDevice: !!(clipInfo.optional?.device || clipInfo.required?.device) };
  }
  // ComfyUI's own words when a picture fails, from its history or its answer to /prompt.
  function comfyReason(job) {
    const m = (job?.status?.messages || []).find(x => x?.[0] === 'execution_error')?.[1];
    if (!m) return '';
    return explain(`${m.node_type ? m.node_type + ': ' : ''}${String(m.exception_message || '').trim()}`);
  }
  function explain(t) {
    t = String(t || '').replace(/\s+/g, ' ').trim().slice(0, 300);
    if (/out of memory|OOM|allocate/i.test(t)) return `${MAC ? 'the Mac' : 'the graphics card'} ran out of memory (${t}). Close other programs${MAC ? '' : ' that use the card'}, or set a smaller picture size in config.json (images.width and images.height).`;
    if (/not in list|ckpt_name/i.test(t)) return `ComfyUI doesn't have the model Storyloom asked for (${t}). Press Refresh in ComfyUI or restart it, then try again.`;
    if (/safetensors|header|corrupt|EOF|unpickl/i.test(t)) return `the model file looks damaged or incomplete (${t}). Download it again.`;
    return t;
  }
  async function unload() {
    if (!c.unloadOllama || (aiCfg?.backend || 'ollama') !== 'ollama') return;
    try { await fetch(String(aiCfg.ollamaUrl || 'http://127.0.0.1:11434').replace(/\/+$/, '') + '/api/generate', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ model: aiCfg.model, keep_alive: 0 }) }); }
    catch {}
  }

  // Sends the workflow with its prompt written by the Prompt Builder node. If that node is the problem
  // (a different version of the pack, say), the picture is drawn from the same words without it.
  async function runPrompted(wf, textNode, photo, modelName) {
    if (!photo) return runWorkflow(wf, modelName);
    const built = {
      ...wf,
      '20': { class_type: 'KPPBPromptBuilder', inputs: { pose: 'unset', action: '', scene_type: 'unset', shot_type: 'unset', camera_angle: 'unset', lighting_setup: 'unset', color_grading: 'unset', hairstyle: 'unset', hair_color: 'unset', preserve_identity: false, ...photo } },
      '21': { class_type: 'StringReplace', inputs: { string: ['20', 0], find: PACK_LINE, replace: '' } },
      [textNode]: { ...wf[textNode], inputs: { ...wf[textNode].inputs, text: ['21', 0] } }
    };
    try { return await runWorkflow(built, modelName); }
    catch (err) {
      if (!/KPPB|StringReplace/.test(err.message)) throw err;
      log?.('The Prompt Builder didn\'t work, so this picture is drawn without it. ' + err.message);
      return runWorkflow(wf, modelName);
    }
  }
  async function comfy(prompt, negative, seed, photo) {
    const all = await checkpoints();
    if (!all.length) {
      const unet = await unetModels();
      const z = await zImage(unet);
      if (z) {
        if (z.missing.length) throw new Error(`ComfyUI has Z-Image Turbo (${fileOf(z.model)}), but it also needs ${z.missing.join(' and ')}. The easiest way to get them: in ComfyUI open Templates, pick Z-Image Turbo, and let it download the missing models. Then press Refresh in ComfyUI or restart it.`);
        return runPrompted(zImageWorkflow(z, prompt, seed), '5', photo, fileOf(z.model));
      }
      throw new Error(unet.length
        ? `ComfyUI only has models in its diffusion_models folder (${unet.slice(0, 2).join(', ')}), which need a different setup. Put a full checkpoint, such as sd_xl_base_1.0.safetensors, in ComfyUI's models${WORDS.sep}checkpoints folder, then press Refresh in ComfyUI or restart it.`
        : `ComfyUI has no image model in its models${WORDS.sep}checkpoints folder. Put a full checkpoint, such as sd_xl_base_1.0.safetensors, there (not in a subfolder of another type), then press Refresh in ComfyUI or restart it.`);
    }
    const ckpt = pickCheckpoint(all, c.checkpoint); c.lastModel = ckpt;
    // SD 1.5 models draw doubled people at SDXL sizes, so they get a smaller canvas.
    const xl = /(^|[^a-z])(sdxl|xl)([^a-z]|$)|juggernaut|pony|illustrious|realvis|flux|sd3/i.test(String(ckpt).split(/[\\/]/).pop());
    const W = xl || c.width < 1024 ? c.width : 768, H = xl || c.width < 1024 ? c.height : Math.round(768 * c.height / c.width / 8) * 8;
    return runPrompted({
      '4': { class_type: 'CheckpointLoaderSimple', inputs: { ckpt_name: ckpt } },
      '5': { class_type: 'EmptyLatentImage', inputs: { width: W, height: H, batch_size: 1 } },
      '6': { class_type: 'CLIPTextEncode', inputs: { text: prompt, clip: ['4', 1] } },
      '7': { class_type: 'CLIPTextEncode', inputs: { text: negative, clip: ['4', 1] } },
      '3': { class_type: 'KSampler', inputs: { seed, steps: c.steps, cfg: c.cfg, sampler_name: 'euler_ancestral', scheduler: 'normal', denoise: 1, model: ['4', 0], positive: ['6', 0], negative: ['7', 0], latent_image: ['5', 0] } },
      '8': { class_type: 'VAEDecode', inputs: { samples: ['3', 0], vae: ['4', 2] } },
      '9': { class_type: 'SaveImage', inputs: { filename_prefix: 'storyloom', images: ['8', 0] } }
    }, '6', photo, ckpt);
  }
  // ComfyUI's own Z-Image Turbo settings: 8 steps, cfg 1, res_multistep, shift 3, no negative prompt.
  function zImageWorkflow(z, prompt, seed) {
    const W = Math.round(c.width / 16) * 16, H = Math.round(c.height / 16) * 16;
    return {
      '1': { class_type: 'UNETLoader', inputs: { unet_name: z.model, weight_dtype: 'default' } },
      '2': { class_type: 'CLIPLoader', inputs: { clip_name: z.enc, type: 'lumina2', ...(z.clipDevice ? { device: 'default' } : {}) } },
      '3': { class_type: 'VAELoader', inputs: { vae_name: z.vae } },
      '4': { class_type: 'ModelSamplingAuraFlow', inputs: { model: ['1', 0], shift: 3 } },
      '5': { class_type: 'CLIPTextEncode', inputs: { text: prompt, clip: ['2', 0] } },
      '6': { class_type: 'ConditioningZeroOut', inputs: { conditioning: ['5', 0] } },
      '7': { class_type: 'EmptySD3LatentImage', inputs: { width: W, height: H, batch_size: 1 } },
      '8': { class_type: 'KSampler', inputs: { seed, steps: 8, cfg: 1, sampler_name: 'res_multistep', scheduler: 'simple', denoise: 1, model: ['4', 0], positive: ['5', 0], negative: ['6', 0], latent_image: ['7', 0] } },
      '9': { class_type: 'VAEDecode', inputs: { samples: ['8', 0], vae: ['3', 0] } },
      '10': { class_type: 'SaveImage', inputs: { filename_prefix: 'storyloom', images: ['9', 0] } }
    };
  }
  async function runWorkflow(wf, modelName) {
    c.lastModel = modelName;
    let id;
    try { ({ prompt_id: id } = await (await post('/prompt', { prompt: wf, client_id: 'storyloom' })).json()); }
    catch (err) {
      // ComfyUI answers 400 with the reason in node_errors.
      const m = String(err.message).match(/\{[\s\S]*/); let why = '';
      try { const j = JSON.parse(m?.[0] || ''); why = j?.error?.message || ''; const ne = Object.values(j?.node_errors || {})[0]; if (ne?.errors?.[0]) why = `${ne.class_type || ''}: ${ne.errors[0].message} ${ne.errors[0].details || ''}`; } catch {}
      throw new Error(why ? 'ComfyUI refused the picture: ' + explain(why) : err.message);
    }
    if (!id) throw new Error('ComfyUI did not accept the picture request.');
    const end = Date.now() + c.timeoutSec * 1000;
    while (Date.now() < end) {
      await sleep(1500);
      let h; try { h = await (await get('/history/' + encodeURIComponent(id))).json(); } catch { continue; }
      const job = h?.[id]; if (!job) continue;
      if (job.status?.status_str === 'error') { const why = comfyReason(job); throw new Error(why ? `ComfyUI could not make the picture: ${why}` : 'ComfyUI could not make the picture. Check the ComfyUI window for the reason.'); }
      const img = Object.values(job.outputs || {}).flatMap(o => o.images || [])[0];
      if (img) {
        const q = new URLSearchParams({ filename: img.filename, subfolder: img.subfolder || '', type: img.type || 'output' });
        return Buffer.from(await (await get('/view?' + q, 30000)).arrayBuffer());
      }
    }
    throw new Error(`The picture took longer than ${c.timeoutSec} seconds. The first picture after starting ComfyUI loads the model and is the slowest; it may still appear in ComfyUI. If this keeps happening, raise images.timeoutSec in config.json.`);
  }
  async function a1111(prompt, negative, seed) {
    const r = await (await post('/sdapi/v1/txt2img', { prompt, negative_prompt: negative, width: c.width, height: c.height, steps: c.steps, cfg_scale: c.cfg, seed, sampler_name: 'Euler a' }, c.timeoutSec * 1000)).json();
    const b64 = r?.images?.[0]; if (!b64) throw new Error('The image server sent no picture back.');
    return Buffer.from(b64.split(',').pop(), 'base64');
  }

  const notAnswering = () => `Locally Uncensored isn't answering at ${lu.url}. Open LU. Then open Remote in its sidebar, press Dispatch and pick LAN.`;
  async function drawLU(prompt, negative, seed) {
    const r = await lu.draw({ prompt, negative, seed, model: c.luModel, width: c.width, height: c.height, timeoutSec: c.timeoutSec });
    c.lastModel = r.model; return r.image;
  }

  return {
    get mode() { return on() ? c.mode : 'off'; },
    set mode(m) { if (MODES.includes(m)) c.mode = m; },
    set look(l) { if (LOOKS.includes(l)) c.look = l; },
    get enabled() { return on(); },
    get backend() { return c.backend; },
    get lastError() { return lastErr; },
    get url() { return isLU() ? lu.url : on() ? url() : ''; },
    get appName() { return isLU() ? 'Locally Uncensored' : 'ComfyUI'; },
    get luPaired() { return lu.paired; },
    // Pair with Locally Uncensored and draw with it from now on. Returns the settings to remember.
    async useLU(code) {
      await lu.pair(code);
      if (!isLU()) { c.before = c.backend; if (c.mode === 'off') c.mode = 'key'; }
      c.backend = 'lu'; c.lastModel = ''; lastErr = '';
      return { backend: c.backend, before: c.before, mode: c.mode };
    },
    // Back to the image app used before.
    leaveLU() {
      if (isLU()) { c.backend = c.before === 'a1111' ? 'a1111' : 'comfyui'; c.lastModel = ''; lastErr = ''; }
      return { backend: c.backend };
    },
    set luModel(m) { c.luModel = m; c.lastModel = ''; },
    get checkpoint() { return c.lastModel || c.checkpoint || ''; },
    health, locate,
    // Free the image model's graphics memory (before a long scan, for example).
    async free() {
      if (!on()) return false;
      try {
        if (isLU()) return false;   // LU looks after its own memory
        if (c.backend === 'comfyui') await post('/free', { unload_models: true, free_memory: true }, 5000);
        else await post('/sdapi/v1/unload-checkpoint', {}, 5000);
        return true;
      } catch { return false; }
    },
    wants(turn, key) { const m = this.mode; return m === 'every' || (m === 'key' && (turn.n === 0 || key || turn.ended)); },
    // One test picture, with each step reported, for the Test pictures button.
    async test(outFile) {
      const t0 = Date.now(), r = { found: false, url: '', backend: c.backend, models: [], model: '', seconds: 0, ok: false, error: '' };
      try {
        r.found = await locate(); r.url = this.url; r.backend = c.backend;
        if (!r.found && isLU()) throw new Error(notAnswering());
        if (!r.found) throw new Error(`No image app is answering at the usual addresses (ComfyUI on 8000 or 8188, or 7860). Start ComfyUI, wait until its window has finished loading, then press Test again. ${OR_LU}`);
        if (c.backend === 'comfyui') { r.models = await checkpoints(); r.model = pickCheckpoint(r.models, c.checkpoint); if (!r.models.length) { r.models = (await unetModels()).map(fileOf); const z = await zImage(await unetModels()); if (z) r.model = fileOf(z.model); } }
        await this.make({ title: 'A test', genre: 'fantasy', art: 'detailed digital painting, warm light' }, 'a lantern on a wooden table beside an open map, a window showing mountains at dusk', outFile);
        r.ok = true; if (c.lastModel) r.model = fileOf(c.lastModel);
      } catch (err) { r.error = err.message; }
      r.seconds = Math.round((Date.now() - t0) / 1000); r.mode = c.mode;
      return r;
    },
    async make(world, picture, outFile, opts = {}) {
      const seed = Math.floor(Math.random() * 2 ** 31);
      try {
        if (!(await locate())) throw new Error(isLU() ? notAnswering() : `No image app is answering at ${url()} or the usual addresses (ComfyUI on 8000 or 8188). Start ComfyUI and try again. ${OR_LU}`);
        const pack = c.look !== 'world' && await promptBuilder();
        const photo = lookOf(pack) === 'photo' ? photoSettings(world, picture, opts) : null;
        const { prompt, negative } = photo ? { prompt: photoPrompt(photo), negative: PHOTO_NEG } : imagePrompt(world, picture, opts);
        await unload();
        const buf = isLU() ? await drawLU(prompt, negative, seed) : c.backend === 'comfyui' ? await comfy(prompt, negative, seed, pack && photo) : await a1111(prompt, negative, seed);
        if (!buf || buf.length < 100) throw new Error('The picture came back empty.');
        fs.mkdirSync(path.dirname(outFile), { recursive: true });
        const tmp = outFile + '.tmp'; fs.writeFileSync(tmp, buf); fs.renameSync(tmp, outFile);
        lastErr = ''; return { prompt };
      } catch (err) {
        const msg = err.name === 'AbortError' ? 'The image server did not answer in time.' : /fetch failed|ECONNREFUSED/i.test(err.message) ? `No image server is answering at ${url()}. Start ComfyUI (or your image app) and try again. ${OR_LU}` : err.message;
        lastErr = msg; log?.('Picture skipped: ' + msg); throw new Error(msg);
      }
    }
  };
}
