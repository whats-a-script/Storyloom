// Scene pictures from Locally Uncensored (LU), a free desktop app for AI on your own computer.
// Storyloom talks to it the way LU's phone page does: LU's Remote server is started in the app, and a
// six-digit code pairs Storyloom with it. LU's own rules for paired devices and prompts still apply.
// The pass LU hands out is remembered in a small file in your home folder, not in config.json, which may sync
// between computers. LU lets it lapse after an hour without a sign of life and after a day at most.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const LU_URL = 'http://127.0.0.1:11435';
export const LU_FILE = path.join(os.homedir(), '.storyloom-lu.json');
const ALIVE_MS = 10 * 60 * 1000;   // as often as LU's own phone app
const START = 'In LU, open Remote in the sidebar, press Dispatch and pick LAN';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const needCode = why => Object.assign(new Error(`${why} ${START}, then enter the code it shows in Storyloom's menu, under Scene pictures.`), { needCode: true });

// The picture's shape comes from Storyloom's settings, and its size from what the model is made for.
// Drawn much smaller than that, faces and hands lose their detail.
export function luSize(model, width, height) {
  const area = (model?.width || 1024) * (model?.height || 1024), ratio = (width || 16) / (height || 9);
  const side = v => Math.min(2048, Math.max(256, Math.round(v / 16) * 16));
  return { width: side(Math.sqrt(area * ratio)), height: side(Math.sqrt(area / ratio)) };
}

