// The storyteller backends. Ollama runs a model on your own PC (it uses your
// GPU and spills into system RAM when the model is bigger than your GPU's
// memory). Claude is optional and runs through Anthropic's API.
import { patientFetch } from './patient.js';
import { parseJSON } from './util.js';
import { W } from './host.js';

export function createAI(cfg) {
  const b = String(cfg.backend || 'ollama').toLowerCase();
  if (b === 'claude') return claude(cfg);
  if (b === 'demo') return demo();
  return ollama(cfg);
}

function ollama(cfg) {
  const url = String(cfg.ollamaUrl || 'http://127.0.0.1:11434').replace(/\/+$/, '');
  const model = cfg.model || 'hermes3';
  const options = () => { const o = { num_ctx: cfg.numCtx || 8192 }; if (cfg.numGpu != null && cfg.numGpu !== '') o.num_gpu = +cfg.numGpu; if (+cfg.numThread > 0) o.num_thread = +cfg.numThread; return o; };
  // Ollama's own guard against repeats is off unless it's asked for, and then looks back only about three sentences.
  const against = () => ({ repeat_last_n: cfg.repeatWindow ?? 1024, repeat_penalty: cfg.repeatPenalty ?? 1.1 });
  // Plain words for the errors people actually hit.
  function explain(t) {
    if (/longer than the context|exceeds? the (available )?context|context (length|size|window) exceeded/i.test(t)) return Object.assign(new Error('This turn is longer than the model can read at once.'), { tooLong: true });
    if (/memory|out of memory|cuda|oom|alloc/i.test(t)) return Object.assign(new Error(`Your ${W.pc} ran out of memory for the model "${model}". Close other programs (games, browsers with many tabs), or run ${W.setup} again and pick a smaller model.`), { fatal: true });
    return null;
  }
  // Asks Ollama to refuse a prompt that's too long, instead of cutting its beginning off. Old versions ignore this.
  const WHOLE = { shift: false, truncate: false };
  // The exact form an answer has to have. A model or an Ollama version that can't keep to one gets the plain "answer in JSON" from then on.
  const noForm = new Set();
  // A step that takes too long is stopped, so nothing can hang forever.
  const withTimeout = (signal, ms) => ms ? (signal ? AbortSignal.any([signal, AbortSignal.timeout(ms)]) : AbortSignal.timeout(ms)) : signal;
  const timedOut = (signal, sig) => sig?.aborted && !signal?.aborted;
  // think: false because a model that thinks before it answers would keep you waiting, and could use up the room for the passage.
  async function chat(body, signal) {
    let r;
    try { r = await patientFetch(url + '/api/chat', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ model, keep_alive: cfg.keepAlive || '30m', think: false, options: options(), ...body }), signal }); }
    catch (err) { if (signal?.aborted) { if (signal.reason?.name === 'TimeoutError') throw Object.assign(new Error('The model took too long on one step.'), { timeout: true }); throw stopped(); } throw new Error(`Can't reach Ollama at ${url}. Make sure the Ollama app is running.`); }
    if (!r.ok) {
      const t = (await r.text()).slice(0, 300);
      const plain = explain(t); if (plain) throw plain;
      if (r.status === 404 && /not found/i.test(t)) throw new Error(`Ollama doesn't have the model "${model}" yet. Run: ollama pull ${model}`);
      throw new Error(`Ollama answered ${r.status}: ${t}`);
    }
    return r;
  }
  // A model that can look at pictures: the one in config.json (visionModel), the storyteller if it can see,
  // or any installed model that Ollama says can (gemma3, llava, qwen2.5vl and the like).
  let seen = '';
  async function visionModel() {
    if (cfg.visionModel) return cfg.visionModel;
    if (seen) return seen;
    let names = []; try { names = ((await (await fetch(url + '/api/tags', { signal: AbortSignal.timeout(3000) })).json()).models || []).map(x => x.name); } catch { return ''; }
    const caps = async n => { try { const d = await (await fetch(url + '/api/show', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ model: n }), signal: AbortSignal.timeout(5000) })).json(); return Array.isArray(d.capabilities) ? d.capabilities : null; } catch { return null; } };
    const LOOKS = /llava|vision|qwen2\.5vl|qwen3-?vl|gemma3|minicpm-v|moondream|bakllava|mistral-small3\.[12]|llama4/i;
    for (const n of [...names.filter(n => n === model || n.replace(/:latest$/, '') === model), ...names.filter(n => n !== model && n.replace(/:latest$/, '') !== model)]) {
      const c = await caps(n); if (c ? c.includes('vision') : LOOKS.test(n)) return (seen = n);
    }
    return '';
  }
  return {
    name: 'Ollama', model,
    // How many tokens a prompt may take, leaving `reply` for the answer and a few for the chat format.
    room: reply => (cfg.numCtx || 8192) - reply - 60,
    async describeImage(png, prompt) {
      const vm = await visionModel();
      if (!vm) throw Object.assign(new Error('None of your Ollama models can look at pictures yet. To add one, run this in a terminal: ollama pull gemma3:4b'), { noVision: true });
      const r = await chat({ model: vm, messages: [{ role: 'user', content: prompt, images: [png.toString('base64')] }], stream: false, options: { ...options(), num_predict: 500 } }, AbortSignal.timeout(240000));
      const d = await r.json(); if (d?.error) throw explain(d.error) || new Error('Ollama: ' + d.error);
      return { text: String(d?.message?.content || '').trim(), model: vm };
    },
    // JSON answers are capped in length: small models in JSON mode can otherwise
    // keep writing blank space forever, which looks like the app froze.
    async json(prompt, signal, opts = {}) {
      const sig = withTimeout(signal, opts.timeoutMs);
      try {
        const o = { ...options(), num_predict: opts.maxTokens || cfg.jsonMaxTokens || 1500, temperature: opts.temperature ?? 0.3 }; if (opts.numCtx) o.num_ctx = opts.numCtx;
        const who = opts.model || model, form = noForm.has(who) ? null : opts.form;
        const r = await chat({ messages: [{ role: 'user', content: prompt }], stream: false, format: form || 'json', options: o, ...(opts.whole ? WHOLE : {}), ...(opts.model ? { model: opts.model } : {}) }, sig)
          .catch(err => { if (!form || err.tooLong || err.fatal || err.timeout || sig?.aborted || !/format|grammar|schema/i.test(err.message)) throw err; noForm.add(who); return null; });
        if (!r) return await this.json(prompt, signal, opts);
        const d = await r.json(); if (d?.error) { throw explain(d.error) || new Error('Ollama: ' + d.error); }
        const got = parseJSON(d?.message?.content); if (got || !form) return got;
        return await this.json(prompt, signal, { ...opts, form: null });
      } catch (err) {
        if (timedOut(signal, sig)) throw Object.assign(new Error(`The model took longer than ${Math.round(opts.timeoutMs / 1000)} seconds on one step.`), { timeout: true });
        throw err;
      }
    },
    async text(prompt) {
      // Capped, since a summary that goes round in circles would never end. The guard against repeats stays off
      // here: a summary has to use the story's own words again.
      const r = await chat({ messages: [{ role: 'user', content: prompt }], stream: false, ...WHOLE, options: { ...options(), temperature: 0.3, num_predict: 800 } });
      const d = await r.json(); if (d?.error) throw explain(d.error) || new Error('Ollama: ' + d.error); return String(d?.message?.content || '').trim();
    },
    async stream(prompt, onText, signal, opts = {}) {
      const r = await chat({ messages: [{ role: 'user', content: prompt }], stream: true, ...WHOLE, options: { ...options(), ...against(), num_predict: opts.maxTokens || cfg.storyMaxTokens || 1200 } }, signal);
      const dec = new TextDecoder(); let buf = '', full = '';
      try { for await (const chunk of r.body) {
        buf += dec.decode(chunk, { stream: true });
        let i; while ((i = buf.indexOf('\n')) >= 0) {
          const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (!line) continue;
          let d; try { d = JSON.parse(line); } catch { continue; }
          if (d.error) throw explain(d.error) || new Error('Ollama: ' + d.error);
          if (d.message?.content) { full += d.message.content; if (onText(full) === false) return full.trim(); }   // leaving the loop closes the connection, which stops Ollama
        }
      } } catch (err) { if (signal?.aborted) throw stopped(); throw err; }
      return full.trim();
    },
    // Numbers for the meaning of each text (see meaning.js). Runs on the processor, so the storyteller keeps the graphics card to itself.
    async meaning(name, texts, signal) {
      const r = await fetch(url + '/api/embed', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ model: name, input: texts, truncate: true, keep_alive: cfg.keepAlive || '30m', options: { num_gpu: 0 } }), signal });
      if (!r.ok) throw new Error(`Ollama answered ${r.status}: ${(await r.text()).slice(0, 200)}`);
      return (await r.json()).embeddings || [];
    },
    // Download a model. tell gets how much is done, from 0 to 1.
    async pull(name, tell) {
      const r = await fetch(url + '/api/pull', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ model: name }) });
      if (!r.ok) throw new Error(`Ollama answered ${r.status}: ${(await r.text()).slice(0, 200)}`);
      const dec = new TextDecoder(); let buf = '', ok = false;
      for await (const c of r.body) {
        buf += dec.decode(c, { stream: true }); const l = buf.split('\n'); buf = l.pop();
        for (const x of l) { let d; try { d = JSON.parse(x); } catch { continue; } if (d.error) throw new Error(d.error); if (d.status === 'success') ok = true; if (d.total > 1e7) tell?.((d.completed || 0) / d.total); }
      }
      if (!ok) throw new Error('The download stopped before it was done.');
    },
    async models() { try { const d = await (await fetch(url + '/api/tags', { signal: AbortSignal.timeout(3000) })).json(); return (d.models || []).map(x => x.name); } catch { return []; } },
    // How much of the loaded model sits on the graphics card (1 = all of it).
    async gpuShare(name = model) {
      try {
        const d = await (await fetch(url + '/api/ps', { signal: AbortSignal.timeout(3000) })).json();
        const m = (d.models || []).find(x => x.name === name || x.model === name || x.name === name + ':latest' || String(x.name).replace(/:latest$/, '') === name);
        return m && m.size ? { share: Math.max(0, Math.min(1, (m.size_vram || 0) / m.size)), gb: Math.round(m.size / 1e9 * 10) / 10 } : null;
      } catch { return null; }
    },
    async health() {
      try {
        const r = await fetch(url + '/api/tags'); if (!r.ok) return { ok: false, note: `Ollama answered ${r.status}` };
        const d = await r.json(), names = (d.models || []).map(x => x.name);
        const has = names.some(n => n === model || n === model + ':latest' || n.replace(/:latest$/, '') === model);
        return has ? { ok: true, note: 'ready' } : { ok: false, note: `model not downloaded yet: run "ollama pull ${model}"`, models: names };
      } catch { return { ok: false, note: `Ollama isn't running at ${url}` }; }
    }
  };
}

