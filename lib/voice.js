// The natural reading voice (Kokoro), an optional download that runs on this computer.
// Nothing is downloaded until the player asks for it. Every file comes from a fixed address and is
// checked against a fixed fingerprint before it's kept. The speaking itself happens in a separate
// process (voicebox.js), so a turn is never held up and a crash there can't stop Storyloom.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import { promisify } from 'node:util';
import { fork } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const VERSION = 1;                 // a new number asks for the download again
const IDLE = 5 * 60000;            // the voice needs about 700 MB of memory, so it leaves when nobody listens
export const MOST_READ = 700;      // letters in one go

export const VOICES = { af_heart: 'Heart (American, woman)', af_bella: 'Bella (American, woman)', af_nicole: 'Nicole (American, whispering)', am_michael: 'Michael (American, man)', am_fenrir: 'Fenrir (American, man)', am_puck: 'Puck (American, man)', bf_emma: 'Emma (British, woman)', bf_isabella: 'Isabella (British, woman)', bm_george: 'George (British, man)', bm_fable: 'Fable (British, man)' };

const npm = (name, v) => `https://registry.npmjs.org/${name}/-/${name}-${v}.tgz`;
export const PARTS = [
  { name: 'voice model', url: 'https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX/resolve/468588286ebb2dd77c25b9771e5d165896538cce/onnx/model_quantized.onnx', size: 92361116, hash: 'sha256-+66SV+HgX/xyfpUe+bnJhBjm158cm2sTvVn1yQKKFHg=', to: 'model.onnx' },
  { name: 'speech engine', url: npm('onnxruntime-web', '1.31.1'), size: 34586352, hash: 'sha512-5GeH+bWQ+HxM10z7erGlsWqryrwMbSvm/1tkIsKTT48g0fI19VXVVC435t4t7VsPdSQeS7NmuZPXrQ73k82URw==',
    files: { 'package/dist/ort.node.min.mjs': 'ort.node.min.mjs', 'package/dist/ort-wasm-simd-threaded.mjs': 'ort-wasm-simd-threaded.mjs', 'package/dist/ort-wasm-simd-threaded.wasm': 'ort-wasm-simd-threaded.wasm' } },
  { name: 'speech engine', url: npm('onnxruntime-common', '1.31.1'), size: 72322, hash: 'sha512-F+nnYNiQtmNJ95V6R/isBJqiVpdANCrsMEg1OaF+Bkbl3GAtzWLR7Ng17Ld0QtYtYJyotOHPJzOQn1Y6PLZjpg==', files: { 'package/package.json': 'node_modules/onnxruntime-common/package.json', 'package/dist/esm/': 'node_modules/onnxruntime-common/dist/esm/' } },
  { name: 'pronunciation', url: npm('phonemizer', '1.2.1'), size: 1369002, hash: 'sha512-v0KJ4mi2T4Q7eJQ0W15Xd4G9k4kICSXE8bpDeJ8jisL4RyJhNWsweKTOi88QXFc4r4LZlz5jVL5lCHhkpdT71A==', files: { 'package/dist/phonemizer.js': 'phonemizer.mjs' } },
  { name: 'voices', url: npm('kokoro-js', '1.2.1'), size: 26887218, hash: 'sha512-oq0HZJWis3t8lERkMJh84WLU86dpYD0EuBPtqYnLlQzyFP1OkyBRDcweAqCfhNOpltyN9j/azp1H6uuC47gShw==', files: Object.fromEntries(Object.keys(VOICES).map(v => [`package/voices/${v}.bin`, `voices/${v}.bin`])) },
];
const TOTAL = PARTS.reduce((a, p) => a + p.size, 0);

const gunzip = promisify(zlib.gunzip);
// The wanted files of an npm package. Only names listed above are written, so a package can't place files anywhere else.
export function untar(buf, wanted) {
  const out = {};
  for (let at = 0; at + 512 <= buf.length;) {
    const name = buf.toString('utf8', at, at + 100).replace(/\0.*$/s, ''); if (!name) break;
    const size = parseInt(buf.toString('ascii', at + 124, at + 136), 8) || 0, type = String.fromCharCode(buf[at + 156]);
    if (type === '0' || type === '\0') for (const [from, to] of Object.entries(wanted)) {
      if (name === from) out[to] = buf.subarray(at + 512, at + 512 + size);
      else if (from.endsWith('/') && name.startsWith(from) && /^[\w.-]+$/.test(name.slice(from.length)) && !/^\.+$/.test(name.slice(from.length))) out[to + name.slice(from.length)] = buf.subarray(at + 512, at + 512 + size);
    }
    at += 512 + Math.ceil(size / 512) * 512;
  }
  return out;
}