export function createLU(address = () => LU_URL, { pollMs = 1000, file = LU_FILE, aliveMs = ALIVE_MS, onEnd = () => {} } = {}) {
  const base = () => String(address() || LU_URL).replace(/\/+$/, '');
  let token = '', ended = false;
  try { const saved = JSON.parse(fs.readFileSync(file, 'utf8')); if (saved.url === base()) token = String(saved.token || ''); } catch {}

  // Pictures still work if the pass can't be written down. It just isn't remembered after a restart.
  function keep(t) {
    token = t;
    try {
      if (!t) return fs.rmSync(file, { force: true });
      fs.writeFileSync(file + '.tmp', JSON.stringify({ url: base(), token: t }), { mode: 0o600 }); fs.renameSync(file + '.tmp', file);
    } catch {}
  }
  function lost() { keep(''); ended = true; onEnd(); }

  async function call(p, { method = 'GET', body, ms = 15000, open = false } = {}) {
    if (!open && !token) throw needCode('Storyloom isn\'t paired with Locally Uncensored.');
    const used = token;
    let r;
    try {
      r = await fetch(base() + p, {
        method, signal: AbortSignal.timeout(ms), body: body ? JSON.stringify(body) : undefined,
        headers: { 'user-agent': 'Storyloom', ...(body ? { 'content-type': 'application/json' } : {}), ...(open ? {} : { authorization: 'Bearer ' + used }) }
      });
    } catch (err) {
      if (err.name === 'TimeoutError') throw new Error('Locally Uncensored did not answer in time.');
      throw new Error(`Locally Uncensored isn't answering at ${base()}. Open LU. ${START}.`);
    }
    // While it's in use, LU renews the pass.
    const fresh = r.headers.get('x-lu-refreshed-token'); if (fresh && token === used && !open) keep(fresh);
    if (r.ok) return r;
    const text = (await r.text().catch(() => '')).slice(0, 400); let why = text;
    try { const j = JSON.parse(text); why = typeof j.error === 'string' ? j.error : why; } catch {}
    // 409 with this header: LU has closed every connection and wants its Remote started again.
    if (!open && (r.status === 401 || r.headers.has('x-lu-remote-memory-revoked'))) { if (token === used) lost(); throw needCode('The connection to Locally Uncensored has ended.'); }
    if (r.status === 404 && p.startsWith('/remote-api/create/capabilities')) throw new Error('This version of Locally Uncensored can\'t draw for other programs. Update LU and try again.');
    throw Object.assign(new Error(why || `Locally Uncensored answered ${r.status}.`), { status: r.status });
  }
  const json = async (p, o) => (await call(p, o)).json();

  async function answering() {
    try { return (await json('/remote-api/status', { open: true, ms: 2000 }))?.status === 'ok'; } catch { return false; }
  }
  // The image models installed in LU.
  async function models(ms = 20000) {
    const image = ((await json('/remote-api/create/capabilities', { ms })).kinds || []).find(k => k.kind === 'image');
    if (!image?.available) throw new Error(image?.reason || 'Locally Uncensored can\'t make pictures yet. Install an image model in LU first.');
    return image.models || [];
  }
  // A sign of life, so LU doesn't end the connection while Storyloom is open. One that gets no answer changes nothing.
  const alive = async () => { if (token) await call('/remote-api/devices').catch(() => {}); };
  alive(); setInterval(alive, aliveMs).unref();
  const pick = (all, want) => all.find(m => m.id === want) || all[0];

  return {
    answering, models, pick,
    get url() { return base(); },
    get paired() { return !!token; },
    get ended() { return ended; },
    async pair(code) {
      const passcode = String(code || '').replace(/\s/g, '');
      if (!/^\d{6}$/.test(passcode)) throw new Error('The code is the six digits LU shows in its Remote panel.');
      let t; try { t = (await json('/remote-api/auth', { method: 'POST', body: { passcode }, open: true })).token; }
      catch (err) { throw err.status === 403 ? new Error('LU didn\'t accept that code. It changes after each use and every 15 minutes, so use the one showing now.') : err; }
      if (!t) throw new Error('Locally Uncensored didn\'t finish the pairing. Try again.');
      keep(t); ended = false;
    },
    // Forget the connection here, and end it in LU too if LU answers.
    async clear() {
      if (token) try {
        const [me] = await json('/remote-api/devices', { ms: 3000 });
        if (me) await call('/remote-api/disconnect', { method: 'POST', body: { id: me.id }, ms: 3000 });
      } catch {}
      keep(''); ended = false;
    },
    async draw({ prompt, negative, seed, model, width, height, timeoutSec }) {
      const m = pick(await models(), model);
      let job = await json('/remote-api/create/jobs', { method: 'POST', body: { kind: 'image', prompt, negative, seed, count: 1, ...(m ? { model: m.id } : {}), ...luSize(m, width, height) } });
      const end = Date.now() + timeoutSec * 1000;
      while (job.state === 'queued' || job.state === 'running') {
        if (Date.now() > end) {
          await call(`/remote-api/create/jobs/${job.id}/cancel`, { method: 'POST' }).catch(() => {});
          throw new Error(`The picture took longer than ${timeoutSec} seconds. The first one loads the model and is the slowest. If this keeps happening, pick a smaller model or raise images.timeoutSec in config.json.`);
        }
        await sleep(pollMs);
        // One missed answer while the computer is busy drawing is no reason to give up on the picture.
        try { job = await json(`/remote-api/create/jobs/${encodeURIComponent(job.id)}`); } catch (err) { if (err.needCode || err.status) throw err; }
      }
      const file = job.results?.[0];
      if (job.state !== 'done' || !file) throw new Error(job.state === 'cancelled' ? 'The picture was cancelled in Locally Uncensored.' : `Locally Uncensored could not make the picture: ${job.error || 'it gave no reason'}`);
      // Files come in pieces of at most 4 MB.
      const parts = []; let got = 0, total = 1;
      while (got < total) {
        const r = await call(`/remote-api/create/results/${encodeURIComponent(file.id)}?offset=${got}`, { ms: 30000 });
        const part = Buffer.from(await r.arrayBuffer()); total = Number(r.headers.get('x-lu-total-bytes')) || got + part.length;
        if (!part.length) throw new Error('The picture from Locally Uncensored came back incomplete.');
        parts.push(part); got += part.length;
      }
      return { image: Buffer.concat(parts), model: m?.name || m?.id || '' };
    }
  };
}