function claude(cfg) {
  const model = cfg.claudeModel || 'claude-opus-5-5';
  let clientP = null;
  const client = () => clientP ??= import('@anthropic-ai/sdk').then(m => new m.default()).catch(() => { clientP = null; throw new Error('The Claude backend needs its package. In the Storyloom folder run: npm install @anthropic-ai/sdk'); });
  // Server-side fallback lets Anthropic retry on another model if a request is declined.
  async function run(prompt, effort, maxTokens, onText, signal) {
    const c = await client(); let full = '';
    const s = c.beta.messages.stream({
      model, max_tokens: maxTokens, messages: [{ role: 'user', content: prompt }],
      output_config: { effort }, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default'
    }, { signal });
    s.on('text', d => { full += d; onText?.(full); });
    let msg; try { msg = await s.finalMessage(); } catch (err) { if (signal?.aborted) throw stopped(); throw err; }
    if (msg.stop_reason === 'refusal') throw new Error('Claude declined to continue this scene. Try a different action.');
    return full.trim();
  }
  return {
    name: 'Claude', model,
    json: async (prompt, signal, opts = {}) => parseJSON(await run(prompt, 'low', 4000, null, opts.timeoutMs ? (signal ? AbortSignal.any([signal, AbortSignal.timeout(opts.timeoutMs)]) : AbortSignal.timeout(opts.timeoutMs)) : signal)),
    text: prompt => run(prompt, 'low', 4000),
    describeImage: async (png, prompt) => ({ text: await run([{ type: 'image', source: { type: 'base64', media_type: 'image/png', data: png.toString('base64') } }, { type: 'text', text: prompt }], 'low', 1500), model }),
    stream: (prompt, onText, signal) => run(prompt, cfg.claudeEffort || 'medium', 8000, onText, signal),
    async health() {
      try { await client(); return { ok: true, note: 'ready (sign in with "ant auth login" or set ANTHROPIC_API_KEY)' }; }
      catch (e) { return { ok: false, note: e.message }; }
    }
  };
}