export function createVoice(dir, { log = () => {}, changed = () => {}, parts = PARTS } = {}) {
  const mark = path.join(dir, 'ready.json');
  let ready = false; try { ready = JSON.parse(fs.readFileSync(mark, 'utf8')).version === VERSION; } catch { /* not downloaded */ }
  let job = null, error = '', box = null, idle = null, seq = 0; const waiting = new Map();

  const status = () => ({ ready, voices: VOICES, size: Math.round(TOTAL / 1e6), downloading: job ? { percent: Math.min(99, Math.floor(100 * job.got / TOTAL)), name: job.name } : null, error });

  async function fetchPart(p) {
    const r = await fetch(p.url, { signal: job.stop.signal }).catch(e => { throw job.stop.signal.aborted ? e : new Error(`Storyloom couldn't reach ${new URL(p.url).hostname}. Check the internet connection and try again.`); });
    if (!r.ok) throw new Error(`${new URL(p.url).hostname} answered ${r.status}. Try again later.`);
    const [kind] = p.hash.split('-'), h = crypto.createHash(kind), bits = [];
    for await (const c of r.body) { h.update(c); bits.push(c); job.got += c.length; const pc = Math.floor(100 * job.got / TOTAL); if (pc !== job.told) { job.told = pc; changed(status()); } }
    if (`${kind}-${h.digest('base64')}` !== p.hash) throw new Error(`The ${p.name} file didn't arrive as expected, so it wasn't kept. Try again.`);
    return Buffer.concat(bits);
  }
  async function install() {
    if (job || ready) return status();
    error = ''; job = { got: 0, told: -1, name: '', stop: new AbortController() };
    const tmp = dir + '.new'; log('Downloading the natural voice...'); changed(status());
    (async () => {
      try {
        fs.rmSync(tmp, { recursive: true, force: true });
        const put = (f, data) => { const to = path.join(tmp, f); fs.mkdirSync(path.dirname(to), { recursive: true }); fs.writeFileSync(to, data); };
        for (const p of parts) {
          job.name = p.name; const data = await fetchPart(p);
          if (p.to) { put(p.to, data); continue; }
          const files = untar(await gunzip(data), p.files), names = Object.keys(files);
          for (const [from, to] of Object.entries(p.files)) if (!names.some(n => from.endsWith('/') ? n.startsWith(to) : n === to)) throw new Error(`A file is missing from the ${p.name} download. Try again.`);
          for (const n of names) put(n, files[n]);
        }
        put('ready.json', JSON.stringify({ version: VERSION }));
        fs.rmSync(dir, { recursive: true, force: true }); fs.renameSync(tmp, dir); ready = true; log('The natural voice is ready.');
      } catch (e) { fs.rmSync(tmp, { recursive: true, force: true }); if (!job.stop.signal.aborted) { error = e.code === 'ENOSPC' ? 'There isn\'t enough free space for the voice. It needs about 150 MB.' : e.message; log('Natural voice: ' + error); } }
      job = null; changed(status());
    })();
    return status();
  }
  const cancel = () => { job?.stop.abort(); return status(); };
  function close() { clearTimeout(idle); const b = box; box = null; b?.kill('SIGKILL'); for (const w of waiting.values()) w.no(new Error('The natural voice stopped.')); waiting.clear(); }
  // Windows keeps a program's files locked until it has really stopped, so wait for that first.
  async function remove() {
    const b = box, over = b && new Promise(r => { b.once('exit', r); setTimeout(r, 5000).unref(); });
    cancel(); close(); ready = false; error = ''; await over;
    await fs.promises.rm(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); changed(status()); return status();
  }

  function start() {
    if (box) return box;
    const b = box = fork(fileURLToPath(new URL('./voicebox.js', import.meta.url)), [dir], { serialization: 'advanced', stdio: ['ignore', 'ignore', 'ignore', 'ipc'], windowsHide: true });
    b.on('message', m => { const w = waiting.get(m.id); if (!w) return; waiting.delete(m.id); m.error ? w.no(new Error(m.error)) : w.ok(Buffer.from(m.wav)); });
    const gone = () => { if (box === b) close(); }; b.on('exit', gone); b.on('error', gone);
    return b;
  }
  // One piece of a passage as a WAV file.
  function read(text, voice) {
    if (!ready) return Promise.reject(new Error('The natural voice isn\'t downloaded yet.'));
    clearTimeout(idle); idle = setTimeout(close, IDLE); idle.unref?.();
    return new Promise((ok, no) => { const id = ++seq; waiting.set(id, { ok, no }); start().send({ id, text: String(text).slice(0, MOST_READ), voice: VOICES[voice] ? voice : 'af_heart' }, e => { if (e && waiting.delete(id)) no(e); }); });
  }
  return { status, install, cancel, remove, read, close };
}
