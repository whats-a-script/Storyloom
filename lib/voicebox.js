// Turns text into speech with Kokoro. Started by voice.js as a process of its own.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const dir = path.resolve(process.argv[2]), load = f => import(pathToFileURL(path.join(dir, f)).href);
// The sounds the model knows, with their numbers (from its tokenizer.json).
const SOUNDS = { ';': 1, ':': 2, ',': 3, '.': 4, '!': 5, '?': 6, '—': 9, '…': 10, '"': 11, '(': 12, ')': 13, '“': 14, '”': 15, ' ': 16, '\u0303': 17, 'ʣ': 18, 'ʥ': 19, 'ʦ': 20, 'ʨ': 21, 'ᵝ': 22, '\uab67': 23, A: 24, I: 25, O: 31, Q: 33, S: 35, T: 36, W: 39, Y: 41, 'ᵊ': 42, a: 43, b: 44, c: 45, d: 46, e: 47, f: 48, h: 50, i: 51, j: 52, k: 53, l: 54, m: 55, n: 56, o: 57, p: 58, q: 59, r: 60, s: 61, t: 62, u: 63, v: 64, w: 65, x: 66, y: 67, z: 68, 'ɑ': 69, 'ɐ': 70, 'ɒ': 71, 'æ': 72, 'β': 75, 'ɔ': 76, 'ɕ': 77, 'ç': 78, 'ɖ': 80, 'ð': 81, 'ʤ': 82, 'ə': 83, 'ɚ': 85, 'ɛ': 86, 'ɜ': 87, 'ɟ': 90, 'ɡ': 92, 'ɥ': 99, 'ɨ': 101, 'ɪ': 102, 'ʝ': 103, 'ɯ': 110, 'ɰ': 111, 'ŋ': 112, 'ɳ': 113, 'ɲ': 114, 'ɴ': 115, 'ø': 116, 'ɸ': 118, 'θ': 119, 'œ': 120, 'ɹ': 123, 'ɾ': 125, 'ɻ': 126, 'ʁ': 128, 'ɽ': 129, 'ʂ': 130, 'ʃ': 131, 'ʈ': 132, 'ʧ': 133, 'ʊ': 135, 'ʋ': 136, 'ʌ': 138, 'ɣ': 139, 'ɤ': 140, 'χ': 142, 'ʎ': 143, 'ʒ': 147, 'ʔ': 148, 'ˈ': 156, 'ˌ': 157, 'ː': 158, 'ʰ': 162, 'ʲ': 164, '↓': 169, '→': 171, '↗': 172, '↘': 173, 'ᵻ': 177 };
const MOST = 500, RATE = 24000, MARKS = /([;:,.!?—…"“”()]+)/;

const cores = os.availableParallelism?.() || os.cpus().length;
const ready = (async () => {
  const ort = await load('ort.node.min.mjs'), { phonemize } = await load('phonemizer.mjs');
  ort.env.wasm.numThreads = cores <= 4 ? cores : Math.min(8, Math.ceil(cores / 2));
  return { ort, phonemize, model: await ort.InferenceSession.create(fs.readFileSync(path.join(dir, 'model.onnx'))) };
})();
const styles = {};
const styleOf = v => styles[v] ||= (b => new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)))(fs.readFileSync(path.join(dir, 'voices', v + '.bin')));

const TITLES = { mr: 'Mister', mrs: 'Missus', ms: 'Miss', dr: 'Doctor', st: 'Saint' };
const tidy = t => t.replace(/[*_#>`~]+/g, '').replace(/[‘’]/g, "'").replace(/[«»]/g, '"').replace(/\s*(?:--+|–)\s*/g, '—').replace(/\.{3,}/g, '…').replace(/\b(Mr|Mrs|Ms|Dr|St)\.(?=\s+\p{Lu})/gu, (m, a) => TITLES[a.toLowerCase()]).replace(/(\d),(?=\d{3})/g, '$1').replace(/(\d)\.(?=\d)/g, '$1 point ').replace(/(\d):(?=\d\d)/g, '$1 ').replace(/\s+/g, ' ').trim();

// The words become sounds; the marks between them stay, because the model takes its pauses from them.
async function soundsOf(text, phonemize, british) {
  let out = '';
  for (const p of tidy(text).split(MARKS)) {
    if (!p) continue;
    if (MARKS.test(p)) out += p;
    else out += (/^\s/.test(p) ? ' ' : '') + (/[\p{L}\p{N}]/u.test(p) ? (await phonemize(p.trim(), british ? 'en' : 'en-us')).join(' ') : '') + (/\s$/.test(p) ? ' ' : '');
  }
  out = out.replace(/ʲ/g, 'j').replace(/r/g, 'ɹ').replace(/x/g, 'k').replace(/ɬ/g, 'l').replace(/ z(?=[;:,.!?—…"“” ]|$)/g, 'z').replace(/ +/g, ' ').trim();
  if (!british) out = out.replace(/(?<=nˈaɪn)ti(?!ː)/g, 'di');
  return [...out].filter(c => SOUNDS[c]);
}
function wav(bits) {
  const n = bits.reduce((a, b) => a + b.length, 0), b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(RATE, 24); b.writeUInt32LE(RATE * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  let at = 44; for (const x of bits) for (const v of x) { b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32767), at); at += 2; }
  return b;
}
async function speak(text, voice) {
  const { ort, phonemize, model } = await ready, all = await soundsOf(text, phonemize, voice[0] === 'b'), style = styleOf(voice), bits = [];
  while (all.length) {
    // Too long for one go: break at the last space that fits.
    let n = all.length; if (n > MOST) { n = all.lastIndexOf(' ', MOST); if (n < 1) n = MOST; }
    const ids = all.splice(0, n).map(c => SOUNDS[c]), at = Math.min(ids.length, style.length / 256 - 1) * 256;
    const r = await model.run({ input_ids: new ort.Tensor('int64', BigInt64Array.from([0, ...ids, 0], BigInt), [1, ids.length + 2]), style: new ort.Tensor('float32', style.slice(at, at + 256), [1, 256]), speed: new ort.Tensor('float32', Float32Array.of(1), [1]) });
    bits.push(r[model.outputNames[0]].data);
  }
  return wav(bits);
}
let line = Promise.resolve();   // one at a time, in order
process.on('message', m => { line = line.then(async () => { try { process.send({ id: m.id, wav: await speak(m.text, m.voice) }); } catch (e) { process.send({ id: m.id, error: `The natural voice couldn't read this (${String(e?.message || e).slice(0, 200)}).` }); } }); });
process.on('disconnect', () => process.exit(0));