export const stopped = () => Object.assign(new Error('Turn cancelled.'), { cancelled: true });

// Demo mode: no AI at all, canned replies. Handy for checking the setup.
function demo() {
  let k = 0;
  const say = () => `Demo passage ${++k}. Rain needles the lantern glass as Old Mags waves you toward Gullrock Pier, where something glints between the boards.\n\nThe tide is turning. Whatever you do next, do it soon.`;
  return {
    name: 'Demo (no AI)', model: 'canned text', canned: true,   // the same passage every turn
    async describeImage() { return { text: 'A figure in a long coat stands on a rain-slick pier at night, lit by one swinging lantern. The sea behind is dark and rough.\nDiffers from the scene: nothing obvious.', model: 'demo' }; },
    async json(prompt, signal) {
      if (process.env.STORYLOOM_DEMO_SCAN_DELAY && /You are reading part/.test(prompt)) { const ms = +process.env.STORYLOOM_DEMO_SCAN_DELAY; const t0 = Date.now(); while (Date.now() - t0 < ms) { if (signal?.aborted) throw stopped(); await new Promise(r => setTimeout(r, 50)); } }
      if (process.env.STORYLOOM_DEMO_SCAN_FAIL && /You are reading part (\d+)/.test(prompt) && +prompt.match(/part (\d+)/)[1] === +process.env.STORYLOOM_DEMO_SCAN_FAIL) return null;
      if (/rules judge/.test(prompt)) return { verdict: 'check', skill: '', difficulty: 2, reason: 'Slippery boards in the rain' };
      if (/keep the records/.test(prompt)) return { inventory_add: k === 2 ? ['Iron key'] : [], inventory_remove: [], health_change: k === 3 ? -1 : 0, log: `Old Mags points the way to Gullrock Pier (demo turn ${k}).`, key: k === 1, time: `Night 1, hour ${k}`, entities: k === 1 ? [{ name: 'Old Mags', type: 'character', note: 'Fishwife who saw the keeper leave', links: ['Gullrock Pier'] }, { name: 'Gullrock Pier', type: 'place', note: 'Rotting pier below the tower', links: [] }] : [], location: 'Gullrock Pier', objective: null, secret: 'The keeper made a bargain with the sea.', suggestions: ['Search the pier', 'Ask Old Mags more', 'Head back to the tower'], picture: 'A rain-soaked wooden pier at night, an old fishwife pointing, a lantern glowing', ended: null };
      if (/You are reading part \d+ of \d+ of a story/.test(prompt)) { const i = +prompt.match(/part (\d+) of/)[1]; return { title_guess: i === 1 ? 'The Glass Orchard' : '', setting: 'A walled orchard town where the trees grow glass fruit.', characters: [{ name: 'Wren Hollis', role: 'protagonist', desc: 'A young grafter who can hear the glass trees.', traits: ['grafting', 'quick hands'], items: ['grafting knife'] }, ...(i === 1 ? [{ name: 'Magistrate Corle', role: 'villain', desc: 'Runs the orchard and hides its debt.', traits: ['authority'], items: [] }] : [{ name: 'Tam', role: 'ally', desc: 'A smuggler who owes Wren a favor.', traits: ['stealth'], items: ['rope'] }])], places: [{ name: 'The Orchard Wall', desc: 'A wall of mirrored stone.' }], factions: [{ name: 'The Grafters Guild', desc: 'Keepers of the trees.' }], themes: ['debt', 'found family'], rules: ['Glass fruit holds memories.'], tone: 'lyrical and tense', events: `Events of part ${i}.` }; }
      if (/Turn these notes about a story into a world/.test(prompt)) return { title: 'The Glass Orchard', genre: 'Lyrical fantasy', tagline: 'Every fruit remembers.', background: 'You stand under the glass trees as the harvest bells ring.', firstAction: 'Open at the harvest.', objective: 'Expose the magistrate before the harvest ends.', victory: 'Corle is exposed.', defeat: 'The orchard is sold.', instructions: 'Honor the themes of debt and found family.', style: 'Lyrical, tense prose.', art: 'Delicate watercolor with glints of glass.', skills: ['Grafting', 'Stealth', 'Wits', 'Charm'], chars: [{ name: 'Wren Hollis', desc: 'A young grafter who can hear the glass trees.', skills: { Grafting: 4, Stealth: 2, Wits: 2, Charm: 1 }, items: ['Grafting knife'] }, { name: 'Tam', desc: 'A smuggler.', skills: { Grafting: 0, Stealth: 4, Wits: 3, Charm: 2 }, items: ['Rope'] }], look: { kind: 'forest' } };
      if (/Design an original world/.test(prompt)) return { title: 'Demo World', genre: 'Demo', tagline: 'A world made without AI.', background: 'This is demo mode.', skills: ['Might', 'Wits', 'Charm', 'Stealth'], chars: [{ name: 'Demo Hero', desc: 'Just testing.', skills: { Might: 3, Wits: 3, Charm: 2, Stealth: 1 }, items: ['Stick'] }] };
      return {};
    },
    text: async () => 'Demo summary of the story so far.',
    async stream(prompt, onText, signal) { const d = (prompt.match(/Player's direction for this turn[^"]*"([^"]*)"/) || [])[1]; const t = say() + (d ? `\n\nAs you asked, ${d}.` : ''); const wait = +(process.env.STORYLOOM_DEMO_DELAY || 5); for (let i = 20; i < t.length; i += 30) { if (signal?.aborted) throw stopped(); onText(t.slice(0, i)); await new Promise(r => setTimeout(r, wait)); } onText(t); return t; },
    health: async () => ({ ok: true, note: 'demo mode, no AI' })
  };
}
